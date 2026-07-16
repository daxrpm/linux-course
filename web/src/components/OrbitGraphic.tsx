import { motion } from "framer-motion";

/** Órbita decorativa: planeta + satélite girando. Sobrio, SVG puro. */
export default function OrbitGraphic() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[260px]">
      <svg viewBox="0 0 260 260" className="h-full w-full">
        <defs>
          <radialGradient id="planet" cx="38%" cy="34%" r="72%">
            <stop offset="0%" stopColor="#2a3c60" />
            <stop offset="60%" stopColor="#111a30" />
            <stop offset="100%" stopColor="#080c16" />
          </radialGradient>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f5a524" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#39b6f0" stopOpacity="0.3" />
          </linearGradient>
        </defs>

        {/* órbitas */}
        <circle cx="130" cy="130" r="118" fill="none" stroke="#1b2844" strokeWidth="1" />
        <circle cx="130" cy="130" r="92" fill="none" stroke="#1b2844" strokeDasharray="2 6" strokeWidth="1" />

        {/* planeta */}
        <circle cx="130" cy="130" r="52" fill="url(#planet)" stroke="#2a3c60" strokeWidth="1" />
        <ellipse cx="130" cy="130" rx="78" ry="20" fill="none" stroke="url(#ring)" strokeWidth="2" transform="rotate(-22 130 130)" />
        <circle cx="112" cy="112" r="6" fill="#1b2844" opacity="0.7" />
        <circle cx="148" cy="140" r="9" fill="#111a30" opacity="0.8" />
      </svg>

      {/* satélite en órbita */}
      <motion.div
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
      >
        <div className="absolute left-1/2 top-[8px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-amber shadow-glow" />
      </motion.div>
      <motion.div
        className="absolute inset-6"
        animate={{ rotate: -360 }}
        transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
      >
        <div className="absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-azure" />
      </motion.div>
    </div>
  );
}
