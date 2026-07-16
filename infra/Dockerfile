# Imagen del CTF "Operación: Recupera la Estación" (V-Sandbox)
# Misma imagen para practicar en local y para el VPS del workshop.
FROM debian:12-slim

ENV DEBIAN_FRONTEND=noninteractive \
    MISSION_USER=operador \
    LANG=C.UTF-8

# Herramientas clásicas (las que hay en CUALQUIER máquina) + algunas modernas.
RUN apt-get update && apt-get install -y --no-install-recommends \
      bash coreutils grep sed gawk findutils less procps iproute2 \
      nano vim-tiny tree ncurses-bin ca-certificates \
      jq ripgrep bat fd-find htop \
      curl ncat tar gzip \
      openssh-server sudo \
    && rm -rf /var/lib/apt/lists/* \
    # nombres "modernos" esperados: bat y fd (en Debian vienen como batcat/fdfind)
    && ln -sf /usr/bin/batcat /usr/local/bin/bat \
    && ln -sf /usr/bin/fdfind /usr/local/bin/fd

# Usuario operador (sin privilegios; la escalada es parte del juego)
RUN useradd -m -s /bin/bash operador

# Motor del juego + niveles  (contexto de build = raíz del repo)
COPY infra/mission /usr/local/bin/mission
COPY levels/levels.json /opt/mission/levels.json
COPY world/station.json /opt/mission/station.json
COPY infra/plant.sh /opt/mission/plant.sh
COPY infra/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/mission /usr/local/bin/entrypoint.sh /opt/mission/plant.sh

# Construir el mundo del CTF (planta archivos, logs, permisos, sudoers)
RUN /opt/mission/plant.sh /opt/mission/levels.json /opt/mission/station.json

# Bienvenida al entrar (login shell del operador)
RUN printf '\n# CTF V-Sandbox\nif [[ $- == *i* ]]; then mission --welcome; fi\n' >> /home/operador/.bashrc \
    && chown operador:operador /home/operador/.bashrc

# Semilla final del home: al montar un volumen persistente, entrypoint restaura
# esta versión completa sólo en el primer arranque de ese operador.
RUN mkdir -p /opt/mission/home-seed \
    && cp -a /home/operador/. /opt/mission/home-seed/ \
    && chown -R operador:operador /opt/mission/home-seed

# --- SSH (solo se usa en modo VPS) ------------------------------------------
RUN mkdir -p /run/sshd \
    && sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config \
    && sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication yes/' /etc/ssh/sshd_config \
    && sed -i 's/^#\?X11Forwarding.*/X11Forwarding no/' /etc/ssh/sshd_config \
    && sed -i 's/^#\?AllowTcpForwarding.*/AllowTcpForwarding no/' /etc/ssh/sshd_config \
    && printf 'AllowUsers operador\nPermitTunnel no\nGatewayPorts no\nX11Forwarding no\nMaxAuthTries 5\nClientAliveInterval 300\nClientAliveCountMax 2\n' >> /etc/ssh/sshd_config

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
