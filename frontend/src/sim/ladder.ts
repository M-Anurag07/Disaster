import type { ChannelType, PayloadAdaptation } from "./types";

export interface ChannelSpec {
  id: ChannelType;
  label: string;
  maxPayloadBytes: number;
  rangeLabel: string;
  bandwidthKbps: number;
  baseWeight: number;
  color: string;
}

/**
 * Ordered 9-rung Channel Fallback Ladder from high-throughput IP down to
 * ultra-resilient zero-infrastructure Acoustic/Morse/Courier.
 */
export const CHANNEL_LADDER: ChannelSpec[] = [
  {
    id: "internet",
    label: "Internet / Fiber",
    maxPayloadBytes: 2_000_000,
    rangeLabel: "Global",
    bandwidthKbps: 100_000,
    baseWeight: 0.55,
    color: "#22c55e",
  },
  {
    id: "cellular",
    label: "Cellular 4G/5G",
    maxPayloadBytes: 500_000,
    rangeLabel: "3–8 km",
    bandwidthKbps: 48_000,
    baseWeight: 0.78,
    color: "#10b981",
  },
  {
    id: "wifi_direct",
    label: "Wi-Fi Direct",
    maxPayloadBytes: 120_000,
    rangeLabel: "180 m",
    bandwidthKbps: 18_000,
    baseWeight: 0.92,
    color: "#06b6d4",
  },
  {
    id: "ble_mesh",
    label: "BLE 5.0 Mesh",
    maxPayloadBytes: 2_048,
    rangeLabel: "120–450 m",
    bandwidthKbps: 1_400,
    baseWeight: 1.05,
    color: "#38bdf8",
  },
  {
    id: "lora",
    label: "LoRa 868/915 MHz",
    maxPayloadBytes: 128,
    rangeLabel: "2.5–8 km",
    bandwidthKbps: 5.4,
    baseWeight: 1.45,
    color: "#a855f7",
  },
  {
    id: "vhf_uhf",
    label: "VHF / UHF Radio",
    maxPayloadBytes: 256,
    rangeLabel: "12 km",
    bandwidthKbps: 9.6,
    baseWeight: 1.55,
    color: "#ec4899",
  },
  {
    id: "hf",
    label: "HF NVIS Skywave",
    maxPayloadBytes: 96,
    rangeLabel: "150+ km",
    bandwidthKbps: 1.2,
    baseWeight: 1.85,
    color: "#eab308",
  },
  {
    id: "satellite",
    label: "Satellite SOS",
    maxPayloadBytes: 160,
    rangeLabel: "Orbital",
    bandwidthKbps: 2.4,
    baseWeight: 1.75,
    color: "#f97316",
  },
  {
    id: "acoustic_morse",
    label: "Acoustic / Morse",
    maxPayloadBytes: 36,
    rangeLabel: "Audio / Courier",
    bandwidthKbps: 0.08,
    baseWeight: 2.4,
    color: "#f43f5e",
  },
];

export const CHANNEL_SPEC_BY_ID: Record<ChannelType, ChannelSpec> = CHANNEL_LADDER.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ChannelType, ChannelSpec>
);

export function adaptPayloadForChannel(
  text: string,
  hasPhoto: boolean,
  channel: ChannelType | "dtn_vault"
): PayloadAdaptation {
  const textBytes = Math.max(24, new TextEncoder().encode(text || "SOS EMERGENCY").length);
  const originalBytes = textBytes + (hasPhoto ? 245_760 : 0);

  if (channel === "dtn_vault") {
    return {
      originalBytes,
      adaptedBytes: Math.min(originalBytes, 4096),
      hasPhoto,
      photoDropped: false,
      summary: `Stored full packet (${Math.round(originalBytes / 1024) || 1} KB) in phone DTN vault for delayed burst`,
    };
  }

  const spec = CHANNEL_SPEC_BY_ID[channel];
  if (originalBytes <= spec.maxPayloadBytes) {
    return {
      originalBytes,
      adaptedBytes: originalBytes,
      hasPhoto,
      photoDropped: false,
      summary: `Full payload (${originalBytes} B) fits ${spec.label}`,
    };
  }

  // Drop heavy media & compress text to compact telemetry/SOS frame
  const compressedBytes = Math.min(
    spec.maxPayloadBytes,
    Math.max(18, Math.min(42, Math.ceil(textBytes * 0.45)))
  );
  const photoNote = hasPhoto ? "Photo dropped, " : "";
  return {
    originalBytes,
    adaptedBytes: compressedBytes,
    hasPhoto,
    photoDropped: hasPhoto,
    summary: `${photoNote}compressed to ${compressedBytes} B for ${spec.label}`,
  };
}
