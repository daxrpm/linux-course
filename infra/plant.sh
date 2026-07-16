#!/usr/bin/env bash
# plant.sh — construye el "mundo" del CTF dentro de la imagen.
# Se ejecuta como root en build. Toma las flags desde levels.json (fuente única).
set -euo pipefail

LEVELS_FILE="${1:-/opt/mission/levels.json}"
USER_NAME="${MISSION_USER:-operador}"
HOME_DIR="/home/${USER_NAME}"

flag() { jq -r --argjson i "$1" '.levels[$i].flag' "$LEVELS_FILE"; }
F0=$(flag 0); F1=$(flag 1); F2=$(flag 2); F3=$(flag 3); F5=$(flag 5); F6=$(flag 6)
ATTACKER_IP="10.13.37.66"   # la IP que el operador debe descubrir en el nivel PIPES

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
  for i in $(seq 1 4000); do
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
  ips_ruido=(192.168.0.5 172.16.4.9 10.0.0.23 45.61.7.2 190.22.8.14 8.8.4.4 10.13.37.66)
  # ruido variado
  for i in $(seq 1 260); do
    ip=${ips_ruido[$((RANDOM % ${#ips_ruido[@]}))]}
    if (( RANDOM % 4 == 0 )); then est="EXITO"; else est="FALLO"; fi
    printf '2026-07-16T05:%02d:%02d sshd %s login usuario=admin desde %s\n' \
      $((RANDOM%60)) $((RANDOM%60)) "$est" "$ip"
  done
  # el atacante insiste: muchos FALLO extra desde la misma IP
  for i in $(seq 1 90); do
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

# el operador puede ejecutar SOLO ese comando como root, sin contraseña
echo "${USER_NAME} ALL=(root) NOPASSWD: /opt/estacion/bin/recuperar-root" > /etc/sudoers.d/mission
chmod 440 /etc/sudoers.d/mission
visudo -cf /etc/sudoers.d/mission >/dev/null

# ── propiedad y permisos finales ────────────────────────────────────────────
chown -R "${USER_NAME}:${USER_NAME}" "${HOME_DIR}/.bienvenida" "${HOME_DIR}/recuperar.sh"
chown -R root:root /opt/estacion
chmod -R a+rX /opt/estacion
chmod 750 /opt/estacion/bin

echo "[plant] estación lista."
