/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta "Estación": verde de reactor + teal, sobre negro espacial.
        void: "#04080a",
        deep: "#06110d",
        panel: "#0a1410",
        panel2: "#0f1d17",
        edge: "#1b2c22",
        edge2: "#2a4234",
        ink: "#c2d8ca",
        inkdim: "#6f8a7b",
        inkbright: "#eafaf0",
        // acento primario (verde reactor) — reemplaza al ámbar
        green: { DEFAULT: "#35e07f", soft: "#82f4ac", deep: "#10a35a" },
        // acento secundario (teal, frío)
        azure: { DEFAULT: "#2fe0cf", soft: "#8df2e8", deep: "#12a597" },
        phosphor: { DEFAULT: "#4dff9b", soft: "#9dffc8" },
        alert: { DEFAULT: "#ff5c72", soft: "#ff97a6" },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ['"Space Grotesk"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(53,224,127,0.30), 0 0 26px -4px rgba(53,224,127,0.45)",
        "glow-azure": "0 0 0 1px rgba(47,224,207,0.28), 0 0 24px -6px rgba(47,224,207,0.45)",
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
          "0%,100%": { boxShadow: "0 0 0 0 rgba(53,224,127,0.0)" },
          "50%": { boxShadow: "0 0 26px -2px rgba(53,224,127,0.5)" },
        },
        sweep: { "0%": { backgroundPosition: "0% 50%" }, "100%": { backgroundPosition: "200% 50%" } },
        rise: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        blink: "blink 1.1s steps(1) infinite",
        flicker: "flicker 6s ease-in-out infinite",
        scan: "scan 7s linear infinite",
        drift: "drift 12s ease-in-out infinite alternate",
        pulseGlow: "pulseGlow 3.2s ease-in-out infinite",
        sweep: "sweep 8s linear infinite",
        rise: "rise 0.5s ease-out both",
      },
    },
  },
  plugins: [],
};
