import type {
  ChatResponse,
  EmergencyMessage,
  LanguageCode,
  RouteResult,
  ScenarioMutationResponse,
  StateSnapshot,
} from "./types";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { detail?: string };
      if (errBody.detail) detail = errBody.detail;
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export const api = {
  getState: (language: LanguageCode = "en") =>
    request<StateSnapshot>(`/api/state?language=${encodeURIComponent(language)}`),

  syncGps: (lat: number, lng: number, live: boolean) =>
    request<StateSnapshot>("/api/gps", {
      method: "POST",
      body: JSON.stringify({ lat, lng, live }),
    }),

  cutTowers: () =>
    request<ScenarioMutationResponse>("/api/scenarios/cut-towers", {
      method: "POST",
    }),

  triggerBlackout: () =>
    request<ScenarioMutationResponse>("/api/scenarios/blackout", {
      method: "POST",
    }),

  deployDrone: () =>
    request<ScenarioMutationResponse>("/api/scenarios/drone", {
      method: "POST",
    }),

  resetScenario: () =>
    request<ScenarioMutationResponse>("/api/scenarios/reset", {
      method: "POST",
    }),

  computeRoute: (targetId: string, language: LanguageCode, sourceId = "you") =>
    request<RouteResult>("/api/route", {
      method: "POST",
      body: JSON.stringify({ source_id: sourceId, target_id: targetId, language }),
    }),

  sendSos: (payload: {
    target_hub_id: string;
    category: "medical" | "fire" | "police" | "rescue" | "custom";
    severity: "critical" | "high" | "medium" | "info";
    body: string;
    language: LanguageCode;
  }) =>
    request<EmergencyMessage>("/api/sos", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  sendPager: (payload: {
    target_hub_id: string;
    frequency_mhz: number;
    body: string;
    language: LanguageCode;
  }) =>
    request<EmergencyMessage>("/api/pager", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  flushDtn: () =>
    request<{ flushed_count: number; flushed_ids: string[] }>("/api/dtn/flush", {
      method: "POST",
    }),

  askChat: (payload: {
    message: string;
    language: LanguageCode;
    selected_hub_id: string | null;
  }) =>
    request<ChatResponse>("/api/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
