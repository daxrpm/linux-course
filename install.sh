#!/usr/bin/env bash
# Bootstrap de un comando: descarga V-Sandbox en el home y abre el laboratorio.
set -euo pipefail

REPO_URL="https://github.com/daxrpm/linux-course.git"
ARCHIVE_URL="https://github.com/daxrpm/linux-course/archive/refs/heads/main.tar.gz"
INSTALL_ROOT="${VSANDBOX_HOME:-${HOME}/.local/share/vsandbox}"
SOURCE_DIR="${INSTALL_ROOT}/linux-course"

fail() { printf '\033[31m[vsandbox] error:\033[0m %s\n' "$*" >&2; exit 1; }
log() { printf '\033[32m[vsandbox]\033[0m %s\n' "$*"; }

[[ "$(uname -s)" == "Linux" ]] || fail "el laboratorio local sólo soporta Linux; usa la terminal web o SSH."
[[ $EUID -ne 0 ]] || fail "no ejecutes este instalador como root ni con sudo."
[[ -t 1 && -r /dev/tty ]] || fail "abre una terminal interactiva para iniciar el reto."
mkdir -p "$INSTALL_ROOT"

if command -v git >/dev/null 2>&1; then
  if [[ -d "${SOURCE_DIR}/.git" ]]; then
    log "actualizando el laboratorio..."
    git -C "$SOURCE_DIR" pull --ff-only --quiet
  else
    log "clonando daxrpm/linux-course..."
    git clone --depth=1 "$REPO_URL" "$SOURCE_DIR"
  fi
else
  command -v tar >/dev/null 2>&1 || fail "necesitas git o tar."
  if [[ -f "${SOURCE_DIR}/.vsandbox-source" ]]; then
    log "usando la copia local existente (instala git para recibir actualizaciones automáticas)."
  else
    [[ ! -e "$SOURCE_DIR" ]] || fail "${SOURCE_DIR} ya existe y no fue creado por V-Sandbox."
    TMP_ARCHIVE="$(mktemp)"
    trap 'rm -f "$TMP_ARCHIVE"' EXIT
    log "descargando el laboratorio..."
    if command -v curl >/dev/null 2>&1; then
      curl -fL --proto '=https' --tlsv1.2 "$ARCHIVE_URL" -o "$TMP_ARCHIVE"
    elif command -v wget >/dev/null 2>&1; then
      wget --https-only -O "$TMP_ARCHIVE" "$ARCHIVE_URL"
    else
      fail "necesitas curl, wget o git para descargar el laboratorio."
    fi
    mkdir -p "$SOURCE_DIR"
    tar -xzf "$TMP_ARCHIVE" --strip-components=1 -C "$SOURCE_DIR"
    touch "${SOURCE_DIR}/.vsandbox-source"
  fi
fi

exec "${SOURCE_DIR}/infra/run-local.sh" </dev/tty
