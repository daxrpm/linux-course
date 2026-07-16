import { motion } from "framer-motion";
import { mission, levels } from "../data/levels.generated";
import { useMission } from "../store/mission";
import OrbitGraphic from "./OrbitGraphic";

const fade = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.15 + i * 0.08, duration: 0.5 } }),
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
    <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-5 py-16 sm:px-8">
      <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        {/* ── columna texto ── */}
        <div>
          <motion.div variants={fade} custom={0} initial="hidden" animate="show" className="mb-5 flex items-center gap-3">
            <span className="h-2 w-2 animate-pulseGlow rounded-full bg-amber" />
            <span className="kicker text-amber">V-Sandbox · Workshop Linux</span>
            <span className="hidden h-px w-16 bg-gradient-to-r from-amber/60 to-transparent sm:block" />
          </motion.div>

          <motion.h1
            variants={fade}
            custom={1}
            initial="hidden"
            animate="show"
            className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-inkbright sm:text-6xl"
          >
            Recupera la
            <br />
            <span className="text-glow-amber text-amber">estación</span> desde
            <br className="hidden sm:block" /> la terminal.
          </motion.h1>

          <motion.p
            variants={fade}
            custom={2}
            initial="hidden"
            animate="show"
            className="mt-6 max-w-xl text-base leading-relaxed text-inkdim sm:text-lg"
          >
            {mission.intro}
          </motion.p>

          <motion.div variants={fade} custom={3} initial="hidden" animate="show" className="mt-8 flex flex-wrap items-center gap-3">
            <button onClick={begin} className="btn-amber group text-base">
              {started ? "Continuar misión" : "Iniciar misión"}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </button>
            <button onClick={() => setPhase("mission")} className="btn-ghost">
              Ver briefing
            </button>
            {started && (
              <span className="font-mono text-xs text-inkdim">
                progreso guardado · <span className="text-phosphor">{pct}%</span>
              </span>
            )}
          </motion.div>

          <motion.div
            variants={fade}
            custom={4}
            initial="hidden"
            animate="show"
            className="mt-10 flex flex-wrap gap-x-8 gap-y-3 font-mono text-xs text-inkdim"
          >
            <Stat k="Niveles" v={`${levels.length}`} />
            <Stat k="Nivel" v="Principiante" />
            <Stat k="Duración" v="~45 min" />
            <Stat k="Requisitos" v="Cero · corre aquí" />
          </motion.div>
        </div>

        {/* ── columna dossier ── */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1, transition: { delay: 0.35, duration: 0.6 } }}
          className="panel scanlines corner relative overflow-hidden p-6"
        >
          <div className="pointer-events-none absolute inset-0 grid-floor opacity-40" />
          <div className="relative">
            <div className="mb-4 flex items-center justify-between">
              <span className="kicker text-azure">Dossier de misión</span>
              <span className="font-mono text-[10px] text-inkdim">V-SBX//OPS-01</span>
            </div>

            <OrbitGraphic />

            <div className="mt-5 space-y-2">
              {levels.slice(0, 7).map((l, i) => (
                <div key={l.id} className="flex items-center gap-3 font-mono text-xs">
                  <span className="w-6 text-right text-inkdim">{String(i).padStart(2, "0")}</span>
                  <span className="h-1 w-1 rounded-full bg-edge2" />
                  <span className="text-ink">{l.codename}</span>
                  <span className="ml-auto text-inkdim">{l.title}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-inkdim/70">{k}</div>
      <div className="text-sm text-ink">{v}</div>
    </div>
  );
}
