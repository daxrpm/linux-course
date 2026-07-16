# Workshop Linux · V-Sandbox — "Operación: Recupera la Estación"

CTF de terminal para principiantes: los asistentes entran por SSH a una estación
espacial averiada y, nivel por nivel, aprenden a navegar, leer, buscar, encadenar
comandos con pipes, manejar permisos y escalar a root. Enfoque sysadmin/ciber,
tono Mission Control, todo en español.

La misión tiene **dos actos** y **13 niveles**:

- **Acto I · FUNDAMENTOS (niveles 0–6):** recupera la estación desde cero — SSH,
  navegación, lectura de logs, búsqueda, pipes, permisos y escalada a root.
- **Acto II · CAZA AL INTRUSO (niveles 7–12, nivel intermedio):** el atacante
  `10.13.37.66` nunca se fue. Ahora tú lo cazas: procesos (`ps`/`kill`), red
  (`ss`/`curl`), persistencia por cron + `base64`, forense (`tar`/`sha256sum`),
  cirugía de texto (`sed`/`cut`/`tr`) y un blindaje final verificado.

La **web** envuelve todo en una **historia visual en ASCII** (cinemáticas de Tux y la
estación: intro, una mini-escena por nivel, el interludio entre actos y el final) y
ofrece dos recorridos: laboratorio emulado en el navegador o guía completa para jugar
en Linux, Docker o el SSH asignado. La web nunca abre una shell real ni conecta al VPS.

## Estructura

```
linux-course/
├── levels/levels.json      # fuente única de verdad: historia, objetivos, pistas, flags
├── world/station.json      # contrato compartido: identidad, amenaza y fixtures del mundo
├── infra/
│   ├── Dockerfile          # imagen del CTF (misma para local y VPS)
│   ├── mission             # motor del juego (guía + valida flags)
│   ├── plant.sh            # construye el "mundo" (archivos, logs, permisos)
│   ├── entrypoint.sh       # local = terminal directa · vps = sshd
│   ├── local-test.sh       # ▶ practicar en tu PC
│   ├── setup-vps.sh        # ▶ dejar el VPS Hetzner listo (idempotente)
│   ├── verify.sh           # health-check de todos los contenedores
│   └── teardown.sh         # destruir todo limpio
├── web/                    # Mission Control estático (React + xterm.js), sin backend
└── speaker-guide/guion.md  # guion de speaker minuto a minuto
```

## La web (experiencia + terminal simulada)

```bash
cd web && npm install && npm run dev     # http://localhost:5173
npm run build                            # -> web/dist (estático: Vercel, Pages, etc.)
npm run test:shell                       # 56 pruebas deterministas del intérprete
```

Cuenta la historia como **cinemáticas ASCII** (motor propio, ligero, sin WebGL) y permite:

- **Terminal web:** shell y sistema de archivos virtuales, renderizados con xterm.js;
  funcionan offline y no ejecutan procesos del host.
- **Terminal externa:** conserva toda la narrativa, objetivos, pistas, flags y progreso,
  pero muestra instrucciones copiables para Linux, Docker o SSH en vez de una terminal.

El nivel, preferencias, historial, directorio actual, archivos creados y estado de los
procesos se recuperan al recargar. El mapa permite exportar/importar un respaldo JSON y
reiniciar todo de forma explícita. Ver [web/README.md](web/README.md).

## Probar en tu máquina (Fedora)

```bash
./infra/local-test.sh          # conserva el progreso en un volumen Docker
./infra/local-test.sh --fresh  # reinicia el laboratorio local desde cero
# dentro:  mission   ·   mission hint   ·   mission submit VSBX{...}   ·   mission map
```

## El día del workshop (VPS Hetzner, Debian/Ubuntu plano)

```bash
# 1. sube este repo al VPS (git clone o scp)
# 2. deja todo listo para 15 asistentes:
sudo ./infra/setup-vps.sh 15
# para actualizar contenedores conservando /home de cada usuario:
sudo ./infra/setup-vps.sh 15 --recreate
# para reconstruirlos borrando también su progreso:
sudo ./infra/setup-vps.sh 15 --fresh
# 3. comprueba que los 15 responden:
./infra/verify.sh 15
# 4. reparte las credenciales:
cat workshop-creds.txt
# 5. al terminar:
./infra/teardown.sh --all
```

Cada asistente recibe: `ssh operador@IP -p 22XX` + contraseña. Al entrar escribe
`mission` y arranca.

## Seguridad / robustez

- Un **contenedor aislado por asistente** (no comparten máquina). El "root" que
  logran es dentro del contenedor; el VPS anfitrión nunca se toca.
- Un volumen `/home/operador` por asistente conserva sus archivos y progreso aunque se
  reconstruya el contenedor. `--fresh` es la única ruta que lo elimina.
- Límites por contenedor: `--memory=256m`, `--cpus=.75`, `--pids-limit=200`, tmpfs
  restringidos para `/tmp` y `/run`,
  `--cap-drop=ALL` + solo las caps mínimas para sshd/sudo.
- Host: `ufw` (solo 22 + rango de puertos) y `fail2ban`.
- SSH: sin login de root, solo el usuario `operador`.
- `setup-vps.sh` es **idempotente** (reusa contenedores y contraseñas entre corridas) y
  `verify.sh` confirma el estado antes de empezar.

## Las flags (para ti, no para los asistentes)

**Acto I:** `VSBX{ENLACE_ESTABLECIDO}` · `VSBX{MAPA_DE_LA_ESTACION}` ·
`VSBX{REGISTRO_RECUPERADO}` · `VSBX{CREDENCIAL_FILTRADA}` · `VSBX{10.13.37.66}` ·
`VSBX{PERMISOS_RESTAURADOS}` · `VSBX{ROOT_ACCESS_GRANTED}`

**Acto II:** `VSBX{PROCESO_NEUTRALIZADO}` · `VSBX{BALIZA_SILENCIADA}` ·
`VSBX{PERSISTENCIA_ERRADICADA}` · `VSBX{EVIDENCIA_ASEGURADA}` ·
`VSBX{MENSAJE_RESTAURADO}` · `VSBX{ESTACION_BLINDADA}`

> El Acto II necesita `ncat` en la imagen (baliza del nivel 8). Ya está en el Dockerfile.
> El workshop en vivo de ~1 h cubre el Acto I; el Acto II queda como práctica para casa
> o una segunda sesión.
