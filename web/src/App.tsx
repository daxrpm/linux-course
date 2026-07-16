import { lazy, Suspense, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Backdrop from "./components/Backdrop";
import BootSequence from "./components/BootSequence";
import Landing from "./components/Landing";
import Victory from "./components/Victory";
import CinematicHost from "./components/CinematicHost";
import { useMission } from "./store/mission";

const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
const MissionScreen = lazy(() => import("./components/MissionScreen"));

export default function App() {
  const { phase, setPhase, completed, effectsEnabled, setMode } = useMission();

  useEffect(() => {
    const jump = params.get("phase");
    const requestedMode = params.get("mode");
    if (requestedMode === "browser" || requestedMode === "external") setMode(requestedMode);
    if (jump === "landing" || jump === "mission" || jump === "victory") setPhase(jump);
    else if (phase === "boot" && completed.length > 0) setPhase("landing");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrim =
    phase === "mission" ? "bg-void/60" : phase === "boot" ? "bg-void/50" : "bg-void/20";

  return (
    <div className={`relative min-h-[100dvh] overflow-hidden ${effectsEnabled ? "effects-on" : "effects-off"}`}>
      <Backdrop />
      <div className={`pointer-events-none fixed inset-0 transition-colors duration-700 ${scrim}`} />

      <AnimatePresence mode="wait">
        {phase === "boot" && (
          <motion.div key="boot" exit={{ opacity: 0 }} className="relative">
            <BootSequence onDone={() => setPhase("landing")} />
          </motion.div>
        )}
        {phase === "landing" && (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative">
            <Landing />
          </motion.div>
        )}
        {phase === "mission" && (
          <motion.div key="mission" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative">
            <Suspense fallback={<MissionLoading />}><MissionScreen /></Suspense>
          </motion.div>
        )}
        {phase === "victory" && (
          <motion.div key="victory" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative">
            <Victory />
          </motion.div>
        )}
      </AnimatePresence>

      {/* cinemáticas ASCII por encima de todo (intro, por nivel, interludio, final) */}
      <CinematicHost />
    </div>
  );
}

function MissionLoading() {
  return (
    <div className="relative z-10 grid min-h-[100dvh] place-items-center px-5" role="status" aria-live="polite">
      <div className="workspace-panel w-full max-w-md p-6">
        <div className="eyebrow text-green">Sincronizando estación</div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-edge"><div className="h-full w-2/3 bg-green" /></div>
        <p className="mt-3 text-sm text-inkdim">Cargando la experiencia y tu progreso local…</p>
      </div>
    </div>
  );
}
