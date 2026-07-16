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
en Linux, Docker o el SSH asignado. La web nunca abre ni controla una shell real. El
control plane opcional sólo sincroniza alias, flags, ranking y reservas SSH.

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
│   ├── workshopctl         # start/stop/reset/status de la instalación
│   ├── web.Dockerfile      # build reproducible de React + Caddy
│   ├── Caddyfile           # HTTPS automático + SPA + proxy /api
│   ├── verify.sh           # health-check de todos los contenedores
│   └── teardown.sh         # destruir todo limpio
├── control-plane/          # API Python + SQLite para ranking y asignación SSH
├── install.sh              # bootstrap local sin sudo
├── web/                    # Mission Control (React + xterm.js)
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

### Un solo comando, sin preparar Docker

```bash
curl -fsSL https://raw.githubusercontent.com/daxrpm/linux-course/main/install.sh | bash
```

El instalador clona/actualiza el repo dentro de `~/.local/share/vsandbox`. Usa Podman
rootless si existe, Docker si ya está disponible o instala uDocker dentro del home sin
`sudo`. Nunca monta carpetas personales. uDocker tiene menos aislamiento que Podman o
Docker y sólo debe usarse con la imagen oficial y confiable de V-Sandbox.

La imagen `ghcr.io/daxrpm/linux-course:latest` se publica desde GitHub Actions. Tras el
primer push, configura una vez el package de GHCR como **Public**.

### Docker manual

```bash
./infra/local-test.sh          # conserva el progreso en un volumen Docker
./infra/local-test.sh --fresh  # reinicia el laboratorio local desde cero
# dentro:  mission   ·   mission hint   ·   mission submit VSBX{...}   ·   mission map
```

## Despliegue en Hetzner

Destino configurado por defecto:

- Web: `https://linux.daxrpm.dev`
- IPv4: `116.203.68.65`
- SSH de estaciones: puertos `2201–2215` sobre esa IPv4

Primero crea el registro DNS `A` de `linux.daxrpm.dev` hacia `116.203.68.65`.
Caddy necesita que los puertos 80 y 443 lleguen al VPS para emitir y renovar TLS.
Después, en un Debian/Ubuntu limpio:

```bash
# 1. descarga el proyecto
git clone https://github.com/daxrpm/linux-course.git
cd linux-course

# 2. despliega web, HTTPS, API, DB y 15 estaciones
sudo ./infra/setup-vps.sh 15

# para actualizar contenedores conservando /home de cada usuario:
sudo ./infra/setup-vps.sh 15 --recreate

# 3. comprueba el despliegue completo y las estaciones:
sudo vsandbox-workshop status
./infra/verify.sh 15

# 4. muestra el código corto que compartirás con los asistentes:
sudo vsandbox-workshop code
```

`setup-vps.sh` instala el API en `127.0.0.1:8787`, crea el pool y las estaciones, compila
React y levanta Caddy en Docker. Caddy sirve la SPA, publica `/api/*` bajo el mismo origen
y obtiene/renueva el certificado TLS automáticamente. Los datos de Caddy viven en volúmenes
Docker; reiniciar o reconstruir el proxy no pierde los certificados.
El participante crea un alias y pulsa **Reclamar contenedor**; recibe siempre el mismo
puerto, contraseña y comando SSH sin intervención del instructor.
La reserva exige el código corto del evento que aparece al ejecutar setup y en
`workshop-creds.txt`.

La reserva usa una transacción SQLite `BEGIN IMMEDIATE` y restricciones únicas sobre
alias, participante y puerto. El servicio no tiene acceso al socket Docker. Las claves
SSH se derivan mediante HMAC y no se guardan en la base.
`--fresh` inicia una cohorte nueva: libera alias/asignaciones y borra el progreso central,
además de recrear los volúmenes de las estaciones.

### Operación diaria

```bash
sudo vsandbox-workshop start                 # inicia todo sin perder estado
sudo vsandbox-workshop stop                  # detiene todo sin borrar estado
sudo vsandbox-workshop restart
sudo vsandbox-workshop status
sudo vsandbox-workshop logs web              # Caddy/web
sudo vsandbox-workshop logs api              # control plane
sudo vsandbox-workshop logs estacion-03

# Libera todos los puertos SSH y limpia los homes de las estaciones.
# Conserva alias, flags y leaderboard web.
sudo vsandbox-workshop reset-assignments

# Nueva cohorte: limpia homes, asignaciones, alias y ranking; rota el código.
sudo vsandbox-workshop reset-workshop
```

El borrado de asignaciones también recrea los volúmenes: nunca se entrega a un nuevo
participante el home persistente de otra persona.

## Seguridad / robustez

- Un **contenedor aislado por asistente** (no comparten máquina). El "root" que
  logran es dentro del contenedor; el VPS anfitrión nunca se toca.
- Un volumen `/home/operador` por asistente conserva sus archivos y progreso aunque se
  reconstruya el contenedor. `--fresh` es la única ruta que lo elimina.
- Límites por contenedor: `--memory=192m`, reserva suave de `64m`, `--cpus=.35`,
  `--pids-limit=200`, tmpfs
  restringidos para `/tmp` y `/run`,
  `--cap-drop=ALL` + solo las caps mínimas para sshd/sudo.
- Host: `ufw` (22, 80, 443 + rango de puertos) y `fail2ban`.
- SSH: sin login de root, solo el usuario `operador`.
- `setup-vps.sh` es **idempotente** (reusa contenedores y contraseñas entre corridas) y
  `verify.sh` confirma el estado antes de empezar.

## Capacidad del CX23

El CX23 tiene 2 vCPU compartidas, 4 GB de RAM y 40 GB de disco. La estación ampliada
midió aproximadamente **4.2 MiB de RAM en reposo** con sshd e implantes y la imagen es
de aproximadamente **200 MB**; sus capas se comparten entre todos los contenedores.

- **Recomendado:** 15 estaciones simultáneas.
- **Admisible con monitoreo:** 18–20 para comandos interactivos ligeros.
- **No prometería más de 20** en este plan: con 20 límites duros de 192 MB ya se podría
  consumir 3.84 GB y dejar sin margen al host, aunque el uso normal sea mucho menor.

Antes del evento ejecuta `docker stats` durante un ensayo. Para 25–30 participantes,
usa al menos 4 vCPU/8 GB o reparte el pool entre dos VPS.

## Datos y recuperación

- DB: `/var/lib/vsandbox-control/control.db` (SQLite WAL, `synchronous=FULL`).
- Secreto de asignación: `/etc/vsandbox-control.env` (`root:root`, modo `0600`).
- Servicio: `systemctl status vsandbox-control`.
- Configuración del workshop: `/etc/vsandbox-workshop.env` (`root:root`, modo `0600`).
- Proxy: contenedor `vsandbox-web`; TLS en `vsandbox-caddy-data`.
- Respaldar ambos archivos; sin el secreto no se pueden reconstruir las mismas claves.
- El token comunitario queda en el navegador. Si se recarga, conserva alias y estación.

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
