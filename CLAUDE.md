# CLAUDE.md — Workshop Linux · V-Sandbox

Contexto del proyecto para cualquier sesión de Claude Code que corra en este repo.

## Qué es

Material para un **mini-workshop de Linux para principiantes** que **Dax Navarrete**
imparte en la comunidad de ciberseguridad **V-Sandbox** (online, semanal, ~1h, ~15
asistentes). Tema: "Domina la terminal desde cero".

El workshop gira en torno a un **CTF narrativo**: _"Operación: Recupera la Estación"_.
El asistente es el operador de una estación espacial averiada (V-SANDBOX) y, nivel por
nivel, aprende Linux recuperándola: navegar, leer, buscar, pipes, permisos y escalar a
root. Tono ligero, sysadmin/ciber suave, para principiantes. Mascota/hilo: **Tux**.

Se juega de dos formas equivalentes:
1. **Por SSH** a un contenedor real (día del workshop / VPS).
2. **En la web**, con una **terminal simulada** idéntica + la historia (para practicar
   fuera del workshop, sin instalar nada).

## Estructura

```
linux-course/
├── levels/levels.json      # FUENTE ÚNICA DE VERDAD: historia, objetivos, pistas, flags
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

### Los 7 niveles (flags formato `VSBX{...}`)
0 ENLACE (ssh/ls-a/cat) · 1 RECONOCIMIENTO (cd/ls-la) · 2 REGISTRO (tail/less) ·
3 BÚSQUEDA (grep-r/rg/find) · 4 PIPES (sort|uniq-c — el momento "la IA te da el comando
pero hay que entenderlo") · 5 PERMISOS (chmod +x) · 6 ROOT (sudo -l / sudo).

## La web (`web/`)

Experiencia narrativa **"Tux y la Estación"** en **ASCII** (ligera, sin WebGL) + terminal
simulada jugable. Estática, sin backend; progreso en `localStorage`.

**Stack:** Vite + React 18 + TypeScript + Tailwind v3 + Framer Motion + Zustand.
**NO usar three.js/WebGL** — se probó y se descartó (lento e innecesario). El fondo es
ASCII en canvas 2D (`components/Backdrop.tsx`).

**Piezas clave:**
- `src/lib/vfs.ts` — sistema de archivos virtual de la estación (réplica de `plant.sh`).
- `src/lib/shell.ts` — mini-intérprete de comandos con pipes (`ls`, `cat`, `grep`, `tail`,
  `awk`, `sort`, `uniq`, `chmod`, `sudo`, `mkdir/rm/cp/mv`, redirección `>`/`>>`,
  autocompletado con TAB, etc.).
- `src/components/Terminal.tsx` — la terminal (comando `mission` completo, historial, TAB).
- `src/ascii/*.txt` — arte ASCII de Tux (se importa con `?raw`, NO como template literal:
  el arte tiene `` ` `` y `\` que rompen los template literals).
- `src/data/story.ts` — diálogos por nivel (Tux ↔ SANDBOX, la IA de la estación).
- `src/components/TuxStory.tsx` — arte de Tux + reproductor de diálogos.
- `src/store/mission.ts` — estado (Zustand + persist), validación de flags client-side.

**Comandos:**
```bash
cd web
npm install
npm run dev          # http://localhost:5178
npm run build        # -> web/dist (estático: Vercel, Pages, etc.)
npm run test:shell   # 21 tests deterministas del intérprete de la terminal
```

**Flags de URL (dev):** `?phase=landing|mission|victory` fija la fase inicial (útil para
revisar una pantalla sin pasar por el boot).

## Infra / día del workshop

```bash
./infra/local-test.sh                 # probar el CTF en tu PC (docker)
# en el VPS Hetzner (Debian/Ubuntu plano):
sudo ./infra/setup-vps.sh 15          # aprovisiona 15 contenedores aislados + firewall
./infra/verify.sh 15                  # confirma que todos responden
cat workshop-creds.txt                # credenciales para repartir
./infra/teardown.sh --all             # limpiar al terminar
```
Un contenedor aislado por asistente (`--memory`, `--pids-limit`, `--cap-drop=ALL` + caps
mínimas incl. `SYS_CHROOT`+`KILL` para sshd). El "root" del CTF vive dentro del
contenedor; el VPS anfitrión nunca se toca. SSH endurecido, `ufw`, `fail2ban`.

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
  por feature. Terminar el mensaje con `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.
- Idioma del contenido: **español**.
- Arte ASCII → archivos `.txt` importados con `?raw` (nunca template literals).

## Nota de verificación (entorno)

El navegador del sandbox suele tener la pestaña `visibilityState: hidden`, lo que **pausa
`requestAnimationFrame`**: three.js/framer no animan y los screenshots se cuelgan ahí.
Por eso el contenido **ASCII/texto es la forma fiable de verificar** la web en este
entorno: `get_page_text` lee el render real. Para lógica, `npm run test:shell` (21 tests).
Lo visual/animado hay que confirmarlo en una pestaña visible (la de Dax).
