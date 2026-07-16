# V-Sandbox Control Plane

API pequeña para alias, leaderboard, flags y reserva de estaciones. Usa SQLite en WAL
y `BEGIN IMMEDIATE`; cada puerto y cada participante tienen restricciones `UNIQUE`.
Nunca monta `/var/run/docker.sock` ni crea contenedores desde una petición web.

```bash
export CONTROL_ALLOCATION_SECRET="$(openssl rand -hex 32)"
export CONTROL_CLAIM_CODE="$(openssl rand -hex 4)"
export CONTROL_DB="$PWD/control-plane/data/control.db"
python3 control-plane/admin.py sync-stations --host lab.example.com --base-port 2200 --count 15
python3 control-plane/server.py
python3 -m unittest control-plane/test_control.py
```

Producción debe usar el servicio systemd incluido y un reverse proxy HTTPS. Configura
`CONTROL_ALLOWED_ORIGINS=https://curso.example.com`; si el proxy añade
`X-Forwarded-For`, usa `CONTROL_TRUST_PROXY=1` sólo cuando el API escuche en loopback.
El despliegue principal usa `infra/Caddyfile` dentro del contenedor `vsandbox-web`.

El navegador conserva un token opaco. La base sólo guarda su SHA-256. Las contraseñas
SSH se derivan con HMAC desde `CONTROL_ALLOCATION_SECRET`, por lo que no se almacenan.
La reserva SSH exige `CONTROL_CLAIM_CODE`; `setup-vps.sh --fresh` lo rota entre cohortes.
Conserva y respalda `/etc/vsandbox-control.env` y `/var/lib/vsandbox-control/control.db`.
El ejemplo `Caddyfile.example` queda como referencia para una instalación manual.

Comandos administrativos locales:

```bash
python3 control-plane/admin.py capacity
python3 control-plane/admin.py release-assignments
python3 control-plane/admin.py reset-workshop
```

`release-assignments` no borra usuarios ni flags. En producción usa
`sudo vsandbox-workshop reset-assignments`, que además limpia los volúmenes para impedir
que el siguiente participante herede archivos de la asignación anterior.
