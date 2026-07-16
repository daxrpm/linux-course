/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta "Estación": verde de reactor + teal, sobre negro espacial.
        void: "#020806",
        deep: "#06100c",
        panel: "#0a1410",
        panel2: "#101c16",
        edge: "#20352a",
        edge2: "#315142",
        ink: "#c8dacf",
        inkdim: "#82998b",
        inkbright: "#f0fbf4",
        // acento primario (verde GitHub, alineado con my-web)
        green: { DEFAULT: "#48d56c", soft: "#8cf3a7", deep: "#1f7a3d" },
        // acento secundario (teal tenue)
        azure: { DEFAULT: "#3fd4c3", soft: "#8ef1e5", deep: "#167f74" },
        teal: { DEFAULT: "#3fd4c3", soft: "#8ef1e5", deep: "#167f74" },
        phosphor: { DEFAULT: "#48d56c", soft: "#9dffc8" },
        success: { DEFAULT: "#65df87", soft: "#adf7c0" },
        warning: { DEFAULT: "#f3b85b", soft: "#ffd99b" },
        alert: { DEFAULT: "#ff677c", soft: "#ff9cab" },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ['"Space Grotesk"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(63,185,80,0.30), 0 0 26px -4px rgba(63,185,80,0.45)",
        "glow-azure": "0 0 0 1px rgba(45,212,191,0.25), 0 0 24px -6px rgba(45,212,191,0.4)",
        panel: "0 24px 60px -20px rgba(0,0,0,0.75), inset 0 1px 0 0 rgba(255,255,255,0.04)",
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
          "0%,100%": { boxShadow: "0 0 0 0 rgba(63,185,80,0.0)" },
          "50%": { boxShadow: "0 0 26px -2px rgba(63,185,80,0.5)" },
        },
        sweep: { "0%": { backgroundPosition: "0% 50%" }, "100%": { backgroundPosition: "200% 50%" } },
        rise: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        // Acto II / cinemáticas
        shake: {
          "0%,100%": { transform: "translate(0,0)" },
          "20%": { transform: "translate(-3px,2px)" },
          "40%": { transform: "translate(3px,-2px)" },
          "60%": { transform: "translate(-2px,-2px)" },
          "80%": { transform: "translate(2px,2px)" },
        },
        glitch: {
          "0%,100%": { transform: "translate(0,0)", opacity: "1" },
          "25%": { transform: "translate(-2px,1px)", opacity: "0.75" },
          "50%": { transform: "translate(2px,-1px)", opacity: "1" },
          "75%": { transform: "translate(-1px,-2px)", opacity: "0.6" },
        },
        alarm: {
          "0%,100%": { backgroundColor: "rgba(255,92,114,0)" },
          "50%": { backgroundColor: "rgba(255,92,114,0.14)" },
        },
      },
      animation: {
        blink: "blink 1.1s steps(1) infinite",
        flicker: "flicker 6s ease-in-out infinite",
        scan: "scan 7s linear infinite",
        drift: "drift 12s ease-in-out infinite alternate",
        pulseGlow: "pulseGlow 3.2s ease-in-out infinite",
        sweep: "sweep 8s linear infinite",
        rise: "rise 0.5s ease-out both",
        shake: "shake 0.45s ease-in-out infinite",
        glitch: "glitch 0.4s steps(2) infinite",
        alarm: "alarm 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
