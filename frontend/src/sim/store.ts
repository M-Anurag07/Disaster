import { create } from "zustand";
import { api } from "../api";
import type { EmergencyMessage, LanguageCode as ApiLang } from "../types";
import { createSeededRng } from "./rng";
import {
  computeCompareScoreboard,
  computeResilienceScore,
  computeSimRoute,
  findArticulationNodes,
  haversineMeters,
  rankEmergencyHubs,
} from "./routing";
import {
  createInitialLinks,
  createInitialNodes,
  DEFAULT_BANASHANKARI_LAT,
  DEFAULT_BANASHANKARI_LNG,
  DEFAULT_FLOOD_ZONES,
  DISASTER_SCENARIOS,
  JUDGE_DEMO_SCRIPT,
} from "./scenarios";
import type {
  CompareScoreboard,
  FloodZone,
  LanguageCode,
  PacketAnimation,
  PriorityLevel,
  RankedHub,
  RescuerTask,
  RoutingMode,
  SafeRegistryEntry,
  SimLink,
  SimNode,
  SimRouteResult,
  UserRole,
} from "./types";

export interface PulseSimStore {
  // Core UI & localization
  language: LanguageCode;
  role: UserRole;
  selectedHubId: string;
  sortMode: "priority_nearest" | "nearest_first";
  mapDisplayMode: "offline" | "google";
  lastAckStatus: "ACKNOWLEDGED" | "QUEUED_DTN" | "BROADCAST_RF";
  routingMode: RoutingMode;
  priority: PriorityLevel;
  hasPhotoAttachment: boolean;
  backendOnline: boolean;

  // Topology & environment
  nodes: SimNode[];
  links: SimLink[];
  floodZones: FloodZone[];
  towersOnline: boolean;
  blackoutActive: boolean;
  droneDeployed: boolean;
  mapMode: "normal" | "towers_down" | "blackout" | "drone_relay";
  userGpsLive: boolean;

  // Layers & timeline
  weatherAttenuation: boolean;
  showFloodLayer: boolean;
  showPowerLayer: boolean;
  compareMode: boolean;
  timelineHour: number; // 0 .. 72
  timelinePlaying: boolean;
  timelineSpeed: 1 | 2 | 4;
  rngSeed: number;

  // Derived & interactive outputs
  rankedHubs: RankedHub[];
  activeRoute: SimRouteResult | null;
  articulationNodes: string[];
  resilienceScore: number;
  compareScoreboard: CompareScoreboard;
  packets: PacketAnimation[];
  messages: EmergencyMessage[];
  safeRegistry: SafeRegistryEntry[];
  rescuerTasks: RescuerTask[];

  // Judge mode
  judgeOpen: boolean;
  judgeStepIndex: number;

  // Actions
  setLanguage: (lang: LanguageCode) => void;
  setRole: (role: UserRole) => void;
  setSortMode: (mode: "priority_nearest" | "nearest_first") => void;
  setMapDisplayMode: (mode: "offline" | "google") => void;
  setRoutingMode: (mode: RoutingMode) => void;
  setPriority: (prio: PriorityLevel) => void;
  setHasPhotoAttachment: (v: boolean) => void;
  setLayerFlag: (flag: "weatherAttenuation" | "showFloodLayer" | "showPowerLayer" | "compareMode", v: boolean) => void;

  hydrateFromBackend: () => Promise<void>;
  selectHubAndRoute: (hubId: string, drawRoute?: boolean) => void;
  clearRoute: () => void;
  syncGps: (lat: number, lng: number, live: boolean) => Promise<void>;
  moveNode: (nodeId: string, lat: number, lng: number) => void;
  toggleNodeFailure: (nodeId: string) => void;
  drainNodeBattery: (nodeId: string, amount?: number) => void;

  applyScenario: (scenarioId: string) => Promise<{ flushedCount: number }>;
  triggerChaos: () => void;
  healAll: () => Promise<void>;
  setTimelineHour: (hour: number) => void;
  setTimelinePlaying: (playing: boolean) => void;
  setTimelineSpeed: (speed: 1 | 2 | 4) => void;

  sendSos: (hubId: string, category: "medical" | "fire" | "police" | "rescue" | "custom", body: string) => Promise<EmergencyMessage>;
  sendPager: (hubId: string, freqMhz: number, body: string) => Promise<EmergencyMessage>;
  flushDtn: () => Promise<number>;

  addSafeEntry: (personName: string, status: "safe" | "missing", locationNote: string) => void;
  addRescuerTask: (title: string, hubId: string, priority: PriorityLevel, assignee: string) => void;
  cycleRescuerTaskStatus: (taskId: string) => void;

  setJudgeOpen: (open: boolean) => void;
  runJudgeStep: (index: number) => Promise<void>;
}

function recomputeDerived(
  nodes: SimNode[],
  links: SimLink[],
  routingMode: RoutingMode,
  priority: PriorityLevel,
  weatherAttenuation: boolean,
  floodZones: FloodZone[],
  selectedHubId: string,
  hasRouteOpen: boolean,
  hasPhoto: boolean,
  sortMode: "priority_nearest" | "nearest_first" = "priority_nearest"
) {
  const opts = {
    routingMode,
    priority,
    weatherAttenuation,
    floodZones,
    hasPhoto,
  };
  const rankedHubs = rankEmergencyHubs(nodes, links, opts, sortMode);
  const articulationNodes = findArticulationNodes(nodes, links, opts);
  const resilienceScore = computeResilienceScore(nodes, links, opts);
  const compareScoreboard = computeCompareScoreboard(nodes, links, opts);
  const activeRoute = hasRouteOpen
    ? computeSimRoute(nodes, links, "you", selectedHubId, opts)
    : null;

  return {
    rankedHubs,
    articulationNodes,
    resilienceScore,
    compareScoreboard,
    activeRoute,
  };
}

function recomputeDistances(nodes: SimNode[], links: SimLink[]): SimLink[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return links.map((l) => {
    const u = byId.get(l.sourceId);
    const v = byId.get(l.targetId);
    if (!u || !v) return l;
    return {
      ...l,
      distanceM: haversineMeters(u.lat, u.lng, v.lat, v.lng),
    };
  });
}

const initialNodes = createInitialNodes();
const initialLinks = createInitialLinks(initialNodes);
const initialDerived = recomputeDerived(
  initialNodes,
  initialLinks,
  "priority_multi",
  "P0",
  false,
  [],
  "hospital",
  false,
  false
);

export const usePulseStore = create<PulseSimStore>((set, get) => ({
  language: "en",
  role: "civilian",
  selectedHubId: "hospital",
  sortMode: "priority_nearest",
  mapDisplayMode: "offline",
  lastAckStatus: "ACKNOWLEDGED",
  routingMode: "priority_multi",
  priority: "P0",
  hasPhotoAttachment: false,
  backendOnline: true,

  nodes: initialNodes,
  links: initialLinks,
  floodZones: [],
  towersOnline: true,
  blackoutActive: false,
  droneDeployed: false,
  mapMode: "normal",
  userGpsLive: false,

  weatherAttenuation: false,
  showFloodLayer: false,
  showPowerLayer: false,
  compareMode: false,
  timelineHour: 0,
  timelinePlaying: false,
  timelineSpeed: 1,
  rngSeed: 4204,

  ...initialDerived,
  packets: [],
  messages: [],
  safeRegistry: [
    {
      id: "sr-1",
      personName: "Ananya Rao (2nd Stage)",
      status: "safe",
      locationNote: "Reached South Bengaluru Helpline Hub",
      timestamp: new Date().toISOString(),
    },
    {
      id: "sr-2",
      personName: "Ramesh Gowda (Kathriguppe)",
      status: "missing",
      locationNote: "Last seen near Kathriguppe Circle",
      timestamp: new Date().toISOString(),
    },
  ],
  rescuerTasks: [
    {
      id: "rt-1",
      title: "Clear fallen tree near Kathriguppe Cross",
      hubId: "fire",
      priority: "P1",
      assignee: "Unit Bravo-2",
      status: "en_route",
    },
    {
      id: "rt-2",
      title: "Deliver insulin pack to BDA Relief Desk",
      hubId: "hospital",
      priority: "P0",
      assignee: "Med-Bike 04",
      status: "open",
    },
  ],

  judgeOpen: false,
  judgeStepIndex: 0,

  setLanguage: (language) => set({ language }),
  setRole: (role) => set({ role }),
  setSortMode: (sortMode) => {
    const s = get();
    set({
      sortMode,
      ...recomputeDerived(
        s.nodes,
        s.links,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment,
        sortMode
      ),
    });
  },
  setMapDisplayMode: (mapDisplayMode) => set({ mapDisplayMode }),

  setRoutingMode: (routingMode) => {
    const s = get();
    set({
      routingMode,
      ...recomputeDerived(
        s.nodes,
        s.links,
        routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
  },

  setPriority: (priority) => {
    const s = get();
    set({
      priority,
      ...recomputeDerived(
        s.nodes,
        s.links,
        s.routingMode,
        priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
  },

  setHasPhotoAttachment: (hasPhotoAttachment) => {
    const s = get();
    set({
      hasPhotoAttachment,
      ...recomputeDerived(
        s.nodes,
        s.links,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        hasPhotoAttachment
      ),
    });
  },

  setLayerFlag: (flag, v) => {
    const s = get();
    const nextWeather = flag === "weatherAttenuation" ? v : s.weatherAttenuation;
    const nextFloodLayer = flag === "showFloodLayer" ? v : s.showFloodLayer;
    const nextFloodZones =
      flag === "showFloodLayer" ? (v ? DEFAULT_FLOOD_ZONES : []) : s.floodZones;

    set({
      [flag]: v,
      showFloodLayer: nextFloodLayer,
      floodZones: nextFloodZones,
      ...recomputeDerived(
        s.nodes,
        s.links,
        s.routingMode,
        s.priority,
        nextWeather,
        nextFloodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    } as Partial<PulseSimStore>);
  },

  hydrateFromBackend: async () => {
    const s = get();
    const apiLang: ApiLang =
      s.language === "hi" || s.language === "kn" ? s.language : "en";
    try {
      const snap = await api.getState(apiLang);
      const updatedNodes = s.nodes.map((n) => {
        const remote = snap.nodes.find((rn) => rn.id === n.id);
        if (!remote) return n;
        return {
          ...n,
          lat: remote.lat,
          lng: remote.lng,
          status: remote.status as SimNode["status"],
          batteryPct: remote.battery_pct,
        };
      });
      const updatedLinks = recomputeDistances(
        updatedNodes,
        s.links.map((l) => {
          const remote = snap.links.find((rl) => rl.id === l.id);
          return remote ? { ...l, active: remote.active } : l;
        })
      );
      set({
        backendOnline: true,
        nodes: updatedNodes,
        links: updatedLinks,
        towersOnline: snap.simulation.towers_online,
        blackoutActive: snap.simulation.blackout_active,
        droneDeployed: snap.simulation.drone_deployed,
        mapMode: snap.simulation.map_mode as PulseSimStore["mapMode"],
        userGpsLive: snap.simulation.user_gps_live,
        messages: snap.messages,
        ...recomputeDerived(
          updatedNodes,
          updatedLinks,
          s.routingMode,
          s.priority,
          s.weatherAttenuation,
          s.floodZones,
          s.selectedHubId,
          Boolean(s.activeRoute),
          s.hasPhotoAttachment
        ),
      });
    } catch {
      set({ backendOnline: false });
    }
  },

  selectHubAndRoute: (hubId, drawRoute = true) => {
    const s = get();
    const validHub = s.nodes.some((n) => n.id === hubId && n.role === "hub");
    const targetId = validHub ? hubId : s.selectedHubId;
    const derived = recomputeDerived(
      s.nodes,
      s.links,
      s.routingMode,
      s.priority,
      s.weatherAttenuation,
      s.floodZones,
      targetId,
      drawRoute,
      s.hasPhotoAttachment
    );
    set({
      selectedHubId: targetId,
      ...derived,
    });
  },

  clearRoute: () => set({ activeRoute: null }),

  syncGps: async (lat, lng, live) => {
    const s = get();
    const updatedNodes = s.nodes.map((n) =>
      n.id === "you" ? { ...n, lat, lng } : n
    );
    const updatedLinks = recomputeDistances(updatedNodes, s.links);
    set({
      nodes: updatedNodes,
      links: updatedLinks,
      userGpsLive: live,
      ...recomputeDerived(
        updatedNodes,
        updatedLinks,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });

    try {
      await api.syncGps(lat, lng, live);
      set({ backendOnline: true });
    } catch {
      set({ backendOnline: false });
    }
  },

  moveNode: (nodeId, lat, lng) => {
    const s = get();
    const updatedNodes = s.nodes.map((n) =>
      n.id === nodeId ? { ...n, lat, lng } : n
    );
    const updatedLinks = recomputeDistances(updatedNodes, s.links);
    set({
      nodes: updatedNodes,
      links: updatedLinks,
      ...recomputeDerived(
        updatedNodes,
        updatedLinks,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
    if (nodeId === "you") {
      void api.syncGps(lat, lng, false).catch(() => {});
    }
  },

  toggleNodeFailure: (nodeId) => {
    if (nodeId === "you") return;
    const s = get();
    const updatedNodes = s.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const nextStatus: SimNode["status"] =
        n.status === "offline"
          ? n.role === "drone"
            ? "deployed"
            : "online"
          : "offline";
      return { ...n, status: nextStatus };
    });
    const droneNode = updatedNodes.find((n) => n.id === "drone-1");
    const droneActive = droneNode?.status === "deployed";
    const updatedLinks = s.links.map((l) =>
      l.sourceId === "drone-1" || l.targetId === "drone-1"
        ? { ...l, active: droneActive }
        : l
    );

    set({
      nodes: updatedNodes,
      links: updatedLinks,
      droneDeployed: droneActive,
      ...recomputeDerived(
        updatedNodes,
        updatedLinks,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
  },

  drainNodeBattery: (nodeId, amount = 25) => {
    const s = get();
    const updatedNodes = s.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const nextPct = Math.max(5, n.batteryPct - amount);
      const nextStatus: SimNode["status"] =
        nextPct < 15 && s.routingMode === "battery_aware" ? "sleep" : n.status;
      return { ...n, batteryPct: nextPct, status: nextStatus };
    });
    set({
      nodes: updatedNodes,
      ...recomputeDerived(
        updatedNodes,
        s.links,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
  },

  applyScenario: async (scenarioId) => {
    const s = get();
    const preset =
      DISASTER_SCENARIOS.find((p) => p.id === scenarioId) ?? DISASTER_SCENARIOS[0];

    const offlineSet = new Set(preset.offlineNodeIds);
    const updatedNodes = s.nodes.map((n) => {
      if (n.id === "drone-1") {
        return {
          ...n,
          status: preset.droneDeployed ? ("deployed" as const) : ("offline" as const),
        };
      }
      if (offlineSet.has(n.id)) {
        return { ...n, status: "offline" as const };
      }
      if (preset.blackoutActive && n.role === "hub") {
        return { ...n, status: "degraded" as const };
      }
      return { ...n, status: "online" as const };
    });

    const updatedLinks = s.links.map((l) => {
      if (l.channel === "cellular") {
        return { ...l, active: preset.towersOnline && !preset.blackoutActive };
      }
      if (l.sourceId === "drone-1" || l.targetId === "drone-1") {
        return { ...l, active: preset.droneDeployed };
      }
      if (preset.blackoutActive) {
        return { ...l, active: false };
      }
      return { ...l, active: true };
    });

    const nextFloodZones = preset.floodActive ? DEFAULT_FLOOD_ZONES : [];
    const nextMapMode: PulseSimStore["mapMode"] = preset.blackoutActive
      ? "blackout"
      : preset.droneDeployed
      ? "drone_relay"
      : !preset.towersOnline
      ? "towers_down"
      : "normal";

    set({
      nodes: updatedNodes,
      links: updatedLinks,
      towersOnline: preset.towersOnline,
      blackoutActive: preset.blackoutActive,
      droneDeployed: preset.droneDeployed,
      weatherAttenuation: preset.weatherAttenuation,
      showFloodLayer: preset.floodActive,
      floodZones: nextFloodZones,
      mapMode: nextMapMode,
      ...recomputeDerived(
        updatedNodes,
        updatedLinks,
        s.routingMode,
        s.priority,
        preset.weatherAttenuation,
        nextFloodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });

    // Sync to backend when available
    let flushedCount = 0;
    try {
      if (scenarioId === "cut_towers") {
        const res = await api.cutTowers();
        flushedCount = res.flushed_count;
      } else if (scenarioId === "blackout_isolated") {
        await api.triggerBlackout();
      } else if (scenarioId === "drone_dtn_recovery") {
        const res = await api.deployDrone();
        flushedCount = res.flushed_count;
      } else if (scenarioId === "normal") {
        const res = await api.resetScenario();
        flushedCount = res.flushed_count;
      }
      await get().hydrateFromBackend();
    } catch {
      // Local offline fallback: flush queued messages if paths now exist
      flushedCount = await get().flushDtn();
    }
    return { flushedCount };
  },

  triggerChaos: () => {
    const s = get();
    const rng = createSeededRng(s.rngSeed + s.timelineHour + s.packets.length);
    const updatedNodes = s.nodes.map((n) => {
      if (n.id === "you" || n.role === "hub") return n;
      const roll = rng();
      if (roll < 0.45) {
        return { ...n, status: "offline" as const };
      }
      return { ...n, batteryPct: Math.max(10, n.batteryPct - Math.round(rng() * 35)) };
    });
    const updatedLinks = s.links.map((l) =>
      l.channel === "cellular" ? { ...l, active: rng() > 0.65 } : l
    );
    set({
      rngSeed: s.rngSeed + 1,
      weatherAttenuation: true,
      showFloodLayer: true,
      floodZones: DEFAULT_FLOOD_ZONES,
      nodes: updatedNodes,
      links: updatedLinks,
      ...recomputeDerived(
        updatedNodes,
        updatedLinks,
        s.routingMode,
        s.priority,
        true,
        DEFAULT_FLOOD_ZONES,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
  },

  healAll: async () => {
    const freshNodes = createInitialNodes().map((n) => ({
      ...n,
      ...(n.id === "you"
        ? {
            lat: get().nodes.find((x) => x.id === "you")?.lat ?? DEFAULT_BANASHANKARI_LAT,
            lng: get().nodes.find((x) => x.id === "you")?.lng ?? DEFAULT_BANASHANKARI_LNG,
          }
        : {}),
    }));
    const freshLinks = createInitialLinks(freshNodes);
    const s = get();
    set({
      nodes: freshNodes,
      links: freshLinks,
      towersOnline: true,
      blackoutActive: false,
      droneDeployed: false,
      weatherAttenuation: false,
      showFloodLayer: false,
      floodZones: [],
      mapMode: "normal",
      timelineHour: 0,
      timelinePlaying: false,
      ...recomputeDerived(
        freshNodes,
        freshLinks,
        s.routingMode,
        s.priority,
        false,
        [],
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
    try {
      await api.resetScenario();
      await get().hydrateFromBackend();
    } catch {
      await get().flushDtn();
    }
  },

  setTimelineHour: (hour) => {
    const s = get();
    const clamped = Math.max(0, Math.min(72, hour));
    const updatedNodes = s.nodes.map((n) => {
      if (n.role === "hub" || n.id === "you") {
        const drain = n.solarCharging ? clamped * 0.2 : clamped * 0.85;
        return { ...n, batteryPct: Math.max(12, Math.round(100 - drain)) };
      }
      const netDrain = n.solarCharging ? clamped * 0.35 : clamped * 1.15;
      const pct = Math.max(8, Math.round(94 - netDrain));
      const sleepStatus: SimNode["status"] =
        pct < 15 ? "sleep" : n.status === "sleep" ? "online" : n.status;
      return { ...n, batteryPct: pct, status: sleepStatus };
    });
    set({
      timelineHour: clamped,
      nodes: updatedNodes,
      ...recomputeDerived(
        updatedNodes,
        s.links,
        s.routingMode,
        s.priority,
        s.weatherAttenuation,
        s.floodZones,
        s.selectedHubId,
        Boolean(s.activeRoute),
        s.hasPhotoAttachment
      ),
    });
  },

  setTimelinePlaying: (timelinePlaying) => set({ timelinePlaying }),
  setTimelineSpeed: (timelineSpeed) => set({ timelineSpeed }),

  sendSos: async (hubId, category, body) => {
    const s = get();
    const route = computeSimRoute(s.nodes, s.links, "you", hubId, {
      routingMode: s.routingMode,
      priority: s.priority,
      weatherAttenuation: s.weatherAttenuation,
      floodZones: s.floodZones,
      payloadText: body,
      hasPhoto: s.hasPhotoAttachment,
    });

    const packet: PacketAnimation = {
      id: `pkt-${Date.now()}`,
      path: route.path,
      channel: route.primaryChannel === "dtn_vault" ? "lora" : route.primaryChannel,
      priority: s.priority,
      label: `${s.priority} ${category.toUpperCase()}`,
      retries: route.reachable ? 0 : 3,
      ttl: 12,
      ackReceived: route.reachable,
      createdAt: Date.now(),
    };

    const apiLang: ApiLang =
      s.language === "hi" || s.language === "kn" ? s.language : "en";

    try {
      const created = await api.sendSos({
        target_hub_id: hubId,
        category,
        severity: s.priority === "P0" ? "critical" : "high",
        body,
        language: apiLang,
      });
      await get().hydrateFromBackend();
      set((prev) => ({
        selectedHubId: hubId,
        lastAckStatus: created.status === "queued" ? "QUEUED_DTN" : "ACKNOWLEDGED",
        packets: [packet, ...prev.packets].slice(0, 8),
      }));
      return created;
    } catch {
      const localMsg: EmergencyMessage = {
        id: `local-${Date.now()}`,
        sender_id: "you",
        target_hub_id: hubId,
        category,
        severity: s.priority === "P0" ? "critical" : "high",
        body,
        language: apiLang,
        bearer_used:
          route.primaryChannel === "dtn_vault" ? "dtn_stored" : route.primaryChannel,
        status: route.reachable
          ? route.primaryChannel === "cellular" || route.primaryChannel === "satellite"
            ? "delivered"
            : "sent_mesh"
          : "queued",
        route_path: route.path,
        route_distance_m: route.totalDistanceM,
        estimated_latency_ms: route.estimatedLatencyMs,
        hop_count: route.hopCount,
        frequency_mhz: null,
        created_at: new Date().toISOString(),
        delivered_at: route.reachable ? new Date().toISOString() : null,
      };
      set((prev) => ({
        backendOnline: false,
        selectedHubId: hubId,
        lastAckStatus: localMsg.status === "queued" ? "QUEUED_DTN" : "ACKNOWLEDGED",
        messages: [localMsg, ...prev.messages],
        packets: [packet, ...prev.packets].slice(0, 8),
      }));
      return localMsg;
    }
  },

  sendPager: async (hubId, freqMhz, body) => {
    const s = get();
    const apiLang: ApiLang =
      s.language === "hi" || s.language === "kn" ? s.language : "en";
    try {
      const created = await api.sendPager({
        target_hub_id: hubId,
        frequency_mhz: freqMhz,
        body,
        language: apiLang,
      });
      await get().hydrateFromBackend();
      set({ lastAckStatus: "BROADCAST_RF" });
      return created;
    } catch {
      const localMsg: EmergencyMessage = {
        id: `pager-${Date.now()}`,
        sender_id: "you",
        target_hub_id: hubId,
        category: "pager",
        severity: "high",
        body,
        language: apiLang,
        bearer_used: "pager_rf",
        status: "pager_sent",
        route_path: ["you", hubId],
        route_distance_m: 1100,
        estimated_latency_ms: 340,
        hop_count: 1,
        frequency_mhz: freqMhz,
        created_at: new Date().toISOString(),
        delivered_at: new Date().toISOString(),
      };
      set((prev) => ({
        backendOnline: false,
        messages: [localMsg, ...prev.messages],
      }));
      return localMsg;
    }
  },

  flushDtn: async () => {
    try {
      const res = await api.flushDtn();
      await get().hydrateFromBackend();
      return res.flushed_count;
    } catch {
      const s = get();
      let count = 0;
      const updated = s.messages.map((m) => {
        if (m.status !== "queued") return m;
        const route = computeSimRoute(s.nodes, s.links, "you", m.target_hub_id, {
          routingMode: s.routingMode,
          priority: s.priority,
          weatherAttenuation: s.weatherAttenuation,
          floodZones: s.floodZones,
        });
        if (!route.reachable) return m;
        count++;
        return {
          ...m,
          status: "delivered" as const,
          bearer_used: route.primaryChannel,
          route_path: route.path,
          delivered_at: new Date().toISOString(),
        };
      });
      if (count > 0) set({ messages: updated });
      return count;
    }
  },

  addSafeEntry: (personName, status, locationNote) => {
    const trimmed = personName.trim();
    if (!trimmed) return;
    set((prev) => ({
      safeRegistry: [
        {
          id: `sr-${Date.now()}`,
          personName: trimmed,
          status,
          locationNote: locationNote.trim() || "Banashankari Sector",
          timestamp: new Date().toISOString(),
        },
        ...prev.safeRegistry,
      ],
    }));
  },

  addRescuerTask: (title, hubId, priority, assignee) => {
    if (!title.trim()) return;
    set((prev) => ({
      rescuerTasks: [
        {
          id: `rt-${Date.now()}`,
          title: title.trim(),
          hubId,
          priority,
          assignee: assignee.trim() || "Field Team",
          status: "open",
        },
        ...prev.rescuerTasks,
      ],
    }));
  },

  cycleRescuerTaskStatus: (taskId) => {
    set((prev) => ({
      rescuerTasks: prev.rescuerTasks.map((t) => {
        if (t.id !== taskId) return t;
        const next =
          t.status === "open"
            ? "en_route"
            : t.status === "en_route"
            ? "resolved"
            : "open";
        return { ...t, status: next };
      }),
    }));
  },

  setJudgeOpen: (judgeOpen) => set({ judgeOpen }),

  runJudgeStep: async (index) => {
    const clamped = Math.max(0, Math.min(index, JUDGE_DEMO_SCRIPT.length - 1));
    const step = JUDGE_DEMO_SCRIPT[clamped];
    set({ judgeStepIndex: clamped });

    if (step.action === "reset") {
      await get().applyScenario("normal");
      get().selectHubAndRoute("hospital", true);
    } else if (step.action === "flood") {
      await get().applyScenario("urban_flood");
    } else if (step.action === "cut_towers") {
      await get().applyScenario("cut_towers");
    } else if (step.action === "blackout") {
      await get().applyScenario("blackout_isolated");
    } else if (step.action === "send_sos_fire") {
      set({ hasPhotoAttachment: true, priority: "P0" });
      await get().sendSos("fire", "fire", "Fire emergency near Kathriguppe Cross!");
      get().selectHubAndRoute("fire", true);
    } else if (step.action === "lora_fallback") {
      // Wake up relay-2 & relay-3 for LoRa fallback demonstration
      const s = get();
      const wokeNodes = s.nodes.map((n) =>
        n.id === "relay-2" || n.id === "relay-3"
          ? { ...n, status: "online" as const }
          : n
      );
      const wokeLinks = s.links.map((l) =>
        l.channel === "lora" || l.channel === "ble_mesh" ? { ...l, active: true } : l
      );
      set({
        nodes: wokeNodes,
        links: wokeLinks,
        blackoutActive: false,
        ...recomputeDerived(
          wokeNodes,
          wokeLinks,
          "priority_multi",
          "P0",
          true,
          s.floodZones,
          "fire",
          true,
          true
        ),
      });
    } else if (step.action === "kill_relay") {
      get().toggleNodeFailure("relay-3");
      get().selectHubAndRoute("fire", true);
    } else if (step.action === "drone") {
      await get().applyScenario("drone_dtn_recovery");
    } else if (step.action === "select_hospital") {
      set({ role: "command", compareMode: true });
      get().selectHubAndRoute("hospital", true);
    }
  },
}));
