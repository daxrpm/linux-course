import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { SerializeAddon } from "@xterm/addon-serialize";
import "@xterm/xterm/css/xterm.css";
import {
  Check,
  Copy,
  CornersIn,
  CornersOut,
  DownloadSimple,
  MagnifyingGlass,
  Minus,
  Plus,
  X,
} from "./ui-icons";
import {
  getShell,
  hydrateSession,
  requestPersistentStorage,
  saveSession,
  TerminalSessionState,
} from "../lib/session";
import { useMission, levels } from "../store/mission";
import { copyText } from "../lib/clipboard";

const ANSI = {
  reset: "\x1b[0m",
  dim: "\x1b[38;2;111;138;123m",
  ink: "\x1b[38;2;215;231;220m",
  green: "\x1b[38;2;72;213;108m",
  teal: "\x1b[38;2;63;212;195m",
  red: "\x1b[38;2;255;103;124m",
  bold: "\x1b[1m",
};

const WELCOME = [
  `${ANSI.green}${ANSI.bold}V-SANDBOX // TERMINAL EDUCATIVA${ANSI.reset}`,
  `${ANSI.dim}Shell local persistente · escribe help para ver comandos · TAB autocompleta${ANSI.reset}`,
  `${ANSI.dim}Ctrl+Shift+C/V copia y pega · Ctrl+F busca · mission muestra tu objetivo${ANSI.reset}`,
];

const ERROR_RE = /(comando no encontrado|permiso denegado|no existe|no es un directorio|es un directorio|faltan operandos|no se puede|incorrecta)/i;
const OK_RE = /(correcta|recuperad|nivel superado|✓)/i;

type Props = { onSubmitFlag: (flag: string) => boolean };

export default function Terminal({ onSubmitFlag }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const searchRef = useRef<SearchAddon | null>(null);
  const serializeRef = useRef<SerializeAddon | null>(null);
  const onSubmitRef = useRef(onSubmitFlag);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const draftRef = useRef("");
  const inputRef = useRef("");
  const cursorRef = useRef(0);
  const transcriptRef = useRef<string[]>([]);
  const saveTimerRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const terminalFontSize = useMission((state) => state.terminalFontSize);
  const setTerminalFontSize = useMission((state) => state.setTerminalFontSize);

  onSubmitRef.current = onSubmitFlag;

  const pathLabel = () => getShell().cwd.replace("/home/operador", "~");
  const prompt = () =>
    `${ANSI.green}operador@estacion${ANSI.reset}${ANSI.dim}:${ANSI.reset}${ANSI.teal}${pathLabel()}${ANSI.reset}${ANSI.dim}$${ANSI.reset} `;

  const writeLine = (text = "") => termRef.current?.writeln(text.replace(/\n/g, "\r\n"));

  const redrawInput = () => {
    const term = termRef.current;
    if (!term) return;
    term.write(`\r\x1b[2K${prompt()}${inputRef.current}`);
    const moveBack = inputRef.current.length - cursorRef.current;
    if (moveBack > 0) term.write(`\x1b[${moveBack}D`);
  };

  const persist = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    useMission.getState().setSaveStatus("saving");
    saveTimerRef.current = window.setTimeout(async () => {
      const term = termRef.current;
      const serializer = serializeRef.current;
      if (!term || !serializer) return;
      const state: TerminalSessionState = {
        history: historyRef.current,
        serializedBuffer: serializer.serialize(),
        transcript: transcriptRef.current,
      };
      try {
        const savedAt = await saveSession(state);
        useMission.getState().setSaveStatus("saved", savedAt);
      } catch {
        useMission.getState().setSaveStatus("error");
      }
    }, 180);
  }, []);

  const missionCommand = (args: string[]): string => {
    const state = useMission.getState();
    const level = levels.find((item) => item.id === state.current)!;
    const subcommand = args[0] ?? "status";
    if (subcommand === "submit") {
      if (!args[1]) return "uso: mission submit VSBX{...}";
      return onSubmitRef.current(args[1])
        ? "✓ Flag correcta — módulo recuperado. Escribe mission para ver el siguiente."
        : "✗ Flag incorrecta. Revisa mayúsculas y el formato VSBX{...}.";
    }
    if (subcommand === "hint") {
      const used = state.hintsUsed[state.current] ?? 0;
      const hintIndex = Math.min(used, level.hints.length - 1);
      if (used < level.hints.length) state.useHint(state.current);
      return `Pista ${hintIndex + 1}/${level.hints.length}: ${level.hints[hintIndex]}`;
    }
    if (subcommand === "map") {
      return levels.map((item) => {
        const marker = state.completed.includes(item.id) ? "✓" : item.id === state.current ? "▸" : state.isUnlocked(item.id) ? "·" : "×";
        return `  ${marker}  Nivel ${String(item.id).padStart(2, "0")}  ${item.codename} — ${item.title}`;
      }).join("\n");
    }
    if (subcommand === "help") return "mission · mission hint · mission map · mission submit VSBX{...}";
    return [
      `▸ NIVEL ${String(state.current).padStart(2, "0")} // ${level.codename} — ${level.title}`,
      "",
      `  OBJETIVO: ${level.objective}`,
      "",
      "  ¿Atascado? mission hint      ¿Tienes la flag? mission submit VSBX{...}",
    ].join("\n");
  };

  const execute = () => {
    const term = termRef.current;
    if (!term) return;
    const command = inputRef.current;
    term.write("\r\n");
    inputRef.current = "";
    cursorRef.current = 0;
    historyIndexRef.current = -1;
    draftRef.current = "";
    if (!command.trim()) {
      term.write(prompt());
      return;
    }

    historyRef.current = [...historyRef.current, command].slice(-200);
    transcriptRef.current.push(`operador@estacion:${pathLabel()}$ ${command}`);
    let output = "";
    let cleared = false;
    if (/^mission(?:\s|$)/.test(command.trim())) {
      output = missionCommand(command.trim().split(/\s+/).slice(1));
    } else {
      const result = getShell().exec(command);
      output = result.output;
      cleared = !!result.cleared;
      if (result.submit) onSubmitRef.current(result.submit);
    }

    if (cleared) term.clear();
    if (output) {
      transcriptRef.current.push(output);
      const color = OK_RE.test(output) ? ANSI.green : ERROR_RE.test(output) ? ANSI.red : ANSI.ink;
      writeLine(`${color}${highlightFlags(output)}${ANSI.reset}`);
    }
    term.write(prompt());
    persist();
  };

  const replaceInput = (value: string) => {
    inputRef.current = value;
    cursorRef.current = value.length;
    redrawInput();
  };

  const complete = () => {
    const matches = getShell().completions(inputRef.current);
    if (!matches.length) return;
    const partial = inputRef.current.match(/(\S*)$/)?.[1] ?? "";
    const prefix = inputRef.current.slice(0, -partial.length);
    if (matches.length === 1) {
      replaceInput(prefix + matches[0]);
      return;
    }
    const common = matches.reduce((left, right) => {
      let index = 0;
      while (index < left.length && left[index] === right[index]) index++;
      return left.slice(0, index);
    });
    if (common.length > partial.length) replaceInput(prefix + common);
    termRef.current?.write(`\r\n${ANSI.dim}${matches.join("   ")}${ANSI.reset}\r\n`);
    redrawInput();
  };

  const moveHistory = (direction: 1 | -1) => {
    if (!historyRef.current.length) return;
    if (historyIndexRef.current === -1) draftRef.current = inputRef.current;
    historyIndexRef.current = Math.max(-1, Math.min(historyRef.current.length - 1, historyIndexRef.current + direction));
    const value = historyIndexRef.current === -1
      ? draftRef.current
      : historyRef.current[historyRef.current.length - 1 - historyIndexRef.current] ?? "";
    replaceInput(value);
  };

  const insertText = (value: string) => {
    const clean = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
    inputRef.current = inputRef.current.slice(0, cursorRef.current) + clean + inputRef.current.slice(cursorRef.current);
    cursorRef.current += clean.length;
    redrawInput();
  };

  useEffect(() => {
    if (!hostRef.current) return;
    let cancelled = false;
    let initialized = false;
    hostRef.current.replaceChildren();
    const term = new XTerm({
      allowProposedApi: true,
      convertEol: true,
      cursorBlink: true,
      cursorStyle: "bar",
      fontFamily: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
      fontSize: terminalFontSize,
      lineHeight: 1.45,
      letterSpacing: 0,
      scrollback: 5000,
      screenReaderMode: true,
      theme: {
        background: "#07100d",
        foreground: "#d7e7dc",
        cursor: "#48d56c",
        cursorAccent: "#07100d",
        selectionBackground: "#2b6e47aa",
        black: "#07100d",
        brightBlack: "#71877a",
        green: "#48d56c",
        brightGreen: "#8cf3a7",
        cyan: "#3fd4c3",
        brightCyan: "#8ef1e5",
        red: "#ff677c",
        brightRed: "#ff9cab",
        white: "#d7e7dc",
        brightWhite: "#f4fff7",
      },
    });
    const fit = new FitAddon();
    const finder = new SearchAddon();
    const serializer = new SerializeAddon();
    term.loadAddon(fit);
    term.loadAddon(finder);
    term.loadAddon(serializer);
    term.open(hostRef.current);
    termRef.current = term;
    fitRef.current = fit;
    searchRef.current = finder;
    serializeRef.current = serializer;

    const resize = new ResizeObserver(() => window.requestAnimationFrame(() => fit.fit()));
    resize.observe(hostRef.current);
    window.requestAnimationFrame(() => fit.fit());

    term.attachCustomKeyEventHandler((event) => {
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && key === "c") {
        const selected = term.getSelection();
        if (selected) void copyText(selected);
        return false;
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && key === "v") {
        if (navigator.clipboard?.readText) void navigator.clipboard.readText().then(insertText).catch(() => undefined);
        return false;
      }
      if ((event.ctrlKey || event.metaKey) && key === "f") {
        setSearchOpen(true);
        return false;
      }
      return true;
    });

    const inputDisposable = term.onData((data) => {
      if (data === "\r") execute();
      else if (data === "\u007f") {
        if (cursorRef.current > 0) {
          inputRef.current = inputRef.current.slice(0, cursorRef.current - 1) + inputRef.current.slice(cursorRef.current);
          cursorRef.current--;
          redrawInput();
        }
      } else if (data === "\t") complete();
      else if (data === "\x1b[A") moveHistory(1);
      else if (data === "\x1b[B") moveHistory(-1);
      else if (data === "\x1b[D") {
        cursorRef.current = Math.max(0, cursorRef.current - 1);
        redrawInput();
      } else if (data === "\x1b[C") {
        cursorRef.current = Math.min(inputRef.current.length, cursorRef.current + 1);
        redrawInput();
      } else if (data === "\x01" || data === "\x1b[H") {
        cursorRef.current = 0;
        redrawInput();
      } else if (data === "\x05" || data === "\x1b[F") {
        cursorRef.current = inputRef.current.length;
        redrawInput();
      } else if (data === "\x03") {
        term.write(`^C\r\n${prompt()}`);
        inputRef.current = "";
        cursorRef.current = 0;
      } else if (data === "\x0c") {
        term.clear();
        redrawInput();
      } else if (data === "\x04" && !inputRef.current) {
        writeLine(`${ANSI.dim}logout: la estación web permanece disponible${ANSI.reset}`);
        term.write(prompt());
      } else if (!data.startsWith("\x1b")) {
        const chunks = data.replace(/\r\n/g, "\n").split("\n");
        chunks.forEach((chunk, index) => {
          if (chunk) insertText(chunk);
          if (index < chunks.length - 1) execute();
        });
      }
    });

    const insertSuggestedCommand = (event: Event) => {
      const command = (event as CustomEvent<string>).detail;
      if (typeof command === "string") {
        replaceInput(command);
        term.focus();
      }
    };
    window.addEventListener("vsandbox:insert-command", insertSuggestedCommand);

    void hydrateSession().then((saved) => {
      if (cancelled) return;
      if (saved?.serializedBuffer) {
        term.write(saved.serializedBuffer);
        historyRef.current = saved.history ?? [];
        transcriptRef.current = saved.transcript ?? [];
        term.write(`\r\n${ANSI.dim}— sesión restaurada —${ANSI.reset}\r\n`);
      } else {
        WELCOME.forEach((line) => writeLine(line));
        transcriptRef.current = ["V-SANDBOX // TERMINAL EDUCATIVA", "Shell local persistente"];
      }
      term.write(prompt());
      term.focus();
      initialized = true;
      setReady(true);
      void requestPersistentStorage();
    });

    return () => {
      cancelled = true;
      inputDisposable.dispose();
      window.removeEventListener("vsandbox:insert-command", insertSuggestedCommand);
      resize.disconnect();
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (initialized) {
        void saveSession({
          history: historyRef.current,
          serializedBuffer: serializer.serialize(),
          transcript: transcriptRef.current,
        });
      }
      term.dispose();
      hostRef.current?.replaceChildren();
      termRef.current = null;
    };
    // La terminal se crea una sola vez; estado mutable vive en refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.fontSize = terminalFontSize;
      window.requestAnimationFrame(() => fitRef.current?.fit());
    }
  }, [terminalFontSize]);

  useEffect(() => {
    window.requestAnimationFrame(() => fitRef.current?.fit());
  }, [fullscreen]);

  const copySelection = async () => {
    const selected = termRef.current?.getSelection() || transcriptRef.current.join("\n");
    if (!selected) return;
    await copyText(selected);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const downloadTranscript = () => {
    const blob = new Blob([transcriptRef.current.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `vsandbox-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Terminal educativa V-Sandbox"
      className={`workspace-panel terminal-shell flex min-h-0 flex-col overflow-hidden ${fullscreen ? "fixed inset-3 z-50 shadow-2xl sm:inset-6" : "h-full"}`}
    >
      <div className="terminal-toolbar">
        <div className="flex min-w-0 items-center gap-3">
          <div className="terminal-lights" aria-hidden="true"><i /><i /><i /></div>
          <div className="min-w-0">
            <div className="truncate font-mono text-xs font-medium text-inkbright">operador@estacion</div>
            <div className="hidden font-mono text-[10px] text-inkdim sm:block">bash educativa · sesión local</div>
          </div>
          <span className={`status-pill ml-1 ${ready ? "status-online" : ""}`}>{ready ? "lista" : "cargando"}</span>
        </div>

        <div className="flex items-center gap-1" aria-label="Herramientas de terminal">
          <ToolbarButton label={copied ? "Copiado" : "Copiar selección o transcript"} onClick={() => void copySelection()}>
            {copied ? <Check size={17} /> : <Copy size={17} />}
          </ToolbarButton>
          <ToolbarButton label="Buscar en la terminal" onClick={() => setSearchOpen((value) => !value)} active={searchOpen}>
            <MagnifyingGlass size={17} />
          </ToolbarButton>
          <ToolbarButton label="Reducir texto" onClick={() => setTerminalFontSize(terminalFontSize - 1)} className="hidden sm:grid">
            <Minus size={17} />
          </ToolbarButton>
          <ToolbarButton label="Aumentar texto" onClick={() => setTerminalFontSize(terminalFontSize + 1)} className="hidden sm:grid">
            <Plus size={17} />
          </ToolbarButton>
          <ToolbarButton label="Descargar transcript" onClick={downloadTranscript} className="hidden sm:grid">
            <DownloadSimple size={17} />
          </ToolbarButton>
          <ToolbarButton label={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"} onClick={() => setFullscreen((value) => !value)}>
            {fullscreen ? <CornersIn size={17} /> : <CornersOut size={17} />}
          </ToolbarButton>
        </div>
      </div>

      {searchOpen && (
        <div className="terminal-search">
          <MagnifyingGlass size={16} aria-hidden="true" />
          <label htmlFor="terminal-search" className="sr-only">Buscar en la salida de la terminal</label>
          <input
            id="terminal-search"
            autoFocus
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              searchRef.current?.findNext(event.target.value, { incremental: true });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") searchRef.current?.findNext(search);
              if (event.key === "Escape") setSearchOpen(false);
            }}
            placeholder="Buscar en el scrollback…"
          />
          <button type="button" onClick={() => setSearchOpen(false)} aria-label="Cerrar búsqueda"><X size={16} /></button>
        </div>
      )}

      <div ref={hostRef} className="xterm-host min-h-0 flex-1" onClick={() => termRef.current?.focus()} />
      <div className="terminal-footnote">
        <span>Ctrl+Shift+C/V · Ctrl+F · Ctrl+L</span>
        <span>{terminalFontSize}px · scrollback 5k</span>
      </div>
    </section>
  );
}

function ToolbarButton({
  label,
  onClick,
  active = false,
  className = "",
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`terminal-tool ${active ? "is-active" : ""} ${className}`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

function highlightFlags(text: string): string {
  return text.replace(/(VSBX\{[^}]*\})/g, `${ANSI.bold}${ANSI.green}$1${ANSI.reset}${ANSI.ink}`);
}
