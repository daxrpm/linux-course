import { lazy, Suspense, useEffect, useState, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpenText, Check, TerminalWindow, X } from "./ui-icons";
import HUDBar from "./HUDBar";
import MissionConsole from "./MissionConsole";
import ExternalWorkspace from "./ExternalWorkspace";
import MissionMap from "./MissionMap";
import { useMission } from "../store/mission";
import { getLevelScene } from "../cinematics/scenes";
import { useCommunity } from "../store/community";

type Toast = { ok: boolean; key: number } | null;
const Terminal = lazy(() => import("./Terminal"));

export default function MissionScreen() {
  const { current, submit, cinematicKey, hasSeen, playCinematic, mode } = useMission();
  const [mapOpen, setMapOpen] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [mobileView, setMobileView] = useState<"mission" | "workspace">("mission");
  const activeMode = mode ?? "browser";

  // Mini-escena del nivel al enfocarlo por primera vez (una sola vez, saltable).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cinema") === "off") return;
    if (cinematicKey) return; // no pisar otra cinemática en curso (interludio/final)
    const key = `level-${current}`;
    if (getLevelScene(current) && !hasSeen(key)) playCinematic(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, cinematicKey]);

  const handleSubmit = useCallback(
    (flag: string): boolean => {
      const ok = submit(current, flag);
      if (ok) void useCommunity.getState().queueFlag(flag);
      setToast({ ok, key: Date.now() });
      window.setTimeout(() => setToast(null), 2400);
      return ok;
    },
    [current, submit],
  );

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col">
      <HUDBar onOpenMap={() => setMapOpen(true)} />

      <div className="mobile-workspace-tabs lg:hidden" role="tablist" aria-label="Vista de trabajo">
        <button type="button" role="tab" aria-selected={mobileView === "mission"} onClick={() => setMobileView("mission")} className={mobileView === "mission" ? "is-active" : ""}>
          <BookOpenText size={18} /> Misión
        </button>
        <button type="button" role="tab" aria-selected={mobileView === "workspace"} onClick={() => setMobileView("workspace")} className={mobileView === "workspace" ? "is-active" : ""}>
          <TerminalWindow size={18} /> {activeMode === "browser" ? "Terminal" : "Conexión"}
        </button>
      </div>

      <main
        id="main-content"
        className={`mission-layout ${activeMode === "external" ? "is-external" : ""}`}
      >
        <div className={`${mobileView === "mission" ? "flex" : "hidden"} min-h-0 lg:flex`}>
          <MissionConsole onSubmit={handleSubmit} mode={activeMode} />
        </div>
        <div className={`${mobileView === "workspace" ? "flex" : "hidden"} min-h-0 lg:flex`}>
          {activeMode === "browser" ? (
            <Suspense fallback={<div className="workspace-panel grid h-full place-items-center p-6 text-sm text-inkdim" role="status">Preparando terminal local…</div>}>
              <Terminal onSubmitFlag={handleSubmit} />
            </Suspense>
          ) : <ExternalWorkspace />}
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
              {toast.ok ? <Check size={20} weight="bold" /> : <X size={20} weight="bold" />}
              {toast.ok ? "Flag correcta — nivel superado" : "Flag incorrecta. Revisa e intenta de nuevo."}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{mapOpen && <MissionMap onClose={() => setMapOpen(false)} />}</AnimatePresence>
    </div>
  );
}
