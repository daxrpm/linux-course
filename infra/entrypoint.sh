#!/usr/bin/env bash
# entrypoint.sh — decide cómo arranca el contenedor.
#   MISSION_MODE=local (default) -> te mete directo a la terminal como operador
#   MISSION_MODE=vps             -> levanta sshd para que se conecten por SSH
set -euo pipefail

USER_NAME="${MISSION_USER:-operador}"

# ── Acto II: implantes del intruso que el operador debe cazar ────────────────
#   - minero-x: proceso a segundo plano (nivel 7). Al matarlo deja su rastro.
#   - baliza:   servicio en 127.0.0.1:4444 con el beacon (nivel 8).
start_implants() {
  if [[ -x /opt/estacion/bin/minero-x ]]; then
    su - "$USER_NAME" -c 'nohup /opt/estacion/bin/minero-x >/dev/null 2>&1 &' || true
  fi
  if command -v ncat >/dev/null 2>&1 && [[ -f /opt/estacion/comms/.beacon-http ]]; then
    su - "$USER_NAME" -c 'nohup ncat -lk 127.0.0.1 4444 --sh-exec "cat /opt/estacion/comms/.beacon-http" >/dev/null 2>&1 &' || true
  fi
}

start_implants

if [[ "${MISSION_MODE:-local}" == "vps" ]]; then
  # contraseña del operador (para SSH). Se puede fijar con OPERATOR_PASSWORD.
  if [[ -n "${OPERATOR_PASSWORD:-}" ]]; then
    echo "${USER_NAME}:${OPERATOR_PASSWORD}" | chpasswd
  fi
  mkdir -p /run/sshd
  echo "[entrypoint] modo VPS: sshd escuchando en el puerto 22"
  exec /usr/sbin/sshd -D -e
else
  echo "[entrypoint] modo local: abriendo terminal como '${USER_NAME}'"
  exec su - "${USER_NAME}"
fi
