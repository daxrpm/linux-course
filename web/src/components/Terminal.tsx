import { useEffect, useRef, useState, useCallback } from "react";
import { getShell } from "../lib/session";
import { useMission, levels } from "../store/mission";

type Line = { kind: "in" | "out" | "sys"; text: string; path?: string };

const WELCOME: Line[] = [
  { kind: "sys", text: "Terminal de la estación · sesión de práctica (idéntica a la real por SSH)" },
  { kind: "sys", text: "Escribe  help  para ver comandos · TAB autocompleta · mission  para tu objetivo." },
];

const ERR_RE = /(comando no encontrado|Permiso denegado|No existe|No es un directorio|Es un directorio|no tiene permiso|faltan operandos|no se puede|incorrecta)/i;
const OK_RE = /(correcta|recuperad|✓)/i;

function Rendered({ text }: { text: string }) {
  const parts = text.split(/(VSBX\{[^}]*\})/g);
  return (
    <>
      {parts.map((p, i) =>
        /^VSBX\{/.test(p) ? (
          <span key={i} className="font-semibold text-green text-glow-green">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export default function Terminal({
  onSubmitFlag,
  linesRef,
}: {
  onSubmitFlag: (flag: string) => boolean;
  linesRef?: React.MutableRefObject<Line[] | null>;
}) {
  const shell = getShell();
  const { current, completed, hintsUsed, useHint, isDone, isUnlocked } = useMission();
  const [lines, setLines] = useState<Line[]>(() => linesRef?.current ?? WELCOME);
  const [input, setInput] = useState("");
  const [hist, setHist] = useState<string[]>([]);
  const [, setHi] = useState(-1);
  const [cwd, setCwd] = useState(() => shell.cwd.replace("/home/operador", "~"));
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (linesRef) linesRef.current = lines;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [lines, linesRef]);

  // ── comando `mission` manejado aquí (con acceso al estado del juego) ───────
  const runMission = useCallback(
    (args: string[]): string => {
      const level = levels.find((l) => l.id === current)!;
      const sub = args[0] ?? "status";
      if (sub === "submit") {
        if (!args[1]) return "uso: mission submit VSBX{...}";
        const ok = onSubmitFlag(args[1]);
        return ok
          ? "✓ Flag correcta — módulo recuperado. Escribe  mission  para el siguiente."
          : "✗ Flag incorrecta. Revisa mayúsculas y el formato VSBX{...}.";
      }
      if (sub === "hint") {
        const used = hintsUsed[current] ?? 0;
        const idx = Math.min(used, level.hints.length - 1);
        if (used < level.hints.length) useHint(current);
        return `💡 Pista ${idx + 1}/${level.hints.length}: ${level.hints[idx]}`;
      }
      if (sub === "map") {
        return levels
          .map((l) => {
            const mark = completed.includes(l.id) ? "✓" : l.id === current ? "▸" : isUnlocked(l.id) ? "·" : "🔒";
            return `  ${mark}  Nivel ${String(l.id).padStart(2, "0")}  ${l.codename} — ${l.title}`;
          })
          .join("\n");
      }
      if (sub === "help") {
        return "mission · mission hint · mission map · mission submit VSBX{...}";
      }
      // status
      if (isDone(current) && completed.length >= levels.length) return "Todos los módulos recuperados. La estación es tuya. 🚀";
      return [
        `▸ NIVEL ${String(current).padStart(2, "0")} // ${level.codename} — ${level.title}`,
        "",
        `  OBJETIVO: ${level.objective}`,
        "",
        `  ¿Atascado?  mission hint      ¿Tienes la flag?  mission submit VSBX{...}`,
      ].join("\n");
    },
    [current, completed, hintsUsed, useHint, isDone, isUnlocked, onSubmitFlag],
  );

  const push = (extra: Line[]) => setLines((l) => [...l, ...extra]);

  const submit = useCallback(() => {
    const cmd = input;
    setInput("");
    if (cmd.trim()) setHist((h) => [cmd, ...h].slice(0, 60));
    setHi(-1);
    const promptPath = shell.cwd.replace("/home/operador", "~");
    const inLine: Line = { kind: "in", text: cmd, path: promptPath };

    const trimmed = cmd.trim();
    if (/^mission(\s|$)/.test(trimmed)) {
      const out = runMission(trimmed.split(/\s+/).slice(1));
      push(out ? [inLine, { kind: "out", text: out }] : [inLine]);
      return;
    }

    const res = shell.exec(cmd);
    setCwd(shell.cwd.replace("/home/operador", "~"));
    if (res.cleared) {
      setLines([]);
      return;
    }
    const newLines: Line[] = [inLine];
    if (res.output) newLines.push({ kind: "out", text: res.output });
    push(newLines);
    if (res.submit) onSubmitFlag(res.submit);
  }, [input, shell, onSubmitFlag, runMission]);

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") submit();
    else if (e.key === "Tab") {
      e.preventDefault();
      const comps = shell.completions(input);
      if (comps.length === 0) return;
      const m = input.match(/(\S*)$/);
      const partial = m ? m[1] : "";
      const prefix = input.slice(0, input.length - partial.length);
      if (comps.length === 1) {
        setInput(prefix + comps[0]);
      } else {
        const lcp = comps.reduce((a, b) => {
          let i = 0;
          while (i < a.length && a[i] === b[i]) i++;
          return a.slice(0, i);
        });
        if (lcp.length > partial.length) setInput(prefix + lcp);
        push([{ kind: "out", text: comps.join("   ") }]);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((i) => {
        const ni = Math.min(i + 1, hist.length - 1);
        if (hist[ni] !== undefined) setInput(hist[ni]);
        return ni;
      });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHi((i) => {
        const ni = Math.max(i - 1, -1);
        setInput(ni === -1 ? "" : hist[ni] ?? "");
        return ni;
      });
    } else if ((e.key === "l" || e.key === "L") && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    } else if ((e.key === "c" || e.key === "C") && e.ctrlKey) {
      e.preventDefault();
      push([{ kind: "in", text: input + "^C", path: cwd }]);
      setInput("");
    }
  };

  return (
    <div
      className="panel scanlines flex h-full min-h-0 flex-col overflow-hidden"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex items-center gap-2 border-b border-edge bg-deep/70 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-alert/80" />
        <span className="h-3 w-3 rounded-full bg-green/80" />
        <span className="h-3 w-3 rounded-full bg-phosphor/80" />
        <span className="ml-3 font-mono text-xs text-inkdim">operador@estacion — bash</span>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-inkdim/60">TTY//01</span>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed">
        {lines.map((l, i) => {
          if (l.kind === "sys") return <div key={i} className="text-inkdim/80">{l.text}</div>;
          if (l.kind === "in")
            return (
              <div key={i} className="whitespace-pre-wrap break-words text-ink">
                <Prompt path={l.path ?? "~"} />
                <span className="text-inkbright">{l.text}</span>
              </div>
            );
          const cls = OK_RE.test(l.text) ? "text-phosphor" : ERR_RE.test(l.text) ? "text-alert/90" : "text-ink/90";
          return (
            <div key={i} className={`whitespace-pre-wrap break-words ${cls}`}>
              <Rendered text={l.text} />
            </div>
          );
        })}

        <div className="flex items-center whitespace-pre">
          <Prompt path={cwd} />
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            className="flex-1 bg-transparent text-inkbright caret-green outline-none"
            aria-label="entrada de terminal"
          />
        </div>
      </div>
    </div>
  );
}

function Prompt({ path = "~" }: { path?: string }) {
  return (
    <span className="select-none">
      <span className="text-phosphor">operador@estacion</span>
      <span className="text-inkdim">:</span>
      <span className="text-azure">{path}</span>
      <span className="text-inkdim">$ </span>
    </span>
  );
}
