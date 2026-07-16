import { motion } from "framer-motion";
import { levels } from "../data/levels.generated";
import { useMission } from "../store/mission";
import { TuxArt } from "./TuxStory";

export default function Landing() {
  const { setPhase, completed, goTo, playCinematic } = useMission();
  const started = completed.length > 0;
  const pct = Math.round((completed.length / levels.length) * 100);

  // Al empezar, la intro cinemática (una vez). Si ya se vio, entra directo.
  const begin = () => {
    if (!started) goTo(0);
    if (!playCinematic("intro")) setPhase("mission");
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col">
      <div className="flex items-center justify-between px-5 py-5 sm:px-10">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md border border-green/40 bg-green/10 font-mono text-xs font-bold text-green">
            🐧
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-inkdim">V-Sandbox</span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-inkdim/70">Workshop Linux · OPS-01</span>
      </div>

      <div className="grid flex-1 items-center gap-6 px-5 pb-10 sm:px-10 lg:grid-cols-[0.85fr_1.15fr]">
        {/* Tux */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1, transition: { duration: 0.7 } }}
          className="hidden justify-center lg:flex"
        >
          <TuxArt />
        </motion.div>

        {/* título + historia */}
        <div>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mb-4 flex items-center gap-3">
            <span className="h-2 w-2 animate-pulseGlow rounded-full bg-green" />
            <span className="kicker text-green">Tux y la Estación</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.08 } }}
            className="mb-6 font-display text-4xl font-bold leading-[1.02] tracking-tight text-inkbright sm:text-6xl"
          >
            Recupera la <span className="text-glow-green text-green">estación</span>
            <br />
            desde la terminal.
          </motion.h1>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.15 } }} className="flex flex-wrap items-center gap-3">
            <button onClick={begin} className="btn-green group text-base">
              {started ? "Continuar misión" : "Iniciar misión"}{" "}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </button>
            {started ? (
              <span className="font-mono text-xs text-inkdim">
                progreso · <span className="text-phosphor">{pct}%</span>
              </span>
            ) : (
              <span className="font-mono text-xs text-inkdim">
                dos actos · <span className="text-green">13 niveles</span> · terminal real
              </span>
            )}
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 0.25 } }}
            className="mt-4 max-w-md font-mono text-xs leading-relaxed text-inkdim"
          >
            Una historia visual en ASCII: recupera la estación (Acto I) y caza al intruso que dejó atrás (Acto II).
          </motion.p>
        </div>
      </div>

      <div className="border-t border-edge/60 bg-void/40 px-5 py-3 backdrop-blur-sm sm:px-10">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px]">
          <span className="uppercase tracking-widest text-inkdim/60">Módulos:</span>
          {levels.map((l) => {
            const done = completed.includes(l.id);
            return (
              <span key={l.id} className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${done ? "bg-green" : "bg-edge2"}`} />
                <span className={done ? "text-ink" : "text-inkdim/70"}>{l.codename}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
