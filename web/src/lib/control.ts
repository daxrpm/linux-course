const API_ROOT = (import.meta.env.VITE_CONTROL_API || "/api").replace(/\/$/, "");

export interface StationClaim {
  name: string;
  host: string;
  port: number;
  user: string;
  password: string;
  command: string;
}

export interface CommunityProfile {
  username: string;
  createdAt: number;
  completed: number[];
  total: number;
  station: StationClaim | null;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  completed: number;
  total: number;
}

export class ControlApiError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${API_ROOT}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new ControlApiError(payload.error || "El servicio no respondió correctamente", response.status);
    return payload as T;
  } catch (error) {
    if (error instanceof ControlApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") throw new ControlApiError("El servicio tardó demasiado en responder");
    throw new ControlApiError("Control central no disponible; tu progreso local sigue a salvo.");
  } finally {
    window.clearTimeout(timeout);
  }
}

export const controlApi = {
  register: (username: string, token: string) => request<{ token: string; profile: CommunityProfile }>("/session", {
    method: "POST",
    body: JSON.stringify({ username, token }),
  }),
  me: (token: string) => request<{ profile: CommunityProfile }>("/me", {}, token),
  submitFlag: (token: string, flag: string) => request<{ profile: CommunityProfile }>("/progress", {
    method: "POST",
    body: JSON.stringify({ flag }),
  }, token),
  leaderboard: () => request<{ entries: LeaderboardEntry[] }>("/leaderboard"),
  claimStation: (token: string, code: string) => request<{ station: StationClaim }>("/stations/claim", {
    method: "POST",
    body: JSON.stringify({ code }),
  }, token),
};
