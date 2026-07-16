# V-Sandbox · Mission (web)

Experiencia web + terminal del workshop: cuenta la historia "Operación: Recupera la
Estación" y trae una **terminal simulada** con el mismo mundo del CTF, para practicar
los comandos reales sin instalar nada. Estática, sin backend, progreso en localStorage.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5178  (regenera los niveles antes de arrancar)
```

## Build estático

```bash
npm run build    # -> dist/  (desplegable en Vercel, Netlify, GitHub Pages, etc.)
npm run preview
```

## Cómo encaja

- Los niveles salen de `../levels/levels.json` (**fuente única**). `scripts/gen-levels.mjs`
  los convierte en `src/data/levels.generated.ts` antes de `dev`/`build`.
- `src/lib/vfs.ts` replica el sistema de archivos de la estación; `src/lib/shell.ts` es un
  mini-intérprete (`ls`, `cat`, `grep`, `tail`, pipes, `awk`, `chmod`, `sudo`, …).
- La validación de flags es client-side; no hay servidor.

## Stack

Vite · React · TypeScript · Tailwind · Framer Motion · Zustand. Fondo espacial en canvas
(sin three.js) para mantener el build ligero y robusto.
