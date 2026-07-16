#!/usr/bin/env bash
# plant.sh — construye el "mundo" del CTF dentro de la imagen.
# Se ejecuta como root en build. Toma las flags desde levels.json (fuente única).
set -euo pipefail

LEVELS_FILE="${1:-/opt/mission/levels.json}"
WORLD_FILE="${2:-/opt/mission/station.json}"
USER_NAME="${MISSION_USER:-operador}"
HOME_DIR="/home/${USER_NAME}"

flag() { jq -r --argjson i "$1" '.levels[$i].flag' "$LEVELS_FILE"; }
F0=$(flag 0); F1=$(flag 1); F2=$(flag 2); F3=$(flag 3); F5=$(flag 5); F6=$(flag 6)
F7=$(flag 7); F8=$(flag 8); F9=$(flag 9); F10=$(flag 10); F11=$(flag 11); F12=$(flag 12)
ATTACKER_IP=$(jq -r '.threat.attackerIp' "$WORLD_FILE")
BEACON_PORT=$(jq -r '.threat.beaconPort' "$WORLD_FILE")
SYSTEM_LOG_LINES=$(jq -r '.fixtures.systemLogLines' "$WORLD_FILE")
ACCESS_NOISE_LINES=$(jq -r '.fixtures.accessNoiseLines' "$WORLD_FILE")
ACCESS_ATTACK_LINES=$(jq -r '.fixtures.accessAttackLines' "$WORLD_FILE")

echo "[plant] construyendo la estación para el usuario '${USER_NAME}'..."

# ── Nivel 0: archivo de bienvenida oculto en el home ────────────────────────
cat > "${HOME_DIR}/.bienvenida" <<EOF
================================================================
  ESTACIÓN V-SANDBOX · registro de acceso del operador
================================================================
Bienvenido, operador. Si estás leyendo esto es que aprendiste a
listar archivos ocultos (ls -a) y a leerlos (cat). Buen comienzo.

Tu primer código de acceso:

    ${F0}

Envíalo con:  mission submit ${F0}
================================================================
EOF

# ── Nivel 1: bitácora con entradas numeradas ────────────────────────────────
mkdir -p /opt/estacion/bitacora
cat > /opt/estacion/bitacora/entrada-001.txt <<'EOF'
[BITÁCORA 001] Rutina de arranque completada. Sin novedades.
EOF
cat > /opt/estacion/bitacora/entrada-017.txt <<'EOF'
[BITÁCORA 017] Consumo de energía nominal. Turbinas estables.
EOF
cat > /opt/estacion/bitacora/entrada-042.txt <<EOF
[BITÁCORA 042] ANOMALÍA detectada en el módulo de acceso.
Se aisló el sector. Código de reconocimiento para el operador:

    ${F1}
EOF
cat > /opt/estacion/bitacora/entrada-088.txt <<'EOF'
[BITÁCORA 088] Café de la sala de control: agotado. Prioridad baja.
EOF

# ── Nivel 2: log gigante; la flag va al final ───────────────────────────────
mkdir -p /opt/estacion/logs
{
  for i in $(seq 1 "$SYSTEM_LOG_LINES"); do
    printf '2026-07-16T06:%02d:%02d sistema INFO ciclo %d ok\n' \
      $(( (i/60)%60 )) $(( i%60 )) "$i"
  done
  echo "2026-07-16T06:59:58 sistema WARN última anomalía registrada; sector estabilizado"
  echo "2026-07-16T06:59:59 sistema NOTE código de recuperación del registro: ${F2}"
} > /opt/estacion/logs/sistema.log

# ── Nivel 3: credencial filtrada, escondida entre muchas carpetas ───────────
mkdir -p /opt/estacion/deposito/sector-7/gabinete-c/caja-14
for d in sector-1 sector-3 sector-7/gabinete-a sector-7/gabinete-c/caja-02; do
  mkdir -p "/opt/estacion/deposito/${d}"
  echo "inventario rutinario, nada relevante" > "/opt/estacion/deposito/${d}/notas.txt"
done
cat > /opt/estacion/deposito/sector-7/gabinete-c/caja-14/olvidado.txt <<EOF
Nota para mí mismo (NO dejar esto aquí):
CLAVE_MAESTRA=${F3}
EOF

# ── Nivel 4: log de accesos; 10.13.37.66 es el que más insiste ──────────────
{
  ips_ruido=(192.168.0.5 172.16.4.9 10.0.0.23 45.61.7.2 190.22.8.14 8.8.4.4 "$ATTACKER_IP")
  # ruido variado
  for i in $(seq 1 "$ACCESS_NOISE_LINES"); do
    ip=${ips_ruido[$((RANDOM % ${#ips_ruido[@]}))]}
    if (( RANDOM % 4 == 0 )); then est="EXITO"; else est="FALLO"; fi
    printf '2026-07-16T05:%02d:%02d sshd %s login usuario=admin desde %s\n' \
      $((RANDOM%60)) $((RANDOM%60)) "$est" "$ip"
  done
  # el atacante insiste: muchos FALLO extra desde la misma IP
  for i in $(seq 1 "$ACCESS_ATTACK_LINES"); do
    printf '2026-07-16T05:%02d:%02d sshd FALLO login usuario=root desde %s\n' \
      $((RANDOM%60)) $((RANDOM%60)) "$ATTACKER_IP"
  done
} | shuf > /opt/estacion/logs/acceso.log

# ── Nivel 5: script sin permiso de ejecución en el home ─────────────────────
cat > "${HOME_DIR}/recuperar.sh" <<EOF
#!/usr/bin/env bash
echo
echo "  >> Rutina de recuperación de sistemas ejecutada correctamente."
echo "  >> Permisos restaurados. Código:"
echo
echo "     ${F5}"
echo
EOF
chmod 644 "${HOME_DIR}/recuperar.sh"   # a propósito: SIN bit de ejecución

# ── Nivel 6: escalada con sudo hacia un comando de recuperación ─────────────
mkdir -p /opt/estacion/bin
cat > /opt/estacion/bin/recuperar-root <<EOF
#!/usr/bin/env bash
echo
echo "  ██████  CONTROL ROOT RESTAURADO  ██████"
echo "  Ejecutando como: \$(id -un)  (uid=\$(id -u))"
echo
echo "  Flag final:  ${F6}"
echo
echo "${F6}" > /root/flag_final.txt
EOF
chmod 750 /opt/estacion/bin/recuperar-root
chown root:root /opt/estacion/bin/recuperar-root

# ============================================================================
#  ACTO II — "Caza al Intruso"
# ============================================================================

# ── Nivel 7: proceso intruso. El binario 'minero-x' corre en segundo plano
#    (lo lanza entrypoint) y, al recibir kill, deja un rastro con la flag. ─────
cat > /opt/estacion/bin/minero-x <<EOF
#!/usr/bin/env bash
# implante simulado del intruso ${ATTACKER_IP} — este es el proceso a cazar (nivel 7).
# al recibir una señal de terminación deja su rastro con la flag en el home.
trap 'printf "Proceso \$\$ (minero-x) terminado.\nEl intruso dejo de consumir CPU. Rastro recuperado:\n\n    ${F7}\n" > "\$HOME/proceso-eliminado.txt"; exit 0' TERM INT
while true; do sleep 3; done
EOF
chmod 755 /opt/estacion/bin/minero-x
chown "${USER_NAME}:${USER_NAME}" /opt/estacion/bin/minero-x

# ── Nivel 8: baliza. Un servicio HTTP mínimo en el puerto del contrato (lo levanta
#    entrypoint con ncat) devuelve el beacon con la flag. ─────────────────────
mkdir -p /opt/estacion/comms
printf 'HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\n%s\n' \
"── BALIZA V-SANDBOX · canal encubierto ──
estado: ACTIVA — exfiltrando telemetria a ${ATTACKER_IP}
operador: si estas leyendo esto, encontraste mi puerto.
beacon: ${F8}" > /opt/estacion/comms/.beacon-http

# ── Nivel 9: persistencia por cron con la carga útil en base64 ──────────────
PAYLOAD=$(printf '%s\n' \
  "# implante de persistencia del intruso ${ATTACKER_IP}" \
  "# si estas leyendo esto, decodificaste mi refuerzo. bien jugado, operador." \
  "# ${F9}" \
    "nohup /opt/estacion/bin/minero-x --stratum ${ATTACKER_IP}:${BEACON_PORT} >/dev/null 2>&1 &" | base64 -w0)
cat > /etc/cron.d/refuerzo <<EOF
# refuerzo automatico de sesion — generado por el sistema (NO TOCAR)
SHELL=/bin/bash
*/5 * * * * ${USER_NAME} echo ${PAYLOAD} | base64 -d | bash
EOF
chmod 644 /etc/cron.d/refuerzo

# /etc/cron.d es de root; el operador no puede borrar ahí sin ayuda. Atajo con
# sudo, igual que recuperar-root y verificar-parche (nada de sudo genérico).
cat > /opt/estacion/bin/cortar-persistencia <<'EOF'
#!/usr/bin/env bash
if [[ -e /etc/cron.d/refuerzo ]]; then
  rm -f /etc/cron.d/refuerzo
  echo "Persistencia eliminada: /etc/cron.d/refuerzo"
else
  echo "No hay persistencia activa. /etc/cron.d/refuerzo ya no existe."
fi
EOF
chmod 750 /opt/estacion/bin/cortar-persistencia
chown root:root /opt/estacion/bin/cortar-persistencia

# ── Nivel 10: botín forense. Solo una evidencia coincide con su hash. ────────
BOTIN_TMP="$(mktemp -d)"
echo "Registro de temperatura del reactor. Valores nominales. Sin relevancia forense." > "${BOTIN_TMP}/evidencia-01.txt"
printf 'Evidencia asegurada. Cadena de custodia intacta.\nDentro del botin, la unica pieza no manipulada.\n%s\n' "${F10}" > "${BOTIN_TMP}/evidencia-02.txt"
echo "Inventario de consumibles de la sala de control. Cafe: agotado. Sin relevancia." > "${BOTIN_TMP}/evidencia-03.txt"
{
  BOGUS="0000000000000000000000000000000000000000000000000000000000000000"
  echo "${BOGUS}  evidencia-01.txt"
  echo "$(sha256sum "${BOTIN_TMP}/evidencia-02.txt" | cut -d' ' -f1)  evidencia-02.txt"
  echo "${BOGUS}  evidencia-03.txt"
  echo
  echo "# El archivo cuyo hash real coincida con esta linea es el autentico."
} > "${BOTIN_TMP}/manifiesto.sha256"
mkdir -p /var/tmp
tar -czf /var/tmp/botin.tar.gz -C "${BOTIN_TMP}" evidencia-01.txt evidencia-02.txt evidencia-03.txt manifiesto.sha256
rm -rf "${BOTIN_TMP}"
chmod 644 /var/tmp/botin.tar.gz

# ── Nivel 11: mensaje saboteado (minúsculas + guiones) a restaurar con tr ───
cat > /opt/estacion/comms/auxilio.txt <<'EOF'
[TRANSMISIÓN INTERCEPTADA · descifrado de caja invertido]
vsbx{mensaje-restaurado}
[fin de transmisión — restaura mayúsculas y guiones para leer el original]
EOF

# ── Nivel 12: verificador del blindaje (solo da la flag si todo está limpio) ─
cat > /opt/estacion/bin/verificar-parche <<EOF
#!/usr/bin/env bash
op_home="${HOME_DIR}"
killed=1; pgrep -f 'minero-x' >/dev/null 2>&1 && killed=0
cron_gone=1; [[ -e /etc/cron.d/refuerzo ]] && cron_gone=0
patched=0; grep -q 'blindaje=activo' "\${op_home}/parche.conf" 2>/dev/null && patched=1
mark() { if [[ "\$1" -eq 1 ]]; then printf '    [OK] %s\n' "\$2"; else printf '    [!!] %s\n' "\$2"; fi; }
echo
echo "  ▶ VERIFICADOR DE BLINDAJE — Operación V-Sandbox"
if [[ "\$killed" -eq 1 && "\$cron_gone" -eq 1 && "\$patched" -eq 1 ]]; then
  mark 1 "proceso intruso neutralizado"
  mark 1 "persistencia (cron) erradicada"
  mark 1 "parche de blindaje aplicado"
  echo
  echo "  ██████  ESTACIÓN BLINDADA  ██████"
  echo "  Flag final:  ${F12}"
  echo "${F12}" > /root/flag_blindaje.txt
else
  mark "\$killed"    "proceso intruso neutralizado  (nivel 7: ps aux -> kill)"
  mark "\$cron_gone" "persistencia (cron) erradicada  (nivel 9: sudo /opt/estacion/bin/cortar-persistencia)"
  mark "\$patched"   "parche escrito  (echo 'blindaje=activo' > ~/parche.conf)"
  echo
  echo "  Aún falta neutralizar algo. Revisa los pasos con [!!] y vuelve a verificar."
fi
echo
EOF
chmod 750 /opt/estacion/bin/verificar-parche
chown root:root /opt/estacion/bin/verificar-parche

# el operador puede ejecutar SOLO estos comandos como root, sin contraseña
cat > /etc/sudoers.d/mission <<EOF
${USER_NAME} ALL=(root) NOPASSWD: /opt/estacion/bin/recuperar-root
${USER_NAME} ALL=(root) NOPASSWD: /opt/estacion/bin/verificar-parche
${USER_NAME} ALL=(root) NOPASSWD: /opt/estacion/bin/cortar-persistencia
EOF
chmod 440 /etc/sudoers.d/mission
visudo -cf /etc/sudoers.d/mission >/dev/null

# ── propiedad y permisos finales ────────────────────────────────────────────
chown -R "${USER_NAME}:${USER_NAME}" "${HOME_DIR}/.bienvenida" "${HOME_DIR}/recuperar.sh"
chown root:root /opt/estacion/bin/recuperar-root /opt/estacion/bin/verificar-parche /opt/estacion/bin/cortar-persistencia
# /opt/estacion es de root y legible; el binario del intruso lo posee el operador
chown "${USER_NAME}:${USER_NAME}" /opt/estacion/bin/minero-x
chmod -R a+rX /opt/estacion/bitacora /opt/estacion/logs /opt/estacion/deposito /opt/estacion/comms
chmod 755 /opt/estacion/bin
chmod 644 /opt/estacion/comms/.beacon-http

echo "[plant] estación lista (Acto I + Acto II)."
