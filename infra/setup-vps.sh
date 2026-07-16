#!/usr/bin/env bash
# setup-vps.sh — deja un VPS Hetzner (Debian/Ubuntu plano) listo para el workshop.
#   - Instala Docker, ufw y fail2ban (si faltan)
#   - Construye la imagen del CTF
#   - Crea N contenedores aislados, uno por asistente, cada uno con su puerto SSH
#   - Genera la hoja de credenciales para repartir
#
# Es IDEMPOTENTE: puedes correrlo las veces que quieras. Reusa las contraseñas
# ya generadas (workshop-creds.txt) para no cambiarlas entre corridas.
#
# Uso:   sudo ./infra/setup-vps.sh [N_ASISTENTES] [--recreate|--reset-stations|--fresh]
#        sudo N=15 BASE_PORT=2200 ./infra/setup-vps.sh
set -euo pipefail

# ── configuración ───────────────────────────────────────────────────────────
N="${N:-15}"                             # número de asistentes
RECREATE=0
FRESH=0
WIPE_STATIONS=0
for arg in "$@"; do
  case "$arg" in
    --recreate) RECREATE=1 ;;
    --reset-stations) RECREATE=1; WIPE_STATIONS=1 ;;
    --fresh) RECREATE=1; WIPE_STATIONS=1; FRESH=1 ;;
    ''|*[!0-9]*) printf 'argumento desconocido: %s\n' "$arg" >&2; exit 1 ;;
    *) N="$arg" ;;
  esac
done
BASE_PORT="${BASE_PORT:-2200}"           # el asistente i usa el puerto BASE_PORT+i
IMAGE="vsandbox-ctf:latest"
MEM_LIMIT="${MEM_LIMIT:-192m}"
MEM_RESERVATION="${MEM_RESERVATION:-64m}"
PIDS_LIMIT="${PIDS_LIMIT:-200}"
CPU_LIMIT="${CPU_LIMIT:-0.35}"
DOMAIN="${DOMAIN:-linux.daxrpm.dev}"
EXPECTED_IP="${EXPECTED_IP:-116.203.68.65}"
PUBLIC_HOST="${PUBLIC_HOST:-116.203.68.65}"
# Hostname que verán los participantes en el comando SSH. Puede ser distinto
# de PUBLIC_HOST, que se conserva para validaciones/operación del VPS.
SSH_HOST="${SSH_HOST:-$DOMAIN}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CREDS_FILE="${REPO_ROOT}/workshop-creds.txt"
ENV_FILE="${REPO_ROOT}/.workshop-creds.env"   # máquina-legible, para reusar passwords
WORKSHOP_CONFIG="/etc/vsandbox-workshop.env"

log()  { printf '\033[38;5;39m[setup]\033[0m %s\n' "$*"; }
warn() { printf '\033[38;5;214m[setup]\033[0m %s\n' "$*"; }
die()  { printf '\033[38;5;203m[setup] error:\033[0m %s\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "corre con sudo:  sudo ./infra/setup-vps.sh ${N}"
[[ "$N" =~ ^[0-9]+$ && "$N" -ge 1 && "$N" -le 100 ]] || die "N inválido: $N (usa 1..100)"
[[ "$DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || die "dominio inválido: $DOMAIN"
[[ "$PUBLIC_HOST" =~ ^[A-Za-z0-9.:-]+$ ]] || die "host público inválido: $PUBLIC_HOST"
[[ "$SSH_HOST" =~ ^[A-Za-z0-9.:-]+$ ]] || die "host SSH inválido: $SSH_HOST"

# ── 1. dependencias del host (idempotente) ──────────────────────────────────
install_deps() {
  local need=()
  command -v docker  >/dev/null 2>&1 || need+=(docker.io)
  command -v ufw     >/dev/null 2>&1 || need+=(ufw)
  command -v fail2ban-server >/dev/null 2>&1 || need+=(fail2ban)
  command -v openssl >/dev/null 2>&1 || need+=(openssl)
  command -v python3 >/dev/null 2>&1 || need+=(python3)
  if [[ ${#need[@]} -gt 0 ]]; then
    log "instalando: ${need[*]}"
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq "${need[@]}"
  else
    log "dependencias ya presentes."
  fi
  systemctl enable --now docker    >/dev/null 2>&1 || true
  systemctl enable --now fail2ban  >/dev/null 2>&1 || true
}

# ── 2. firewall (idempotente) ───────────────────────────────────────────────
configure_firewall() {
  log "configurando firewall (ufw)..."
  ufw default deny incoming  >/dev/null
  ufw default allow outgoing >/dev/null
  ufw allow OpenSSH          >/dev/null 2>&1 || ufw allow 22/tcp >/dev/null
  ufw allow 80/tcp           >/dev/null
  ufw allow 443/tcp          >/dev/null
  local first=$(( BASE_PORT + 1 ))
  local last=$(( BASE_PORT + N ))
  ufw allow "${first}:${last}/tcp" >/dev/null
  ufw --force enable >/dev/null
  log "firewall activo: 22, 80, 443 + ${first}-${last} (asistentes)."
}

# ── 3. imagen del CTF ───────────────────────────────────────────────────────
build_image() {
  log "construyendo imagen ${IMAGE}..."
  docker build -f "${REPO_ROOT}/infra/Dockerfile" -t "${IMAGE}" "${REPO_ROOT}"
}

deploy_web() {
  log "construyendo web y proxy HTTPS..."
  docker build -f "${REPO_ROOT}/infra/web.Dockerfile" -t vsandbox-web:latest "${REPO_ROOT}"
  docker volume create vsandbox-caddy-data >/dev/null
  docker volume create vsandbox-caddy-config >/dev/null
  docker rm -f vsandbox-web >/dev/null 2>&1 || true
  docker run -d --name vsandbox-web --restart unless-stopped --network host \
    --read-only --tmpfs /tmp:rw,nosuid,nodev,size=16m \
    --cap-drop=ALL --cap-add=NET_BIND_SERVICE --security-opt=no-new-privileges \
    -e DOMAIN="$DOMAIN" \
    -v vsandbox-caddy-data:/data -v vsandbox-caddy-config:/config \
    vsandbox-web:latest >/dev/null
}

check_dns() {
  local resolved
  resolved="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR==1 {print $1}')"
  if [[ "$resolved" == "$EXPECTED_IP" ]]; then
    log "DNS correcto: ${DOMAIN} -> ${resolved}"
  else
    warn "DNS actual: ${DOMAIN} -> ${resolved:-sin respuesta}; esperado: ${EXPECTED_IP}."
    warn "Caddy emitirá HTTPS automáticamente cuando el registro A apunte al servidor."
  fi
}

# ── passwords estables entre corridas ───────────────────────────────────────
declare -A PW
load_passwords() {
  [[ -f "$ENV_FILE" ]] || return 0
  while IFS='=' read -r k v; do [[ -n "$k" ]] && PW["$k"]="$v"; done < "$ENV_FILE"
}
save_passwords() { : > "$ENV_FILE"; for k in "${!PW[@]}"; do echo "$k=${PW[$k]}" >> "$ENV_FILE"; done; chmod 600 "$ENV_FILE"; }
gen_pw() {
  local name="$1"
  if [[ -n "${CONTROL_ALLOCATION_SECRET:-}" ]]; then
    printf '%s' "$name" | openssl dgst -sha256 -hmac "$CONTROL_ALLOCATION_SECRET" -hex | awk '{print substr($NF,1,14)}'
  else
    openssl rand -base64 9 | tr -d '/+=' | cut -c1-10
  fi
}

load_control_secret() {
  if [[ -f /etc/vsandbox-control.env ]]; then
    # root:root 0600; generado por deploy-control-plane.sh.
    # shellcheck disable=SC1091
    source /etc/vsandbox-control.env
  fi
}

# ── 4. contenedores por asistente (idempotente) ─────────────────────────────
create_containers() {
  load_passwords
  load_control_secret
  local i name port pw
  for ((i=1;i<=N;i++)); do
    name="estacion-$(printf '%02d' "$i")"
    port=$(( BASE_PORT + i ))
    if [[ -n "${CONTROL_ALLOCATION_SECRET:-}" ]]; then pw="$(gen_pw "$name")"; else pw="${PW[$name]:-$(gen_pw "$name")}"; fi
    PW["$name"]="$pw"
    if docker container inspect "$name" >/dev/null 2>&1 && [[ "$RECREATE" -eq 0 ]]; then
      docker start "$name" >/dev/null 2>&1 || true
      docker exec -i "$name" chpasswd <<< "operador:${pw}"
      printf '  %s  puerto %s  (reutilizado; progreso intacto)\n' "$name" "$port"
      continue
    fi
    docker rm -f "$name" >/dev/null 2>&1 || true
    if [[ "$WIPE_STATIONS" -eq 1 ]]; then docker volume rm -f "${name}-home" >/dev/null 2>&1 || true; fi
    docker volume create "${name}-home" >/dev/null
    docker run -d --name "$name" --hostname "$name" \
      --restart unless-stopped \
      -p "${port}:22" \
      --memory="$MEM_LIMIT" --memory-reservation="$MEM_RESERVATION" --cpus="$CPU_LIMIT" --pids-limit="$PIDS_LIMIT" \
      --tmpfs /tmp:rw,nosuid,nodev,size=32m --tmpfs /run:rw,nosuid,nodev,size=16m \
      -v "${name}-home:/home/operador" \
      --cap-drop=ALL --cap-add=CHOWN --cap-add=SETUID --cap-add=SETGID \
      --cap-add=DAC_OVERRIDE --cap-add=FOWNER --cap-add=AUDIT_WRITE --cap-add=SETPCAP \
      --cap-add=SYS_CHROOT --cap-add=KILL \
      -e MISSION_MODE=vps -e OPERATOR_PASSWORD="$pw" \
      "$IMAGE" >/dev/null
    printf '  %s  puerto %s\n' "$name" "$port"
  done
  save_passwords
}

write_workshop_config() {
  cat > "$WORKSHOP_CONFIG" <<EOF
WORKSHOP_REPO_ROOT=${REPO_ROOT}
WORKSHOP_COUNT=${N}
WORKSHOP_BASE_PORT=${BASE_PORT}
WORKSHOP_DOMAIN=${DOMAIN}
WORKSHOP_PUBLIC_HOST=${SSH_HOST}
EOF
  chmod 600 "$WORKSHOP_CONFIG"
  install -m 0755 "${REPO_ROOT}/infra/workshopctl" /usr/local/sbin/vsandbox-workshop
}

# ── 5. hoja de credenciales ─────────────────────────────────────────────────
write_creds() {
  local ip; ip="$(curl -fsS --max-time 5 https://ipv4.icanhazip.com 2>/dev/null || hostname -I | awk '{print $1}')"
  {
    echo "==================================================================="
    echo "  WORKSHOP LINUX · V-SANDBOX  —  credenciales de acceso"
    echo "  Servidor: ${ip}     Asistentes: ${N}"
    echo "  Web: ${CONTROL_ORIGIN:-${CONTROL_ALLOWED_ORIGINS%%,*}}"
    echo "  SSH: ${SSH_HOST}"
    echo "  Código para reclamar: ${CONTROL_CLAIM_CODE:-consulta /etc/vsandbox-control.env}"
    echo "==================================================================="
    echo
    echo "  Comparte la URL y el código de arriba. Cada participante recibe su"
    echo "  estación automáticamente desde la web. Lo siguiente es recuperación admin:"
    echo
    local i name port pw
    for ((i=1;i<=N;i++)); do
      name="estacion-$(printf '%02d' "$i")"; port=$(( BASE_PORT + i )); pw="${PW[$name]}"
      printf '  #%02d   ssh operador@%s -p %s     contraseña: %s\n' "$i" "$ip" "$port" "$pw"
    done
    echo
    echo "  (Al entrar, escribe:  mission  para empezar la misión.)"
  } > "$CREDS_FILE"
  chmod 600 "$CREDS_FILE"
  log "credenciales escritas en: ${CREDS_FILE}"
}

# ── main ────────────────────────────────────────────────────────────────────
log "preparando VPS para ${N} asistentes (puertos $((BASE_PORT+1))-$((BASE_PORT+N)))..."
install_deps
configure_firewall
check_dns
build_image
log "instalando control plane y sincronizando pool..."
CONTROL_ARGS=(--host "$SSH_HOST" --count "$N" --base-port "$BASE_PORT" --origin "${CONTROL_ORIGIN:-https://${DOMAIN}}")
if [[ "$FRESH" -eq 1 ]]; then CONTROL_ARGS+=(--rotate-claim-code); fi
"${REPO_ROOT}/infra/deploy-control-plane.sh" "${CONTROL_ARGS[@]}"
if [[ "$WIPE_STATIONS" -eq 1 ]]; then
  systemctl stop vsandbox-control
  set -a
  # shellcheck disable=SC1091
  source /etc/vsandbox-control.env
  set +a
  if [[ "$FRESH" -eq 1 ]]; then
    runuser -u vsandbox-control -- python3 /opt/vsandbox-control/admin.py reset-workshop
  else
    runuser -u vsandbox-control -- python3 /opt/vsandbox-control/admin.py release-assignments
  fi
fi
log "creando contenedores..."
create_containers
write_creds
deploy_web
systemctl start vsandbox-control
write_workshop_config
echo
log "LISTO: https://${DOMAIN}"
log "Código del evento: $(source /etc/vsandbox-control.env; printf '%s' "$CONTROL_CLAIM_CODE")"
log "Operación diaria: sudo vsandbox-workshop status"
log "Verifica estaciones: ./infra/verify.sh ${N}"
