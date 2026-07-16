import { useEffect, useRef, useState, useCallback } from "react";
import { getShell } from "../lib/session";

type Line = { kind: "in" | "out" | "sys"; text: string; path?: string };

const WELCOME: Line[] = [
  { kind: "sys", text: "Terminal de la estación · sesión de práctica (idéntica a la real por SSH)" },
  { kind: "sys", text: "Escribe  help  para ver los comandos. Escribe  clear  para limpiar." },
];

const ERR_RE = /(comando no encontrado|Permiso denegado|No existe|No es un directorio|Es un directorio|no tiene permiso|faltan operandos|no se puede)/i;

function Rendered({ text }: { text: string }) {
  // resalta flags VSBX{...} y códigos ✓/██
  const parts = text.split(/(VSBX\{[^}]*\})/g);
  return (
    <>
      {parts.map((p, i) =>
        /^VSBX\{/.test(p) ? (
          <span key={i} className="font-semibold text-amber text-glow-amber">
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
  onSubmitFlag: (flag: string) => void;
  linesRef?: React.MutableRefObject<Line[] | null>;
}) {
  const shell = getShell();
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

  const submit = useCallback(() => {
    const cmd = input;
    setInput("");
    if (cmd.trim()) setHist((h) => [cmd, ...h].slice(0, 60));
    setHi(-1);
    const promptPath = shell.cwd.replace("/home/operador", "~");
    const promptLine: Line = { kind: "in", text: cmd, path: promptPath };
    const res = shell.exec(cmd);
    setCwd(shell.cwd.replace("/home/operador", "~"));
    if (res.cleared) {
      setLines([]);
      return;
    }
    const newLines: Line[] = [promptLine];
    if (res.output) newLines.push({ kind: "out", text: res.output });
    setLines((l) => [...l, ...newLines]);
    if (res.submit) onSubmitFlag(res.submit);
  }, [input, shell, onSubmitFlag]);

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") submit();
    else if (e.key === "ArrowUp") {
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
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div
      className="panel scanlines flex h-full min-h-0 flex-col overflow-hidden"
      onClick={() => inputRef.current?.focus()}
    >
      {/* barra de título */}
      <div className="flex items-center gap-2 border-b border-edge bg-deep/60 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-alert/80" />
        <span className="h-3 w-3 rounded-full bg-amber/80" />
        <span className="h-3 w-3 rounded-full bg-phosphor/80" />
        <span className="ml-3 font-mono text-xs text-inkdim">operador@estacion — bash</span>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-inkdim/60">TTY//01</span>
      </div>

      {/* salida */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed">
        {lines.map((l, i) => {
          if (l.kind === "sys")
            return (
              <div key={i} className="text-inkdim/80">
                {l.text}
              </div>
            );
          if (l.kind === "in")
            return (
              <div key={i} className="whitespace-pre-wrap break-words text-ink">
                <Prompt path={l.path ?? "~"} />
                <span className="text-inkbright">{l.text}</span>
              </div>
            );
          const isErr = ERR_RE.test(l.text);
          return (
            <div
              key={i}
              className={`whitespace-pre-wrap break-words ${isErr ? "text-alert/90" : "text-ink/90"}`}
            >
              <Rendered text={l.text} />
            </div>
          );
        })}

        {/* línea de entrada */}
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
            className="flex-1 bg-transparent text-inkbright caret-amber outline-none"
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
