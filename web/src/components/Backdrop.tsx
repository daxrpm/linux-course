import { useEffect, useRef } from "react";

/**
 * Fondo de estrellas ASCII en canvas 2D. Ligero y barato (sin WebGL):
 * pocos glifos, FPS limitado, y estático si el usuario prefiere menos movimiento.
 * Decorativo: aria-hidden; si no arranca, la página se ve igual.
 */
const GLYPHS = ".·:+*";
const GREEN = [63, 185, 80];

export default function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, raf = 0, last = 0;
    type Star = { x: number; y: number; z: number; g: number; tw: number };
    let stars: Star[] = [];

    const seed = () => {
      const count = Math.min(Math.floor((w * h) / 11000), 170);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: Math.random(),
        g: Math.floor(Math.random() * GLYPHS.length),
        tw: Math.random() * Math.PI * 2,
      }));
    };
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = "middle";
      seed();
      if (reduced) draw(0);
    };

    function draw(t: number) {
      ctx!.clearRect(0, 0, w, h);
      for (const s of stars) {
        if (!reduced) {
          s.y += (0.06 + s.z * 0.18);
          if (s.y > h + 6) s.y = -6;
        }
        const tw = reduced ? 0.85 : 0.55 + 0.45 * Math.sin(t * 0.002 + s.tw);
        const a = (0.12 + s.z * 0.55) * tw;
        ctx!.fillStyle = `rgba(${GREEN[0]},${GREEN[1]},${GREEN[2]},${a.toFixed(3)})`;
        ctx!.fillText(GLYPHS[s.g], s.x, s.y);
      }
    }

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 33) return; // ~30fps máx
      last = t;
      draw(t);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduced) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full" />;
}
