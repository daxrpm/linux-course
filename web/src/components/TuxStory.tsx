import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TUX_HERO, TUX_MINI } from "../ascii/tux";
import type { Beat, Speaker } from "../data/story";
import Typewriter from "./Typewriter";

const SPEAKER_STYLE: Record<Speaker, string> = {
  TUX: "text-green border-green/40 bg-green/10",
  SANDBOX: "text-azure border-azure/40 bg-azure/10",
  SISTEMA: "text-inkdim border-edge2 bg-panel2/60",
  INTRUSO: "text-alert border-alert/40 bg-alert/10",
};
const SPEAKER_NAME: Record<Speaker, string> = { TUX: "TUX", SANDBOX: "SANDBOX", SISTEMA: "SISTEMA", INTRUSO: "INTRUSO" };

/** Arte grande de Tux (flota sutilmente). */
export function TuxArt({ className = "" }: { className?: string }) {
  return (
    <pre
      aria-label="Tux, la mascota de Linux"
      className={`select-none font-mono text-[9px] leading-[1.05] text-green text-glow-green sm:text-[11px] ${className}`}
      style={{ animation: "drift 9s ease-in-out infinite alternate" }}
    >
      {TUX_HERO}
    </pre>
  );
}

export function TuxMini({ className = "" }: { className?: string }) {
  return (
    <pre className={`select-none font-mono text-[10px] leading-[1.05] text-green ${className}`}>{TUX_MINI}</pre>
  );
}

function SpeakerChip({ who }: { who: Speaker }) {
  return (
    <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest ${SPEAKER_STYLE[who]}`}>
      {SPEAKER_NAME[who]}
    </span>
  );
}

/** Línea de diálogo estática (para el briefing por nivel). */
export function BeatLine({ beat }: { beat: Beat }) {
  return (
    <div className="flex gap-3">
      <SpeakerChip who={beat.speaker} />
      <p className="flex-1 text-sm leading-relaxed text-ink/90">{beat.text}</p>
    </div>
  );
}

/** Reproductor de una secuencia de diálogos (intro / outro) con typewriter. */
export default function StoryPlayer({
  beats,
  onDone,
  doneLabel = "Continuar",
}: {
  beats: Beat[];
  onDone: () => void;
  doneLabel?: string;
}) {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(false);
  const beat = beats[i];
  const last = i === beats.length - 1;

  const next = () => {
    if (!typed) {
      setTyped(true); // primer clic: completa el texto
      return;
    }
    if (last) return onDone();
    setI((n) => n + 1);
    setTyped(false);
  };

  return (
    <div className="panel scanlines corner relative w-full max-w-2xl p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between">
        <SpeakerChip who={beat.speaker} />
        <span className="font-mono text-[10px] text-inkdim/60">
          {i + 1}/{beats.length}
        </span>
      </div>
      <div className="min-h-[72px] font-mono text-sm leading-relaxed text-inkbright sm:text-base">
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {typed ? beat.text : <Typewriter text={beat.text} speed={16} cursor onDone={() => setTyped(true)} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button onClick={onDone} className="font-mono text-[11px] text-inkdim hover:text-ink">
          saltar »
        </button>
        <button onClick={next} className="btn-green px-4 py-2 text-xs">
          {last && typed ? doneLabel : "continuar ▸"}
        </button>
      </div>
    </div>
  );
}
