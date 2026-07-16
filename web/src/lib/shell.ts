// shell.ts — mini-intérprete de comandos sobre el VFS de la estación.
// Soporta lo necesario para resolver los 7 niveles + exploración libre, con pipes.
import { FileSystem, FSNode, normalize } from "./vfs";

export interface ShellResult {
  output: string;
  submit?: string; // flag enviada con `mission submit ...`
  cleared?: boolean;
}

const HOME = "/home/operador";

// tokeniza respetando comillas simples/dobles
function tokenize(s: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q: '"' | "'" | null = null;
  for (const ch of s) {
    if (q) {
      if (ch === q) q = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") q = ch;
    else if (/\s/.test(ch)) {
      if (cur) out.push(cur), (cur = "");
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// separa por | respetando comillas
function splitPipes(s: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let q: string | null = null;
  for (const ch of s) {
    if (q) {
      cur += ch;
      if (ch === q) q = null;
    } else if (ch === '"' || ch === "'") {
      q = ch;
      cur += ch;
    } else if (ch === "|") {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

const NF = ""; // marcador interno para $NF

export class Shell {
  fs: FileSystem;
  cwd = HOME;
  constructor(fs: FileSystem) {
    this.fs = fs;
  }

  prompt(): string {
    const p = this.cwd === HOME ? "~" : this.cwd.replace(HOME, "~");
    return `operador@estacion:${p}$`;
  }

  private lines(stdin: string): string[] {
    return stdin.length ? stdin.split("\n") : [];
  }

  private walk(absPath: string, cb: (path: string, node: FSNode) => void) {
    const node = this.fs.get(absPath);
    if (!node) return;
    const rec = (path: string, n: FSNode) => {
      cb(path, n);
      if (n.type === "dir") for (const k of Object.keys(n.children).sort()) rec(path + "/" + k, n.children[k]);
    };
    rec(absPath, node);
  }

  // ── ejecuta una línea completa (con pipes) ────────────────────────────────
  exec(line: string): ShellResult {
    const raw = line.trim();
    if (!raw) return { output: "" };

    // comandos que no van en pipe
    const firstTok = tokenize(raw)[0];
    if (firstTok === "clear") return { output: "", cleared: true };
    if (firstTok === "cd") return { output: this.cmd_cd(tokenize(raw).slice(1)) };
    if (firstTok === "mission") return this.cmd_mission(tokenize(raw).slice(1));

    // redirección al final:  ... > archivo   |   ... >> archivo
    let work = raw;
    let redirect: { append: boolean; path: string } | null = null;
    const rd = work.match(/\s(>>?)\s*(\S+)\s*$/);
    if (rd) {
      redirect = { append: rd[1] === ">>", path: rd[2] };
      work = work.slice(0, rd.index);
    }

    const stages = splitPipes(work);
    let stdin = "";
    let output = "";
    for (let i = 0; i < stages.length; i++) {
      const toks = tokenize(stages[i]);
      if (toks.length === 0) continue;
      const res = this.run(toks[0], toks.slice(1), stdin);
      stdin = res;
      output = res;
    }

    if (redirect) {
      const abs = normalize(this.cwd, redirect.path);
      const prev = redirect.append ? (this.fs.get(abs)?.type === "file" ? (this.fs.get(abs) as any).content + "\n" : "") : "";
      const err = this.fs.writeFile(abs, prev + output);
      return { output: err ? `bash: ${redirect.path}: ${err}` : "" };
    }
    return { output };
  }

  private run(cmd: string, args: string[], stdin: string): string {
    switch (cmd) {
      case "pwd": return this.cwd;
      case "whoami": return "operador";
      case "hostname": return "estacion";
      case "id": return "uid=1000(operador) gid=1000(operador) grupos=1000(operador)";
      case "echo": return args.join(" ");
      case "ls": return this.cmd_ls(args);
      case "cat": case "bat": case "less": case "more": return this.cmd_cat(args, stdin);
      case "head": return this.cmd_headtail(args, stdin, "head");
      case "tail": return this.cmd_headtail(args, stdin, "tail");
      case "grep": return this.cmd_grep(args, stdin, false);
      case "rg": return this.cmd_grep(args, stdin, true);
      case "find": return this.cmd_find(args);
      case "fd": return this.cmd_fd(args);
      case "sort": return this.cmd_sort(args, stdin);
      case "uniq": return this.cmd_uniq(args, stdin);
      case "wc": return this.cmd_wc(args, stdin);
      case "awk": return this.cmd_awk(args, stdin);
      case "chmod": return this.cmd_chmod(args);
      case "sudo": return this.cmd_sudo(args);
      case "tree": return this.cmd_tree(args);
      case "mkdir": return this.cmd_mkdir(args);
      case "touch": return this.cmd_touch(args);
      case "rm": return this.cmd_rm(args);
      case "cp": return this.cmd_cpmv(args, false);
      case "mv": return this.cmd_cpmv(args, true);
      case "uname": return args.includes("-a") ? "Linux estacion 6.1.0-vsbx x86_64 GNU/Linux" : "Linux";
      case "date": return "mié jul 16 06:00:00 UTC 2026";
      case "env": case "printenv": return "USER=operador\nHOME=/home/operador\nSHELL=/bin/bash\nPWD=" + this.cwd + "\nPATH=/usr/local/bin:/usr/bin:/bin";
      case "export": case "unset": case ":": return "";
      case "which": return args[0] && COMMANDS.includes(args[0]) ? `/usr/bin/${args[0]}` : `which: no se encontró ${args[0] ?? ""}`;
      case "exit": case "logout": return "Sigues en la estación (esto es una simulación). Cierra la pestaña para salir.";
      case "help": return this.cmd_help();
      case "man": return `Sin páginas man en la estación. Prueba: ${args[0] ?? "<cmd>"} --help  ·  o el moderno: tldr ${args[0] ?? ""}`.trim();
      case "tldr": return `tldr ${args[0] ?? ""}: resumen rápido no disponible offline. Usa la guía de la misión.`;
      case "history": return "(historial no disponible en la simulación)";
      default:
        if (cmd.startsWith("./") || cmd.startsWith("/") || cmd.startsWith("~")) return this.execFile(cmd);
        return `bash: ${cmd}: comando no encontrado`;
    }
  }

  // ── comandos ──────────────────────────────────────────────────────────────
  private cmd_cd(args: string[]): string {
    const target = args[0] ? normalize(this.cwd, args[0]) : HOME;
    const node = this.fs.get(target);
    if (!node) return `cd: ${args[0]}: No existe el archivo o el directorio`;
    if (node.type !== "dir") return `cd: ${args[0]}: No es un directorio`;
    this.cwd = target || "/";
    return "";
  }

  private cmd_ls(args: string[]): string {
    const flags = args.filter((a) => a.startsWith("-")).join("");
    const all = flags.includes("a");
    const long = flags.includes("l");
    const paths = args.filter((a) => !a.startsWith("-"));
    const target = normalize(this.cwd, paths[0] ?? ".");
    const node = this.fs.get(target);
    if (!node) return `ls: no se puede acceder a '${paths[0]}': No existe el archivo o el directorio`;

    let entries: { name: string; node: FSNode | null }[];
    if (node.type === "file") entries = [{ name: node.name, node }];
    else {
      const names = Object.keys(node.children).filter((n) => all || !n.startsWith("."));
      names.sort((a, b) => a.replace(/^\./, "").localeCompare(b.replace(/^\./, "")));
      if (all) names.unshift(".", "..");
      entries = names.map((n) => ({ name: n, node: n === "." || n === ".." ? null : node.children[n] }));
    }

    if (!long) {
      return entries
        .map((e) => (e.node?.type === "dir" || e.name === "." || e.name === ".." ? e.name + "/" : e.name))
        .join("  ");
    }
    const rows = entries.map((e) => {
      const n = e.node;
      const isDir = !n || n.type === "dir";
      const mode = !n
        ? "drwxr-xr-x"
        : n.type === "dir"
          ? "drwxr-xr-x"
          : n.exec
            ? "-rwxr-xr-x"
            : "-rw-r--r--";
      const owner = !n ? "operador" : (n as any).owner ?? "operador";
      const size = n && n.type === "file" ? n.content.length : 4096;
      const name = isDir && e.name !== "." && e.name !== ".." ? e.name + "/" : e.name;
      return `${mode} 1 ${owner} ${owner} ${String(size).padStart(5)} jul 16 06:00 ${name}`;
    });
    return `total ${entries.length}\n` + rows.join("\n");
  }

  private readFileLines(path: string): string[] | { err: string } {
    const abs = normalize(this.cwd, path);
    const node = this.fs.get(abs);
    if (!node) return { err: `No existe el archivo o el directorio` };
    if (node.type === "dir") return { err: `Es un directorio` };
    return node.content.split("\n");
  }

  private cmd_cat(args: string[], stdin: string): string {
    const files = args.filter((a) => !a.startsWith("-"));
    if (files.length === 0) return stdin;
    const out: string[] = [];
    for (const f of files) {
      const r = this.readFileLines(f);
      if ("err" in r) out.push(`cat: ${f}: ${r.err}`);
      else out.push(r.join("\n"));
    }
    return out.join("\n");
  }

  private cmd_headtail(args: string[], stdin: string, mode: "head" | "tail"): string {
    let n = 10;
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "-n") n = parseInt(args[++i], 10) || 10;
      else if (/^-\d+$/.test(a)) n = parseInt(a.slice(1), 10);
      else if (!a.startsWith("-")) files.push(a);
    }
    const src = files.length ? (() => {
      const r = this.readFileLines(files[0]);
      return "err" in r ? null : r;
    })() : this.lines(stdin);
    if (src === null) return `${mode}: no se puede abrir '${files[0]}'`;
    return (mode === "head" ? src.slice(0, n) : src.slice(-n)).join("\n");
  }

  private cmd_grep(args: string[], stdin: string, recursiveDefault: boolean): string {
    const flags = new Set<string>();
    let pattern = "";
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a.startsWith("-") && a.length > 1 && !/^-\d/.test(a)) {
        a.slice(1).split("").forEach((f) => flags.add(f));
      } else if (!pattern) pattern = a;
      else files.push(a);
    }
    const recursive = flags.has("r") || (recursiveDefault && files.length > 0);
    const ci = flags.has("i");
    const inv = flags.has("v");
    const only = flags.has("o");
    const count = flags.has("c");
    const num = flags.has("n");
    const useRe = flags.has("E") || only;
    let re: RegExp | null = null;
    if (useRe) try { re = new RegExp(pattern, ci ? "i" : ""); } catch { re = null; }
    const test = (line: string) => {
      if (re) return re.test(line);
      return ci ? line.toLowerCase().includes(pattern.toLowerCase()) : line.includes(pattern);
    };

    type Src = { path?: string; lines: string[] };
    const sources: Src[] = [];
    if (files.length === 0) sources.push({ lines: this.lines(stdin) });
    else
      for (const f of files) {
        const abs = normalize(this.cwd, f);
        const node = this.fs.get(abs);
        if (!node) { sources.push({ path: f, lines: [`__ERR__grep: ${f}: No existe el archivo o el directorio`] }); continue; }
        if (node.type === "dir") {
          if (recursive) this.walk(abs, (p, n) => { if (n.type === "file") sources.push({ path: p, lines: n.content.split("\n") }); });
          else sources.push({ path: f, lines: [`__ERR__grep: ${f}: Es un directorio`] });
        } else sources.push({ path: f, lines: node.content.split("\n") });
      }

    const showPath = recursive || files.length > 1;
    const out: string[] = [];
    let total = 0;
    for (const s of sources) {
      let ln = 0;
      for (const line of s.lines) {
        ln++;
        if (line.startsWith("__ERR__")) { out.push(line.replace("__ERR__", "")); continue; }
        let hit = test(line);
        if (inv) hit = !hit;
        if (!hit) continue;
        total++;
        if (count) continue;
        let text = line;
        if (only && re) { const m = line.match(re); text = m ? m[0] : ""; }
        const prefix = (showPath && s.path ? s.path + ":" : "") + (num ? ln + ":" : "");
        out.push(prefix + text);
      }
    }
    if (count) return String(total);
    return out.join("\n");
  }

  private cmd_find(args: string[]): string {
    const start = normalize(this.cwd, args[0] && !args[0].startsWith("-") ? args[0] : ".");
    let nameGlob: RegExp | null = null;
    let typeF: "f" | "d" | null = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "-name") nameGlob = globToRe(args[++i] ?? "");
      if (args[i] === "-type") typeF = (args[++i] as "f" | "d") ?? null;
    }
    const startNode = this.fs.get(start);
    if (!startNode) return `find: '${args[0]}': No existe el archivo o el directorio`;
    const out: string[] = [];
    this.walk(start, (p, n) => {
      if (typeF === "f" && n.type !== "file") return;
      if (typeF === "d" && n.type !== "dir") return;
      const base = p.split("/").pop() ?? "";
      if (nameGlob && !nameGlob.test(base)) return;
      out.push(p);
    });
    return out.join("\n");
  }

  private cmd_fd(args: string[]): string {
    const pos = args.filter((a) => !a.startsWith("-"));
    const pattern = pos[0] ?? "";
    const start = normalize(this.cwd, pos[1] ?? ".");
    let re: RegExp; try { re = new RegExp(pattern, "i"); } catch { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); }
    const out: string[] = [];
    this.walk(start, (p, _n) => {
      if (p === start) return;
      const base = p.split("/").pop() ?? "";
      if (re.test(base)) out.push(p.replace(start.replace(/\/$/, "") + "/", ""));
    });
    return out.join("\n");
  }

  private cmd_sort(args: string[], stdin: string): string {
    const numeric = args.some((a) => a.includes("n") && a.startsWith("-"));
    const reverse = args.some((a) => a.includes("r") && a.startsWith("-"));
    const files = args.filter((a) => !a.startsWith("-"));
    let lines = files.length ? (() => { const r = this.readFileLines(files[0]); return "err" in r ? [] : r; })() : this.lines(stdin);
    lines = [...lines];
    lines.sort((a, b) => (numeric ? parseFloat(a) - parseFloat(b) || a.localeCompare(b) : a.localeCompare(b)));
    if (reverse) lines.reverse();
    return lines.join("\n");
  }

  private cmd_uniq(args: string[], stdin: string): string {
    const count = args.some((a) => a.startsWith("-") && a.includes("c"));
    const lines = this.lines(stdin);
    const out: string[] = [];
    let prev: string | null = null;
    let c = 0;
    const flush = () => { if (prev !== null) out.push(count ? `${String(c).padStart(7)} ${prev}` : prev); };
    for (const l of lines) {
      if (l === prev) c++;
      else { flush(); prev = l; c = 1; }
    }
    flush();
    return out.join("\n");
  }

  private cmd_wc(args: string[], stdin: string): string {
    const onlyLines = args.some((a) => a.startsWith("-") && a.includes("l"));
    const files = args.filter((a) => !a.startsWith("-"));
    const content = files.length ? (() => { const r = this.readFileLines(files[0]); return "err" in r ? "" : r.join("\n"); })() : stdin;
    const linesN = content.length ? content.split("\n").length : 0;
    if (onlyLines) return String(linesN);
    const words = content.split(/\s+/).filter(Boolean).length;
    return `${linesN} ${words} ${content.length}`;
  }

  private cmd_awk(args: string[], stdin: string): string {
    const prog = args.find((a) => a.includes("{")) ?? "";
    const files = args.filter((a) => a !== prog && !a.startsWith("-"));
    const content: string[] = files.length ? (() => { const r = this.readFileLines(files[0]); return "err" in r ? [] : r; })() : this.lines(stdin);
    // soporta {print $N}, {print $NF}, {print $0}, {print}
    const m = prog.match(/\{\s*print\s*([^}]*)\}/);
    const spec = (m?.[1] ?? "$0").trim().replace(/\$NF/g, NF);
    return content
      .map((line) => {
        const fields = line.trim().split(/\s+/);
        if (spec === "" || spec === "$0") return line;
        return spec
          .split(",")
          .map((tok) => {
            tok = tok.trim();
            if (tok === NF) return fields[fields.length - 1] ?? "";
            const fm = tok.match(/^\$(\d+)$/);
            if (fm) { const i = parseInt(fm[1], 10); return i === 0 ? line : fields[i - 1] ?? ""; }
            return tok.replace(/^["']|["']$/g, "");
          })
          .join(" ");
      })
      .join("\n");
  }

  private cmd_chmod(args: string[]): string {
    const mode = args[0];
    const target = args[1];
    if (!mode || !target) return "chmod: faltan operandos. Uso: chmod +x archivo";
    const node = this.fs.get(normalize(this.cwd, target));
    if (!node) return `chmod: no se puede acceder a '${target}': No existe el archivo o el directorio`;
    if (node.type !== "file") return "";
    if (/x/.test(mode) && /\+/.test(mode)) node.exec = true;
    else if (/x/.test(mode) && /-/.test(mode)) node.exec = false;
    else if (/^\d{3,4}$/.test(mode)) node.exec = (parseInt(mode.slice(-3, -2), 10) & 1) === 1;
    return "";
  }

  private cmd_sudo(args: string[]): string {
    if (args[0] === "-l") {
      return [
        "El usuario operador puede ejecutar los siguientes comandos en estacion:",
        "    (root) NOPASSWD: /opt/estacion/bin/recuperar-root",
      ].join("\n");
    }
    const cmdPath = normalize(this.cwd, args[0] ?? "");
    const ALLOWED = "/opt/estacion/bin/recuperar-root";
    if (cmdPath === ALLOWED) {
      const node = this.fs.get(cmdPath);
      if (node && node.type === "file" && node.run) return node.run(this.fs);
      return "";
    }
    return `Lo siento, el usuario operador no tiene permiso para ejecutar '${args[0] ?? ""}' como root en estacion.`;
  }

  private execFile(token: string): string {
    const abs = normalize(this.cwd, token);
    const node = this.fs.get(abs);
    if (!node) return `bash: ${token}: No existe el archivo o el directorio`;
    if (node.type === "dir") return `bash: ${token}: Es un directorio`;
    if (!node.exec) return `bash: ${token}: Permiso denegado`;
    return node.run ? node.run(this.fs) : "";
  }

  private cmd_mkdir(args: string[]): string {
    const targets = args.filter((a) => !a.startsWith("-"));
    if (!targets.length) return "mkdir: falta un operando";
    const out: string[] = [];
    for (const t of targets) {
      const err = this.fs.mkdir(normalize(this.cwd, t));
      if (err) out.push(`mkdir: no se puede crear el directorio '${t}': ${err}`);
    }
    return out.join("\n");
  }

  private cmd_touch(args: string[]): string {
    const targets = args.filter((a) => !a.startsWith("-"));
    for (const t of targets) {
      const abs = normalize(this.cwd, t);
      if (!this.fs.get(abs)) this.fs.writeFile(abs, "");
    }
    return "";
  }

  private cmd_rm(args: string[]): string {
    const rec = args.some((a) => a.startsWith("-") && (a.includes("r") || a.includes("R")));
    const targets = args.filter((a) => !a.startsWith("-"));
    const out: string[] = [];
    for (const t of targets) {
      const err = this.fs.rm(normalize(this.cwd, t), rec);
      if (err) out.push(`rm: no se puede borrar '${t}': ${err}`);
    }
    return out.join("\n");
  }

  private cmd_cpmv(args: string[], move: boolean): string {
    const pos = args.filter((a) => !a.startsWith("-"));
    if (pos.length < 2) return `${move ? "mv" : "cp"}: faltan operandos`;
    const src = normalize(this.cwd, pos[0]);
    const node = this.fs.get(src);
    if (!node || node.type !== "file") return `${move ? "mv" : "cp"}: '${pos[0]}': no es un archivo válido`;
    let dst = normalize(this.cwd, pos[1]);
    const dstNode = this.fs.get(dst);
    if (dstNode && dstNode.type === "dir") dst = dst + "/" + (node.name);
    this.fs.writeFile(dst, node.content);
    if (move) this.fs.rm(src, false);
    return "";
  }

  private cmd_tree(args: string[]): string {
    const start = normalize(this.cwd, args[0] ?? ".");
    const node = this.fs.get(start);
    if (!node || node.type !== "dir") return `${args[0] ?? "."}`;
    const out: string[] = [args[0] ?? "."];
    const rec = (n: FSNode, prefix: string) => {
      if (n.type !== "dir") return;
      const keys = Object.keys(n.children).filter((k) => !k.startsWith(".")).sort();
      keys.forEach((k, i) => {
        const last = i === keys.length - 1;
        const child = n.children[k];
        out.push(`${prefix}${last ? "└── " : "├── "}${k}${child.type === "dir" ? "/" : ""}`);
        rec(child, prefix + (last ? "    " : "│   "));
      });
    };
    rec(node, "");
    return out.join("\n");
  }

  private cmd_mission(args: string[]): ShellResult {
    if (args[0] === "submit" && args[1]) return { output: "", submit: args[1] };
    if (args[0] === "hint") return { output: "» Pide pistas en el panel de la derecha, o en el mapa de la misión." };
    if (args[0] === "map") return { output: "» Abre el MAPA con el botón de arriba para ver tu progreso." };
    return {
      output:
        "mission — usa el panel de la derecha para enviar flags, o aquí: mission submit VSBX{...}",
    };
  }

  /** Autocompletado para Tab: comandos en la 1ª posición, rutas después. */
  completions(line: string): string[] {
    const endsSpace = /\s$/.test(line);
    const toks = tokenize(line);
    const isCmd = toks.length === 0 || (toks.length === 1 && !endsSpace);
    if (isCmd) {
      const p = endsSpace ? "" : toks[0] ?? "";
      return COMMANDS.filter((c) => c.startsWith(p)).sort();
    }
    const partial = endsSpace ? "" : toks[toks.length - 1] ?? "";
    const slash = partial.lastIndexOf("/");
    const dirPart = slash >= 0 ? partial.slice(0, slash + 1) : "";
    const base = slash >= 0 ? partial.slice(slash + 1) : partial;
    const node = this.fs.get(normalize(this.cwd, dirPart || "."));
    if (!node || node.type !== "dir") return [];
    return Object.keys(node.children)
      .filter((n) => n.startsWith(base) && (base.startsWith(".") || !n.startsWith(".")))
      .sort()
      .map((n) => dirPart + n + (node.children[n].type === "dir" ? "/" : ""));
  }

  private cmd_help(): string {
    return [
      "Comandos disponibles en la estación (TAB autocompleta):",
      "  navegación : pwd  ls  ls -a  ls -la  cd  tree",
      "  leer       : cat  bat  less  head  tail  (tail -n 5)",
      "  buscar     : grep  grep -r  rg  find  fd",
      "  procesar   : | (pipe)  sort  uniq -c  wc -l  awk '{print $NF}'  > archivo",
      "  archivos   : mkdir  touch  rm  cp  mv  echo texto > archivo",
      "  permisos   : ls -l  chmod +x  ./archivo",
      "  privilegios: sudo -l  sudo <comando>",
      "  sistema    : whoami  id  uname -a  date  env",
      "  misión     : mission · mission hint · mission map · mission submit VSBX{...}",
      "  utilidades : clear  help  history  (↑/↓ historial · Ctrl+L limpiar)",
    ].join("\n");
  }
}

export const COMMANDS = [
  "pwd", "whoami", "id", "hostname", "uname", "date", "env", "printenv", "which", "echo",
  "ls", "cd", "tree", "cat", "bat", "less", "more", "head", "tail",
  "grep", "rg", "find", "fd", "sort", "uniq", "wc", "awk",
  "chmod", "mkdir", "touch", "rm", "cp", "mv", "sudo",
  "clear", "help", "man", "tldr", "history", "mission", "exit",
];

function globToRe(glob: string): RegExp {
  const re = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${re}$`, "i");
}
