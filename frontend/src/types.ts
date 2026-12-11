export type LanguageCode = "en" | "hi" | "kn";

export interface SimulationState {
  towers_online: boolean;
  blackout_active: boolean;
  drone_deployed: boolean;
  map_mode: "normal" | "towers_down" | "blackout" | "drone_relay" | string;
  user_lat: number;
  user_lng: number;
  user_gps_live: boolean;
  updated_at: string;
}

export interface MeshNode {
  id: string;
  name: string;
  role: "user" | "relay" | "hub" | "drone" | string;
  hub_type: "hospital" | "police" | "fire" | "helpline" | null;
  lat: number;
  lng: number;
  status: "online" | "degraded" | "offline" | "deployed" | string;
  battery_pct: number;
  bearers: string[];
  lora_freq_mhz: number;
  phone: string | null;
  address: string | null;
}

export interface MeshLink {
  id: string;
  source_id: string;
  target_id: string;
  bearer: "ble" | "lora" | "cell" | "drone_rf" | string;
  distance_m: number;
  bandwidth_kbps: number;
  latency_ms: number;
  reliability: number;
  active: boolean;
}

export interface HubSummary {
  id: string;
  name: string;
  hub_type: "hospital" | "police" | "fire" | "helpline" | string;
  lat: number;
  lng: number;
  status: string;
  distance_m: number;
  walking_eta_min: number;
  bearing_deg: number;
  cardinal: string;
  reachable: boolean;
  primary_bearer: string;
  phone: string | null;
  address: string | null;
}

export interface NavigationStep {
  step_number: number;
  from_node_id: string;
  to_node_id: string;
  to_name: string;
  bearer: string;
  distance_m: number;
  bearing_deg: number;
  cardinal: string;
  walk_eta_min: number;
  instruction: string;
}

export interface RouteResult {
  reachable: boolean;
  source_id: string;
  target_id: string;
  path: string[];
  path_coords: number[][];
  bearers: string[];
  primary_bearer: string;
  total_distance_m: number;
  direct_distance_m: number;
  walking_eta_min: number;
  bearing_deg: number;
  cardinal: string;
  estimated_latency_ms: number;
  hop_count: number;
  total_cost: number;
  steps: NavigationStep[];
}

export interface EmergencyMessage {
  id: string;
  sender_id: string;
  target_hub_id: string;
  category: string;
  severity: string;
  body: string;
  language: LanguageCode;
  bearer_used: string;
  status: "queued" | "sent_mesh" | "delivered" | "pager_sent" | string;
  route_path: string[];
  route_distance_m: number;
  estimated_latency_ms: number;
  hop_count: number;
  frequency_mhz: number | null;
  created_at: string;
  delivered_at: string | null;
}

export interface StateSnapshot {
  simulation: SimulationState;
  nodes: MeshNode[];
  links: MeshLink[];
  hubs_summary: HubSummary[];
  messages: EmergencyMessage[];
  dtn_queue_count: number;
}

export interface ScenarioMutationResponse {
  action: string;
  flushed_count: number;
  flushed_ids: string[];
  simulation: SimulationState;
}

export interface ChatResponse {
  reply: string;
  language: LanguageCode;
  mode: string;
  recommended_hub_id: string | null;
  suggested_action: "route_hub" | "send_sos" | "deploy_drone" | "send_pager" | null;
}
