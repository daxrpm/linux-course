import { useEffect, useRef, useState, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import HUDBar from "./HUDBar";
import MissionConsole from "./MissionConsole";
import Terminal from "./Terminal";
import MissionMap from "./MissionMap";
import { useMission } from "../store/mission";
import { getLevelScene } from "../cinematics/scenes";

type Toast = { ok: boolean; key: number } | null;

export default function MissionScreen() {
  const { current, submit, cinematicKey, hasSeen, playCinematic } = useMission();
  const [mapOpen, setMapOpen] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const linesRef = useRef<any[] | null>(null);

  // Mini-escena del nivel al enfocarlo por primera vez (una sola vez, saltable).
  useEffect(() => {
    if (cinematicKey) return; // no pisar otra cinemática en curso (interludio/final)
    const key = `level-${current}`;
    if (getLevelScene(current) && !hasSeen(key)) playCinematic(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, cinematicKey]);

  const handleSubmit = useCallback(
    (flag: string): boolean => {
      const ok = submit(current, flag);
      setToast({ ok, key: Date.now() });
      window.setTimeout(() => setToast(null), 2400);
      return ok;
    },
    [current, submit],
  );

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col">
      <HUDBar onOpenMap={() => setMapOpen(true)} />

      <main className="mx-auto grid w-full max-w-[1500px] flex-1 grid-cols-1 gap-4 overflow-hidden p-4 sm:px-6 lg:h-[calc(100dvh-61px)] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.25fr)]">
        <div className="min-h-[420px] lg:h-full lg:min-h-0">
          <MissionConsole onSubmit={handleSubmit} />
        </div>
        <div className="min-h-[440px] lg:h-full lg:min-h-0">
          <Terminal onSubmitFlag={handleSubmit} linesRef={linesRef} />
        </div>
      </main>

      {/* feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4"
          >
            <div
              className={[
                "flex items-center gap-3 rounded-xl border px-5 py-3 font-mono text-sm backdrop-blur-xl",
                toast.ok
                  ? "border-phosphor/40 bg-phosphor/10 text-phosphor shadow-glow"
                  : "border-alert/40 bg-alert/10 text-alert",
              ].join(" ")}
            >
              <span className="text-lg">{toast.ok ? "✓" : "✗"}</span>
              {toast.ok ? "Flag correcta — nivel superado" : "Flag incorrecta. Revisa e intenta de nuevo."}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{mapOpen && <MissionMap onClose={() => setMapOpen(false)} />}</AnimatePresence>
    </div>
  );
}
