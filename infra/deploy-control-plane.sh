#!/usr/bin/env bash
# Instala/actualiza el control plane local y sincroniza el pool de estaciones.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PUBLIC_HOST="${PUBLIC_HOST:-}"
COUNT="${N:-15}"
BASE_PORT="${BASE_PORT:-2200}"
WEB_ORIGIN="${CONTROL_ORIGIN:-http://localhost:5173,http://127.0.0.1:5173}"
ROTATE_CLAIM_CODE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --host) PUBLIC_HOST="${2:-}"; shift 2 ;;
    --count) COUNT="${2:-}"; shift 2 ;;
    --base-port) BASE_PORT="${2:-}"; shift 2 ;;
    --origin) WEB_ORIGIN="${2:-}"; shift 2 ;;
    --rotate-claim-code) ROTATE_CLAIM_CODE=1; shift ;;
    *) printf 'argumento desconocido: %s\n' "$1" >&2; exit 1 ;;
  esac
done

[[ $EUID -eq 0 ]] || { echo "usa sudo: sudo ./infra/deploy-control-plane.sh ..." >&2; exit 1; }
[[ "$COUNT" =~ ^[0-9]+$ && "$COUNT" -ge 1 && "$COUNT" -le 100 ]] || { echo "count inválido" >&2; exit 1; }
[[ "$BASE_PORT" =~ ^[0-9]+$ && "$BASE_PORT" -ge 1024 && "$BASE_PORT" -le 64000 ]] || { echo "base-port inválido" >&2; exit 1; }
[[ "$PUBLIC_HOST" =~ ^[A-Za-z0-9._:-]+$ ]] || { echo "host público inválido" >&2; exit 1; }
[[ "$WEB_ORIGIN" != *$'\n'* && "$WEB_ORIGIN" != *' '* ]] || { echo "origin inválido" >&2; exit 1; }
command -v python3 >/dev/null 2>&1 || { apt-get update -qq; apt-get install -y -qq python3; }

id vsandbox-control >/dev/null 2>&1 || useradd --system --home /var/lib/vsandbox-control --shell /usr/sbin/nologin vsandbox-control
install -d -m 0755 /opt/vsandbox-control
install -d -o vsandbox-control -g vsandbox-control -m 0700 /var/lib/vsandbox-control
install -m 0755 "${REPO_ROOT}/control-plane/server.py" /opt/vsandbox-control/server.py
install -m 0755 "${REPO_ROOT}/control-plane/admin.py" /opt/vsandbox-control/admin.py
install -m 0644 "${REPO_ROOT}/levels/levels.json" /opt/vsandbox-control/levels.json
install -m 0644 "${REPO_ROOT}/control-plane/vsandbox-control.service" /etc/systemd/system/vsandbox-control.service

ENV_FILE=/etc/vsandbox-control.env
if [[ -f "$ENV_FILE" ]]; then
  # Archivo root:root 0600 creado por este script.
  # shellcheck disable=SC1091
  source "$ENV_FILE"
else
  CONTROL_ALLOCATION_SECRET="$(openssl rand -hex 32)"
fi
CONTROL_ALLOCATION_SECRET="${CONTROL_ALLOCATION_SECRET:?no se pudo crear el secreto}"
if [[ "$ROTATE_CLAIM_CODE" -eq 1 || -z "${CONTROL_CLAIM_CODE:-}" ]]; then
  CONTROL_CLAIM_CODE="$(openssl rand -hex 4)"
fi
cat > "$ENV_FILE" <<EOF
CONTROL_DB=/var/lib/vsandbox-control/control.db
CONTROL_LEVELS=/opt/vsandbox-control/levels.json
CONTROL_ALLOCATION_SECRET=${CONTROL_ALLOCATION_SECRET}
CONTROL_CLAIM_CODE=${CONTROL_CLAIM_CODE}
CONTROL_ALLOWED_ORIGINS=${WEB_ORIGIN}
CONTROL_HOST=127.0.0.1
CONTROL_PORT=8787
CONTROL_TRUST_PROXY=1
EOF
chmod 600 "$ENV_FILE"

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a
runuser -u vsandbox-control -- python3 /opt/vsandbox-control/admin.py sync-stations \
  --host "$PUBLIC_HOST" --base-port "$BASE_PORT" --count "$COUNT"

systemctl daemon-reload
systemctl enable --now vsandbox-control >/dev/null
systemctl restart vsandbox-control

cat <<EOF
[control] activo en 127.0.0.1:8787; pool: ${COUNT} estaciones.
[control] código del evento: ${CONTROL_CLAIM_CODE}
[control] publica SIEMPRE detrás de HTTPS. Ejemplo Caddy:

  handle /api/* {
    reverse_proxy 127.0.0.1:8787
  }

EOF
