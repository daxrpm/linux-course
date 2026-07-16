import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { Actor, CinColor, Scene, Shot } from "../lib/cinema";
import type { Speaker } from "../data/story";
import Typewriter from "./Typewriter";

const COLOR: Record<CinColor, string> = {
  green: "text-green",
  bright: "text-inkbright",
  red: "text-alert",
  azure: "text-azure",
  dim: "text-inkdim",
  phos: "text-phosphor",
};

const SPEAKER_STYLE: Record<Speaker, string> = {
  TUX: "text-green border-green/40 bg-green/10",
  SANDBOX: "text-azure border-azure/40 bg-azure/10",
  SISTEMA: "text-inkdim border-edge2 bg-panel2/60",
  INTRUSO: "text-alert border-alert/40 bg-alert/10",
};

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Un sprite ASCII: fijo, o alternando `frames` a `fps`. */
function Sprite({ actor }: { actor: Actor }) {
  const frames = actor.frames && actor.frames.length ? actor.frames : actor.art ? [actor.art] : [""];
  const [f, setF] = useState(0);
  useEffect(() => {
    if (frames.length < 2 || prefersReduced()) return;
    const ms = 1000 / (actor.fps ?? 6);
    const id = window.setInterval(() => setF((n) => (n + 1) % frames.length), ms);
    return () => window.clearInterval(id);
  }, [actor.fps, frames.length]);
  const cls = COLOR[actor.color ?? "green"];
  return (
    <pre
      className={`m-0 select-none font-mono leading-[1.05] ${cls} ${actor.glow ? "text-glow-green" : ""}`}
      style={{ fontSize: (actor.size ?? 12) + "px" }}
    >
      {frames[f]}
    </pre>
  );
}

/** Posiciona y anima un actor de su pose inicial a la final. */
function ActorLayer({ actor, reduced }: { actor: Actor; reduced: boolean }) {
  const from = actor.from;
  const to = actor.to ?? actor.from;
  const common = { left: "50%", top: "50%", position: "absolute" as const };
  if (reduced) {
    return (
      <div
        style={{ ...common, transform: `translate(-50%,-50%) translate(${to.x - 50}vw,${to.y - 50}vh) scale(${to.scale ?? 1})`, opacity: to.opacity ?? 1 }}
      >
        <Sprite actor={actor} />
      </div>
    );
  }
  return (
    <motion.div
      style={common}
      initial={{
        x: `calc(${from.x - 50}vw - 50%)`,
        y: `calc(${from.y - 50}vh - 50%)`,
        scale: from.scale ?? 1,
        opacity: from.opacity ?? 1,
        rotate: from.rot ?? 0,
      }}
      animate={{
        x: `calc(${to.x - 50}vw - 50%)`,
        y: `calc(${to.y - 50}vh - 50%)`,
        scale: to.scale ?? 1,
        opacity: to.opacity ?? 1,
        rotate: to.rot ?? 0,
      }}
      transition={{ duration: 1.1, delay: (actor.delay ?? 0) / 1000, ease: "easeInOut" }}
    >
      <Sprite actor={actor} />
    </motion.div>
  );
}

const FX_CLASS: Record<NonNullable<Shot["fx"]>, string> = {
  shake: "animate-shake",
  glitch: "animate-glitch",
  flicker: "animate-flicker",
  alarm: "",
};

/**
 * Reproductor de cinemáticas ASCII a pantalla completa. Ejecuta los planos de la
 * escena en secuencia; auto-avanza al terminar cada plano y también con click /
 * Enter / Espacio. Siempre saltable. Respeta prefers-reduced-motion.
 */
export default function Cinematic({
  scene,
  onDone,
  doneLabel = "continuar ▸",
}: {
  scene: Scene;
  onDone: () => void;
  doneLabel?: string;
}) {
  const [i, setI] = useState(0);
  const reduced = prefersReduced();
  const shot = scene[i];
  const last = i === scene.length - 1;
  const timer = useRef<number | null>(null);

  const advance = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    if (last) onDone();
    else setI((n) => n + 1);
  }, [last, onDone]);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    const ms = reduced ? Math.min(shot.dur, 2600) : shot.dur;
    timer.current = window.setTimeout(() => {
      if (last) onDone();
      else setI((n) => n + 1);
    }, ms);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [i, shot.dur, last, onDone, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        advance();
      } else if (e.key === "Escape") {
        onDone();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, onDone]);

  const isAlarm = shot.fx === "alarm";

  return (
    <div
      onClick={advance}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-void/85 backdrop-blur-sm"
      role="dialog"
      aria-label="cinemática"
    >
      {/* escenario */}
      <div className={`relative flex-1 ${shot.fx && !isAlarm ? FX_CLASS[shot.fx] : ""}`}>
        {isAlarm && <div className="pointer-events-none absolute inset-0 animate-alarm" />}
        {shot.actors?.map((a, k) => (
          <ActorLayer key={`${i}-${k}`} actor={a} reduced={reduced} />
        ))}

        {shot.title && (
          <motion.div
            key={`title-${i}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="pointer-events-none absolute inset-x-0 top-[14%] flex justify-center px-6 text-center"
          >
            <span
              className={`font-mono text-2xl font-semibold uppercase tracking-[0.3em] sm:text-4xl ${
                COLOR[shot.titleColor ?? "green"]
              } text-glow-green`}
            >
              {shot.title}
            </span>
          </motion.div>
        )}
      </div>

      {/* subtítulo + controles */}
      <div className="relative z-10 shrink-0 px-4 pb-6 sm:px-8">
        {shot.caption && (
          <div className="panel scanlines mx-auto max-w-3xl p-4 sm:p-5">
            <div className="mb-2 flex items-center gap-3">
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest ${
                  SPEAKER_STYLE[shot.caption.speaker]
                }`}
              >
                {shot.caption.speaker}
              </span>
              <span className="font-mono text-[10px] text-inkdim/60">
                {i + 1}/{scene.length}
              </span>
            </div>
            <div className="min-h-[48px] font-mono text-sm leading-relaxed text-inkbright sm:text-base">
              <Typewriter key={`cap-${i}`} text={shot.caption.text} speed={14} cursor />
            </div>
          </div>
        )}

        <div className="mx-auto mt-3 flex max-w-3xl items-center justify-between">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDone();
            }}
            className="font-mono text-[11px] text-inkdim hover:text-ink"
          >
            saltar »
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              advance();
            }}
            className="btn-green px-4 py-2 text-xs"
          >
            {last ? doneLabel : "siguiente ▸"}
          </button>
        </div>
      </div>
    </div>
  );
}
