#!/usr/bin/env bash
# Entrada compatible con uDocker/PRoot: no usa su ni necesita privilegios reales.
set -u
export HOME=/home/operador USER=operador LOGNAME=operador SHELL=/bin/bash
export PATH=/opt/udocker-bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
BEACON_PORT="$(jq -r '.threat.beaconPort' /opt/mission/station.json)"
if [[ -x /opt/estacion/bin/minero-x ]] && ! pgrep -x minero-x >/dev/null 2>&1; then
  nohup /opt/estacion/bin/minero-x >/dev/null 2>&1 &
fi
if command -v ncat >/dev/null 2>&1 && ! ss -ltn 2>/dev/null | grep -q ":${BEACON_PORT} "; then
  nohup ncat -lk 127.0.0.1 "$BEACON_PORT" --sh-exec 'cat /opt/estacion/comms/.beacon-http' >/dev/null 2>&1 &
fi
cd /home/operador || exit 1
exec /bin/bash --noprofile --rcfile /opt/udocker-bashrc -i
