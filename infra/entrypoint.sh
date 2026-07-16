#!/usr/bin/env bash
# entrypoint.sh — decide cómo arranca el contenedor.
#   MISSION_MODE=local (default) -> te mete directo a la terminal como operador
#   MISSION_MODE=vps             -> levanta sshd para que se conecten por SSH
set -euo pipefail

USER_NAME="${MISSION_USER:-operador}"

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
