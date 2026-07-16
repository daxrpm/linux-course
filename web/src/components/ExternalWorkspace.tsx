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

type ExternalMethod = "ssh" | "docker" | "linux";

const METHODS: Record<ExternalMethod, { label: string; title: string; description: string; command: string; steps: string[] }> = {
  ssh: {
    label: "SSH",
    title: "Estación remota del workshop",
    description: "Usa las credenciales que te entregó el instructor. Cada participante entra a un contenedor independiente.",
    command: "ssh operador@SERVIDOR -p 22XX",
    steps: ["Conéctate con tus credenciales.", "Escribe mission para ver el objetivo.", "Resuelve el nivel y pega la flag en esta interfaz."],
  },
  docker: {
    label: "Docker",
    title: "Laboratorio aislado en tu equipo",
    description: "Ejecuta la misma imagen del workshop sin modificar tu sistema operativo.",
    command: "./infra/local-test.sh",
    steps: ["Clona este repositorio.", "Comprueba que Docker esté iniciado.", "Ejecuta el script desde la raíz del proyecto."],
  },
  linux: {
    label: "Linux",
    title: "Tu terminal habitual",
    description: "Sigue la historia desde aquí y practica los comandos equivalentes en una instalación Linux propia.",
    command: "mission",
    steps: ["Abre tu terminal Linux.", "Replica el objetivo con archivos de práctica.", "Usa SSH o Docker para obtener las flags oficiales."],
  },
};

export default function ExternalWorkspace() {
  const [method, setMethod] = useState<ExternalMethod>("ssh");
  const [copied, setCopied] = useState(false);
  const current = METHODS[method];

  const copy = async () => {
    await copyText(current.command);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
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
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={method === item}
            onClick={() => setMethod(item)}
            className={method === item ? "is-active" : ""}
          >
            {item === "ssh" ? <HardDrives size={17} /> : item === "docker" ? <DesktopTower size={17} /> : <TerminalWindow size={17} />}
            {METHODS[item].label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="external-status">
          <ShieldCheck size={20} weight="fill" />
          <div>
            <strong>Sin conexión desde la web</strong>
            <p>Esta interfaz sólo conserva la historia y tu avance local. No puede leer ni controlar tu terminal.</p>
          </div>
        </div>

        <h3 className="mt-6 text-lg font-semibold text-inkbright">{current.title}</h3>
        <p className="mt-2 text-sm leading-6 text-ink">{current.description}</p>

        <div className="command-copy mt-5">
          <code>{current.command}</code>
          <button type="button" onClick={() => void copy()} aria-label="Copiar comando">
            {copied ? <Check size={18} className="text-green" /> : <Copy size={18} />}
          </button>
        </div>

        <ol className="external-steps mt-6">
          {current.steps.map((step, index) => (
            <li key={step}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>

        <div className="external-note mt-6">
          <strong>Cómo avanza la historia</strong>
          <p>Cuando encuentres una flag en SSH o Docker, introdúcela en el panel de misión. La narrativa y el mapa continuarán desde ese punto.</p>
        </div>
      </div>
    </aside>
  );
}
