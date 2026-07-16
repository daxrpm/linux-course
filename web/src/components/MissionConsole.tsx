import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle,
  Copy,
  ArrowSquareOut,
  Lightbulb,
  Play,
  Target,
  Terminal as TerminalIcon,
} from "./ui-icons";
import { useMission, levels, PlayMode } from "../store/mission";
import { getLevelScene } from "../cinematics/scenes";
import { TuxMini } from "./TuxStory";
import { copyText } from "../lib/clipboard";

export default function MissionConsole({ onSubmit, mode }: { onSubmit: (flag: string) => void; mode: PlayMode }) {
  const { current, hintsUsed, useHint, isDone, goTo, playCinematic } = useMission();
  const level = levels.find((item) => item.id === current)!;
  const done = isDone(current);
  const usedHints = hintsUsed[current] ?? 0;
  const [flag, setFlag] = useState("");
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null);

  const send = () => {
    if (!flag.trim()) return;
    onSubmit(flag);
    setFlag("");
  };

  const useCommand = async (command: string) => {
    if (mode === "browser") {
      window.dispatchEvent(new CustomEvent("vsandbox:insert-command", { detail: command }));
    } else {
      await copyText(command);
    }
    setCopiedCommand(command);
    window.setTimeout(() => setCopiedCommand(null), 1200);
  };

  return (
    <section className="workspace-panel mission-console flex h-full min-h-0 flex-col overflow-hidden" aria-labelledby="mission-title">
      <header className="mission-header">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">Acto {level.act ?? 1}</span>
            <span className="eyebrow text-inkdim">Nivel {String(current).padStart(2, "0")}</span>
            <span className="eyebrow text-teal">{level.codename}</span>
          </div>
          <h1 id="mission-title" className="mt-2 text-xl font-semibold tracking-tight text-inkbright">{level.title}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {getLevelScene(current) && (
            <button type="button" onClick={() => playCinematic(`level-${current}`, true)} className="icon-action" aria-label="Reproducir escena" title="Reproducir escena">
              <Play size={17} weight="fill" />
            </button>
          )}
          <span className={`level-state ${done ? "is-complete" : ""}`}>
            {done && <Check size={13} weight="bold" />}{done ? "Completado" : "En curso"}
          </span>
        </div>
      </header>

      <div className="mission-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="story-brief">
          <TuxMini className="shrink-0 opacity-90" />
          <div>
            <div className="eyebrow mb-2 text-teal">Briefing de Tux</div>
            <p className="text-sm leading-6 text-ink">{level.story}</p>
          </div>
        </div>

        <div className="objective-block">
          <div className="section-icon" aria-hidden="true"><Target size={18} /></div>
          <div>
            <h2 className="section-label">Objetivo operativo</h2>
            <p className="mt-1.5 text-sm leading-6 text-inkbright">{level.objective}</p>
          </div>
        </div>

        <section>
          <div className="section-heading">
            <div>
              <h2 className="section-label">Herramientas sugeridas</h2>
              <p className="mt-1 text-xs text-inkdim">{mode === "browser" ? "Pulsa para llevar el comando a la terminal." : "Pulsa para copiarlo a tu terminal."}</p>
            </div>
            <TerminalIcon size={18} className="text-inkdim" aria-hidden="true" />
          </div>
          <div className="command-grid mt-3">
            {level.commands.map((command) => (
              <button key={command} type="button" onClick={() => void useCommand(command)} className="command-chip">
                <code>{command}</code>
                {copiedCommand === command ? <Check size={14} className="text-green" /> : mode === "external" ? <Copy size={14} /> : <ArrowSquareOut size={14} />}
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="section-heading">
            <div className="flex items-center gap-2">
              <Lightbulb size={18} className="text-warning" aria-hidden="true" />
              <h2 className="section-label">Pistas progresivas</h2>
            </div>
            {usedHints < level.hints.length && (
              <button type="button" onClick={() => useHint(current)} className="text-action">
                Revelar pista {usedHints + 1}/{level.hints.length}
              </button>
            )}
          </div>
          <div className="mt-3 space-y-2">
            <AnimatePresence initial={false}>
              {level.hints.slice(0, usedHints).map((hint, index) => (
                <motion.div
                  key={hint}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="hint-row"
                >
                  <span className="hint-number">{String(index + 1).padStart(2, "0")}</span>
                  <p>{hint}</p>
                </motion.div>
              ))}
            </AnimatePresence>
            {usedHints === 0 && <div className="empty-hint">Las pistas aparecerán aquí cuando las necesites.</div>}
          </div>
        </section>
      </div>

      <footer className="mission-submit">
        {done ? (
          <div className="flex min-h-12 items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-medium text-success">
              <CheckCircle size={20} weight="fill" /> Módulo recuperado
            </span>
            {current < levels.length - 1 && (
              <button type="button" onClick={() => goTo(current + 1)} className="btn-secondary">Siguiente nivel</button>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor="flag-input" className="section-label">Código de recuperación</label>
            <div className="mt-2 flex gap-2">
              <input
                id="flag-input"
                value={flag}
                onChange={(event) => setFlag(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && send()}
                placeholder="VSBX{...}"
                spellCheck={false}
                autoCapitalize="off"
                className="field flex-1"
                aria-describedby="flag-help"
              />
              <button type="button" onClick={send} disabled={!flag.trim()} className="btn-primary">Validar</button>
            </div>
            <p id="flag-help" className="mt-2 text-xs leading-5 text-inkdim">
              Introduce la flag encontrada {mode === "browser" ? "en la estación virtual" : "en tu terminal externa"}. · <a href="https://daxrpm.dev/" target="_blank" rel="noreferrer" className="creator-link">by Dax</a>
            </p>
          </div>
        )}
      </footer>
    </section>
  );
}
