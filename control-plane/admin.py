#!/usr/bin/env python3
"""Administración local del pool. No expone endpoints administrativos."""
from __future__ import annotations

import argparse

from server import ControlDatabase


def main() -> None:
    parser = argparse.ArgumentParser(description="Administra V-Sandbox Control")
    subcommands = parser.add_subparsers(dest="command", required=True)
    sync = subcommands.add_parser("sync-stations")
    sync.add_argument("--host", required=True)
    sync.add_argument("--base-port", type=int, default=2200)
    sync.add_argument("--count", type=int, required=True)
    subcommands.add_parser("capacity")
    subcommands.add_parser("release-assignments")
    subcommands.add_parser("reset-workshop")
    args = parser.parse_args()

    database = ControlDatabase()
    if args.command == "sync-stations":
        database.sync_stations(args.host, args.base_port, args.count)
        print(database.capacity())
    elif args.command == "capacity":
        print(database.capacity())
    elif args.command == "release-assignments":
        database.release_assignments()
        print("asignaciones liberadas")
    elif args.command == "reset-workshop":
        database.reset_workshop()
        print("workshop reiniciado")


if __name__ == "__main__":
    main()
