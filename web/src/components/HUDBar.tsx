import {
  DesktopTower,
  Eye,
  EyeSlash,
  FloppyDisk,
  House,
  MapTrifold,
  TerminalWindow,
} from "./ui-icons";
import { mission } from "../data/levels.generated";
import { useMission, levels } from "../store/mission";
import CommunityAccess from "./CommunityAccess";

export default function HUDBar({ onOpenMap }: { onOpenMap: () => void }) {
  const {
    current,
    completed,
    goTo,
    setPhase,
    isUnlocked,
    mode,
    setMode,
    saveStatus,
    effectsEnabled,
    setEffectsEnabled,
  } = useMission();
  const pct = Math.round((completed.length / levels.length) * 100);

  return (
    <header className="app-header">
      <a href="#main-content" className="skip-link">Saltar al contenido</a>
      <div className="app-header-inner">
        <button type="button" onClick={() => setPhase("landing")} className="brand-button" aria-label="Volver al inicio">
          <span className="brand-mark">V</span>
          <span className="hidden sm:block">
            <strong>{mission.codename}</strong>
            <small>Mission control</small>
          </span>
          <House size={16} className="hidden text-inkdim xl:block" />
        </button>

        <div className="level-rail" aria-label={`Progreso: ${completed.length} de ${levels.length} niveles`}>
          {levels.map((level) => {
            const done = completed.includes(level.id);
            const active = level.id === current;
            const unlocked = isUnlocked(level.id);
            return (
              <button
                type="button"
                key={level.id}
                disabled={!unlocked}
                onClick={() => goTo(level.id)}
                className={`${active ? "is-active" : ""} ${done ? "is-done" : ""}`}
                aria-label={`Nivel ${level.id}: ${level.title}${done ? ", completado" : ""}`}
                aria-current={active ? "step" : undefined}
              >
                <span>{done ? "✓" : String(level.id).padStart(2, "0")}</span>
              </button>
            );
          })}
        </div>

        <div className="header-actions">
          <div className="mode-toggle" aria-label="Modo de laboratorio">
            <button type="button" onClick={() => setMode("browser")} className={mode !== "external" ? "is-active" : ""} aria-pressed={mode !== "external"} title="Terminal del navegador">
              <TerminalWindow size={17} /><span>Web</span>
            </button>
            <button type="button" onClick={() => setMode("external")} className={mode === "external" ? "is-active" : ""} aria-pressed={mode === "external"} title="Terminal externa o SSH">
              <DesktopTower size={17} /><span>Externa</span>
            </button>
          </div>

          <div className={`save-indicator is-${saveStatus}`} aria-live="polite" title="Estado del guardado local">
            <FloppyDisk size={16} />
            <span>{saveStatus === "saving" ? "Guardando" : saveStatus === "error" ? "Error" : "Guardado"}</span>
          </div>

          <CommunityAccess compact />

          <button type="button" onClick={() => setEffectsEnabled(!effectsEnabled)} className="header-icon" aria-label={effectsEnabled ? "Reducir efectos visuales" : "Activar efectos visuales"} title={effectsEnabled ? "Reducir efectos" : "Activar efectos"}>
            {effectsEnabled ? <Eye size={18} /> : <EyeSlash size={18} />}
          </button>
          <button type="button" onClick={onOpenMap} className="map-button">
            <MapTrifold size={18} /><span>Mapa</span><b>{pct}%</b>
          </button>
        </div>
      </div>
    </header>
  );
}
