# Workshop Linux · V-Sandbox — "Operación: Recupera la Estación"

CTF de terminal para principiantes: los asistentes entran por SSH a una estación
espacial averiada y, nivel por nivel, aprenden a navegar, leer, buscar, encadenar
comandos con pipes, manejar permisos y escalar a root. Enfoque sysadmin/ciber,
tono Mission Control, todo en español.

## Estructura

```
linux-course/
├── levels/levels.json      # fuente única de verdad: historia, objetivos, pistas, flags
├── infra/
│   ├── Dockerfile          # imagen del CTF (misma para local y VPS)
│   ├── mission             # motor del juego (guía + valida flags)
│   ├── plant.sh            # construye el "mundo" (archivos, logs, permisos)
│   ├── entrypoint.sh       # local = terminal directa · vps = sshd
│   ├── local-test.sh       # ▶ practicar en tu PC
│   ├── setup-vps.sh        # ▶ dejar el VPS Hetzner listo (idempotente)
│   ├── verify.sh           # health-check de todos los contenedores
│   └── teardown.sh         # destruir todo limpio
├── web/                    # experiencia web+terminal (Vite/React), estilo Mission Control
│                           #   terminal simulada, validación de flags client-side, sin backend
└── speaker-guide/guion.md  # guion de speaker minuto a minuto
```

## La web (experiencia + terminal simulada)

```bash
cd web && npm install && npm run dev     # http://localhost:5178
npm run build                            # -> web/dist (estático: Vercel, Pages, etc.)
```

Cuenta la historia y trae una **terminal simulada** con el mismo mundo del CTF, para que
practiquen los comandos reales sin instalar nada. Ideal para repasar fuera del workshop.
Los niveles salen de `levels/levels.json` (fuente única). Ver [web/README.md](web/README.md).

## Probar en tu máquina (Fedora)

```bash
./infra/local-test.sh          # construye la imagen y te mete a jugar
# dentro:  mission   ·   mission hint   ·   mission submit VSBX{...}   ·   mission map
```

## El día del workshop (VPS Hetzner, Debian/Ubuntu plano)

```bash
# 1. sube este repo al VPS (git clone o scp)
# 2. deja todo listo para 15 asistentes:
sudo ./infra/setup-vps.sh 15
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
- Límites por contenedor: `--memory=256m`, `--pids-limit=200` (mata fork bombs),
  `--cap-drop=ALL` + solo las caps mínimas para sshd/sudo.
- Host: `ufw` (solo 22 + rango de puertos) y `fail2ban`.
- SSH: sin login de root, solo el usuario `operador`.
- `setup-vps.sh` es **idempotente** (reusa contraseñas entre corridas) y
  `verify.sh` confirma el estado antes de empezar.

## Las flags (para ti, no para los asistentes)

`VSBX{ENLACE_ESTABLECIDO}` · `VSBX{MAPA_DE_LA_ESTACION}` · `VSBX{REGISTRO_RECUPERADO}` ·
`VSBX{CREDENCIAL_FILTRADA}` · `VSBX{10.13.37.66}` · `VSBX{PERMISOS_RESTAURADOS}` ·
`VSBX{ROOT_ACCESS_GRANTED}`
