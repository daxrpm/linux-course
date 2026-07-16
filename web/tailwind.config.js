/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta "Mission Control": azul noche + ámbar, con verde fósforo y alerta.
        void: "#05070e",
        deep: "#080c16",
        panel: "#0b1122",
        panel2: "#0e1730",
        edge: "#1b2844",
        edge2: "#2a3c60",
        ink: "#c3d0e6",
        inkdim: "#7488a8",
        inkbright: "#eef3fb",
        amber: { DEFAULT: "#f5a524", soft: "#ffca6b", deep: "#c77d10" },
        azure: { DEFAULT: "#39b6f0", soft: "#8fd6fb", deep: "#1f7fb5" },
        phosphor: { DEFAULT: "#3ddc84", soft: "#8ff0b8" },
        alert: { DEFAULT: "#ff5c72", soft: "#ff97a6" },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ['"Space Grotesk"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(245,165,36,0.25), 0 0 24px -4px rgba(245,165,36,0.35)",
        "glow-azure": "0 0 0 1px rgba(57,182,240,0.25), 0 0 24px -6px rgba(57,182,240,0.4)",
        panel: "0 24px 60px -20px rgba(0,0,0,0.7), inset 0 1px 0 0 rgba(255,255,255,0.04)",
      },
      keyframes: {
        blink: { "0%,49%": { opacity: "1" }, "50%,100%": { opacity: "0" } },
        flicker: {
          "0%,100%": { opacity: "1" },
          "45%": { opacity: "0.85" },
          "50%": { opacity: "0.4" },
          "55%": { opacity: "0.9" },
        },
        scan: { "0%": { transform: "translateY(-100%)" }, "100%": { transform: "translateY(100%)" } },
        drift: { "0%": { transform: "translateY(0)" }, "100%": { transform: "translateY(-40px)" } },
        pulseGlow: {
          "0%,100%": { boxShadow: "0 0 0 0 rgba(245,165,36,0.0)" },
          "50%": { boxShadow: "0 0 24px -2px rgba(245,165,36,0.45)" },
        },
        sweep: { "0%": { backgroundPosition: "0% 50%" }, "100%": { backgroundPosition: "200% 50%" } },
      },
      animation: {
        blink: "blink 1.1s steps(1) infinite",
        flicker: "flicker 6s ease-in-out infinite",
        scan: "scan 7s linear infinite",
        drift: "drift 12s ease-in-out infinite alternate",
        pulseGlow: "pulseGlow 3.2s ease-in-out infinite",
        sweep: "sweep 8s linear infinite",
      },
    },
  },
  plugins: [],
};
