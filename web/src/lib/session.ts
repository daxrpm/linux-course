// session.ts — instancia única del sistema de archivos + shell para toda la sesión.
// Así la exploración del operador (cwd, chmod, /root creado) persiste entre niveles.
import { buildStation } from "./vfs";
import { Shell } from "./shell";

let shell: Shell | null = null;

export function getShell(): Shell {
  if (!shell) shell = new Shell(buildStation());
  return shell;
}

export function resetShell() {
  shell = new Shell(buildStation());
}
