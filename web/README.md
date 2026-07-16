# V-Sandbox · Mission (web)

Mission Control del workshop "Operación: Recupera la Estación". No usa WebSocket ni
shell remota. El usuario elige entre un laboratorio
Linux emulado en el navegador y una guía narrativa para trabajar en su propio Linux,
Docker o SSH.

## Modos de juego

- **Terminal web:** xterm.js dibuja la terminal; `src/lib/shell.ts` interpreta los
  comandos y `src/lib/vfs.ts` mantiene un filesystem virtual. Nada se ejecuta en el host.
- **Terminal externa:** muestra toda la historia, objetivos, comandos, pistas y envío de
  flags, junto con instrucciones copiables de conexión. No renderiza una terminal ni
  intenta acceder al VPS.

Ambos modos comparten nivel, progreso y cinemáticas. Cambiar de modo no borra la sesión.

Alias, leaderboard y reservas SSH usan el control plane opcional de `../control-plane`.
Si está caído, el laboratorio web sigue funcionando y acumula las flags para sincronizar
después.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173  (regenera los niveles antes de arrancar)
npm run test:shell
```

## Build estático

```bash
npm run build    # -> dist/  (desplegable en Vercel, Netlify, GitHub Pages, etc.)
npm run preview
```

Por defecto el cliente llama a `/api`. Para un API en otro origen HTTPS:

```bash
VITE_CONTROL_API=https://lab.example.com/api npm run build
```

## Cómo encaja

- Los niveles salen de `../levels/levels.json`; el contrato técnico de la estación sale
  de `../world/station.json`. `scripts/gen-levels.mjs` integra ambos antes de `dev`/`build`.
- `src/lib/vfs.ts` replica el sistema de archivos de la estación; `src/lib/shell.ts` es un
  mini-intérprete (`ls`, `cat`, `grep`, `tail`, pipes, `awk`, `chmod`, `sudo`, …).
- La experiencia valida primero en local; si hay alias, envía la misma flag al API para
  el ranking. El servidor vuelve a validarla contra `levels.json`.

## Persistencia y privacidad

- Zustand/localStorage: modo, nivel, flags, pistas vistas, cinemáticas y preferencias.
- IndexedDB: filesystem, cwd, variables, procesos, historial y scrollback de xterm.js.
- Service worker: shell de la aplicación disponible tras la primera carga correcta.
- Mapa: exportación/importación de respaldo JSON y reinicio completo confirmado.

Los comandos y el contenido de la terminal siempre quedan en el dispositivo. Con alias
se transmiten únicamente alias, flags resueltas y solicitud de estación. El navegador puede limpiar almacenamiento bajo presión; la UI solicita
persistencia cuando la plataforma lo permite y el respaldo JSON cubre la portabilidad.

## Stack

Vite · React · TypeScript · Tailwind · Framer Motion · Zustand · xterm.js · IndexedDB.
Fondo espacial en canvas 2D (sin three.js) para mantener el build ligero y robusto.

## Atajos de la terminal

`↑/↓` historial · `Tab` completar · `Ctrl+C` cancelar · `Ctrl+L` limpiar ·
`Ctrl+Shift+C/V` copiar/pegar · `Ctrl+F` buscar. La barra también permite copiar el
transcript, cambiar el tamaño de texto, descargar la sesión y ampliar el panel.

## Parámetros de revisión

`?phase=landing|mission|victory` · `?mode=browser|external` · `?cinema=off`.
