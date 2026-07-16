import { motion } from "framer-motion";
import { useMission, levels } from "../store/mission";
import { acts } from "../data/levels.generated";
import { getLevelScene } from "../cinematics/scenes";

export default function MissionMap({ onClose }: { onClose: () => void }) {
  const { current, completed, isUnlocked, goTo, reset, playCinematic } = useMission();
  const actList = acts.length ? acts : [{ id: 1, codename: "", title: "", intro: "" }];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-void/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="panel scanlines w-full max-w-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-edge px-6 py-4">
          <div>
            <div className="kicker text-green">Mapa de la misión</div>
            <div className="mt-0.5 font-mono text-xs text-inkdim">
              {completed.length}/{levels.length} niveles recuperados
            </div>
          </div>
          <button onClick={onClose} className="text-inkdim hover:text-ink" aria-label="cerrar">
            ✕
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4">
          {actList.map((act) => {
            const actLevels = levels.filter((l) => (l.act ?? 1) === act.id);
            if (!actLevels.length) return null;
            const actDone = actLevels.filter((l) => completed.includes(l.id)).length;
            return (
              <div key={act.id} className="mb-4">
                {act.codename && (
                  <div className="mb-2 flex items-center gap-3 px-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-green">
                      Acto {act.id} · {act.codename}
                    </span>
                    <span className="h-px flex-1 bg-edge" />
                    <span className="font-mono text-[10px] text-inkdim">
                      {actDone}/{actLevels.length}
                    </span>
                  </div>
                )}
                {actLevels.map((l) => {
                  const done = completed.includes(l.id);
                  const unlocked = isUnlocked(l.id);
                  const isCur = l.id === current;
                  const hasScene = !!getLevelScene(l.id);
                  return (
                    <div
                      key={l.id}
                      className={[
                        "mb-2 flex w-full items-center gap-4 rounded-xl border px-4 py-3 transition-all",
                        isCur ? "border-green/50 bg-green/5" : "border-edge bg-panel2/30 hover:border-edge2",
                        !unlocked && "opacity-40",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <button
                        disabled={!unlocked}
                        onClick={() => {
                          goTo(l.id);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-4 text-left disabled:cursor-not-allowed"
                      >
                        <span
                          className={[
                            "grid h-9 w-9 shrink-0 place-items-center rounded-lg border font-mono text-sm",
                            done ? "border-phosphor/40 bg-phosphor/10 text-phosphor" : "border-edge2 text-inkdim",
                          ].join(" ")}
                        >
                          {done ? "✓" : unlocked ? String(l.id).padStart(2, "0") : "🔒"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-xs uppercase tracking-widest text-green/80">{l.codename}</div>
                          <div className="truncate text-sm text-inkbright">{l.title}</div>
                        </div>
                      </button>
                      {hasScene && unlocked && (
                        <button
                          onClick={() => {
                            goTo(l.id);
                            playCinematic(`level-${l.id}`, true);
                            onClose();
                          }}
                          title="Ver la escena de este nivel"
                          className="shrink-0 rounded-md border border-edge2 px-2 py-1 font-mono text-[10px] text-inkdim hover:border-green/50 hover:text-green"
                        >
                          ▶ escena
                        </button>
                      )}
                      {isCur && <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-green">actual</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-edge px-6 py-3">
          <span className="font-mono text-[11px] text-inkdim/70">El progreso se guarda en tu navegador.</span>
          <button
            onClick={() => {
              if (confirm("¿Reiniciar toda la misión? Perderás tu progreso.")) {
                reset();
                onClose();
              }
            }}
            className="font-mono text-xs text-alert/80 hover:text-alert"
          >
            Reiniciar misión
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
