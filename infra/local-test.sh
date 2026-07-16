#!/usr/bin/env bash
# local-test.sh — construye la imagen del CTF y te mete a jugar en tu propia máquina.
# Uso:  ./infra/local-test.sh [--fresh]
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="vsandbox-ctf:latest"
VOLUME="vsandbox-local-home"

if [[ "${1:-}" == "--fresh" ]]; then
  docker volume rm -f "$VOLUME" >/dev/null 2>&1 || true
elif [[ -n "${1:-}" ]]; then
  echo "uso: $0 [--fresh]" >&2
  exit 1
fi

echo "==> Construyendo imagen (${IMAGE})..."
docker build -f "${REPO_ROOT}/infra/Dockerfile" -t "${IMAGE}" "${REPO_ROOT}"

echo "==> Entrando a la estación (Ctrl-D o 'exit' para salir)..."
docker volume create "$VOLUME" >/dev/null
exec docker run --rm -it \
  --hostname estacion \
  --memory=256m --cpus=.75 --pids-limit=200 \
  --cap-drop=ALL --cap-add=CHOWN --cap-add=SETUID --cap-add=SETGID \
  --cap-add=DAC_OVERRIDE --cap-add=FOWNER --cap-add=AUDIT_WRITE --cap-add=SETPCAP --cap-add=KILL \
  --tmpfs /tmp:rw,nosuid,nodev,size=32m --tmpfs /run:rw,nosuid,nodev,size=16m \
  -v "${VOLUME}:/home/operador" \
  -e MISSION_MODE=local \
  "${IMAGE}"
