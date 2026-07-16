import { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  z: number; // capa de profundidad (0..1)
  r: number;
  tw: number; // fase de parpadeo
}

/** Campo de estrellas con parallax + deriva lenta. Ligero y sobrio. */
export default function Starfield({ density = 1 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars: Star[] = [];
    let raf = 0;
    let t = 0;

    const seed = () => {
      const count = Math.floor(((w * h) / 9000) * density);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: Math.random(),
        r: Math.random() * 1.3 + 0.2,
        tw: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const draw = () => {
      t += 0.006;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const drift = reduced ? 0 : Math.sin(t + s.z * 6) * s.z * 0.15;
        const y = s.y + (reduced ? 0 : ((t * 6 * (0.2 + s.z)) % (h + 4)));
        const yy = ((y % (h + 4)) + h + 4) % (h + 4);
        const tw = reduced ? 0.8 : 0.55 + 0.45 * Math.sin(t * 2 + s.tw);
        const alpha = (0.25 + s.z * 0.75) * tw;
        // tinte: capas lejanas azuladas, cercanas cálidas
        const near = s.z > 0.75;
        ctx.beginPath();
        ctx.fillStyle = near
          ? `rgba(255, 224, 178, ${alpha})`
          : `rgba(180, 214, 255, ${alpha})`;
        ctx.arc(s.x + drift, yy, s.r * (0.6 + s.z), 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [density]);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none fixed inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
