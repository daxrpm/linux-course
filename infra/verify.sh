#!/usr/bin/env bash
# verify.sh — comprueba que todos los contenedores del workshop están sanos.
# Revisa: contenedor corriendo, sshd escuchando y el puerto respondiendo.
set -uo pipefail

BASE_PORT="${BASE_PORT:-2200}"
N="${1:-${N:-15}}"
ok=0; bad=0

green(){ printf '\033[38;5;42m%s\033[0m' "$*"; }
red(){   printf '\033[38;5;203m%s\033[0m' "$*"; }

printf '%-14s %-8s %-10s %-8s\n' "CONTENEDOR" "ESTADO" "SSHD" "PUERTO"
printf '%.0s─' {1..44}; echo
for ((i=1;i<=N;i++)); do
  name="estacion-$(printf '%02d' "$i")"; port=$(( BASE_PORT + i ))
  run="$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null || echo false)"
  sshd="no"; docker exec "$name" pgrep -x sshd >/dev/null 2>&1 && sshd="si"
  # ¿el puerto acepta conexión y da banner SSH?
  banner="$(timeout 3 bash -c "exec 3<>/dev/tcp/127.0.0.1/${port} && head -c 3 <&3" 2>/dev/null || true)"
  portok="no"; [[ "$banner" == "SSH" ]] && portok="si"
  if [[ "$run" == "true" && "$sshd" == "si" && "$portok" == "si" ]]; then
    printf '%-14s %-8s %-10s %-8s %s\n' "$name" "up" "$sshd" "$port" "$(green OK)"; ((ok++))
  else
    printf '%-14s %-8s %-10s %-8s %s\n' "$name" "$run" "$sshd" "$port" "$(red FALLA)"; ((bad++))
  fi
done
echo
if [[ "$bad" -eq 0 ]]; then green "Todo sano: $ok/$N contenedores listos."; echo
else red "$bad con problemas, $ok OK. Revisa: docker logs estacion-XX"; echo; exit 1; fi
