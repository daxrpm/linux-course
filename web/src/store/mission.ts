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
  setPhase: (p: Phase) => void;
  goTo: (id: number) => void;
  useHint: (id: number) => void;
  submit: (id: number, value: string) => boolean;
  clearFeedback: () => void;
  reset: () => void;
  isDone: (id: number) => boolean;
  isUnlocked: (id: number) => boolean;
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

      setPhase: (p) => set({ phase: p }),
      goTo: (id) => set({ current: id }),
      clearFeedback: () => set({ lastSubmitOk: null }),

      useHint: (id) =>
        set((s) => ({ hintsUsed: { ...s.hintsUsed, [id]: (s.hintsUsed[id] ?? 0) + 1 } })),

      isDone: (id) => get().completed.includes(id),
      isUnlocked: (id) => id === 0 || get().completed.includes(id - 1),

      submit: (id, value) => {
        const level = levels.find((l) => l.id === id);
        if (!level) return false;
        const clean = value.trim().replace(/\s+/g, "").replace(/["']/g, "");
        const ok = clean === level.flag;
        if (ok) {
          set((s) => {
            const completed = s.completed.includes(id) ? s.completed : [...s.completed, id];
            const next = Math.min(id + 1, TOTAL - 1);
            const allDone = completed.length >= TOTAL;
            return {
              completed,
              lastSubmitOk: true,
              current: allDone ? s.current : next,
              phase: allDone ? "victory" : s.phase,
            };
          });
        } else {
          set({ lastSubmitOk: false });
        }
        return ok;
      },

      reset: () => set({ phase: "landing", current: 0, completed: [], hintsUsed: {}, lastSubmitOk: null }),
    }),
    {
      name: "vsandbox-mission",
      partialize: (s) => ({ current: s.current, completed: s.completed, hintsUsed: s.hintsUsed }),
    },
  ),
);

export { levels, TOTAL };
