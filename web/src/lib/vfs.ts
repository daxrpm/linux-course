// vfs.ts — sistema de archivos virtual de la estación V-Sandbox.
// Replica en el navegador el mundo que plant.sh construye en el contenedor real,
// para que la terminal simulada se sienta idéntica a la de SSH.
import { levels, station } from "../data/levels.generated";
import { b64encode } from "./b64";
import { sha256 } from "./sha256";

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
  /** si es un archivo empaquetado (.tar.gz), su contenido virtual: nombre -> texto */
  pack?: Record<string, string>;
}
export type FSNode = DirNode | FileNode;

export interface SerializedDirNode {
  type: "dir";
  name: string;
  children: Record<string, SerializedFSNode>;
}

export interface SerializedFileNode {
  type: "file";
  name: string;
  content: string;
  exec: boolean;
  owner: string;
  pack?: Record<string, string>;
}

export type SerializedFSNode = SerializedDirNode | SerializedFileNode;

const flagOf = (id: number) => levels.find((l) => l.id === id)!.flag;

function dir(name: string, children: FSNode[] = []): DirNode {
  const map: Record<string, FSNode> = {};
  for (const c of children) map[c.name] = c;
  return { type: "dir", name, children: map };
}
function file(
  name: string,
  content: string,
  opts: Partial<Pick<FileNode, "exec" | "owner" | "run" | "pack">> = {},
): FileNode {
  return { type: "file", name, content, exec: opts.exec ?? false, owner: opts.owner ?? "operador", run: opts.run, pack: opts.pack };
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

  /** Snapshot puro y serializable. Los programas `run` se restauran desde el mundo base. */
  snapshot(): SerializedDirNode {
    const serialize = (node: FSNode): SerializedFSNode => {
      if (node.type === "file") {
        return {
          type: "file",
          name: node.name,
          content: node.content,
          exec: node.exec,
          owner: node.owner,
          ...(node.pack ? { pack: { ...node.pack } } : {}),
        };
      }
      return {
        type: "dir",
        name: node.name,
        children: Object.fromEntries(Object.entries(node.children).map(([name, child]) => [name, serialize(child)])),
      };
    };
    return serialize(this.root) as SerializedDirNode;
  }

  /**
   * Rehidrata un snapshot sobre la estación recién construida. Si un archivo conocido
   * tenía comportamiento ejecutable, conserva su función `run`; los archivos creados
   * por el operador siguen siendo sólo datos.
   */
  restore(snapshot: SerializedDirNode): void {
    const hydrate = (saved: SerializedFSNode, base?: FSNode): FSNode => {
      if (saved.type === "file") {
        const baseFile = base?.type === "file" ? base : undefined;
        return file(saved.name, saved.content, {
          exec: saved.exec,
          owner: saved.owner,
          pack: saved.pack ? { ...saved.pack } : undefined,
          run: baseFile?.run,
        });
      }

      const baseDir = base?.type === "dir" ? base : undefined;
      const children: FSNode[] = Object.entries(saved.children).map(([name, child]) =>
        hydrate(child, baseDir?.children[name]),
      );
      return dir(saved.name, children);
    };

    this.root = hydrate(snapshot, this.root) as DirNode;
  }
}

// Log de accesos determinista: 10.13.37.66 es la IP que más FALLA.
function buildAccessLog(): string {
  const noise = ["192.168.0.5", "172.16.4.9", "10.0.0.23", "45.61.7.2", "190.22.8.14", "8.8.4.4"];
  const attacker = station.threat.attackerIp;
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const lines: string[] = [];
  for (let i = 0; i < station.fixtures.accessNoiseLines; i++) {
    const ip = noise[Math.floor(rnd() * noise.length)];
    const est = rnd() < 0.25 ? "EXITO" : "FALLO";
    const mm = String(Math.floor(rnd() * 60)).padStart(2, "0");
    const ss = String(Math.floor(rnd() * 60)).padStart(2, "0");
    lines.push(`2026-07-16T05:${mm}:${ss} sshd ${est} login usuario=admin desde ${ip}`);
  }
  for (let i = 0; i < station.fixtures.accessAttackLines; i++) {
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

// ── Acto II ─────────────────────────────────────────────────────────────────

// Nivel 9: tarea de cron con el payload del implante escondido en base64.
function buildCron(): string {
  const payload = [
    `# implante de persistencia del intruso ${station.threat.attackerIp}`,
    "# si estas leyendo esto, decodificaste mi refuerzo. bien jugado, operador.",
    `# ${flagOf(9)}`,
    `nohup minero-x --stratum ${station.threat.attackerIp}:${station.threat.beaconPort} >/dev/null 2>&1 &`,
  ].join("\n");
  const b64 = b64encode(payload);
  return [
    "# refuerzo automatico de sesion — generado por el sistema (NO TOCAR)",
    "SHELL=/bin/bash",
    `*/5 * * * * operador echo ${b64} | base64 -d | bash`,
    "",
  ].join("\n");
}

// Nivel 10: manifiesto forense. Solo la evidencia auténtica coincide con su hash;
// las otras dos fueron manipuladas (hash del manifiesto ≠ hash real del archivo).
const EVID_01 = "Registro de temperatura del reactor. Valores nominales. Sin relevancia forense.";
const EVID_02 = `Evidencia asegurada. Cadena de custodia intacta.\nDentro del botin, la unica pieza no manipulada.\n${flagOf(10)}`;
const EVID_03 = "Inventario de consumibles de la sala de control. Cafe: agotado. Sin relevancia.";
function buildManifiesto(): string {
  const bogus = "0000000000000000000000000000000000000000000000000000000000000000";
  return [
    `${bogus}  evidencia-01.txt`,
    `${sha256(EVID_02)}  evidencia-02.txt`,
    `${bogus}  evidencia-03.txt`,
    "",
    "# El archivo cuyo hash real coincida con esta linea es el autentico.",
  ].join("\n");
}

// Nivel 12: verificador del blindaje. Solo entrega la flag si el operador ya
// neutralizo el proceso (nivel 7), corto la persistencia (nivel 9) y escribio el
// parche. Lee el estado directamente del sistema de archivos.
function verificarParche(fs: FileSystem): string {
  const killed = !!fs.get("/home/operador/proceso-eliminado.txt");
  const cronGone = !fs.get("/etc/cron.d/refuerzo");
  const conf = fs.get("/home/operador/parche.conf");
  const patched = conf?.type === "file" && /blindaje\s*=\s*activo/.test(conf.content);
  const line = (ok: boolean, txt: string) => `    [${ok ? "OK" : "!!"}] ${txt}`;
  const head = "\n  ▶ VERIFICADOR DE BLINDAJE — Operación V-Sandbox\n";
  if (killed && cronGone && patched) {
    return (
      head +
      line(true, "proceso intruso neutralizado") + "\n" +
      line(true, "persistencia (cron) erradicada") + "\n" +
      line(true, "parche de blindaje aplicado") + "\n\n" +
      `  ██████  ESTACIÓN BLINDADA  ██████\n  Flag final:  ${flagOf(12)}\n`
    );
  }
  return (
    head +
    line(killed, "proceso intruso neutralizado  (nivel 7: ps aux → kill)") + "\n" +
    line(cronGone, "persistencia (cron) erradicada  (nivel 9: sudo /opt/estacion/bin/cortar-persistencia)") + "\n" +
    line(!!patched, "parche escrito  (echo 'blindaje=activo' > ~/parche.conf)") + "\n\n" +
    "  Aún falta neutralizar algo. Revisa los pasos marcados con [!!] y vuelve a verificar.\n"
  );
}

function buildSystemLog(): string {
  const out: string[] = [];
  for (let i = 1; i <= station.fixtures.systemLogLines; i++) {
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

  const corruptedMsg = `[TRANSMISIÓN INTERCEPTADA · descifrado de caja invertido]
vsbx{mensaje-restaurado}
[fin de transmisión — restaura mayúsculas y guiones para leer el original]`;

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
    dir("etc", [
      dir("cron.d", [file("refuerzo", buildCron(), { owner: "root" })]),
    ]),
    dir("var", [
      dir("tmp", [
        file("botin.tar.gz", " [datos gzip comprimidos del botín del intruso]", {
          owner: "root",
          pack: {
            "evidencia-01.txt": EVID_01,
            "evidencia-02.txt": EVID_02,
            "evidencia-03.txt": EVID_03,
            "manifiesto.sha256": buildManifiesto(),
          },
        }),
      ]),
    ]),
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
        dir("comms", [file("auxilio.txt", corruptedMsg, { owner: "root" })]),
        dir("bin", [
          file("recuperar-root", "#!/usr/bin/env bash\n# recuperación de privilegios", {
            exec: true,
            owner: "root",
            run: (fs) => {
              fs.mkfile("/root/flag_final.txt", flagOf(6) + "\n", "root");
              return `\n  ██████  CONTROL ROOT RESTAURADO  ██████\n  Ejecutando como: root  (uid=0)\n\n  Flag final:  ${flagOf(6)}\n`;
            },
          }),
          file("verificar-parche", "#!/usr/bin/env bash\n# verificación de blindaje final", {
            exec: true,
            owner: "root",
            run: (fs) => verificarParche(fs),
          }),
          file("cortar-persistencia", "#!/usr/bin/env bash\n# corta la persistencia del cron (el archivo es de root)", {
            exec: true,
            owner: "root",
            run: (fs) => {
              const existed = !!fs.get("/etc/cron.d/refuerzo");
              if (existed) fs.rm("/etc/cron.d/refuerzo", false);
              return existed
                ? "Persistencia eliminada: /etc/cron.d/refuerzo\n"
                : "No hay persistencia activa. /etc/cron.d/refuerzo ya no existe.\n";
            },
          }),
        ]),
      ]),
    ]),
  ]);

  return new FileSystem(root);
}
