#!/usr/bin/env bash
# local-test.sh — construye la imagen del CTF y te mete a jugar en tu propia máquina.
# Uso:  ./infra/local-test.sh
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="vsandbox-ctf:latest"

echo "==> Construyendo imagen (${IMAGE})..."
docker build -f "${REPO_ROOT}/infra/Dockerfile" -t "${IMAGE}" "${REPO_ROOT}"

echo "==> Entrando a la estación (Ctrl-D o 'exit' para salir)..."
exec docker run --rm -it \
  --hostname estacion \
  --memory=256m --pids-limit=200 \
  -e MISSION_MODE=local \
  "${IMAGE}"
