import { create } from "zustand";
import { persist } from "zustand/middleware";
import { levels } from "../data/levels.generated";

export type Phase = "boot" | "landing" | "mission" | "victory";

interface MissionState {
  phase: Phase;
  current: number; // id del nivel enfocado
  completed: number[]; // ids completados
  hintsUsed: Record<number, number>;
  lastSubmitOk: boolean | null; // para animar feedback
  cinematicKey: string | null; // cinemática que se está reproduciendo ahora (overlay)
  seenCinematics: string[]; // claves ya vistas (se ven una vez)
  setPhase: (p: Phase) => void;
  goTo: (id: number) => void;
  useHint: (id: number) => void;
  submit: (id: number, value: string) => boolean;
  clearFeedback: () => void;
  reset: () => void;
  isDone: (id: number) => boolean;
  isUnlocked: (id: number) => boolean;
  hasSeen: (key: string) => boolean;
  markSeen: (key: string) => void;
  playCinematic: (key: string, force?: boolean) => boolean;
  endCinematic: () => void;
}

const TOTAL = levels.length;

function initialPhase(): Phase {
  if (typeof window === "undefined") return "boot";
  const p = new URLSearchParams(window.location.search).get("phase");
  return p === "landing" || p === "mission" || p === "victory" ? p : "boot";
}

export const useMission = create<MissionState>()(
  persist(
    (set, get) => ({
      phase: initialPhase(),
      current: 0,
      completed: [],
      hintsUsed: {},
      lastSubmitOk: null,
      cinematicKey: null,
      seenCinematics: [],

      setPhase: (p) => set({ phase: p }),
      goTo: (id) => set({ current: id }),
      clearFeedback: () => set({ lastSubmitOk: null }),

      useHint: (id) =>
        set((s) => ({ hintsUsed: { ...s.hintsUsed, [id]: (s.hintsUsed[id] ?? 0) + 1 } })),

      isDone: (id) => get().completed.includes(id),
      isUnlocked: (id) => id === 0 || get().completed.includes(id - 1),

      hasSeen: (key) => get().seenCinematics.includes(key),
      markSeen: (key) =>
        set((s) => (s.seenCinematics.includes(key) ? {} : { seenCinematics: [...s.seenCinematics, key] })),

      // reproduce una cinemática (overlay). Si ya se vio y no es forzada, no hace nada.
      // Devuelve true si va a reproducirse.
      playCinematic: (key, force = false) => {
        if (!force && get().seenCinematics.includes(key)) return false;
        set({ cinematicKey: key });
        return true;
      },
      endCinematic: () => set({ cinematicKey: null }),

      submit: (id, value) => {
        const level = levels.find((l) => l.id === id);
        if (!level) return false;
        const clean = value.trim().replace(/\s+/g, "").replace(/["']/g, "");
        const ok = clean === level.flag;
        if (ok) {
          set((s) => {
            const already = s.completed.includes(id);
            const completed = already ? s.completed : [...s.completed, id];
            const next = Math.min(id + 1, TOTAL - 1);
            const allDone = completed.length >= TOTAL;
            // al cruzar del Acto I al II (completar nivel 6) se dispara el interludio.
            const crossToAct2 = id === 6 && !already && !s.seenCinematics.includes("interlude");
            return {
              completed,
              lastSubmitOk: true,
              current: allDone ? s.current : next,
              cinematicKey: allDone ? "final" : crossToAct2 ? "interlude" : s.cinematicKey,
            };
          });
        } else {
          set({ lastSubmitOk: false });
        }
        return ok;
      },

      reset: () =>
        set({
          phase: "landing",
          current: 0,
          completed: [],
          hintsUsed: {},
          lastSubmitOk: null,
          cinematicKey: null,
          seenCinematics: [],
        }),
    }),
    {
      name: "vsandbox-mission",
      partialize: (s) => ({
        current: s.current,
        completed: s.completed,
        hintsUsed: s.hintsUsed,
        seenCinematics: s.seenCinematics,
      }),
    },
  ),
);

export { levels, TOTAL };
