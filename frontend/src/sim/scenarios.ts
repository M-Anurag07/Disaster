import { haversineMeters } from "./routing";
import type { FloodZone, SimLink, SimNode } from "./types";

export const DEFAULT_BANASHANKARI_LAT = 12.9255;
export const DEFAULT_BANASHANKARI_LNG = 77.5468;

export function createInitialNodes(): SimNode[] {
  return [
    {
      id: "you",
      name: "YOU (Handheld Node)",
      role: "user",
      hubType: null,
      lat: DEFAULT_BANASHANKARI_LAT,
      lng: DEFAULT_BANASHANKARI_LNG,
      status: "online",
      batteryPct: 86,
      solarCharging: false,
      elevationM: 892,
      channels: ["internet", "cellular", "wifi_direct", "ble_mesh", "lora", "acoustic_morse"],
      loraFreqMhz: 915.0,
      phone: null,
      address: "Banashankari 2nd Stage, Bengaluru South",
    },
    {
      id: "hospital",
      name: "Banashankari Emergency Hospital",
      role: "hub",
      hubType: "hospital",
      lat: 12.9182,
      lng: 77.5554,
      status: "online",
      batteryPct: 100,
      solarCharging: true,
      elevationM: 896,
      channels: ["internet", "cellular", "ble_mesh", "lora", "vhf_uhf", "satellite"],
      loraFreqMhz: 915.0,
      phone: "108",
      address: "Outer Ring Rd, Banashankari 2nd Stage",
    },
    {
      id: "police",
      name: "Banashankari Police Station",
      role: "hub",
      hubType: "police",
      lat: 12.9332,
      lng: 77.5542,
      status: "online",
      batteryPct: 100,
      solarCharging: true,
      elevationM: 901,
      channels: ["internet", "cellular", "ble_mesh", "lora", "vhf_uhf"],
      loraFreqMhz: 915.0,
      phone: "112",
      address: "24th Main Rd, Banashankari 2nd Stage",
    },
    {
      id: "fire",
      name: "Banashankari Fire & Rescue",
      role: "hub",
      hubType: "fire",
      lat: 12.9192,
      lng: 77.5368,
      status: "online",
      batteryPct: 100,
      solarCharging: true,
      elevationM: 894,
      channels: ["internet", "cellular", "ble_mesh", "lora", "vhf_uhf", "hf"],
      loraFreqMhz: 915.0,
      phone: "101",
      address: "Kathriguppe Main Rd, Banashankari 3rd Stage",
    },
    {
      id: "helpline",
      name: "South Bengaluru Helpline Hub",
      role: "hub",
      hubType: "helpline",
      lat: 12.9325,
      lng: 77.5375,
      status: "online",
      batteryPct: 100,
      solarCharging: true,
      elevationM: 898,
      channels: ["internet", "cellular", "ble_mesh", "lora", "hf", "satellite"],
      loraFreqMhz: 915.0,
      phone: "1077",
      address: "BDA Complex Relief Desk, Banashankari",
    },
    {
      id: "relay-1",
      name: "Relay Alpha (Kadirenahalli)",
      role: "relay",
      hubType: null,
      lat: 12.922,
      lng: 77.5512,
      status: "online",
      batteryPct: 92,
      solarCharging: true,
      elevationM: 890,
      channels: ["wifi_direct", "ble_mesh", "lora"],
      loraFreqMhz: 915.0,
      phone: null,
      address: "Kadirenahalli Cross Peer Relay",
    },
    {
      id: "relay-2",
      name: "Relay Bravo (Kathriguppe)",
      role: "relay",
      hubType: null,
      lat: 12.9292,
      lng: 77.542,
      status: "online",
      batteryPct: 89,
      solarCharging: false,
      elevationM: 895,
      channels: ["wifi_direct", "ble_mesh", "lora"],
      loraFreqMhz: 915.0,
      phone: null,
      address: "Kathriguppe Circle Peer Relay",
    },
    {
      id: "relay-3",
      name: "Relay Charlie (Padmanabhanagar)",
      role: "relay",
      hubType: null,
      lat: 12.9222,
      lng: 77.5416,
      status: "online",
      batteryPct: 94,
      solarCharging: true,
      elevationM: 888,
      channels: ["ble_mesh", "lora", "vhf_uhf"],
      loraFreqMhz: 915.0,
      phone: null,
      address: "Padmanabhanagar Peer Relay",
    },
    {
      id: "relay-4",
      name: "Relay Delta (Jayanagar West)",
      role: "relay",
      hubType: null,
      lat: 12.9296,
      lng: 77.5508,
      status: "online",
      batteryPct: 91,
      solarCharging: false,
      elevationM: 899,
      channels: ["ble_mesh", "lora", "vhf_uhf"],
      loraFreqMhz: 915.0,
      phone: null,
      address: "Yediyur / Jayanagar Peer Relay",
    },
    {
      id: "drone-1",
      name: "SkyRelay Drone-01",
      role: "drone",
      hubType: null,
      lat: 12.9272,
      lng: 77.5482,
      status: "offline",
      batteryPct: 98,
      solarCharging: false,
      elevationM: 1012,
      channels: ["lora", "vhf_uhf", "satellite"],
      loraFreqMhz: 915.0,
      phone: null,
      address: "Autonomous Aerial Mesh Node (120m AGL)",
    },
  ];
}

export function createInitialLinks(nodes: SimNode[]): SimLink[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const specs: Array<[string, string, string, SimLink["channel"], number, number, number, boolean, number]> = [
    ["cell-you-hospital", "you", "hospital", "cellular", 48000, 22, 0.98, true, 1.0],
    ["cell-you-police", "you", "police", "cellular", 48000, 20, 0.98, true, 1.0],
    ["cell-you-fire", "you", "fire", "cellular", 48000, 24, 0.98, true, 1.0],
    ["cell-you-helpline", "you", "helpline", "cellular", 48000, 21, 0.98, true, 1.0],
    // BLE 5.0 spider-web mesh
    ["ble-you-r1", "you", "relay-1", "ble_mesh", 1400, 26, 0.95, true, 2.5],
    ["ble-you-r2", "you", "relay-2", "ble_mesh", 1400, 25, 0.95, true, 2.5],
    ["ble-you-r3", "you", "relay-3", "ble_mesh", 1400, 27, 0.94, true, 2.5],
    ["ble-you-r4", "you", "relay-4", "ble_mesh", 1400, 24, 0.95, true, 2.5],
    ["ble-r1-r3", "relay-1", "relay-3", "ble_mesh", 1250, 32, 0.93, true, 3.0],
    ["ble-r1-r4", "relay-1", "relay-4", "ble_mesh", 1250, 31, 0.93, true, 3.0],
    ["ble-r2-r3", "relay-2", "relay-3", "ble_mesh", 1250, 30, 0.93, true, 3.0],
    ["ble-r2-r4", "relay-2", "relay-4", "ble_mesh", 1250, 30, 0.93, true, 3.0],
    ["ble-r1-hospital", "relay-1", "hospital", "ble_mesh", 1350, 28, 0.94, true, 2.5],
    ["ble-r4-police", "relay-4", "police", "ble_mesh", 1350, 28, 0.94, true, 2.5],
    ["ble-r3-fire", "relay-3", "fire", "ble_mesh", 1350, 29, 0.94, true, 2.5],
    ["ble-r2-helpline", "relay-2", "helpline", "ble_mesh", 1350, 28, 0.94, true, 2.5],
    // 915 MHz LoRa RF long-range links
    ["lora-r1-hospital", "relay-1", "hospital", "lora", 5.4, 310, 0.91, true, 0.5],
    ["lora-r1-police", "relay-1", "police", "lora", 5.4, 340, 0.89, true, 0.5],
    ["lora-r2-helpline", "relay-2", "helpline", "lora", 5.4, 305, 0.91, true, 0.5],
    ["lora-r2-fire", "relay-2", "fire", "lora", 5.4, 335, 0.89, true, 0.5],
    ["lora-r3-fire", "relay-3", "fire", "lora", 5.4, 300, 0.91, true, 0.5],
    ["lora-r4-police", "relay-4", "police", "lora", 5.4, 300, 0.91, true, 0.5],
    ["lora-you-r1", "you", "relay-1", "lora", 5.4, 290, 0.90, true, 0.5],
    ["lora-you-r2", "you", "relay-2", "lora", 5.4, 290, 0.90, true, 0.5],
    // Drone / Satellite aerial bridge
    ["drone-you", "you", "drone-1", "satellite", 8500, 38, 0.97, false, 0.2],
    ["drone-hospital", "drone-1", "hospital", "satellite", 8500, 44, 0.97, false, 0.2],
    ["drone-police", "drone-1", "police", "satellite", 8500, 44, 0.97, false, 0.2],
    ["drone-fire", "drone-1", "fire", "satellite", 8500, 46, 0.97, false, 0.2],
    ["drone-helpline", "drone-1", "helpline", "satellite", 8500, 45, 0.97, false, 0.2],
  ];

  return specs.map(([id, s, t, channel, bw, latMs, rel, active, atten]) => {
    const u = byId.get(s)!;
    const v = byId.get(t)!;
    return {
      id,
      sourceId: s,
      targetId: t,
      channel,
      distanceM: haversineMeters(u.lat, u.lng, v.lat, v.lng),
      bandwidthKbps: bw,
      latencyMs: latMs,
      reliability: rel,
      active,
      attenuationDb: atten,
    };
  });
}

export const DEFAULT_FLOOD_ZONES: FloodZone[] = [
  {
    id: "fz-1",
    name: "Outer Ring Rd Underpass Surge",
    centerLat: 12.9212,
    centerLng: 77.5472,
    radiusM: 280,
    depthM: 1.4,
    severity: "severe",
  },
  {
    id: "fz-2",
    name: "Kathriguppe Low-Lying Basin",
    centerLat: 12.9288,
    centerLng: 77.5404,
    radiusM: 240,
    depthM: 0.7,
    severity: "moderate",
  },
];

export interface DisasterScenarioPreset {
  id: string;
  name: string;
  description: string;
  towersOnline: boolean;
  blackoutActive: boolean;
  droneDeployed: boolean;
  weatherAttenuation: boolean;
  floodActive: boolean;
  offlineNodeIds: string[];
}

export const DISASTER_SCENARIOS: DisasterScenarioPreset[] = [
  {
    id: "normal",
    name: "Normal Baseline",
    description: "Cellular 4G/5G + BLE 5.0 + 915 MHz LoRa mesh all healthy.",
    towersOnline: true,
    blackoutActive: false,
    droneDeployed: false,
    weatherAttenuation: false,
    floodActive: false,
    offlineNodeIds: ["drone-1"],
  },
  {
    id: "urban_flood",
    name: "Monsoon Flash Flood",
    description: "Flood zones submerge low-elevation roads; storm attenuation slows Wi-Fi/BLE.",
    towersOnline: true,
    blackoutActive: false,
    droneDeployed: false,
    weatherAttenuation: true,
    floodActive: true,
    offlineNodeIds: ["drone-1", "relay-3"],
  },
  {
    id: "cut_towers",
    name: "Cellular Towers Cut",
    description: "All cellular base stations offline; BLE 5.0 + 915 MHz LoRa carry SOS traffic.",
    towersOnline: false,
    blackoutActive: false,
    droneDeployed: false,
    weatherAttenuation: false,
    floodActive: false,
    offlineNodeIds: ["drone-1"],
  },
  {
    id: "blackout_isolated",
    name: "Grid Blackout (DTN)",
    description: "Power outage partitions ground relays; SOS queues safely in phone DTN vault.",
    towersOnline: false,
    blackoutActive: true,
    droneDeployed: false,
    weatherAttenuation: true,
    floodActive: true,
    offlineNodeIds: ["drone-1", "relay-1", "relay-2", "relay-3", "relay-4"],
  },
  {
    id: "drone_dtn_recovery",
    name: "Drone + DTN Recovery",
    description: "SkyRelay Drone-01 bridges partitioned clusters and auto-flushes queued SOS.",
    towersOnline: false,
    blackoutActive: false,
    droneDeployed: true,
    weatherAttenuation: false,
    floodActive: true,
    offlineNodeIds: ["relay-1", "relay-3"],
  },
];

export interface JudgeStep {
  step: number;
  title: string;
  caption: string;
  beforeAfter: string;
  action:
    | "reset"
    | "flood"
    | "cut_towers"
    | "blackout"
    | "send_sos_fire"
    | "lora_fallback"
    | "kill_relay"
    | "drone"
    | "select_hospital";
}

export const JUDGE_DEMO_SCRIPT: JudgeStep[] = [
  {
    step: 1,
    title: "Normal Baseline",
    caption: "Banashankari mesh is online with 4G/5G + BLE 5.0 + 915 MHz LoRa.",
    beforeAfter: "Before: Cellular 48 Mbps active • 4/4 Hubs reachable.",
    action: "reset",
  },
  {
    step: 2,
    title: "Flash Flood Hits",
    caption: "Flood elevation zones & storm RF attenuation appear on the tactical map.",
    beforeAfter: "After: Ground relays face flood/rain attenuation.",
    action: "flood",
  },
  {
    step: 3,
    title: "Cell Towers Cut",
    caption: "Cellular links drop; traffic automatically shifts to BLE 5.0 + 915 MHz LoRa.",
    beforeAfter: "Cellular-only: 0% delivered • Resilient Mesh: 100% delivered.",
    action: "cut_towers",
  },
  {
    step: 4,
    title: "Neighborhood Isolated (Blackout)",
    caption: "Ground relays lose power; survivor is partitioned from all emergency hubs.",
    beforeAfter: "Radio links partitioned • Compass Walk + DTN active.",
    action: "blackout",
  },
  {
    step: 5,
    title: "One-Tap Fire SOS Queued",
    caption: "Survivor taps Fire SOS; packet is adapted and saved in phone DTN vault.",
    beforeAfter: "Status: Saved in phone (DTN) • Zero packet loss.",
    action: "send_sos_fire",
  },
  {
    step: 6,
    title: "LoRa Fallback Restored",
    caption: "A solar 915 MHz LoRa relay wakes up; photo dropped, compressed to 42 B.",
    beforeAfter: "Payload adapted for 915 MHz LoRa (5.4 kbps).",
    action: "lora_fallback",
  },
  {
    step: 7,
    title: "Relay Failure (Self-Heal)",
    caption: "Relay Alpha dies; Dijkstra immediately reroutes via alternate hops.",
    beforeAfter: "Explainability panel narrates contingency reroute.",
    action: "kill_relay",
  },
  {
    step: 8,
    title: "SkyRelay Drone-01 Deployed",
    caption: "Autonomous drone bridges the blackout partition and flushes DTN queue.",
    beforeAfter: "Queued SOS auto-flushed → Delivered via Drone Relay.",
    action: "drone",
  },
  {
    step: 9,
    title: "Hospital HQ Directions",
    caption: "Priority P0 Hospital route & Command Center resilience score (0–100) shown.",
    beforeAfter: "Complete end-to-end disaster resilience verified!",
    action: "select_hospital",
  },
];
