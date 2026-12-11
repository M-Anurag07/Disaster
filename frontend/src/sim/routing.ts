import { adaptPayloadForChannel, CHANNEL_LADDER, CHANNEL_SPEC_BY_ID } from "./ladder";
import type {
  ChannelType,
  CompareScoreboard,
  DecisionStep,
  FloodZone,
  PriorityLevel,
  RankedHub,
  RejectedAlternative,
  RouteNavigationStep,
  RoutingMode,
  SimLink,
  SimNode,
  SimRouteResult,
} from "./types";

const EARTH_RADIUS_M = 6_371_000;
const WALKING_SPEED_M_PER_MIN = 75;
const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

export const HUB_PRIORITY_RANK: Record<string, { rank: number; label: PriorityLevel }> = {
  hospital: { rank: 0, label: "P0" },
  fire: { rank: 1, label: "P1" },
  police: { rank: 2, label: "P1" },
  helpline: { rank: 3, label: "P2" },
};

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.round(EARTH_RADIUS_M * c * 10) / 10;
}

export function compassBearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return Math.round(deg * 10) / 10;
}

export function bearingToCardinal(deg: number): string {
  const idx = Math.floor((deg + 22.5) / 45) % 8;
  return CARDINALS[idx];
}

export function walkingEtaMinutes(distanceM: number): number {
  if (distanceM <= 0) return 0;
  return Math.round(Math.max(1, distanceM / WALKING_SPEED_M_PER_MIN) * 10) / 10;
}

export interface RouteComputeOptions {
  routingMode: RoutingMode;
  priority: PriorityLevel;
  weatherAttenuation: boolean;
  floodZones: FloodZone[];
  payloadText?: string;
  hasPhoto?: boolean;
  allowedChannels?: ChannelType[];
}

function isPointInFlood(lat: number, lng: number, zones: FloodZone[]): FloodZone | null {
  for (const z of zones) {
    if (haversineMeters(lat, lng, z.centerLat, z.centerLng) <= z.radiusM) {
      return z;
    }
  }
  return null;
}

function linkEffectiveCost(
  link: SimLink,
  srcNode: SimNode,
  dstNode: SimNode,
  opts: RouteComputeOptions
): number {
  const spec = CHANNEL_SPEC_BY_ID[link.channel];
  const baseWeight = spec ? spec.baseWeight : 1.5;

  let cost =
    (link.distanceM / 1000) * baseWeight +
    link.latencyMs / 1000 +
    Math.max(0, 1 - link.reliability) * 5 +
    0.15;

  if (opts.weatherAttenuation) {
    // Rain/terrain attenuates high-frequency links more than LoRa/HF
    const weatherPenalty =
      link.channel === "wifi_direct" || link.channel === "ble_mesh"
        ? 0.45
        : link.channel === "cellular"
        ? 0.35
        : 0.1;
    cost += weatherPenalty + link.attenuationDb * 0.02;
  }

  // Flood elevation penalty if midpoint or endpoint is in a flood zone
  const midLat = (srcNode.lat + dstNode.lat) / 2;
  const midLng = (srcNode.lng + dstNode.lng) / 2;
  const floodHit =
    isPointInFlood(midLat, midLng, opts.floodZones) ??
    isPointInFlood(dstNode.lat, dstNode.lng, opts.floodZones);
  if (floodHit && srcNode.role !== "drone" && dstNode.role !== "drone" && srcNode.role !== "boat" && dstNode.role !== "boat") {
    cost += floodHit.severity === "severe" ? 1.8 : 0.75;
  }

  // Battery-aware (<15% sleep duty-cycle)
  if (opts.routingMode === "battery_aware") {
    if (srcNode.batteryPct < 15 || dstNode.batteryPct < 15) {
      cost += 999; // Avoid sleeping/critical nodes unless forced
    } else if (srcNode.batteryPct < 35 || dstNode.batteryPct < 35) {
      cost += 1.4;
    }
  }

  // Priority-aware multi-metric favors low-latency / high-reliability for P0/P1
  if (opts.routingMode === "priority_multi" && (opts.priority === "P0" || opts.priority === "P1")) {
    cost += (link.latencyMs / 500) + (1 - link.reliability) * 8;
  }

  return cost;
}

function isLinkUsable(
  link: SimLink,
  srcNode: SimNode,
  dstNode: SimNode,
  opts: RouteComputeOptions
): boolean {
  if (!link.active) return false;
  if (srcNode.status === "offline" || dstNode.status === "offline") return false;
  if (opts.routingMode === "battery_aware") {
    if (srcNode.status === "sleep" || dstNode.status === "sleep") return false;
  }
  if (opts.allowedChannels && !opts.allowedChannels.includes(link.channel)) {
    return false;
  }
  return true;
}

export function computeSimRoute(
  nodes: SimNode[],
  links: SimLink[],
  sourceId: string,
  targetId: string,
  opts: RouteComputeOptions
): SimRouteResult {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const src = byId.get(sourceId);
  const dst = byId.get(targetId);

  if (!src || !dst) {
    throw new Error(`Invalid route endpoints: ${sourceId} -> ${targetId}`);
  }

  const directDist = haversineMeters(src.lat, src.lng, dst.lat, dst.lng);
  const directBearing = compassBearingDeg(src.lat, src.lng, dst.lat, dst.lng);
  const directCardinal = bearingToCardinal(directBearing);

  // Build adjacency list
  const adj = new Map<string, Array<{ nextId: string; link: SimLink; cost: number }>>();
  for (const n of nodes) adj.set(n.id, []);

  for (const link of links) {
    const u = byId.get(link.sourceId);
    const v = byId.get(link.targetId);
    if (!u || !v) continue;
    if (!isLinkUsable(link, u, v, opts)) continue;
    const cost = linkEffectiveCost(link, u, v, opts);
    adj.get(link.sourceId)!.push({ nextId: link.targetId, link, cost });
    adj.get(link.targetId)!.push({ nextId: link.sourceId, link, cost });
  }

  // Dijkstra / BFS for epidemic_flood (shortest hop count)
  const dist = new Map<string, number>([[sourceId, 0]]);
  const prevNode = new Map<string, string>();
  const prevLink = new Map<string, SimLink>();
  const visited = new Set<string>();

  while (true) {
    let currId: string | null = null;
    let best = Infinity;
    for (const [nid, d] of dist.entries()) {
      if (!visited.has(nid) && d < best) {
        best = d;
        currId = nid;
      }
    }
    if (!currId || currId === targetId) break;
    visited.add(currId);

    for (const edge of adj.get(currId) ?? []) {
      const stepCost = opts.routingMode === "epidemic_flood" ? 1 : edge.cost;
      const cand = best + stepCost;
      if (cand < (dist.get(edge.nextId) ?? Infinity)) {
        dist.set(edge.nextId, cand);
        prevNode.set(edge.nextId, currId);
        prevLink.set(edge.nextId, edge.link);
      }
    }
  }

  // Inspect what upper-ladder channels failed for explainability
  const activeChannels = new Set(
    links
      .filter((l) => l.active)
      .map((l) => l.channel)
  );
  const whatFailed: string[] = [];
  if (!activeChannels.has("internet")) whatFailed.push("Internet backhaul unreachable");
  if (!activeChannels.has("cellular")) whatFailed.push("Cellular towers offline");
  if (opts.weatherAttenuation) whatFailed.push("Storm/rain RF attenuation active");
  if (opts.floodZones.length > 0) whatFailed.push(`${opts.floodZones.length} flood zone(s) impacting ground relays`);

  const reachable = dist.has(targetId) && opts.routingMode !== "dtn";

  if (!reachable) {
    const walkEta = walkingEtaMinutes(directDist);
    const adaptation = adaptPayloadForChannel(
      opts.payloadText ?? "SOS EMERGENCY",
      Boolean(opts.hasPhoto),
      "dtn_vault"
    );
    const steps: RouteNavigationStep[] = [
      {
        stepNumber: 1,
        fromNodeId: sourceId,
        toNodeId: targetId,
        toName: dst.name,
        channel: "walk",
        distanceM: directDist,
        bearingDeg: directBearing,
        cardinal: directCardinal,
        walkEtaMin: walkEta,
        instruction: `Head ${directCardinal} (${Math.round(directBearing)}°) ${Math.round(directDist)} m toward ${dst.name} (~${Math.round(walkEta)} min walk)`,
      },
    ];

    const decisionSteps: DecisionStep[] = [
      {
        step: 1,
        title: "Probe Primary Ladder",
        detail: "Internet, Cellular, and active RF links yielded no end-to-end path.",
        status: "warn",
      },
      {
        step: 2,
        title: "Store-and-Forward (DTN)",
        detail: "Packet sealed in phone DTN vault with TTL=72h and P0 preemption.",
        status: "fallback",
      },
      {
        step: 3,
        title: "Offline Compass Fallback",
        detail: `Generated direct ${directCardinal} walking vector (${Math.round(directDist)} m).`,
        status: "ok",
      },
    ];

    return {
      reachable: false,
      sourceId,
      targetId,
      path: [sourceId, targetId],
      channels: [],
      primaryChannel: "dtn_vault",
      totalDistanceM: directDist,
      directDistanceM: directDist,
      walkingEtaMin: walkEta,
      bearingDeg: directBearing,
      cardinal: directCardinal,
      estimatedLatencyMs: 0,
      hopCount: 0,
      totalCost: 0,
      steps,
      explainability: {
        targetHubId: targetId,
        routingMode: opts.routingMode,
        priority: opts.priority,
        reachable: false,
        whatFailed: whatFailed.length ? whatFailed : ["End-to-end radio partition"],
        chosenChannel: "dtn_vault",
        hops: [sourceId],
        rejectedAlternatives: [
          { channel: "internet", reason: "No fiber/WAN uplink" },
          { channel: "cellular", reason: "Towers down or partitioned" },
          { channel: "lora", reason: "No reachable LoRa gateway" },
        ],
        expectedDelayMs: 0,
        deliveryProbability: 0.42,
        contingency: "Deploy SkyRelay Drone / Boat DTN or move toward nearest high-elevation relay.",
        adaptation,
        decisionSteps,
      },
    };
  }

  // Reconstruct path
  const path: string[] = [];
  const usedLinks: SimLink[] = [];
  let cursor = targetId;
  while (cursor !== sourceId) {
    path.push(cursor);
    usedLinks.push(prevLink.get(cursor)!);
    cursor = prevNode.get(cursor)!;
  }
  path.push(sourceId);
  path.reverse();
  usedLinks.reverse();

  const channels = usedLinks.map((l) => l.channel);
  // Pick the most constrained (lowest in ladder) or dominant channel as primaryChannel
  const ladderOrder = CHANNEL_LADDER.map((c) => c.id);
  const primaryChannel = channels.reduce<ChannelType>((acc, ch) => {
    return ladderOrder.indexOf(ch) > ladderOrder.indexOf(acc) ? ch : acc;
  }, channels[0]);

  const totalDistanceM = Math.round(usedLinks.reduce((s, l) => s + l.distanceM, 0) * 10) / 10;
  const estimatedLatencyMs = Math.round(usedLinks.reduce((s, l) => s + l.latencyMs, 0));
  const deliveryProb = Math.max(
    0.5,
    Math.min(
      0.99,
      usedLinks.reduce((p, l) => p * l.reliability, 1)
    )
  );
  const walkEta = walkingEtaMinutes(totalDistanceM);

  const steps: RouteNavigationStep[] = usedLinks.map((link, idx) => {
    const u = byId.get(path[idx])!;
    const v = byId.get(path[idx + 1])!;
    const segDist = haversineMeters(u.lat, u.lng, v.lat, v.lng);
    const segBearing = compassBearingDeg(u.lat, u.lng, v.lat, v.lng);
    const segCardinal = bearingToCardinal(segBearing);
    const segEta = walkingEtaMinutes(segDist);
    const chLabel = CHANNEL_SPEC_BY_ID[link.channel]?.label ?? link.channel;
    return {
      stepNumber: idx + 1,
      fromNodeId: u.id,
      toNodeId: v.id,
      toName: v.name,
      channel: link.channel,
      distanceM: segDist,
      bearingDeg: segBearing,
      cardinal: segCardinal,
      walkEtaMin: segEta,
      instruction: `Head ${segCardinal} ${Math.round(segDist)} m toward ${v.name} (~${Math.round(segEta)} min, ${chLabel})`,
    };
  });

  const rejectedAlternatives: RejectedAlternative[] = [];
  for (const spec of CHANNEL_LADDER) {
    if (spec.id === primaryChannel) break;
    if (!activeChannels.has(spec.id)) {
      rejectedAlternatives.push({
        channel: spec.id,
        reason: "No active link / outage",
      });
    } else if (!channels.includes(spec.id)) {
      rejectedAlternatives.push({
        channel: spec.id,
        reason: "Higher cost or unreachable target",
      });
    }
  }

  const adaptation = adaptPayloadForChannel(
    opts.payloadText ?? "SOS EMERGENCY",
    Boolean(opts.hasPhoto),
    primaryChannel
  );

  const decisionSteps: DecisionStep[] = [
    {
      step: 1,
      title: "Evaluate Fallback Ladder",
      detail:
        whatFailed.length > 0
          ? `Bypassed: ${whatFailed.join("; ")}.`
          : "All upper-tier bearers healthy.",
      status: whatFailed.length > 0 ? "fallback" : "ok",
    },
    {
      step: 2,
      title: `Select ${CHANNEL_SPEC_BY_ID[primaryChannel].label}`,
      detail: `Path ${path.join(" → ")} (${usedLinks.length} hop${usedLinks.length > 1 ? "s" : ""}, ${estimatedLatencyMs} ms).`,
      status: "ok",
    },
    {
      step: 3,
      title: "Payload Adaptation",
      detail: adaptation.summary,
      status: adaptation.photoDropped ? "warn" : "ok",
    },
  ];

  return {
    reachable: true,
    sourceId,
    targetId,
    path,
    channels,
    primaryChannel,
    totalDistanceM,
    directDistanceM: directDist,
    walkingEtaMin: walkEta,
    bearingDeg: directBearing,
    cardinal: directCardinal,
    estimatedLatencyMs,
    hopCount: usedLinks.length,
    totalCost: Math.round((dist.get(targetId) ?? 0) * 1000) / 1000,
    steps,
    explainability: {
      targetHubId: targetId,
      routingMode: opts.routingMode,
      priority: opts.priority,
      reachable: true,
      whatFailed,
      chosenChannel: primaryChannel,
      hops: path,
      rejectedAlternatives: rejectedAlternatives.slice(0, 4),
      expectedDelayMs: estimatedLatencyMs,
      deliveryProbability: Math.round(deliveryProb * 100) / 100,
      contingency:
        primaryChannel === "cellular"
          ? "Auto-failover to BLE 5.0 Mesh + 915 MHz LoRa if towers drop."
          : "Auto-switch to SkyRelay Drone / VHF / Acoustic Morse & DTN Vault if next hop fails.",
      adaptation,
      decisionSteps,
    },
  };
}

/**
 * Rank all emergency hubs by priority (Hospital P0, Fire P1, Police P1, Helpline P2)
 * and then live Haversine distance from the user's current GPS position.
 */
export function rankEmergencyHubs(
  nodes: SimNode[],
  links: SimLink[],
  opts: RouteComputeOptions,
  sortMode: "priority_nearest" | "nearest_first" = "priority_nearest"
): RankedHub[] {
  const you = nodes.find((n) => n.id === "you");
  if (!you) return [];

  const hubs = nodes.filter((n) => n.role === "hub" && n.hubType);
  const ranked: RankedHub[] = hubs.map((hub) => {
    const hubType = hub.hubType!;
    const prio = HUB_PRIORITY_RANK[hubType] ?? { rank: 3, label: "P2" as PriorityLevel };
    const distanceM = haversineMeters(you.lat, you.lng, hub.lat, hub.lng);
    const bearingDeg = compassBearingDeg(you.lat, you.lng, hub.lat, hub.lng);
    const cardinal = bearingToCardinal(bearingDeg);
    const route = computeSimRoute(nodes, links, "you", hub.id, opts);

    return {
      id: hub.id,
      name: hub.name,
      hubType,
      priorityRank: prio.rank,
      priorityLabel: prio.label,
      lat: hub.lat,
      lng: hub.lng,
      status: hub.status,
      distanceM,
      walkingEtaMin: walkingEtaMinutes(distanceM),
      bearingDeg,
      cardinal,
      reachable: route.reachable,
      primaryChannel: route.primaryChannel,
      phone: hub.phone,
      address: hub.address,
    };
  });

  return ranked.sort((a, b) => {
    if (sortMode === "nearest_first") {
      return a.distanceM - b.distanceM;
    }
    if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
    return a.distanceM - b.distanceM;
  });
}

/**
 * Find relay/gateway articulation points whose failure reduces reachable hub count.
 */
export function findArticulationNodes(
  nodes: SimNode[],
  links: SimLink[],
  opts: RouteComputeOptions
): string[] {
  const baseReachable = rankEmergencyHubs(nodes, links, opts).filter((h) => h.reachable).length;
  if (baseReachable === 0) return [];

  const critical: string[] = [];
  for (const candidate of nodes) {
    if (candidate.role !== "relay" && candidate.role !== "drone" && candidate.role !== "boat") {
      continue;
    }
    if (candidate.status === "offline") continue;
    const simulatedNodes = nodes.map((n) =>
      n.id === candidate.id ? { ...n, status: "offline" as const } : n
    );
    const afterReachable = rankEmergencyHubs(simulatedNodes, links, opts).filter(
      (h) => h.reachable
    ).length;
    if (afterReachable < baseReachable) {
      critical.push(candidate.id);
    }
  }
  return critical;
}

export function computeCompareScoreboard(
  nodes: SimNode[],
  links: SimLink[],
  opts: RouteComputeOptions
): CompareScoreboard {
  const cellOnly = rankEmergencyHubs(nodes, links, {
    ...opts,
    allowedChannels: ["internet", "cellular"],
  });
  const meshAll = rankEmergencyHubs(nodes, links, opts);

  const cellReach = cellOnly.filter((h) => h.reachable).length;
  const meshReach = meshAll.filter((h) => h.reachable).length;

  const cellRoutes = cellOnly
    .filter((h) => h.reachable)
    .map((h) =>
      computeSimRoute(nodes, links, "you", h.id, {
        ...opts,
        allowedChannels: ["internet", "cellular"],
      })
    );
  const meshRoutes = meshAll
    .filter((h) => h.reachable)
    .map((h) => computeSimRoute(nodes, links, "you", h.id, opts));

  const cellAvg =
    cellRoutes.length > 0
      ? Math.round(cellRoutes.reduce((s, r) => s + r.estimatedLatencyMs, 0) / cellRoutes.length)
      : 0;
  const meshAvg =
    meshRoutes.length > 0
      ? Math.round(meshRoutes.reduce((s, r) => s + r.estimatedLatencyMs, 0) / meshRoutes.length)
      : 0;

  return {
    cellularDeliveredPct: Math.round((cellReach / Math.max(1, cellOnly.length)) * 100),
    cellularAvgDelayMs: cellAvg,
    cellularReachableHubs: cellReach,
    meshDeliveredPct: Math.round((meshReach / Math.max(1, meshAll.length)) * 100),
    meshAvgDelayMs: meshAvg,
    meshReachableHubs: meshReach,
  };
}

export function computeResilienceScore(
  nodes: SimNode[],
  links: SimLink[],
  opts: RouteComputeOptions
): number {
  const hubs = rankEmergencyHubs(nodes, links, opts);
  const reachableRatio = hubs.filter((h) => h.reachable).length / Math.max(1, hubs.length);
  const activeLinksRatio = links.filter((l) => l.active).length / Math.max(1, links.length);
  const avgBattery =
    nodes.reduce((s, n) => s + n.batteryPct, 0) / Math.max(1, nodes.length) / 100;
  const spofPenalty = findArticulationNodes(nodes, links, opts).length * 4;

  const raw = reachableRatio * 55 + activeLinksRatio * 25 + avgBattery * 20 - spofPenalty;
  return Math.max(0, Math.min(100, Math.round(raw)));
}
