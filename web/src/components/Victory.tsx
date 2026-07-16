import { motion } from "framer-motion";
import { outroBeats } from "../data/story";
import { useMission } from "../store/mission";
import { TuxArt, BeatLine } from "./TuxStory";
import { CheckCircle } from "./ui-icons";
import { resetShell } from "../lib/session";

const SKILLS = [
  "Navegar el sistema de archivos",
  "Leer archivos y logs sin ahogarte",
  "Buscar con grep / find",
  "Encadenar comandos con pipes",
  "Entender y cambiar permisos",
  "Elevar privilegios con sudo",
];

const NEXT = [
  { t: "Practica en Linux real", d: "Instala una distro (Fedora, Ubuntu, Debian) o usa WSL2 y repite estos comandos en tu máquina." },
  { t: "Herramientas modernas", d: "Prueba bat, eza, ripgrep, fd, zoxide, btop y un prompt como starship. Tu terminal, bonita." },
  { t: "Sigue el camino", d: "TryHackMe (Linux Fundamentals) o HackTheBox para tu primer box real." },
  { t: "Vuelve a la comunidad", d: "Comparte tu flag final en V-Sandbox y prepárate para el siguiente workshop." },
];

export default function Victory() {
  const { reset, setPhase } = useMission();

  return (
    <div className="relative z-10 mx-auto min-h-[100dvh] max-w-4xl px-5 py-16 sm:px-8">
      <Burst />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative text-center"
      >
        <div className="kicker mb-4 text-phosphor">Misión completada</div>
        <h1 className="font-display text-4xl font-bold tracking-tight text-inkbright sm:text-6xl">
          <span className="text-glow-green text-green">Estación</span> recuperada
        </h1>
        <div className="mt-8 flex justify-center">
          <TuxArt />
        </div>
        <div className="mx-auto mt-8 max-w-2xl space-y-3 text-left">
          {outroBeats.map((b, i) => (
            <BeatLine key={i} beat={b} />
          ))}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mt-12 grid gap-4 sm:grid-cols-2"
      >
        <div className="panel corner p-6">
          <div className="kicker mb-4 text-azure">Lo que ahora sabes hacer</div>
          <ul className="space-y-2.5">
            {SKILLS.map((s) => (
              <li key={s} className="flex items-start gap-3 text-sm text-ink">
                <CheckCircle size={17} weight="fill" className="mt-0.5 shrink-0 text-phosphor" />
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div className="panel corner p-6">
          <div className="kicker mb-4 text-green">Tu siguiente misión</div>
          <div className="space-y-4">
            {NEXT.map((n) => (
              <div key={n.t}>
                <div className="text-sm font-medium text-inkbright">{n.t}</div>
                <div className="text-xs leading-relaxed text-inkdim">{n.d}</div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <button onClick={() => setPhase("mission")} className="btn-ghost">
          Revisar niveles
        </button>
        <button
          onClick={async () => {
            await resetShell();
            reset();
            setPhase("landing");
          }}
          className="btn-green"
        >
          Jugar de nuevo
        </button>
      </div>

      <p className="mt-10 text-center font-mono text-sm text-green/80">Think like a root. 🚀</p>
    </div>
  );
}

function Burst() {
  const dots = Array.from({ length: 28 });
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-0 max-w-lg">
      {dots.map((_, i) => {
        const angle = (i / dots.length) * Math.PI * 2;
        const dist = 120 + (i % 5) * 26;
        const color = i % 2 ? "#35e07f" : "#2fe0cf";
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-24 h-1.5 w-1.5 rounded-full"
            style={{ background: color }}
            initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            animate={{
              opacity: 0,
              x: Math.cos(angle) * dist,
              y: Math.sin(angle) * dist + 40,
              scale: 0.4,
            }}
            transition={{ duration: 1.4, delay: 0.1 + (i % 6) * 0.03, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}
