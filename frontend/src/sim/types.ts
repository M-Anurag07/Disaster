export type ChannelType =
  | "internet"
  | "cellular"
  | "wifi_direct"
  | "ble_mesh"
  | "lora"
  | "vhf_uhf"
  | "hf"
  | "satellite"
  | "acoustic_morse";

export type RoutingMode =
  | "dijkstra"
  | "priority_multi"
  | "epidemic_flood"
  | "dtn"
  | "battery_aware";

export type PriorityLevel = "P0" | "P1" | "P2" | "P3" | "P4" | "P5";

export type UserRole = "civilian" | "rescuer" | "command";

export type LanguageCode = "en" | "hi" | "kn" | "ta" | "ml" | "te";

export interface SimNode {
  id: string;
  name: string;
  role: "user" | "relay" | "hub" | "drone" | "boat" | "gateway";
  hubType: "hospital" | "police" | "fire" | "helpline" | null;
  lat: number;
  lng: number;
  status: "online" | "degraded" | "offline" | "deployed" | "sleep";
  batteryPct: number;
  solarCharging: boolean;
  elevationM: number;
  channels: ChannelType[];
  loraFreqMhz: number;
  phone: string | null;
  address: string | null;
}

export interface SimLink {
  id: string;
  sourceId: string;
  targetId: string;
  channel: ChannelType;
  distanceM: number;
  bandwidthKbps: number;
  latencyMs: number;
  reliability: number;
  active: boolean;
  attenuationDb: number;
}

export interface FloodZone {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  radiusM: number;
  depthM: number;
  severity: "moderate" | "severe";
}

export interface PayloadAdaptation {
  originalBytes: number;
  adaptedBytes: number;
  hasPhoto: boolean;
  photoDropped: boolean;
  summary: string;
}

export interface DecisionStep {
  step: number;
  title: string;
  detail: string;
  status: "ok" | "fallback" | "warn";
}

export interface RejectedAlternative {
  channel: ChannelType;
  reason: string;
}

export interface ExplainabilityRecord {
  targetHubId: string;
  routingMode: RoutingMode;
  priority: PriorityLevel;
  reachable: boolean;
  whatFailed: string[];
  chosenChannel: ChannelType | "dtn_vault";
  hops: string[];
  rejectedAlternatives: RejectedAlternative[];
  expectedDelayMs: number;
  deliveryProbability: number;
  contingency: string;
  adaptation: PayloadAdaptation;
  decisionSteps: DecisionStep[];
}

export interface RouteNavigationStep {
  stepNumber: number;
  fromNodeId: string;
  toNodeId: string;
  toName: string;
  channel: ChannelType | "walk";
  distanceM: number;
  bearingDeg: number;
  cardinal: string;
  walkEtaMin: number;
  instruction: string;
}

export interface SimRouteResult {
  reachable: boolean;
  sourceId: string;
  targetId: string;
  path: string[];
  channels: ChannelType[];
  primaryChannel: ChannelType | "dtn_vault";
  totalDistanceM: number;
  directDistanceM: number;
  walkingEtaMin: number;
  bearingDeg: number;
  cardinal: string;
  estimatedLatencyMs: number;
  hopCount: number;
  totalCost: number;
  steps: RouteNavigationStep[];
  explainability: ExplainabilityRecord;
}

export interface RankedHub {
  id: string;
  name: string;
  hubType: "hospital" | "police" | "fire" | "helpline";
  priorityRank: number; // P0=0 .. P2=2
  priorityLabel: PriorityLevel;
  lat: number;
  lng: number;
  status: string;
  distanceM: number;
  walkingEtaMin: number;
  bearingDeg: number;
  cardinal: string;
  reachable: boolean;
  primaryChannel: ChannelType | "dtn_vault";
  phone: string | null;
  address: string | null;
}

export interface PacketAnimation {
  id: string;
  path: string[];
  channel: ChannelType;
  priority: PriorityLevel;
  label: string;
  retries: number;
  ttl: number;
  ackReceived: boolean;
  createdAt: number;
}

export interface SafeRegistryEntry {
  id: string;
  personName: string;
  status: "safe" | "missing";
  locationNote: string;
  timestamp: string;
}

export interface RescuerTask {
  id: string;
  title: string;
  hubId: string;
  priority: PriorityLevel;
  assignee: string;
  status: "open" | "en_route" | "resolved";
}

export interface CompareScoreboard {
  cellularDeliveredPct: number;
  cellularAvgDelayMs: number;
  cellularReachableHubs: number;
  meshDeliveredPct: number;
  meshAvgDelayMs: number;
  meshReachableHubs: number;
}
