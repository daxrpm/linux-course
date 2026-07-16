#!/usr/bin/env python3
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from server import ConflictError, ControlDatabase, PoolExhaustedError, derive_password


ROOT = Path(__file__).resolve().parents[1]
SECRET = "test-secret-that-is-longer-than-thirty-two-characters"


class ControlDatabaseTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.database = ControlDatabase(
            Path(self.tmp.name) / "control.db", ROOT / "levels" / "levels.json", SECRET
        )

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_username_is_unique_case_insensitive(self) -> None:
        self.database.register("Tux_01")
        with self.assertRaises(ConflictError):
            self.database.register("tux_01")

    def test_registration_retry_is_idempotent(self) -> None:
        token = "client-generated-token-that-is-long-enough-123456"
        first = self.database.register("retry_user", token)
        second = self.database.register("RETRY_USER", token)
        self.assertEqual(first["token"], second["token"])
        self.assertEqual(first["profile"]["username"], second["profile"]["username"])

    def test_flags_feed_leaderboard(self) -> None:
        session = self.database.register("operador")
        participant = self.database.authenticate(session["token"])
        levels = json.loads((ROOT / "levels" / "levels.json").read_text())["levels"]
        self.database.submit_flag(participant, levels[0]["flag"])
        self.database.submit_flag(participant, levels[0]["flag"])
        self.assertEqual(self.database.leaderboard()[0]["completed"], 1)

    def test_concurrent_claims_are_unique_and_sticky(self) -> None:
        self.database.sync_stations("lab.example", 2200, 8)
        participants = []
        for index in range(20):
            session = self.database.register(f"user_{index:02d}")
            participants.append(self.database.authenticate(session["token"]))

        def claim(participant: int):
            try:
                return self.database.claim_station(participant)
            except PoolExhaustedError:
                return None

        with ThreadPoolExecutor(max_workers=20) as pool:
            results = list(pool.map(claim, participants))
        assigned = [result for result in results if result]
        self.assertEqual(len(assigned), 8)
        self.assertEqual(len({result["port"] for result in assigned}), 8)
        self.assertEqual(self.database.claim_station(participants[0]), assigned[0])

    def test_password_is_deterministic(self) -> None:
        self.assertEqual(derive_password("estacion-01", SECRET), derive_password("estacion-01", SECRET))

    def test_workshop_reset_releases_aliases_and_stations(self) -> None:
        self.database.sync_stations("lab.example", 2200, 1)
        session = self.database.register("reset_user")
        participant = self.database.authenticate(session["token"])
        self.database.claim_station(participant)
        self.database.reset_workshop()
        self.assertEqual(self.database.capacity()["available"], 1)
        self.database.register("reset_user")

    def test_release_assignments_keeps_users_and_progress(self) -> None:
        self.database.sync_stations("lab.example", 2200, 1)
        session = self.database.register("persistent_user")
        participant = self.database.authenticate(session["token"])
        levels = json.loads((ROOT / "levels" / "levels.json").read_text())["levels"]
        self.database.submit_flag(participant, levels[0]["flag"])
        self.database.claim_station(participant)
        self.database.release_assignments()
        self.assertEqual(self.database.capacity()["available"], 1)
        self.assertEqual(self.database.profile(participant)["completed"], [0])
        self.assertIsNone(self.database.profile(participant)["station"])


if __name__ == "__main__":
    unittest.main()
