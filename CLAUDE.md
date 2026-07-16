# CLAUDE.md — Workshop Linux · V-Sandbox

Contexto del proyecto para cualquier sesión de Claude Code que corra en este repo.

## Qué es

Material para un **mini-workshop de Linux para principiantes** que **Dax Navarrete**
imparte en la comunidad de ciberseguridad **V-Sandbox** (online, semanal, ~1h, ~15
asistentes). Tema: "Domina la terminal desde cero".

El workshop gira en torno a un **CTF narrativo**: _"Operación: Recupera la Estación"_.
El asistente es el operador de una estación espacial averiada (V-SANDBOX) y, nivel por
nivel, aprende Linux recuperándola. Tono ligero, sysadmin/ciber suave, para principiantes.
Mascota/hilo: **Tux**.

Son **13 niveles en 2 actos**:
- **Acto I · FUNDAMENTOS (0–6):** navegar, leer, buscar, pipes, permisos, escalar a root.
- **Acto II · CAZA AL INTRUSO (7–12, intermedio):** el atacante del nivel PIPES
  (`10.13.37.66`) dejó implantes; hay que cazarlo — procesos, red, persistencia (cron),
  forense (tar/hashes), cirugía de texto y blindaje final.

Se juega de dos formas equivalentes:
1. **Terminal externa:** Linux propio, Docker local o SSH a un contenedor real.
2. **Terminal web:** shell y filesystem emulados localmente, sin backend ni acceso al host.

La UI ofrece ambos recorridos. El modo externo mantiene toda la historia y validación de
flags, pero no muestra una falsa terminal ni intenta conectar al VPS.

El **control plane** (`control-plane/`) es una API Python/SQLite separada: alias,
leaderboard, sincronización de flags y reserva atómica de contenedores SSH. Nunca recibe
el socket Docker. La terminal y el filesystem web siguen siendo locales/offline.

## Estructura

```
linux-course/
├── levels/levels.json      # FUENTE ÚNICA DE VERDAD: historia, objetivos, pistas, flags
├── world/station.json      # contrato técnico compartido por web e infra
├── infra/                  # el CTF real (Docker + VPS)
│   ├── Dockerfile          # imagen debian:12-slim con los 7 niveles
│   ├── mission             # motor del juego (bash): guía y valida flags
│   ├── plant.sh            # construye el "mundo" (archivos, logs, permisos, sudoers)
│   ├── entrypoint.sh       # local = terminal directa · vps = sshd
│   ├── local-test.sh       # ▶ probar el CTF en tu máquina (docker)
│   ├── setup-vps.sh        # ▶ aprovisionar VPS Hetzner (idempotente): N contenedores
│   ├── verify.sh           # health-check de los contenedores
│   └── teardown.sh         # destruir todo limpio
├── web/                    # experiencia web + terminal simulada (Vite/React/TS)
├── control-plane/          # API stdlib Python + SQLite + servicio systemd
├── install.sh              # entrada local de un comando, sin sudo
├── speaker-guide/guion.md  # guion de speaker minuto a minuto
├── README.md               # instrucciones de uso (infra + web)
└── CLAUDE.md               # este archivo
```

## Regla de oro: una sola fuente de verdad

`levels/levels.json` define los 7 niveles (id, codename, título, historia, objetivo,
pistas, comandos, flag). **Lo consumen los dos lados**:
- La infra: `plant.sh` y `mission` lo leen con `jq`.
- La web: `web/scripts/gen-levels.mjs` lo convierte en `web/src/data/levels.generated.ts`
  (generado; está en .gitignore; se regenera con `npm run gen`, y automáticamente antes
  de `dev`/`build`).

Si cambias un nivel, cámbialo en `levels.json` y ambos lados se actualizan.

### Los 13 niveles (flags formato `VSBX{...}`)
**Acto I:** 0 ENLACE (ssh/ls-a/cat) · 1 RECONOCIMIENTO (cd/ls-la) · 2 REGISTRO (tail/less) ·
3 BÚSQUEDA (grep-r/rg/find) · 4 PIPES (sort|uniq-c — el momento "la IA te da el comando
pero hay que entenderlo") · 5 PERMISOS (chmod +x) · 6 ROOT (sudo -l / sudo).
**Acto II:** 7 INTRUSO (ps aux/kill) · 8 BALIZA (ss -tlnp/curl) · 9 PERSISTENCIA
(cron + base64 -d/rm) · 10 FORENSE (file/tar -xzf/sha256sum) · 11 CIRUGIA (sed/cut/tr) ·
12 PARCHE (echo >/chmod +x/sudo verificar-parche — capstone que exige haber limpiado 7 y 9).

`levels.json` añade `act` por nivel, un bloque `acts` (título/intro por acto) y un
`interlude` (cierre del Acto I). El generador y la web los consumen.

## La web (`web/`)

Experiencia narrativa **"Tux y la Estación"** en **ASCII** (ligera, sin WebGL), modo
externo y terminal emulada jugable. Estática y sin backend. La misión usa localStorage;
el laboratorio, historial y scrollback usan IndexedDB.

**Stack:** Vite + React 18 + TypeScript + Tailwind v3 + Framer Motion + Zustand + xterm.js.
**NO usar three.js/WebGL** — se probó y se descartó (lento e innecesario). El fondo es
ASCII en canvas 2D (`components/Backdrop.tsx`).

**Piezas clave:**
- `src/lib/vfs.ts` — sistema de archivos virtual de la estación (réplica de `plant.sh`).
  Incluye el mundo del Acto II: `/etc/cron.d/refuerzo`, `/var/tmp/botin.tar.gz` (nodo con
  `pack`: contenido virtual que `tar` expande), `comms/auxilio.txt`, `bin/verificar-parche`.
- `src/lib/shell.ts` — mini-intérprete con pipes y comodines (`*`). Además de los básicos:
  `ps/top/kill`, `ss/netstat/curl`, `base64`, `sha256sum`, `file`, `tar`, `sed/cut/tr`.
  La tabla de procesos vive en la instancia del Shell (matar `minero-x` escribe la flag 7).
- `src/lib/b64.ts` y `src/lib/sha256.ts` — base64 y SHA-256 **puros** (misma salida que
  coreutils), para que el forense/persistencia sean reales en el navegador.
- `src/components/Terminal.tsx` — xterm.js como renderer de la shell local (historial,
  edición de línea, TAB, búsqueda, copia, transcript y fullscreen).
- `src/components/ExternalWorkspace.tsx` — guía de Linux/Docker/SSH sin terminal web.
- `src/lib/session.ts` — snapshot del Shell + buffer de xterm.js en IndexedDB, y respaldo.
- `src/ascii/*.txt` — arte ASCII (Tux + sprites de cinemáticas). Se importa con `?raw`, NO
  como template literal (el arte tiene `` ` `` y `\`). `sprites.ts` los registra.
- `src/lib/cinema.ts` + `src/components/Cinematic.tsx` — **motor de cinemáticas ASCII**
  (declarativo: `Scene = Shot[]`; DOM + transforms de CSS, sin WebGL; saltable; respeta
  `prefers-reduced-motion`). `src/cinematics/scenes.ts` define intro, mini-escena por
  nivel, interludio y final. `CinematicHost.tsx` las orquesta (lee `cinematicKey`).
- `src/data/story.ts` — diálogos por nivel + interludio (speakers TUX/SANDBOX/SISTEMA/INTRUSO).
- `src/components/TuxStory.tsx` — arte de Tux + reproductor de diálogos (briefing por nivel).
- `src/store/mission.ts` — estado (Zustand + persist), validación de flags, `seenCinematics`
  (las escenas se ven una vez; re-visibles desde el mapa con **▶ escena**).
- `src/store/community.ts` + `src/lib/control.ts` — sesión opaca, cola offline de flags,
  leaderboard y claim SSH; el API se configura con `VITE_CONTROL_API`.

**Comandos:**
```bash
cd web
npm install
npm run dev          # http://localhost:5173
npm run build        # -> web/dist (estático: Vercel, Pages, etc.)
npm run test:shell   # 56 pruebas deterministas del intérprete y su persistencia
```

**Flags de URL (dev):** `?phase=landing|mission|victory`, `?mode=browser|external` y
`?cinema=off` permiten revisar pantallas sin pasar por el flujo previo.

## Infra / día del workshop

```bash
./infra/local-test.sh                 # probar el CTF en tu PC (docker)
# en el VPS Hetzner (Debian/Ubuntu plano):
sudo ./infra/setup-vps.sh 15          # crea o reutiliza 15 estaciones
sudo ./infra/setup-vps.sh 15 --recreate # recrea contenedores, conserva volúmenes /home
sudo ./infra/setup-vps.sh 15 --fresh  # recrea y borra el progreso de cada estación
./infra/verify.sh 15                  # confirma que todos responden
cat workshop-creds.txt                # credenciales para repartir
./infra/teardown.sh --all             # limpiar al terminar
```
Un contenedor y un volumen de progreso por asistente (`--memory`, `--cpus`,
`--pids-limit`, tmpfs, `--cap-drop=ALL` + caps
mínimas incl. `SYS_CHROOT`+`KILL` para sshd). El "root" del CTF vive dentro del
contenedor; el VPS anfitrión nunca se toca. SSH endurecido, `ufw`, `fail2ban`.

`setup-vps.sh` también instala `vsandbox-control` en loopback, sincroniza el pool y
deriva contraseñas estables mediante HMAC. Publicar `/api` exige reverse proxy HTTPS y
`CONTROL_ORIGIN` exacto. SQLite usa WAL + `BEGIN IMMEDIATE` y restricciones `UNIQUE`.

La imagen OCI se publica a `ghcr.io/daxrpm/linux-course` con GitHub Actions. El bootstrap
`install.sh` prefiere Podman/Docker y cae a uDocker sin privilegios. uDocker sólo se usa
con la imagen propia porque no ofrece el mismo aislamiento robusto que un runtime OCI.

**Acto II en el contenedor:** `plant.sh` planta el cron (`/etc/cron.d/refuerzo`, payload
base64), el botín (`/var/tmp/botin.tar.gz` con manifiesto sha256 real), el mensaje
saboteado y `bin/verificar-parche` (root, en sudoers). `entrypoint.sh` arranca los
implantes al iniciar: `minero-x` (proceso a cazar; su `trap` deja la flag 7 al matarlo) y
la baliza `ncat` en `127.0.0.1:4444` (flag 8). Requiere `ncat` (ya en el Dockerfile). El
proceso intruso usa `sleep` (no quema CPU del VPS): se caza por nombre, no por carga.

## Preferencias de Dax (IMPORTANTES — aprendidas a la mala)

- **Verde, NUNCA amarillo/ámbar.** Paleta = verde GitHub (`#3fb950` / `#56d364`) sobre
  casi-negro, alineada con su sitio personal `../my-web`.
- **Ligero y optimizado.** Le importan las máquinas lentas. Nada pesado (por eso fuera
  three.js). Su `my-web` tiene un `Cosmos.astro` (viaje ASCII en canvas 2D, atlas de
  glifos, FPS adaptativo) — ése es su listón de calidad y estética: **ASCII/terminal**.
- **Nada "vibecodeado".** Sobrio, intencional, sin cuadros genéricos ni gradientes al azar.
- **Honestidad > sobre-prometer.** Si algo no se puede hacer bien, decirlo.

## Convenciones

- **Conventional commits** (`feat(web):`, `fix(infra):`, `docs:`, …). Commits modulares
  por feature. Terminar el mensaje con la coautoría del modelo Claude que lo hizo
  (`Co-Authored-By: Claude <noreply@anthropic.com>`).
- Idioma del contenido: **español**.
- Arte ASCII → archivos `.txt` importados con `?raw` (nunca template literals).

## Nota de verificación (entorno)

El navegador del sandbox suele tener la pestaña `visibilityState: hidden`, lo que **pausa
`requestAnimationFrame`**: three.js/framer no animan y los screenshots se cuelgan ahí.
Por eso el contenido **ASCII/texto es la forma fiable de verificar** la web en este
entorno: `get_page_text` lee el render real. Para lógica, `npm run test:shell` (56 pruebas).
Lo visual/animado (cinemáticas, movimiento de sprites) hay que confirmarlo en una pestaña
visible (la de Dax).
