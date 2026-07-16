import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Starfield from "./components/Starfield";
import BootSequence from "./components/BootSequence";
import Landing from "./components/Landing";
import MissionScreen from "./components/MissionScreen";
import Victory from "./components/Victory";
import { useMission } from "./store/mission";

export default function App() {
  const { phase, setPhase, completed } = useMission();

  // si ya hay progreso guardado, saltar el arranque y ofrecer continuar
  useEffect(() => {
    if (phase === "boot" && completed.length > 0) setPhase("landing");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      <Starfield density={phase === "mission" ? 0.5 : 1} />
      <div className="pointer-events-none fixed inset-0 grid-floor opacity-[0.15]" />

      <AnimatePresence mode="wait">
        {phase === "boot" && (
          <motion.div key="boot" exit={{ opacity: 0 }}>
            <BootSequence onDone={() => setPhase("landing")} />
          </motion.div>
        )}
        {phase === "landing" && (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Landing />
          </motion.div>
        )}
        {phase === "mission" && (
          <motion.div key="mission" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <MissionScreen />
          </motion.div>
        )}
        {phase === "victory" && (
          <motion.div key="victory" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Victory />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
