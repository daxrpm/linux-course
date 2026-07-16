#!/usr/bin/env bash
# teardown.sh — destruye todos los contenedores del workshop y deja limpio.
#   ./infra/teardown.sh            -> borra contenedores estacion-*
#   ./infra/teardown.sh --all      -> además borra imagen, credenciales y volúmenes
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
log(){ printf '\033[38;5;39m[teardown]\033[0m %s\n' "$*"; }

mapfile -t names < <(docker ps -a --format '{{.Names}}' | grep -E '^estacion-[0-9]+$' || true)
if [[ ${#names[@]} -eq 0 ]]; then
  log "no hay contenedores estacion-* que borrar."
else
  log "borrando ${#names[@]} contenedores..."
  docker rm -f "${names[@]}" >/dev/null
  log "contenedores eliminados."
fi

if [[ "${1:-}" == "--all" ]]; then
  mapfile -t volumes < <(docker volume ls --format '{{.Name}}' | grep -E '^(estacion-[0-9]+-home|vsandbox-local-home)$' || true)
  if [[ ${#volumes[@]} -gt 0 ]]; then
    docker volume rm -f "${volumes[@]}" >/dev/null 2>&1 || true
    log "volúmenes de progreso eliminados."
  fi
  docker rmi -f vsandbox-ctf:latest >/dev/null 2>&1 && log "imagen borrada." || true
  rm -f "${REPO_ROOT}/workshop-creds.txt" "${REPO_ROOT}/.workshop-creds.env"
  log "credenciales eliminadas."
fi
log "listo. (El firewall/ufw se deja intacto; ajústalo aparte si quieres.)"
