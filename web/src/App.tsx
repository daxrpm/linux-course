import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Backdrop from "./components/Backdrop";
import BootSequence from "./components/BootSequence";
import Landing from "./components/Landing";
import MissionScreen from "./components/MissionScreen";
import Victory from "./components/Victory";
import CinematicHost from "./components/CinematicHost";
import { useMission } from "./store/mission";

const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();

export default function App() {
  const { phase, setPhase, completed } = useMission();

  useEffect(() => {
    const jump = params.get("phase");
    if (jump === "landing" || jump === "mission" || jump === "victory") setPhase(jump);
    else if (phase === "boot" && completed.length > 0) setPhase("landing");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrim =
    phase === "mission" ? "bg-void/60" : phase === "boot" ? "bg-void/50" : "bg-void/20";

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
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
            <MissionScreen />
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
