#!/usr/bin/env bash
# Ejecuta la imagen publicada sin modificar el sistema ni pedir sudo.
set -euo pipefail

IMAGE="${VSANDBOX_IMAGE:-ghcr.io/daxrpm/linux-course:latest}"
DATA_DIR="${VSANDBOX_HOME:-${HOME}/.local/share/vsandbox}"
UDOCKER_VERSION="1.3.17"
UDOCKER_SHA256="f97ec97679133b5ada780025e6e263607cb4ec3401786f1db135e46153c90bd1"

fail() { printf '\033[31m[vsandbox] error:\033[0m %s\n' "$*" >&2; exit 1; }
log() { printf '\033[32m[vsandbox]\033[0m %s\n' "$*"; }
[[ $EUID -ne 0 ]] || fail "ejecuta el reto como usuario normal, nunca con sudo."
[[ -t 0 && -t 1 ]] || fail "se necesita una terminal interactiva."

run_oci() {
  local runtime="$1"
  log "usando ${runtime}; descargando la imagen oficial si hace falta..."
  "$runtime" pull "$IMAGE"
  exec "$runtime" run --rm -it \
    --hostname estacion \
    --memory=256m --cpus=.75 --pids-limit=200 \
    --cap-drop=ALL --cap-add=CHOWN --cap-add=SETUID --cap-add=SETGID \
    --cap-add=DAC_OVERRIDE --cap-add=FOWNER --cap-add=AUDIT_WRITE --cap-add=SETPCAP --cap-add=KILL \
    --tmpfs /tmp:rw,nosuid,nodev,size=32m --tmpfs /run:rw,nosuid,nodev,size=16m \
    -v vsandbox-local-home:/home/operador \
    -e MISSION_MODE=local "$IMAGE"
}

if command -v podman >/dev/null 2>&1 && podman info >/dev/null 2>&1; then
  run_oci podman
fi
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  run_oci docker
fi

# Fallback sin privilegios. uDocker no monta el home y sólo ejecuta esta imagen
# confiable; su aislamiento es menor al de Podman/Docker.
command -v python3 >/dev/null 2>&1 || fail "sin Podman/Docker se necesita Python 3 para el runtime rootless. Usa SSH o la terminal web."
command -v tar >/dev/null 2>&1 || fail "sin Podman/Docker se necesita tar."
mkdir -p "${DATA_DIR}/tools" "${DATA_DIR}/udocker-data"
UDOCKER_ROOT="${DATA_DIR}/tools/udocker-${UDOCKER_VERSION}"
UDOCKER="${UDOCKER_ROOT}/udocker/udocker"
export UDOCKER_DIR="${DATA_DIR}/udocker-data"
export UDOCKER_LOGLEVEL=2

if [[ ! -x "$UDOCKER" ]]; then
  archive="$(mktemp)"
  trap 'rm -f "$archive"' EXIT
  url="https://github.com/indigo-dc/udocker/releases/download/${UDOCKER_VERSION}/udocker-${UDOCKER_VERSION}.tar.gz"
  log "instalando runtime rootless en ${DATA_DIR} (sin sudo)..."
  if command -v curl >/dev/null 2>&1; then
    curl -fL --proto '=https' --tlsv1.2 "$url" -o "$archive"
  elif command -v wget >/dev/null 2>&1; then
    wget --https-only -O "$archive" "$url"
  else
    fail "se necesita curl o wget para instalar el runtime rootless."
  fi
  actual_sha="$(python3 -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$archive")"
  [[ "$actual_sha" == "$UDOCKER_SHA256" ]] || fail "la firma SHA-256 del runtime no coincide; instalación cancelada."
  tar -xzf "$archive" -C "${DATA_DIR}/tools"
  "$UDOCKER" install
fi

log "usando uDocker sin privilegios; descargando la imagen oficial..."
"$UDOCKER" pull "$IMAGE"
if ! "$UDOCKER" inspect vsandbox-local >/dev/null 2>&1; then
  "$UDOCKER" create --name=vsandbox-local "$IMAGE"
fi
exec "$UDOCKER" run --user=root --entrypoint=/usr/local/bin/udocker-entrypoint.sh vsandbox-local
