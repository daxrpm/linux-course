import { useState } from "react";
import {
  Check,
  Copy,
  DesktopTower,
  HardDrives,
  ShieldCheck,
  TerminalWindow,
} from "./ui-icons";
import { copyText } from "../lib/clipboard";
import { useCommunity } from "../store/community";
import CommunityAccess from "./CommunityAccess";

type ExternalMethod = "ssh" | "docker" | "linux";
type GuideStep = { text: string; command?: string };

const GUIDES: Record<Exclude<ExternalMethod, "ssh">, { label: string; title: string; description: string; steps: GuideStep[] }> = {
  docker: {
    label: "Docker",
    title: "Laboratorio Docker en tu equipo",
    description: "Construye la misma estación del workshop. Sólo monta un volumen administrado por Docker; no comparte tus carpetas personales.",
    steps: [
      { text: "Clona el repositorio oficial.", command: "git clone https://github.com/daxrpm/linux-course.git" },
      { text: "Entra al proyecto.", command: "cd linux-course" },
      { text: "Construye y abre la estación.", command: "./infra/local-test.sh" },
    ],
  },
  linux: {
    label: "1 comando",
    title: "Linux local sin configuración manual",
    description: "Descarga el repositorio y elige automáticamente Podman, Docker o un runtime sin privilegios instalado dentro de tu home. Nunca pide sudo.",
    steps: [
      {
        text: "Ejecuta este único comando como usuario normal. Puedes revisar install.sh en GitHub antes de lanzarlo.",
        command: "curl -fsSL https://raw.githubusercontent.com/daxrpm/linux-course/main/install.sh | bash",
      },
      { text: "La primera descarga puede tardar; las siguientes entradas conservan tu progreso." },
      { text: "Para continuar otro día, vuelve a ejecutar el mismo comando." },
    ],
  },
};

export default function ExternalWorkspace() {
  const [method, setMethod] = useState<ExternalMethod>("ssh");
  const [copied, setCopied] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimCode, setClaimCode] = useState("");
  const { profile, station, error, claimStation, clearError } = useCommunity();

  const copy = async (value: string) => {
    await copyText(value);
    setCopied(value);
    window.setTimeout(() => setCopied(null), 1400);
  };

  const claim = async () => {
    setClaiming(true);
    clearError();
    try { await claimStation(claimCode); } catch { /* el store muestra el error */ }
    finally { setClaiming(false); }
  };

  return (
    <aside className="workspace-panel external-workspace flex h-full min-h-0 flex-col overflow-hidden" aria-labelledby="external-title">
      <header className="external-header">
        <div className="section-icon"><TerminalWindow size={19} /></div>
        <div>
          <div className="eyebrow text-teal">Terminal externa</div>
          <h2 id="external-title" className="mt-1 text-base font-semibold text-inkbright">Ejecuta Linux fuera del navegador</h2>
        </div>
      </header>

      <div className="method-tabs" role="tablist" aria-label="Método de conexión">
        {(["ssh", "docker", "linux"] as ExternalMethod[]).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={method === item} onClick={() => setMethod(item)} className={method === item ? "is-active" : ""}>
            {item === "ssh" ? <HardDrives size={17} /> : item === "docker" ? <DesktopTower size={17} /> : <TerminalWindow size={17} />}
            {item === "ssh" ? "SSH" : GUIDES[item].label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="external-status">
          <ShieldCheck size={20} weight="fill" />
          <div>
            <strong>La web no entra a tu terminal</strong>
            <p>Los comandos se ejecutan fuera. Aquí sólo validas flags, guardas la narrativa y sincronizas tu ranking.</p>
          </div>
        </div>

        {method === "ssh" ? (
          <SshGuide
            profile={profile?.username ?? null}
            station={station}
            claiming={claiming}
            error={error}
            onClaim={() => void claim()}
            claimCode={claimCode}
            onClaimCode={setClaimCode}
            onCopy={(value) => void copy(value)}
            copied={copied}
          />
        ) : (
          <Guide guide={GUIDES[method]} copied={copied} onCopy={(value) => void copy(value)} />
        )}

        <div className="external-note mt-6">
          <strong>Tracking independiente</strong>
          <p>Cuando encuentres una flag, pégala en el panel de misión de esta web. `mission submit` en tu terminal es opcional y nunca es necesario para avanzar aquí.</p>
        </div>
      </div>
    </aside>
  );
}

function Guide({ guide, copied, onCopy }: { guide: (typeof GUIDES)["docker"]; copied: string | null; onCopy: (value: string) => void }) {
  return (
    <>
      <h3 className="mt-6 text-lg font-semibold text-inkbright">{guide.title}</h3>
      <p className="mt-2 text-sm leading-6 text-ink">{guide.description}</p>
      <ol className="external-steps mt-6">
        {guide.steps.map((step, index) => (
          <li key={`${index}-${step.text}`}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              <p>{step.text}</p>
              {step.command && <Command value={step.command} copied={copied === step.command} onCopy={onCopy} />}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

function SshGuide({ profile, station, claiming, error, onClaim, claimCode, onClaimCode, onCopy, copied }: {
  profile: string | null;
  station: ReturnType<typeof useCommunity.getState>["station"];
  claiming: boolean;
  error: string | null;
  onClaim: () => void;
  claimCode: string;
  onClaimCode: (value: string) => void;
  onCopy: (value: string) => void;
  copied: string | null;
}) {
  return (
    <>
      <h3 className="mt-6 text-lg font-semibold text-inkbright">Estación SSH personal</h3>
      <p className="mt-2 text-sm leading-6 text-ink">El control central reserva una sola estación para tu alias. La misma asignación reaparece al recargar.</p>
      {!profile ? (
        <div className="claim-card"><p>Primero crea tu alias comunitario.</p><CommunityAccess /></div>
      ) : !station ? (
        <div className="claim-card">
          <div><span className="section-label">Operador @{profile}</span><p>La reserva es atómica: nadie más recibirá tu puerto.</p></div>
          <div className="claim-form">
            <label htmlFor="claim-code" className="sr-only">Código del evento</label>
            <input id="claim-code" className="field" value={claimCode} onChange={(event) => onClaimCode(event.target.value)} placeholder="Código del evento" autoComplete="one-time-code" />
            <button type="button" onClick={onClaim} className="btn-primary" disabled={claiming || !claimCode.trim()}>{claiming ? "Reservando…" : "Reclamar contenedor"}</button>
          </div>
        </div>
      ) : (
        <div className="station-claim">
          <div className="station-claim-head"><div><span className="eyebrow text-green">Asignación confirmada</span><strong>{station.name}</strong></div><span>Puerto {station.port}</span></div>
          <Command value={station.command} copied={copied === station.command} onCopy={onCopy} />
          <div className="credential-row"><span>Contraseña</span><code>{station.password}</code><button type="button" onClick={() => onCopy(station.password)}>{copied === station.password ? <Check size={17} /> : <Copy size={17} />}</button></div>
          <p className="credential-warning">No compartas esta contraseña. La estación queda ligada a @{profile}.</p>
        </div>
      )}
      {error && <div className="community-error mt-3" role="alert">{error}</div>}
    </>
  );
}

function Command({ value, copied, onCopy }: { value: string; copied: boolean; onCopy: (value: string) => void }) {
  return (
    <div className="command-copy mt-3"><code>{value}</code><button type="button" onClick={() => onCopy(value)} aria-label="Copiar comando">{copied ? <Check size={18} className="text-green" /> : <Copy size={18} />}</button></div>
  );
}
