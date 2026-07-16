#!/usr/bin/env python3
"""Control plane mínimo de V-Sandbox: identidad, progreso, ranking y estaciones.

Sólo usa la biblioteca estándar. Debe vivir detrás de HTTPS/reverse proxy; nunca
recibe acceso al socket de Docker.
"""
from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import threading
import time
from collections import defaultdict, deque
from contextlib import contextmanager
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = Path(os.environ.get("CONTROL_DB", ROOT / "control-plane" / "data" / "control.db"))
LEVELS_PATH = Path(os.environ.get("CONTROL_LEVELS", ROOT / "levels" / "levels.json"))
ALLOCATION_SECRET = os.environ.get("CONTROL_ALLOCATION_SECRET", "")
CLAIM_CODE = os.environ.get("CONTROL_CLAIM_CODE", "")
ALLOWED_ORIGINS = {
    item.strip().rstrip("/")
    for item in os.environ.get(
        "CONTROL_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if item.strip()
}
TRUST_PROXY = os.environ.get("CONTROL_TRUST_PROXY", "0") == "1"
USERNAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$")


class ConflictError(Exception):
    pass


class AuthError(Exception):
    pass


class PoolExhaustedError(Exception):
    pass


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def derive_password(station_name: str, secret: str | None = None) -> str:
    key = (secret if secret is not None else ALLOCATION_SECRET).encode()
    if len(key) < 32:
        raise RuntimeError("CONTROL_ALLOCATION_SECRET debe tener al menos 32 caracteres")
    return hmac.new(key, station_name.encode(), hashlib.sha256).hexdigest()[:14]


class ControlDatabase:
    def __init__(self, path: Path = DB_PATH, levels_path: Path = LEVELS_PATH, secret: str | None = None):
        self.path = path
        self.secret = secret if secret is not None else ALLOCATION_SECRET
        self.path.parent.mkdir(parents=True, exist_ok=True)
        levels = json.loads(levels_path.read_text(encoding="utf-8"))
        self.flags = {str(level["flag"]): int(level["id"]) for level in levels["levels"]}
        self.total_levels = len(self.flags)
        self._initialize()

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path, timeout=8, isolation_level=None)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA busy_timeout=8000")
        return connection

    @contextmanager
    def connection(self):
        connection = self.connect()
        try:
            yield connection
        finally:
            connection.close()

    def _initialize(self) -> None:
        with self.connection() as connection:
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("PRAGMA synchronous=FULL")
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS participants (
                  id INTEGER PRIMARY KEY,
                  username TEXT NOT NULL,
                  username_norm TEXT NOT NULL UNIQUE,
                  token_hash TEXT NOT NULL UNIQUE,
                  created_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS progress (
                  participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
                  level_id INTEGER NOT NULL,
                  completed_at INTEGER NOT NULL,
                  PRIMARY KEY (participant_id, level_id)
                );
                CREATE TABLE IF NOT EXISTS stations (
                  id INTEGER PRIMARY KEY,
                  station_name TEXT NOT NULL UNIQUE,
                  host TEXT NOT NULL,
                  port INTEGER NOT NULL UNIQUE,
                  active INTEGER NOT NULL DEFAULT 1,
                  participant_id INTEGER UNIQUE REFERENCES participants(id),
                  claimed_at INTEGER
                );
                CREATE INDEX IF NOT EXISTS progress_rank_idx
                  ON progress(participant_id, completed_at);
                CREATE INDEX IF NOT EXISTS stations_available_idx
                  ON stations(active, participant_id, id);
                """
            )

    def register(self, username: str, requested_token: str = "") -> dict[str, Any]:
        username = username.strip()
        if not USERNAME_RE.fullmatch(username):
            raise ValueError("Usa 3–24 caracteres: letras, números, guion o guion bajo.")
        token = requested_token.strip() or secrets.token_urlsafe(32)
        if len(token) < 32 or len(token) > 160:
            raise ValueError("Token de registro inválido")
        now = int(time.time())
        connection = self.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            cursor = connection.execute(
                "INSERT INTO participants(username, username_norm, token_hash, created_at) VALUES(?,?,?,?)",
                (username, username.casefold(), token_hash(token), now),
            )
            participant_id = int(cursor.lastrowid)
            connection.commit()
        except sqlite3.IntegrityError as error:
            connection.rollback()
            existing = connection.execute(
                "SELECT id, token_hash FROM participants WHERE username_norm=?",
                (username.casefold(),),
            ).fetchone()
            if existing and hmac.compare_digest(str(existing["token_hash"]), token_hash(token)):
                participant_id = int(existing["id"])
            else:
                raise ConflictError("Ese alias ya está registrado. Elige otro.") from error
        finally:
            connection.close()
        return {"token": token, "profile": self.profile(participant_id)}

    def authenticate(self, token: str) -> int:
        if len(token) < 32:
            raise AuthError("Sesión inválida")
        with self.connection() as connection:
            row = connection.execute(
                "SELECT id FROM participants WHERE token_hash=?", (token_hash(token),)
            ).fetchone()
        if not row:
            raise AuthError("Sesión inválida o revocada")
        return int(row["id"])

    def profile(self, participant_id: int) -> dict[str, Any]:
        with self.connection() as connection:
            participant = connection.execute(
                "SELECT username, created_at FROM participants WHERE id=?", (participant_id,)
            ).fetchone()
            levels = [
                int(row["level_id"])
                for row in connection.execute(
                    "SELECT level_id FROM progress WHERE participant_id=? ORDER BY level_id",
                    (participant_id,),
                )
            ]
            station = connection.execute(
                "SELECT station_name, host, port FROM stations WHERE participant_id=?",
                (participant_id,),
            ).fetchone()
        if not participant:
            raise AuthError("Participante inexistente")
        return {
            "username": participant["username"],
            "createdAt": participant["created_at"],
            "completed": levels,
            "total": self.total_levels,
            "station": self._station_payload(station) if station else None,
        }

    def submit_flag(self, participant_id: int, flag: str) -> dict[str, Any]:
        level_id = self.flags.get(flag.strip())
        if level_id is None:
            raise ValueError("Flag incorrecta")
        with self.connection() as connection:
            connection.execute(
                "INSERT OR IGNORE INTO progress(participant_id, level_id, completed_at) VALUES(?,?,?)",
                (participant_id, level_id, int(time.time())),
            )
        return self.profile(participant_id)

    def leaderboard(self, limit: int = 50) -> list[dict[str, Any]]:
        with self.connection() as connection:
            rows = connection.execute(
                """
                SELECT p.username, COUNT(g.level_id) AS completed,
                       MAX(g.completed_at) AS last_completed, p.created_at
                FROM participants p
                LEFT JOIN progress g ON g.participant_id=p.id
                GROUP BY p.id
                ORDER BY completed DESC,
                         CASE WHEN last_completed IS NULL THEN 1 ELSE 0 END,
                         last_completed ASC, p.created_at ASC
                LIMIT ?
                """,
                (max(1, min(limit, 100)),),
            ).fetchall()
        return [
            {
                "rank": index + 1,
                "username": row["username"],
                "completed": int(row["completed"]),
                "total": self.total_levels,
            }
            for index, row in enumerate(rows)
        ]

    def claim_station(self, participant_id: int) -> dict[str, Any]:
        connection = self.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            station = connection.execute(
                "SELECT station_name, host, port FROM stations WHERE participant_id=?",
                (participant_id,),
            ).fetchone()
            if not station:
                station = connection.execute(
                    """SELECT station_name, host, port FROM stations
                       WHERE active=1 AND participant_id IS NULL ORDER BY id LIMIT 1"""
                ).fetchone()
                if not station:
                    raise PoolExhaustedError("No quedan estaciones disponibles")
                changed = connection.execute(
                    """UPDATE stations SET participant_id=?, claimed_at=?
                       WHERE station_name=? AND participant_id IS NULL""",
                    (participant_id, int(time.time()), station["station_name"]),
                ).rowcount
                if changed != 1:
                    raise RuntimeError("La estación cambió durante la reserva")
            connection.commit()
            return self._station_payload(station)
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def sync_stations(self, host: str, base_port: int, count: int) -> None:
        if not host or not 1 <= count <= 100 or not 1024 <= base_port <= 64000:
            raise ValueError("Pool inválido")
        connection = self.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("UPDATE stations SET active=0")
            for index in range(1, count + 1):
                name = f"estacion-{index:02d}"
                port = base_port + index
                connection.execute(
                    """INSERT INTO stations(station_name, host, port, active)
                       VALUES(?,?,?,1)
                       ON CONFLICT(station_name) DO UPDATE SET
                         host=excluded.host, port=excluded.port, active=1""",
                    (name, host, port),
                )
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def capacity(self) -> dict[str, int]:
        with self.connection() as connection:
            row = connection.execute(
                """SELECT COUNT(*) AS total,
                          SUM(CASE WHEN participant_id IS NOT NULL THEN 1 ELSE 0 END) AS claimed
                   FROM stations WHERE active=1"""
            ).fetchone()
        total = int(row["total"] or 0)
        claimed = int(row["claimed"] or 0)
        return {"total": total, "claimed": claimed, "available": total - claimed}

    def reset_workshop(self) -> None:
        connection = self.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("UPDATE stations SET participant_id=NULL, claimed_at=NULL")
            connection.execute("DELETE FROM progress")
            connection.execute("DELETE FROM participants")
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def release_assignments(self) -> None:
        """Libera el pool sin tocar alias ni progreso comunitario."""
        connection = self.connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("UPDATE stations SET participant_id=NULL, claimed_at=NULL")
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def _station_payload(self, station: sqlite3.Row) -> dict[str, Any]:
        password = derive_password(str(station["station_name"]), self.secret)
        host = str(station["host"])
        port = int(station["port"])
        return {
            "name": station["station_name"],
            "host": host,
            "port": port,
            "user": "operador",
            "password": password,
            "command": f"ssh operador@{host} -p {port}",
        }


class RateLimiter:
    def __init__(self) -> None:
        self.events: dict[str, deque[float]] = defaultdict(deque)
        self.lock = threading.Lock()

    def allow(self, key: str, maximum: int, window: int = 60) -> bool:
        now = time.monotonic()
        with self.lock:
            queue = self.events[key]
            while queue and queue[0] < now - window:
                queue.popleft()
            if len(queue) >= maximum:
                return False
            queue.append(now)
            return True


class ApiHandler(BaseHTTPRequestHandler):
    database: ControlDatabase
    limiter = RateLimiter()
    server_version = "VSandboxControl/1.0"

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(HTTPStatus.NO_CONTENT)
        self._cors_headers()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path.rstrip("/")
        try:
            self._check_rate("read", 120)
            if path == "/api/health":
                self._json(HTTPStatus.OK, {"ok": True, "capacity": self.database.capacity()})
            elif path == "/api/leaderboard":
                self._json(HTTPStatus.OK, {"entries": self.database.leaderboard()})
            elif path == "/api/me":
                self._json(HTTPStatus.OK, {"profile": self.database.profile(self._participant())})
            else:
                self._json(HTTPStatus.NOT_FOUND, {"error": "Ruta inexistente"})
        except Exception as error:
            self._handle_error(error)

    def do_POST(self) -> None:  # noqa: N802
        path = urlparse(self.path).path.rstrip("/")
        try:
            self._check_rate("write", 40)
            body = self._body()
            if path == "/api/session":
                self._check_rate("register", 6)
                self._json(HTTPStatus.CREATED, self.database.register(str(body.get("username", "")), str(body.get("token", ""))))
            elif path == "/api/progress":
                profile = self.database.submit_flag(self._participant(), str(body.get("flag", "")))
                self._json(HTTPStatus.OK, {"profile": profile})
            elif path == "/api/stations/claim":
                self._check_rate("claim", 10)
                supplied_code = str(body.get("code", "")).strip()
                if not CLAIM_CODE or not hmac.compare_digest(supplied_code, CLAIM_CODE):
                    raise AuthError("Código del evento incorrecto")
                station = self.database.claim_station(self._participant())
                self._json(HTTPStatus.OK, {"station": station})
            else:
                self._json(HTTPStatus.NOT_FOUND, {"error": "Ruta inexistente"})
        except Exception as error:
            self._handle_error(error)

    def _participant(self) -> int:
        value = self.headers.get("Authorization", "")
        if not value.startswith("Bearer "):
            raise AuthError("Inicia sesión para continuar")
        return self.database.authenticate(value[7:].strip())

    def _body(self) -> dict[str, Any]:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as error:
            raise ValueError("Longitud inválida") from error
        if length <= 0 or length > 16_384:
            raise ValueError("Cuerpo vacío o demasiado grande")
        try:
            payload = json.loads(self.rfile.read(length))
        except json.JSONDecodeError as error:
            raise ValueError("JSON inválido") from error
        if not isinstance(payload, dict):
            raise ValueError("Se esperaba un objeto JSON")
        return payload

    def _client_ip(self) -> str:
        if TRUST_PROXY:
            forwarded = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
            if forwarded:
                return forwarded
        return self.client_address[0]

    def _check_rate(self, action: str, maximum: int) -> None:
        if not self.limiter.allow(f"{action}:{self._client_ip()}", maximum):
            raise RuntimeError("Demasiadas solicitudes; espera un minuto")

    def _origin_allowed(self) -> bool:
        origin = self.headers.get("Origin")
        return not origin or origin.rstrip("/") in ALLOWED_ORIGINS

    def _cors_headers(self) -> None:
        origin = self.headers.get("Origin")
        if origin and origin.rstrip("/") in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")

    def _json(self, status: HTTPStatus, payload: dict[str, Any]) -> None:
        if not self._origin_allowed():
            status = HTTPStatus.FORBIDDEN
            payload = {"error": "Origen no permitido"}
        data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_response(status)
        self._cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(data)

    def _handle_error(self, error: Exception) -> None:
        if isinstance(error, AuthError):
            status = HTTPStatus.UNAUTHORIZED
        elif isinstance(error, ConflictError):
            status = HTTPStatus.CONFLICT
        elif isinstance(error, PoolExhaustedError):
            status = HTTPStatus.SERVICE_UNAVAILABLE
        elif isinstance(error, ValueError):
            status = HTTPStatus.BAD_REQUEST
        elif str(error).startswith("Demasiadas"):
            status = HTTPStatus.TOO_MANY_REQUESTS
        else:
            status = HTTPStatus.INTERNAL_SERVER_ERROR
            print(f"[control] {type(error).__name__}: {error}", flush=True)
        message = str(error) if status != HTTPStatus.INTERNAL_SERVER_ERROR else "Error interno"
        self._json(status, {"error": message})

    def log_message(self, message: str, *args: Any) -> None:
        print(f"[control] {self.address_string()} {message % args}", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default=os.environ.get("CONTROL_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("CONTROL_PORT", "8787")))
    args = parser.parse_args()
    database = ControlDatabase()
    ApiHandler.database = database
    server = ThreadingHTTPServer((args.host, args.port), ApiHandler)
    print(f"[control] escuchando en http://{args.host}:{args.port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
