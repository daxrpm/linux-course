import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpenText,
  CheckCircle,
  DesktopTower,
  ShieldCheck,
  TerminalWindow,
} from "./ui-icons";
import { levels } from "../data/levels.generated";
import { PlayMode, useMission } from "../store/mission";
import { TuxArt } from "./TuxStory";
import CommunityAccess from "./CommunityAccess";

export default function Landing() {
  const { setPhase, completed, goTo, playCinematic, mode, setMode, current } = useMission();
  const started = completed.length > 0 || current > 0;
  const pct = Math.round((completed.length / levels.length) * 100);
  const currentLevel = levels.find((level) => level.id === current) ?? levels[0];

  const begin = (selectedMode: PlayMode) => {
    setMode(selectedMode);
    if (!started) goTo(0);
    if (!playCinematic("intro")) setPhase("mission");
  };

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <div className="brand-lockup">
          <span className="brand-mark">V</span>
          <span><strong>V-SANDBOX</strong><small>Linux field training</small></span>
        </div>
        <div className="flex items-center gap-2">
          <div className="landing-meta"><ShieldCheck size={17} /> Laboratorio local · ranking opcional</div>
          <CommunityAccess />
        </div>
      </header>

      <div className="landing-grid">
        <section className="landing-copy">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="signal-label">
            <span /> Operación activa // OPS-01
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.06 } }}>
            Aprende Linux.<br /><em>Recupera la estación.</em>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.12 } }} className="landing-lead">
            Una campaña narrativa de terminal en dos actos: domina los fundamentos, escala a root y caza al intruso que permanece dentro del sistema.
          </motion.p>

          {started && mode && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => begin(mode)}
              className="resume-card"
            >
              <span className="resume-progress">{pct}%</span>
              <span className="min-w-0 flex-1 text-left">
                <small>Continuar operación</small>
                <strong>Acto {currentLevel.act} · Nivel {String(current).padStart(2, "0")} — {currentLevel.title}</strong>
              </span>
              <ArrowRight size={20} />
            </motion.button>
          )}

          <div className="mode-heading">
            <span>Elige dónde ejecutarás los comandos</span>
            <span className="h-px flex-1 bg-edge" />
          </div>

          <div className="mode-cards">
            <ModeCard
              icon={<TerminalWindow size={25} />}
              eyebrow="Cero instalación"
              title="Terminal del navegador"
              description="Shell educativa, archivos y procesos persistentes. Empieza en segundos y continúa incluso sin conexión."
              features={["Terminal interactiva", "Guardado automático", "Funciona offline"]}
              action="Entrar al sandbox"
              recommended
              onClick={() => begin("browser")}
            />
            <ModeCard
              icon={<DesktopTower size={25} />}
              eyebrow="Linux real"
              title="Mi terminal o SSH"
              description="Vive la historia completa aquí mientras ejecutas los comandos en Docker, Linux o la estación del workshop."
              features={["Historia completa", "Guía SSH y Docker", "Sin acceso a tu terminal"]}
              action="Usar terminal externa"
              onClick={() => begin("external")}
            />
          </div>
        </section>

        <motion.aside initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1, transition: { delay: 0.12 } }} className="landing-visual" aria-label="Estado de la estación">
          <div className="visual-orbit" aria-hidden="true"><span /><span /><span /></div>
          <TuxArt />
          <div className="station-readout">
            <span><BookOpenText size={16} /> 13 módulos</span>
            <span><CheckCircle size={16} /> 2 actos</span>
            <strong>SISTEMA // EN ESPERA</strong>
          </div>
        </motion.aside>
      </div>

      <footer className="landing-footer">
        <span>V-Sandbox Mission Control · <a href="https://daxrpm.dev/" target="_blank" rel="noreferrer">by Dax</a></span>
        <span><a href="https://daxrpm.dev/github" target="_blank" rel="noreferrer">GitHub</a> · React · TypeScript · SQLite · Docker</span>
      </footer>
    </main>
  );
}

function ModeCard({
  icon,
  eyebrow,
  title,
  description,
  features,
  action,
  recommended = false,
  onClick,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  features: string[];
  action: string;
  recommended?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={`mode-card ${recommended ? "is-recommended" : ""}`}>
      <span className="mode-card-top">
        <span className="mode-icon">{icon}</span>
        <span className="mode-eyebrow">{eyebrow}</span>
        {recommended && <span className="recommended-label">Recomendado</span>}
      </span>
      <strong className="mode-title">{title}</strong>
      <span className="mode-description">{description}</span>
      <span className="mode-features">
        {features.map((feature) => <span key={feature}><CheckCircle size={15} weight="fill" />{feature}</span>)}
      </span>
      <span className="mode-action">{action}<ArrowRight size={18} /></span>
    </button>
  );
}
