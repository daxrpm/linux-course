import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMission, levels } from "../store/mission";
import { levelBeats } from "../data/story";
import { getLevelScene } from "../cinematics/scenes";
import { BeatLine, TuxMini } from "./TuxStory";

export default function MissionConsole({ onSubmit }: { onSubmit: (flag: string) => void }) {
  const { current, hintsUsed, useHint, isDone, goTo, playCinematic } = useMission();
  const level = levels.find((l) => l.id === current)!;
  const done = isDone(current);
  const usedHints = hintsUsed[current] ?? 0;
  const [flag, setFlag] = useState("");

  const send = () => {
    if (!flag.trim()) return;
    onSubmit(flag);
    setFlag("");
  };

  return (
    <div className="panel flex h-full min-h-0 flex-col overflow-hidden">
      {/* cabecera del nivel */}
      <div className="relative border-b border-edge bg-deep/40 px-5 py-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-green/50 to-transparent" />
        <div className="flex items-center justify-between">
          <span className="kicker text-green">
            Acto {level.act ?? 1} · Nivel {String(current).padStart(2, "0")} // {level.codename}
          </span>
          <StatusBadge done={done} />
        </div>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-inkbright">{level.title}</h2>
          {getLevelScene(current) && (
            <button
              onClick={() => playCinematic(`level-${current}`, true)}
              title="Ver la escena de este nivel"
              className="shrink-0 rounded-md border border-edge2 px-2 py-1 font-mono text-[10px] text-inkdim hover:border-green/50 hover:text-green"
            >
              ▶ escena
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {/* diálogo en personaje (Tux + SANDBOX) */}
        <div key={`beats-${current}`} className="flex gap-3">
          <TuxMini className="mt-0.5 shrink-0 opacity-90" />
          <div className="min-w-0 flex-1 space-y-2.5">
            {(levelBeats[current] ?? []).map((b, i) => (
              <BeatLine key={i} beat={b} />
            ))}
          </div>
        </div>

        {/* objetivo */}
        <div className="panel-tight corner relative p-4">
          <div className="kicker mb-2 text-azure">► Objetivo</div>
          <p className="text-sm text-inkbright">{level.objective}</p>
        </div>

        {/* comandos del nivel */}
        <div>
          <div className="kicker mb-2 text-inkdim">Comandos de este nivel</div>
          <div className="flex flex-wrap gap-2">
            {level.commands.map((c) => (
              <code
                key={c}
                className="rounded-md border border-edge2/70 bg-panel2/60 px-2 py-1 font-mono text-xs text-azure-soft"
              >
                {c}
              </code>
            ))}
          </div>
        </div>

        {/* pistas */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="kicker text-inkdim">Pistas</div>
            {usedHints < level.hints.length && (
              <button onClick={() => useHint(current)} className="font-mono text-xs text-green hover:text-green-soft">
                + pedir pista ({usedHints}/{level.hints.length})
              </button>
            )}
          </div>
          <div className="space-y-2">
            <AnimatePresence>
              {level.hints.slice(0, usedHints).map((h, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="flex gap-2 rounded-lg border border-green/20 bg-green/5 px-3 py-2 font-mono text-xs text-green-soft"
                >
                  <span className="text-green">💡</span>
                  <span>{h}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {usedHints === 0 && <p className="font-mono text-xs text-inkdim/70">¿Atascado? Pide una pista.</p>}
          </div>
        </div>
      </div>

      {/* envío de flag / siguiente */}
      <div className="border-t border-edge bg-deep/40 px-5 py-4">
        {done ? (
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-mono text-sm text-phosphor">
              <span className="text-glow-phos">✓</span> Nivel superado
            </span>
            {current < levels.length - 1 && (
              <button onClick={() => goTo(current + 1)} className="btn-ghost text-xs">
                Siguiente nivel →
              </button>
            )}
          </div>
        ) : (
          <div>
            <label className="kicker mb-2 block text-inkdim">Enviar flag</label>
            <div className="flex gap-2">
              <input
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="VSBX{...}"
                spellCheck={false}
                className="flex-1 rounded-lg border border-edge2 bg-panel2/60 px-3 py-2 font-mono text-sm text-inkbright placeholder:text-inkdim/50 focus:border-green/60 focus:outline-none focus:ring-2 focus:ring-green/30"
              />
              <button onClick={send} className="btn-green text-xs">
                Enviar
              </button>
            </div>
            <p className="mt-2 font-mono text-[11px] text-inkdim/70">
              Encuentra la flag en la terminal y pégala aquí, o usa <code className="text-azure">mission submit</code>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ done }: { done: boolean }) {
  return done ? (
    <span className="rounded-full border border-phosphor/30 bg-phosphor/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-phosphor">
      completado
    </span>
  ) : (
    <span className="rounded-full border border-green/30 bg-green/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-green">
      en curso
    </span>
  );
}
