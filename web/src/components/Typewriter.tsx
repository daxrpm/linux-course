import { useEffect, useState } from "react";

interface Props {
  text: string;
  speed?: number; // ms por caracter
  startDelay?: number;
  className?: string;
  onDone?: () => void;
  cursor?: boolean;
}

/** Escribe texto caracter por caracter. Respeta prefers-reduced-motion. */
export default function Typewriter({ text, speed = 18, startDelay = 0, className, onDone, cursor }: Props) {
  const [n, setN] = useState(0);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    setN(0);
    if (reduced) {
      setN(text.length);
      onDone?.();
      return;
    }
    let i = 0;
    let id: number;
    const startId = window.setTimeout(function tick() {
      id = window.setInterval(() => {
        i++;
        setN(i);
        if (i >= text.length) {
          window.clearInterval(id);
          onDone?.();
        }
      }, speed);
    }, startDelay);
    return () => {
      window.clearTimeout(startId);
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <span className={className}>
      {text.slice(0, n)}
      {cursor && n < text.length && <span className="animate-blink text-amber">▋</span>}
    </span>
  );
}
