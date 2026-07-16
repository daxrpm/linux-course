import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const LINES = [
  "V-SANDBOX STATION OS · v3.11.0-recovery",
  "POST ......................... OK",
  "montando /dev/estacion ....... OK",
  "verificando reactores ........ OK",
  "módulo de acceso ............. ⚠ ANOMALÍA",
  "privilegios root ............. ✗ BLOQUEADO",
  "iniciando protocolo de operador remoto ...",
  "enlace SSH entrante .......... ACEPTADO",
];

export default function BootSequence({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(LINES.length);
      const t = setTimeout(onDone, 400);
      return () => clearTimeout(t);
    }
    if (shown >= LINES.length) {
      const t = setTimeout(onDone, 900);
      return () => clearTimeout(t);
    }
    const delay = shown === 0 ? 250 : LINES[shown - 1].includes("ANOMALÍA") || LINES[shown - 1].includes("BLOQUEADO") ? 520 : 240;
    const t = setTimeout(() => setShown((s) => s + 1), delay);
    return () => clearTimeout(t);
  }, [shown, onDone]);

  return (
    <div className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6">
      <div className="panel scanlines corner p-6 sm:p-8">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-2.5 w-2.5 animate-pulseGlow rounded-full bg-amber" />
          <span className="kicker text-amber">Secuencia de arranque</span>
        </div>
        <div className="font-mono text-[13px] leading-relaxed sm:text-sm">
          {LINES.slice(0, shown).map((l, i) => {
            const warn = l.includes("ANOMALÍA");
            const bad = l.includes("BLOQUEADO");
            const good = l.includes("OK") || l.includes("ACEPTADO");
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className={
                  bad ? "text-alert" : warn ? "text-amber" : good ? "text-phosphor/90" : "text-ink"
                }
              >
                <span className="text-inkdim">{">"} </span>
                {l}
              </motion.div>
            );
          })}
          {shown >= LINES.length && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 text-inkbright">
              operador conectado. <span className="animate-blink text-amber">▋</span>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
