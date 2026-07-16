import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import StationScene from "./three/StationScene";
import ErrorBoundary from "./components/ErrorBoundary";
import BootSequence from "./components/BootSequence";
import Landing from "./components/Landing";
import MissionScreen from "./components/MissionScreen";
import Victory from "./components/Victory";
import { useMission, levels } from "./store/mission";

const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
const NO_3D = params.has("no3d"); // ?no3d desactiva el 3D (equipos lentos / fallback)

export default function App() {
  const { phase, setPhase, completed, current } = useMission();

  useEffect(() => {
    const jump = params.get("phase");
    if (jump === "landing" || jump === "mission" || jump === "victory") setPhase(jump);
    else if (phase === "boot" && completed.length > 0) setPhase("landing");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // oscurecer más el fondo durante la misión (legibilidad de la terminal)
  const scrim =
    phase === "mission"
      ? "bg-void/70"
      : phase === "boot"
        ? "bg-void/60"
        : "bg-gradient-to-b from-void/30 via-void/10 to-void/60";

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      {/* fondo de respaldo (si WebGL tarda o falla, nunca queda negro plano) */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(80% 60% at 50% 12%, rgba(53,224,127,0.10), transparent 60%)," +
            "radial-gradient(70% 60% at 80% 100%, rgba(47,224,207,0.08), transparent 55%), #04080a",
        }}
      />

      {/* estación 3D persistente de fondo */}
      {!NO_3D && (
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <ErrorBoundary>
            <StationScene
              completed={completed}
              current={current}
              total={levels.length}
              interactive={phase === "landing" || phase === "victory"}
            />
          </ErrorBoundary>
        </div>
      )}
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
    </div>
  );
}
