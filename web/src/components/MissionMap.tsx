import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Check,
  DownloadSimple,
  LockSimple,
  Play,
  Trash,
  UploadSimple,
  X,
} from "./ui-icons";
import { useMission, levels } from "../store/mission";
import { acts } from "../data/levels.generated";
import { getLevelScene } from "../cinematics/scenes";
import { exportSession, importSession, resetShell } from "../lib/session";

export default function MissionMap({ onClose }: { onClose: () => void }) {
  const { current, completed, isUnlocked, goTo, reset, playCinematic, restoreProgress } = useMission();
  const actList = acts.length ? acts : [{ id: 1, codename: "", title: "", intro: "" }];
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? []).filter((element) => !element.hasAttribute("hidden"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleDialogKeys);
    return () => {
      window.removeEventListener("keydown", handleDialogKeys);
      previousFocus?.focus();
    };
  }, [onClose]);

  const downloadBackup = async () => {
    let lab: unknown = null;
    try { lab = JSON.parse(await exportSession()); } catch { /* modo externo o sesión aún vacía */ }
    const state = useMission.getState();
    const backup = {
      app: "vsandbox-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      mission: {
        phase: "mission",
        mode: state.mode,
        current: state.current,
        completed: state.completed,
        hintsUsed: state.hintsUsed,
        seenCinematics: state.seenCinematics,
        terminalFontSize: state.terminalFontSize,
        effectsEnabled: state.effectsEnabled,
      },
      lab,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `vsandbox-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = async (file: File) => {
    try {
      const backup = JSON.parse(await file.text());
      if (backup.app !== "vsandbox-backup" || backup.version !== 1 || !backup.mission) throw new Error("Formato incompatible");
      restoreProgress(backup.mission);
      if (backup.lab) await importSession(JSON.stringify(backup.lab));
      window.location.reload();
    } catch {
      window.alert("No se pudo importar el archivo. Comprueba que sea un respaldo válido de V-Sandbox.");
    }
  };

  const resetEverything = async () => {
    if (!window.confirm("¿Reiniciar toda la operación? Se eliminarán niveles, archivos e historial local.")) return;
    await resetShell();
    reset();
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="dialog-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <motion.section
        ref={dialogRef}
        role="dialog" aria-modal="true" aria-labelledby="map-title"
        initial={{ opacity: 0, scale: 0.98, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}
        className="map-dialog"
      >
        <header className="map-header">
          <div>
            <div className="eyebrow text-green">Mapa de la operación</div>
            <h2 id="map-title" className="mt-1 text-xl font-semibold text-inkbright">Sistemas de la estación</h2>
            <p className="mt-1 text-xs text-inkdim">{completed.length} de {levels.length} módulos recuperados</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="icon-action" aria-label="Cerrar mapa"><X size={19} /></button>
        </header>

        <div className="map-content">
          {actList.map((act) => {
            const actLevels = levels.filter((level) => (level.act ?? 1) === act.id);
            if (!actLevels.length) return null;
            const actDone = actLevels.filter((level) => completed.includes(level.id)).length;
            return (
              <section key={act.id} className="act-section">
                <div className="act-heading">
                  <div><span>Acto {act.id}</span><strong>{act.codename}</strong></div>
                  <p>{actDone}/{actLevels.length}</p>
                </div>
                <div className="level-list">
                  {actLevels.map((level) => {
                    const done = completed.includes(level.id);
                    const unlocked = isUnlocked(level.id);
                    const active = level.id === current;
                    return (
                      <div key={level.id} className={`map-level ${active ? "is-active" : ""} ${done ? "is-done" : ""} ${!unlocked ? "is-locked" : ""}`}>
                        <button type="button" disabled={!unlocked} onClick={() => { goTo(level.id); onClose(); }} className="map-level-main">
                          <span className="map-level-index">{done ? <Check size={17} weight="bold" /> : unlocked ? String(level.id).padStart(2, "0") : <LockSimple size={16} />}</span>
                          <span className="min-w-0 flex-1"><small>{level.codename}</small><strong>{level.title}</strong></span>
                          {active && <span className="current-label">Actual</span>}
                        </button>
                        {getLevelScene(level.id) && unlocked && (
                          <button type="button" onClick={() => { goTo(level.id); playCinematic(`level-${level.id}`, true); onClose(); }} className="scene-button" aria-label={`Ver escena de ${level.title}`}><Play size={15} weight="fill" /></button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <footer className="map-footer">
          <div className="backup-actions">
            <button type="button" onClick={() => void downloadBackup()}><DownloadSimple size={17} /> Exportar</button>
            <button type="button" onClick={() => fileRef.current?.click()}><UploadSimple size={17} /> Importar</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => event.target.files?.[0] && void importBackup(event.target.files[0])} />
          </div>
          <button type="button" onClick={() => void resetEverything()} className="danger-action"><Trash size={17} /> Reiniciar operación</button>
        </footer>
      </motion.section>
    </motion.div>
  );
}
