// vfs.ts — sistema de archivos virtual de la estación V-Sandbox.
// Replica en el navegador el mundo que plant.sh construye en el contenedor real,
// para que la terminal simulada se sienta idéntica a la de SSH.
import { levels } from "../data/levels.generated";

export interface DirNode {
  type: "dir";
  name: string;
  children: Record<string, FSNode>;
}
export interface FileNode {
  type: "file";
  name: string;
  content: string;
  exec: boolean;
  owner: string;
  /** programa a ejecutar con ./archivo o sudo archivo (opcional) */
  run?: (fs: FileSystem) => string;
}
export type FSNode = DirNode | FileNode;

const flagOf = (id: number) => levels.find((l) => l.id === id)!.flag;

function dir(name: string, children: FSNode[] = []): DirNode {
  const map: Record<string, FSNode> = {};
  for (const c of children) map[c.name] = c;
  return { type: "dir", name, children: map };
}
function file(
  name: string,
  content: string,
  opts: Partial<Pick<FileNode, "exec" | "owner" | "run">> = {},
): FileNode {
  return { type: "file", name, content, exec: opts.exec ?? false, owner: opts.owner ?? "operador", run: opts.run };
}

export function normalize(cwd: string, p: string): string {
  if (!p) return cwd;
  let base: string[];
  if (p.startsWith("/")) base = [];
  else if (p.startsWith("~")) {
    base = ["home", "operador"];
    p = p.slice(1).replace(/^\//, "");
  } else base = cwd.split("/").filter(Boolean);
  for (const seg of p.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") base.pop();
    else base.push(seg);
  }
  return "/" + base.join("/");
}

export class FileSystem {
  root: DirNode;
  constructor(root: DirNode) {
    this.root = root;
  }
  get(path: string): FSNode | null {
    const segs = path.split("/").filter(Boolean);
    let node: FSNode = this.root;
    for (const s of segs) {
      if (node.type !== "dir") return null;
      const next: FSNode | undefined = node.children[s];
      if (!next) return null;
      node = next;
    }
    return node;
  }
  private parentOf(absPath: string): { parent: DirNode | null; name: string } {
    const segs = absPath.split("/").filter(Boolean);
    const name = segs.pop() ?? "";
    let node: FSNode = this.root;
    for (const s of segs) {
      if (node.type !== "dir") return { parent: null, name };
      const next: FSNode | undefined = node.children[s];
      if (!next) return { parent: null, name };
      node = next;
    }
    return { parent: node.type === "dir" ? node : null, name };
  }

  mkfile(absPath: string, content: string, owner = "root") {
    const segs = absPath.split("/").filter(Boolean);
    const name = segs.pop()!;
    let node: DirNode = this.root;
    for (const s of segs) {
      const n = node.children[s];
      if (!n || n.type !== "dir") {
        const nd = dir(s);
        node.children[s] = nd;
        node = nd;
      } else node = n;
    }
    node.children[name] = file(name, content, { owner });
  }

  writeFile(absPath: string, content: string, owner = "operador"): string | null {
    const { parent, name } = this.parentOf(absPath);
    if (!parent) return "no existe el directorio destino";
    const existing = parent.children[name];
    if (existing && existing.type === "dir") return "es un directorio";
    parent.children[name] = file(name, content, { owner, exec: existing?.type === "file" ? existing.exec : false });
    return null;
  }

  mkdir(absPath: string): string | null {
    const { parent, name } = this.parentOf(absPath);
    if (!parent) return "no existe la ruta padre";
    if (parent.children[name]) return "el archivo ya existe";
    parent.children[name] = dir(name);
    return null;
  }

  rm(absPath: string, recursive: boolean): string | null {
    const { parent, name } = this.parentOf(absPath);
    if (!parent || !parent.children[name]) return "no existe el archivo o el directorio";
    const node = parent.children[name];
    if (node.type === "dir" && Object.keys(node.children).length > 0 && !recursive) return "es un directorio";
    delete parent.children[name];
    return null;
  }
}

// Log de accesos determinista: 10.13.37.66 es la IP que más FALLA.
function buildAccessLog(): string {
  const noise = ["192.168.0.5", "172.16.4.9", "10.0.0.23", "45.61.7.2", "190.22.8.14", "8.8.4.4"];
  const attacker = "10.13.37.66";
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const lines: string[] = [];
  for (let i = 0; i < 220; i++) {
    const ip = noise[Math.floor(rnd() * noise.length)];
    const est = rnd() < 0.25 ? "EXITO" : "FALLO";
    const mm = String(Math.floor(rnd() * 60)).padStart(2, "0");
    const ss = String(Math.floor(rnd() * 60)).padStart(2, "0");
    lines.push(`2026-07-16T05:${mm}:${ss} sshd ${est} login usuario=admin desde ${ip}`);
  }
  for (let i = 0; i < 90; i++) {
    const mm = String(Math.floor(rnd() * 60)).padStart(2, "0");
    const ss = String(Math.floor(rnd() * 60)).padStart(2, "0");
    lines.push(`2026-07-16T05:${mm}:${ss} sshd FALLO login usuario=root desde ${attacker}`);
  }
  // barajado determinista
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [lines[i], lines[j]] = [lines[j], lines[i]];
  }
  return lines.join("\n");
}

function buildSystemLog(): string {
  const out: string[] = [];
  for (let i = 1; i <= 48; i++) {
    const mm = String(Math.floor(i / 60) % 60).padStart(2, "0");
    const ss = String(i % 60).padStart(2, "0");
    out.push(`2026-07-16T06:${mm}:${ss} sistema INFO ciclo ${i} ok`);
  }
  out.push("2026-07-16T06:59:58 sistema WARN última anomalía registrada; sector estabilizado");
  out.push(`2026-07-16T06:59:59 sistema NOTE código de recuperación del registro: ${flagOf(2)}`);
  return out.join("\n");
}

export function buildStation(): FileSystem {
  const bienvenida = `================================================================
  ESTACIÓN V-SANDBOX · registro de acceso del operador
================================================================
Bienvenido, operador. Si estás leyendo esto es que aprendiste a
listar archivos ocultos (ls -a) y a leerlos (cat). Buen comienzo.

Tu primer código de acceso:

    ${flagOf(0)}

Envíalo con:  mission submit ${flagOf(0)}
================================================================`;

  const recuperarSh = `#!/usr/bin/env bash
echo "  >> Rutina de recuperación de sistemas ejecutada correctamente."
echo "  >> Permisos restaurados. Código: ${flagOf(5)}"`;

  const root = dir("", [
    dir("home", [
      dir("operador", [
        file(".bienvenida", bienvenida),
        file("recuperar.sh", recuperarSh, {
          exec: false,
          run: () =>
            `\n  >> Rutina de recuperación de sistemas ejecutada correctamente.\n  >> Permisos restaurados. Código:\n\n     ${flagOf(5)}\n`,
        }),
      ]),
    ]),
    dir("root", []),
    dir("opt", [
      dir("estacion", [
        dir("bitacora", [
          file("entrada-001.txt", "[BITÁCORA 001] Rutina de arranque completada. Sin novedades."),
          file("entrada-017.txt", "[BITÁCORA 017] Consumo de energía nominal. Turbinas estables."),
          file(
            "entrada-042.txt",
            `[BITÁCORA 042] ANOMALÍA detectada en el módulo de acceso.\nSe aisló el sector. Código de reconocimiento para el operador:\n\n    ${flagOf(1)}`,
            { owner: "root" },
          ),
          file("entrada-088.txt", "[BITÁCORA 088] Café de la sala de control: agotado. Prioridad baja."),
        ]),
        dir("logs", [
          file("sistema.log", buildSystemLog(), { owner: "root" }),
          file("acceso.log", buildAccessLog(), { owner: "root" }),
        ]),
        dir("deposito", [
          dir("sector-1", [file("notas.txt", "inventario rutinario, nada relevante", { owner: "root" })]),
          dir("sector-3", [file("notas.txt", "inventario rutinario, nada relevante", { owner: "root" })]),
          dir("sector-7", [
            dir("gabinete-a", [file("notas.txt", "inventario rutinario, nada relevante", { owner: "root" })]),
            dir("gabinete-c", [
              dir("caja-02", [file("notas.txt", "inventario rutinario, nada relevante", { owner: "root" })]),
              dir("caja-14", [
                file(
                  "olvidado.txt",
                  `Nota para mí mismo (NO dejar esto aquí):\nCLAVE_MAESTRA=${flagOf(3)}`,
                  { owner: "root" },
                ),
              ]),
            ]),
          ]),
        ]),
        dir("bin", [
          file("recuperar-root", "#!/usr/bin/env bash\n# recuperación de privilegios", {
            exec: true,
            owner: "root",
            run: (fs) => {
              fs.mkfile("/root/flag_final.txt", flagOf(6) + "\n", "root");
              return `\n  ██████  CONTROL ROOT RESTAURADO  ██████\n  Ejecutando como: root  (uid=0)\n\n  Flag final:  ${flagOf(6)}\n`;
            },
          }),
        ]),
      ]),
    ]),
  ]);

  return new FileSystem(root);
}
