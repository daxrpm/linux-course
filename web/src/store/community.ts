import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  CommunityProfile,
  controlApi,
  ControlApiError,
  LeaderboardEntry,
  StationClaim,
} from "../lib/control";

type NetworkState = "idle" | "loading" | "online" | "offline";

interface CommunityState {
  token: string | null;
  pendingUsername: string | null;
  profile: CommunityProfile | null;
  station: StationClaim | null;
  leaderboard: LeaderboardEntry[];
  pendingFlags: string[];
  network: NetworkState;
  error: string | null;
  register: (username: string, localFlags?: string[]) => Promise<void>;
  hydrate: (localFlags?: string[]) => Promise<void>;
  queueFlag: (flag: string) => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
  claimStation: (code: string) => Promise<StationClaim>;
  clearError: () => void;
}

export const useCommunity = create<CommunityState>()(
  persist(
    (set, get) => ({
      token: null,
      pendingUsername: null,
      profile: null,
      station: null,
      leaderboard: [],
      pendingFlags: [],
      network: "idle",
      error: null,

      register: async (username, localFlags = []) => {
        set({ network: "loading", error: null });
        try {
          const normalized = username.trim().toLocaleLowerCase();
          const registrationToken = get().pendingUsername === normalized && get().token
            ? get().token!
            : createToken();
          set({ token: registrationToken, pendingUsername: normalized });
          const session = await controlApi.register(username, registrationToken);
          set({
            token: session.token,
            pendingUsername: null,
            profile: session.profile,
            station: session.profile.station,
            pendingFlags: unique([...get().pendingFlags, ...localFlags]),
            network: "online",
          });
          await flushPending(get, set);
          await get().refreshLeaderboard();
        } catch (error) {
          if (error instanceof ControlApiError && error.status === 409) set({ token: null, pendingUsername: null });
          set({ network: networkFor(error), error: message(error) });
          throw error;
        }
      },

      hydrate: async (localFlags = []) => {
        const token = get().token;
        set({ pendingFlags: unique([...get().pendingFlags, ...localFlags]) });
        if (!token) {
          await get().refreshLeaderboard();
          return;
        }
        set({ network: "loading", error: null });
        try {
          const { profile } = await controlApi.me(token);
          set({ profile, station: profile.station, network: "online" });
          await flushPending(get, set);
          await get().refreshLeaderboard();
        } catch (error) {
          if (error instanceof ControlApiError && error.status === 401) {
            set({ token: null, pendingUsername: null, profile: null, station: null, pendingFlags: [], network: "online", error: "La sesión comunitaria expiró." });
          } else {
            set({ network: networkFor(error), error: message(error) });
          }
        }
      },

      queueFlag: async (flag) => {
        set({ pendingFlags: unique([...get().pendingFlags, flag]) });
        if (!get().token) return;
        await flushPending(get, set);
        void get().refreshLeaderboard();
      },

      refreshLeaderboard: async () => {
        try {
          const { entries } = await controlApi.leaderboard();
          set({ leaderboard: entries, network: "online" });
        } catch (error) {
          set({ network: "offline", error: get().profile ? message(error) : null });
        }
      },

      claimStation: async (code) => {
        const token = get().token;
        if (!token) throw new ControlApiError("Registra tu alias antes de reclamar una estación.", 401);
        set({ network: "loading", error: null });
        try {
          const { station } = await controlApi.claimStation(token, code);
          set((state) => ({
            station,
            profile: state.profile ? { ...state.profile, station } : state.profile,
            network: "online",
          }));
          return station;
        } catch (error) {
          set({ network: networkFor(error), error: message(error) });
          throw error;
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: "vsandbox-community",
      version: 1,
      partialize: (state) => ({
        token: state.token,
        pendingUsername: state.pendingUsername,
        profile: state.profile,
        station: state.station,
        pendingFlags: state.pendingFlags,
      }),
    },
  ),
);

async function flushPending(
  get: () => CommunityState,
  set: (partial: Partial<CommunityState>) => void,
): Promise<void> {
  const token = get().token;
  if (!token || !get().pendingFlags.length) return;
  for (const flag of [...get().pendingFlags]) {
    try {
      const { profile } = await controlApi.submitFlag(token, flag);
      set({
        profile,
        station: profile.station,
        pendingFlags: get().pendingFlags.filter((item) => item !== flag),
        network: "online",
        error: null,
      });
    } catch (error) {
      set({ network: networkFor(error), error: message(error) });
      return;
    }
  }
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function createToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo conectar con el control central.";
}

function networkFor(error: unknown): NetworkState {
  return error instanceof ControlApiError && error.status > 0 ? "online" : "offline";
}
