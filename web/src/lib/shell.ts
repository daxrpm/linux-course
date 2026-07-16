// shell.ts — mini-intérprete de comandos sobre el VFS de la estación.
// Soporta lo necesario para resolver los 13 niveles + exploración libre, con pipes.
import { FileSystem, FSNode, normalize, SerializedDirNode } from "./vfs";
import { b64decode, b64encode } from "./b64";
import { sha256 } from "./sha256";
import { levels, station } from "../data/levels.generated";

const flagOf = (id: number) => levels.find((l) => l.id === id)!.flag;

export interface ShellResult {
  output: string;
  submit?: string; // flag enviada con `mission submit ...`
  cleared?: boolean;
}

const HOME = station.identity.home;

// ── Acto II: procesos y red simulados ────────────────────────────────────────
export interface Proc {
  pid: number;
  user: string;
  cpu: number; // %CPU
  mem: number; // %MEM
  cmd: string;
}

export interface ShellSnapshot {
  version: 1;
  cwd: string;
  procs: Proc[];
  env: Record<string, string>;
  history: string[];
  lastStatus: number;
  fs: SerializedDirNode;
}
const MINER_PID = station.threat.minerPid;
function defaultProcs(): Proc[] {
  return [
    { pid: 1, user: "root", cpu: 0.0, mem: 0.1, cmd: "/sbin/init" },
    { pid: 320, user: "root", cpu: 0.0, mem: 0.4, cmd: "/usr/sbin/sshd -D" },
    { pid: 641, user: "operador", cpu: 0.0, mem: 0.2, cmd: "-bash" },
    { pid: MINER_PID, user: "operador", cpu: 98.7, mem: 12.3, cmd: `minero-x --stratum ${station.threat.attackerIp}:${station.threat.beaconPort}` },
    { pid: station.threat.beaconPid, user: "operador", cpu: 0.4, mem: 0.6, cmd: `baliza --listen 127.0.0.1:${station.threat.beaconPort}` },
  ];
}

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
  procs: Proc[] = defaultProcs();
  env: Record<string, string> = {
    USER: "operador",
    LOGNAME: "operador",
    HOME,
    SHELL: "/bin/bash",
    PATH: "/usr/local/bin:/usr/bin:/bin",
    LANG: "es_EC.UTF-8",
  };
  history: string[] = [];
  lastStatus = 0;
  constructor(fs: FileSystem) {
    this.fs = fs;
  }

  snapshot(): ShellSnapshot {
    return {
      version: 1,
      cwd: this.cwd,
      procs: this.procs.map((proc) => ({ ...proc })),
      env: { ...this.env },
      history: [...this.history].slice(-200),
      lastStatus: this.lastStatus,
      fs: this.fs.snapshot(),
    };
  }

  restore(snapshot: ShellSnapshot): void {
    if (!snapshot || snapshot.version !== 1) return;
    this.fs.restore(snapshot.fs);
    this.cwd = this.fs.get(snapshot.cwd)?.type === "dir" ? snapshot.cwd : HOME;
    this.procs = snapshot.procs.map((proc) => ({ ...proc }));
    this.env = { ...this.env, ...snapshot.env };
    this.history = [...snapshot.history].slice(-200);
    this.lastStatus = snapshot.lastStatus ?? 0;
  }

  // expande comodines (* ?) de un token contra el directorio correspondiente.
  // Como bash sin nullglob: si nada coincide, deja el token literal.
  private expand(args: string[]): string[] {
    const out: string[] = [];
    for (const a of args) {
      if (a.startsWith("-") || !/[*?]/.test(a)) { out.push(a); continue; }
      const slash = a.lastIndexOf("/");
      const dirPart = slash >= 0 ? a.slice(0, slash + 1) : "";
      const base = slash >= 0 ? a.slice(slash + 1) : a;
      const node = this.fs.get(normalize(this.cwd, dirPart || "."));
      if (!node || node.type !== "dir") { out.push(a); continue; }
      const re = globToRe(base);
      const hits = Object.keys(node.children)
        .filter((n) => (base.startsWith(".") || !n.startsWith(".")) && re.test(n))
        .sort()
        .map((n) => dirPart + n);
      out.push(...(hits.length ? hits : [a]));
    }
    return out;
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

    this.history.push(raw);
    this.history = this.history.slice(-200);

    // Sustituciones de entorno más habituales. Las variables desconocidas se
    // conservan para no romper expresiones como awk '{print $NF}'.
    const expanded = expandVariables(raw, (token, key) => {
      if (key === "?") return String(this.lastStatus);
      if (key === "PWD") return this.cwd;
      return Object.prototype.hasOwnProperty.call(this.env, key) ? this.env[key] : token;
    });

    // Secuencias básicas de Bash: comando ; comando, && y ||. El parser evita
    // separar operadores que estén dentro de comillas.
    const sequence = splitControl(expanded);
    if (sequence.length > 1) {
      const output: string[] = [];
      let previousOk = true;
      let submit: string | undefined;
      let cleared = false;
      for (const part of sequence) {
        if (part.operator === "&&" && !previousOk) continue;
        if (part.operator === "||" && previousOk) continue;
        const result = this.execStatement(part.command);
        if (result.output) output.push(result.output);
        if (result.submit) submit = result.submit;
        if (result.cleared) cleared = true;
        previousOk = !looksLikeError(result.output);
      }
      this.lastStatus = previousOk ? 0 : 1;
      return { output: output.join("\n"), ...(submit ? { submit } : {}), ...(cleared ? { cleared } : {}) };
    }

    const result = this.execStatement(expanded);
    this.lastStatus = looksLikeError(result.output) ? 1 : 0;
    return result;
  }

  private execStatement(raw: string): ShellResult {
    raw = raw.trim();

    // comandos que no van en pipe
    const firstTok = tokenize(raw)[0];
    if (firstTok === "clear") return { output: "", cleared: true };
    if (firstTok === "cd") return { output: this.cmd_cd(tokenize(raw).slice(1)) };
    if (firstTok === "mission") return this.cmd_mission(tokenize(raw).slice(1));

    // redirección al final:  ... > archivo   |   ... >> archivo
    let work = raw;
    let initialStdin = "";
    const inputRedirect = work.match(/\s<\s*(\S+)/);
    if (inputRedirect) {
      const source = this.readFileLines(inputRedirect[1]);
      if ("err" in source) return { output: `bash: ${inputRedirect[1]}: ${source.err}` };
      initialStdin = source.join("\n");
      work = work.slice(0, inputRedirect.index) + work.slice((inputRedirect.index ?? 0) + inputRedirect[0].length);
    }
    let redirect: { append: boolean; path: string } | null = null;
    const rd = work.match(/\s(>>?)\s*(\S+)\s*$/);
    if (rd) {
      redirect = { append: rd[1] === ">>", path: rd[2] };
      work = work.slice(0, rd.index);
    }

    const stages = splitPipes(work);
    let stdin = initialStdin;
    let output = "";
    for (let i = 0; i < stages.length; i++) {
      const toks = tokenize(stages[i]);
      if (toks.length === 0) continue;
      const res = this.run(toks[0], this.expand(toks.slice(1)), stdin);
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
      case "printf": return this.cmd_printf(args);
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
      case "ps": return this.cmd_ps(args);
      case "top": return this.cmd_top();
      case "kill": case "pkill": return this.cmd_kill(cmd, args);
      case "ss": case "netstat": return this.cmd_ss(args);
      case "curl": case "wget": return this.cmd_curl(cmd, args);
      case "base64": return this.cmd_base64(args, stdin);
      case "sha256sum": case "md5sum": return this.cmd_sha256(args, stdin);
      case "file": return this.cmd_file(args);
      case "tar": return this.cmd_tar(args);
      case "sed": return this.cmd_sed(args, stdin);
      case "cut": return this.cmd_cut(args, stdin);
      case "tr": return this.cmd_tr(args, stdin);
      case "tee": return this.cmd_tee(args, stdin);
      case "nl": return this.cmd_nl(args, stdin);
      case "tree": return this.cmd_tree(args);
      case "mkdir": return this.cmd_mkdir(args);
      case "touch": return this.cmd_touch(args);
      case "rm": return this.cmd_rm(args);
      case "cp": return this.cmd_cpmv(args, false);
      case "mv": return this.cmd_cpmv(args, true);
      case "uname": return args.includes("-a") ? "Linux estacion 6.1.0-vsbx x86_64 GNU/Linux" : "Linux";
      case "date": return new Intl.DateTimeFormat("es-EC", { dateStyle: "full", timeStyle: "medium", timeZone: "America/Guayaquil" }).format(new Date());
      case "uptime": return " 11:15:00 up 2 days,  3:42,  1 user,  load average: 0.08, 0.04, 0.01";
      case "free": return "               total        usado       libre  compartido  buff/cache  disponible\nMem:          262144       62464      145408        1024       54272      186368\nSwap:              0           0           0";
      case "df": return "S.ficheros     Tamaño Usados  Disp Uso% Montado en\noverlay           2.0G  128M  1.9G   7% /";
      case "du": return this.cmd_du(args);
      case "stat": return this.cmd_stat(args);
      case "env": return this.cmd_env(args);
      case "printenv": return args[0] ? this.env[args[0]] ?? "" : this.cmd_env([]);
      case "export": return this.cmd_export(args);
      case "unset": args.forEach((key) => delete this.env[key]); return "";
      case ":": return "";
      case "which": case "type": return this.cmd_which(cmd, args);
      case "exit": case "logout": return "Sigues en la estación (esto es una simulación). Cierra la pestaña para salir.";
      case "help": return this.cmd_help();
      case "man": return `Sin páginas man en la estación. Prueba: ${args[0] ?? "<cmd>"} --help  ·  o el moderno: tldr ${args[0] ?? ""}`.trim();
      case "tldr": return `tldr ${args[0] ?? ""}: resumen rápido no disponible offline. Usa la guía de la misión.`;
      case "history": return this.history.map((entry, index) => `${String(index + 1).padStart(5)}  ${entry}`).join("\n");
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
    const ALLOWED = ["/opt/estacion/bin/recuperar-root", "/opt/estacion/bin/verificar-parche", "/opt/estacion/bin/cortar-persistencia"];
    if (args[0] === "-l") {
      return [
        "El usuario operador puede ejecutar los siguientes comandos en estacion:",
        ...ALLOWED.map((p) => `    (root) NOPASSWD: ${p}`),
      ].join("\n");
    }
    const cmdPath = normalize(this.cwd, args[0] ?? "");
    if (ALLOWED.includes(cmdPath)) {
      const node = this.fs.get(cmdPath);
      if (node && node.type === "file" && node.run) return node.run(this.fs);
      return "";
    }
    return `Lo siento, el usuario operador no tiene permiso para ejecutar '${args[0] ?? ""}' como root en estacion.`;
  }

  // ── Acto II: procesos ───────────────────────────────────────────────────────
  private cmd_ps(_args: string[]): string {
    const head = "USER       PID %CPU %MEM COMMAND";
    const rows = this.procs.map(
      (p) =>
        `${p.user.padEnd(9)} ${String(p.pid).padStart(5)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem
          .toFixed(1)
          .padStart(4)} ${p.cmd}`,
    );
    return [head, ...rows].join("\n");
  }

  private cmd_top(): string {
    const alive = this.procs.some((p) => p.pid === MINER_PID);
    const header =
      "top - estación V-Sandbox · carga: " +
      (alive ? "9.84, 9.51, 8.20  (CPU AL LÍMITE)" : "0.12, 0.30, 0.45  (nominal)");
    return header + "\n\n" + this.cmd_ps([]);
  }

  private cmd_kill(cmd: string, args: string[]): string {
    const targets = args.filter((a) => !a.startsWith("-"));
    // pkill mata por nombre; kill por PID
    const out: string[] = [];
    for (const t of targets) {
      let proc: Proc | undefined;
      if (cmd === "pkill") proc = this.procs.find((p) => p.cmd.includes(t));
      else proc = this.procs.find((p) => String(p.pid) === t);
      if (!proc) {
        out.push(cmd === "pkill" ? "" : `bash: kill: (${t}) - No existe el proceso`);
        continue;
      }
      this.procs = this.procs.filter((p) => p.pid !== proc!.pid);
      if (proc.pid === MINER_PID) {
        // el intruso, al morir, deja rastro con la flag en el home
        this.fs.writeFile(
          HOME + "/proceso-eliminado.txt",
          `Proceso ${proc.pid} (minero-x) terminado.\nEl intruso dejó de consumir CPU. Rastro recuperado:\n\n    ${flagOf(7)}\n`,
        );
      }
    }
    return out.filter(Boolean).join("\n");
  }

  // ── Acto II: red ────────────────────────────────────────────────────────────
  private cmd_ss(_args: string[]): string {
    const baliza = this.procs.some((p) => p.cmd.includes("baliza"));
    const rows = [
      "State   Recv-Q Send-Q  Local Address:Port   Peer Address:Port  Process",
      'LISTEN  0      128     0.0.0.0:22           0.0.0.0:*          users:(("sshd",pid=320))',
    ];
    if (baliza)
      rows.push(`LISTEN  0      1       127.0.0.1:${station.threat.beaconPort}       0.0.0.0:*          users:(("baliza",pid=${station.threat.beaconPid}))`);
    return rows.join("\n");
  }

  private cmd_curl(cmd: string, args: string[]): string {
    const target = args.find((a) => !a.startsWith("-")) ?? "";
    const m = target.replace(/^https?:\/\//, "").match(/^(localhost|127\.0\.0\.1)(?::(\d+))?/);
    if (m && m[2] === String(station.threat.beaconPort)) {
      return [
        "── BALIZA V-SANDBOX · canal encubierto ──────────────",
        `estado: ACTIVA — exfiltrando telemetría a ${station.threat.attackerIp}`,
        "operador: si estás leyendo esto, encontraste mi puerto.",
        `beacon: ${flagOf(8)}`,
      ].join("\n");
    }
    if (m) return `curl: (7) Failed to connect to ${m[1]} port ${m[2] ?? "80"}: Connection refused`;
    if (!target) return `${cmd}: try '${cmd} --help' for more information`;
    return `curl: (6) Could not resolve host: ${target}`;
  }

  // ── Acto II: datos / texto ──────────────────────────────────────────────────
  private cmd_base64(args: string[], stdin: string): string {
    const decode = args.some((a) => a === "-d" || a === "--decode" || (a.startsWith("-") && a.includes("d")));
    const files = args.filter((a) => !a.startsWith("-"));
    let data = stdin;
    if (files.length) {
      const r = this.readFileLines(files[0]);
      if ("err" in r) return `base64: ${files[0]}: ${r.err}`;
      data = r.join("\n");
    }
    data = data.replace(/\n+$/, "");
    try {
      return decode ? b64decode(data) : b64encode(data);
    } catch {
      return "base64: entrada inválida";
    }
  }

  private cmd_sha256(args: string[], stdin: string): string {
    const files = args.filter((a) => !a.startsWith("-"));
    if (files.length === 0) return `${sha256(stdin.replace(/\n$/, ""))}  -`;
    const out: string[] = [];
    for (const f of files) {
      const r = this.readFileLines(f);
      if ("err" in r) out.push(`sha256sum: ${f}: ${r.err}`);
      else out.push(`${sha256(r.join("\n"))}  ${f}`);
    }
    return out.join("\n");
  }

  private cmd_file(args: string[]): string {
    const targets = args.filter((a) => !a.startsWith("-"));
    if (!targets.length) return "file: falta un operando";
    return targets
      .map((t) => {
        const node = this.fs.get(normalize(this.cwd, t));
        if (!node) return `${t}: cannot open (No existe el archivo o el directorio)`;
        if (node.type === "dir") return `${t}: directory`;
        if (node.pack || /\.t?gz$/.test(node.name)) return `${t}: gzip compressed data, from Unix`;
        return `${t}: ASCII text`;
      })
      .join("\n");
  }

  private cmd_tar(args: string[]): string {
    const isFileTok = (a: string) => /\.(t?gz|tar|tar\.gz)$/.test(a) || a.includes("/");
    const flags = args.filter((a) => !isFileTok(a)).join("").replace(/-/g, "");
    const list = flags.includes("t");
    const extract = flags.includes("x");
    const fileArg = args.find(isFileTok);
    if (!fileArg) return "tar: falta el archivo (usa -f archivo.tar.gz)";
    const node = this.fs.get(normalize(this.cwd, fileArg));
    if (!node || node.type !== "file") return `tar: ${fileArg}: No existe el archivo o el directorio`;
    if (!node.pack) return `tar: ${fileArg}: no parece un tar válido`;
    const names = Object.keys(node.pack).sort();
    if (list) return names.join("\n");
    if (extract) {
      for (const n of names) this.fs.writeFile(normalize(this.cwd, n), node.pack[n]);
      return "";
    }
    return "tar: indica una operación: -x (extraer) o -t (listar)";
  }

  private cmd_sed(args: string[], stdin: string): string {
    const script = args.find((a) => !a.startsWith("-") && a.includes("s"));
    const files = args.filter((a) => a !== script && !a.startsWith("-"));
    const src = files.length ? (() => { const r = this.readFileLines(files[0]); return "err" in r ? null : r; })() : this.lines(stdin);
    if (src === null) return `sed: no se puede leer ${files[0]}`;
    const m = (script ?? "").match(/^s(.)(.*?)\1(.*?)\1([g]?)$/);
    if (!m) return "sed: sólo se admite la forma s/patrón/reemplazo/[g]";
    const [, , pat, rep, g] = m;
    let re: RegExp;
    try { re = new RegExp(pat, g ? "g" : ""); } catch { return `sed: patrón inválido: ${pat}`; }
    return src.map((l) => l.replace(re, rep)).join("\n");
  }

  private cmd_cut(args: string[], stdin: string): string {
    let delim = "\t";
    let fieldSpec = "";
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a.startsWith("-d")) delim = a.length > 2 ? a.slice(2) : args[++i] ?? "\t";
      else if (a.startsWith("-f")) fieldSpec = a.length > 2 ? a.slice(2) : args[++i] ?? "";
      else if (!a.startsWith("-")) files.push(a);
    }
    const src = files.length ? (() => { const r = this.readFileLines(files[0]); return "err" in r ? null : r; })() : this.lines(stdin);
    if (src === null) return `cut: ${files[0]}: No existe el archivo o el directorio`;
    const wantFrom = fieldSpec.includes("-") ? parseInt(fieldSpec, 10) : null; // "2-" desde 2
    const wantList = fieldSpec.split(",").map((n) => parseInt(n, 10)).filter((n) => !isNaN(n));
    return src
      .map((line) => {
        const parts = line.split(delim);
        if (wantFrom !== null && /-$/.test(fieldSpec)) return parts.slice(wantFrom - 1).join(delim);
        const picked = wantList.map((n) => parts[n - 1] ?? "").filter((_, i) => wantList[i] !== undefined);
        return picked.join(delim);
      })
      .join("\n");
  }

  private cmd_tr(args: string[], stdin: string): string {
    const del = args.some((a) => a === "-d");
    const sets = args.filter((a) => !a.startsWith("-"));
    const set1 = expandTrSet(sets[0] ?? "");
    if (del) {
      const drop = new Set(set1);
      return stdin.split("").filter((c) => !drop.has(c)).join("");
    }
    const set2 = expandTrSet(sets[1] ?? "");
    const map = new Map<string, string>();
    for (let i = 0; i < set1.length; i++) map.set(set1[i], set2[Math.min(i, set2.length - 1)] ?? set1[i]);
    return stdin.split("").map((c) => map.get(c) ?? c).join("");
  }

  private cmd_printf(args: string[]): string {
    if (!args.length) return "printf: uso: printf FORMATO [ARGUMENTOS]";
    let format = args[0]
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/\\r/g, "\r")
      .replace(/\\\\/g, "\\");
    let index = 1;
    format = format.replace(/%[sd]/g, (spec) => {
      const value = args[index++] ?? "";
      return spec === "%d" ? String(parseInt(value, 10) || 0) : value;
    });
    return format.replace(/%%/g, "%").replace(/\n$/, "");
  }

  private cmd_tee(args: string[], stdin: string): string {
    const append = args.includes("-a") || args.includes("--append");
    const targets = args.filter((arg) => !arg.startsWith("-"));
    for (const target of targets) {
      const abs = normalize(this.cwd, target);
      const existing = this.fs.get(abs);
      const previous = append && existing?.type === "file" ? existing.content + "\n" : "";
      const err = this.fs.writeFile(abs, previous + stdin);
      if (err) return `tee: ${target}: ${err}`;
    }
    return stdin;
  }

  private cmd_nl(args: string[], stdin: string): string {
    const files = args.filter((arg) => !arg.startsWith("-"));
    const source = files.length
      ? (() => { const result = this.readFileLines(files[0]); return "err" in result ? null : result; })()
      : this.lines(stdin);
    if (source === null) return `nl: ${files[0]}: No existe el archivo o el directorio`;
    return source.map((line, index) => `${String(index + 1).padStart(6)}\t${line}`).join("\n");
  }

  private cmd_du(args: string[]): string {
    const targetArg = args.find((arg) => !arg.startsWith("-")) ?? ".";
    const target = normalize(this.cwd, targetArg);
    const node = this.fs.get(target);
    if (!node) return `du: no se puede acceder a '${targetArg}': No existe el archivo o el directorio`;
    let bytes = 0;
    this.walk(target, (_path, child) => { bytes += child.type === "file" ? child.content.length : 4096; });
    const human = args.some((arg) => arg.includes("h"));
    return `${human ? `${Math.max(1, Math.ceil(bytes / 1024))}K` : Math.ceil(bytes / 1024)}\t${targetArg}`;
  }

  private cmd_stat(args: string[]): string {
    const target = args.find((arg) => !arg.startsWith("-"));
    if (!target) return "stat: falta un operando";
    const node = this.fs.get(normalize(this.cwd, target));
    if (!node) return `stat: no se puede efectuar stat sobre '${target}': No existe el archivo o el directorio`;
    const size = node.type === "file" ? node.content.length : 4096;
    const mode = node.type === "dir" ? "drwxr-xr-x" : node.exec ? "-rwxr-xr-x" : "-rw-r--r--";
    const owner = node.type === "file" ? node.owner : "operador";
    return [
      `  Fichero: ${target}`,
      `  Tamaño: ${size}\tBloques: ${Math.ceil(size / 512)}\tTipo: ${node.type === "dir" ? "directorio" : "archivo regular"}`,
      `Acceso: (${node.type === "dir" ? "0755" : node.exec ? "0755" : "0644"}/${mode})  Uid: (1000/${owner})`,
      "Modificación: 2026-07-16 06:00:00 -0500",
    ].join("\n");
  }

  private cmd_env(args: string[]): string {
    if (args.length) return `env: '${args[0]}': No existe el archivo o el directorio`;
    return Object.entries({ ...this.env, PWD: this.cwd }).map(([key, value]) => `${key}=${value}`).join("\n");
  }

  private cmd_export(args: string[]): string {
    if (!args.length) return Object.entries(this.env).map(([key, value]) => `declare -x ${key}="${value}"`).join("\n");
    for (const assignment of args) {
      const match = assignment.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (match) this.env[match[1]] = match[2];
    }
    return "";
  }

  private cmd_which(command: "which" | "type", args: string[]): string {
    const target = args[0] ?? "";
    if (!target || !COMMANDS.includes(target)) {
      return command === "type" ? `bash: type: ${target}: no encontrado` : `which: no se encontró ${target}`;
    }
    return command === "type" ? `${target} es /usr/bin/${target}` : `/usr/bin/${target}`;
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
      "  procesar   : |  ;  &&  ||  sort  uniq -c  wc -l  awk '{print $NF}'  > archivo",
      "  texto      : printf  sed  cut  tr  tee  nl  base64 -d",
      "  procesos   : ps aux  top  kill <PID>  pkill <nombre>",
      "  red        : ss -tlnp  netstat -tlnp  curl <host:puerto>",
      "  forense    : file  tar -xzf  tar -tzf  sha256sum",
      "  archivos   : mkdir  touch  rm  cp  mv  echo texto > archivo",
      "  permisos   : ls -l  chmod +x  ./archivo",
      "  privilegios: sudo -l  sudo <comando>",
      "  sistema    : whoami  id  uname -a  date  uptime  free  df  du  stat  env  export",
      "  misión     : mission · mission hint · mission map · mission submit VSBX{...}",
      "  utilidades : clear  help  history  (↑/↓ historial · Ctrl+L limpiar)",
    ].join("\n");
  }
}

export const COMMANDS = [
  "pwd", "whoami", "id", "hostname", "uname", "date", "uptime", "free", "df", "du", "stat",
  "env", "printenv", "export", "unset", "which", "type", "echo", "printf",
  "ls", "cd", "tree", "cat", "bat", "less", "more", "head", "tail",
  "grep", "rg", "find", "fd", "sort", "uniq", "wc", "awk",
  "sed", "cut", "tr", "tee", "nl", "base64", "sha256sum", "file", "tar",
  "ps", "top", "kill", "pkill", "ss", "netstat", "curl", "wget",
  "chmod", "mkdir", "touch", "rm", "cp", "mv", "sudo",
  "clear", "help", "man", "tldr", "history", "mission", "exit",
];

function globToRe(glob: string): RegExp {
  const re = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${re}$`, "i");
}

// expande sets de tr: rangos como a-z / A-Z / 0-9, el resto literal.
function expandTrSet(s: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i + 1] === "-" && i + 2 < s.length) {
      const start = s.charCodeAt(i);
      const end = s.charCodeAt(i + 2);
      for (let c = start; c <= end; c++) out.push(String.fromCharCode(c));
      i += 2;
    } else out.push(s[i]);
  }
  return out;
}

type ControlPart = { operator: "" | ";" | "&&" | "||"; command: string };

function splitControl(input: string): ControlPart[] {
  const parts: ControlPart[] = [];
  let command = "";
  let quote: "'" | '"' | null = null;
  let nextOperator: ControlPart["operator"] = "";

  const push = () => {
    if (command.trim()) parts.push({ operator: nextOperator, command: command.trim() });
    command = "";
  };

  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quote) {
      command += char;
      if (char === quote && input[index - 1] !== "\\") quote = null;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      command += char;
      continue;
    }
    const pair = input.slice(index, index + 2);
    if (pair === "&&" || pair === "||") {
      push();
      nextOperator = pair;
      index++;
      continue;
    }
    if (char === ";") {
      push();
      nextOperator = ";";
      continue;
    }
    command += char;
  }
  push();
  return parts;
}

function looksLikeError(output: string): boolean {
  return /(^|\n)(bash:|cd:|ls:|cat:|grep:|find:|chmod:|rm:|cp:|mv:|tar:|stat:|du:|which:|env:)|permiso denegado|no existe|comando no encontrado/i.test(output);
}

function expandVariables(input: string, resolve: (token: string, key: string) => string): string {
  let output = "";
  let quote: "'" | '"' | null = null;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if ((char === "'" || char === '"') && input[index - 1] !== "\\") {
      quote = quote === char ? null : quote ?? char;
      output += char;
      continue;
    }
    if (char !== "$" || quote === "'") {
      output += char;
      continue;
    }
    const match = input.slice(index).match(/^\$(\?|[A-Za-z_][A-Za-z0-9_]*)/);
    if (!match) {
      output += char;
      continue;
    }
    output += resolve(match[0], match[1]);
    index += match[0].length - 1;
  }
  return output;
}
