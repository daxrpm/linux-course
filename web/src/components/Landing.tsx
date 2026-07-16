import { motion } from "framer-motion";
import { mission, levels } from "../data/levels.generated";
import { useMission } from "../store/mission";

const fade = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.15 + i * 0.09, duration: 0.55 } }),
};

export default function Landing() {
  const { setPhase, completed, goTo } = useMission();
  const started = completed.length > 0;
  const pct = Math.round((completed.length / levels.length) * 100);

  const begin = () => {
    if (!started) goTo(0);
    setPhase("mission");
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col">
      {/* barra superior */}
      <div className="flex items-center justify-between px-5 py-5 sm:px-10">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md border border-green/40 bg-green/10 font-mono text-xs font-bold text-green">
            V
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-inkdim">V-Sandbox</span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-inkdim/70">
          Workshop Linux · OPS-01
        </span>
      </div>

      {/* héroe */}
      <div className="flex flex-1 items-center px-5 sm:px-10">
        <div className="max-w-2xl">
          <motion.div variants={fade} custom={0} initial="hidden" animate="show" className="mb-6 flex items-center gap-3">
            <span className="h-2 w-2 animate-pulseGlow rounded-full bg-green" />
            <span className="kicker text-green">Operación de recuperación</span>
          </motion.div>

          <motion.h1
            variants={fade}
            custom={1}
            initial="hidden"
            animate="show"
            className="font-display text-5xl font-bold leading-[0.98] tracking-tight text-inkbright sm:text-7xl"
          >
            Recupera la
            <br />
            <span className="text-glow-green text-green">estación.</span>
          </motion.h1>

          <motion.p
            variants={fade}
            custom={2}
            initial="hidden"
            animate="show"
            className="mt-6 max-w-xl text-base leading-relaxed text-ink/80 sm:text-lg"
          >
            {mission.intro}
          </motion.p>

          <motion.div variants={fade} custom={3} initial="hidden" animate="show" className="mt-9 flex flex-wrap items-center gap-3">
            <button onClick={begin} className="btn-green group text-base">
              {started ? "Continuar misión" : "Iniciar misión"}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </button>
            <button onClick={() => setPhase("mission")} className="btn-ghost">
              Ver briefing
            </button>
            {started && (
              <span className="font-mono text-xs text-inkdim">
                progreso · <span className="text-phosphor">{pct}%</span>
              </span>
            )}
          </motion.div>
        </div>
      </div>

      {/* readout inferior de niveles */}
      <motion.div
        variants={fade}
        custom={5}
        initial="hidden"
        animate="show"
        className="border-t border-edge/60 bg-void/40 px-5 py-4 backdrop-blur-sm sm:px-10"
      >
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
      </motion.div>
    </div>
  );
}
