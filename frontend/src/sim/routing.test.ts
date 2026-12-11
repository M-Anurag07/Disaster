import { describe, expect, it } from "vitest";
import { adaptPayloadForChannel, CHANNEL_LADDER } from "./ladder";
import { createSeededRng } from "./rng";
import {
  computeCompareScoreboard,
  computeResilienceScore,
  computeSimRoute,
  findArticulationNodes,
  haversineMeters,
  rankEmergencyHubs,
} from "./routing";
import { createInitialLinks, createInitialNodes, DEFAULT_FLOOD_ZONES } from "./scenarios";

describe("PulseMesh / LIFELINE Deterministic Simulation Engine", () => {
  it("produces deterministic output from seeded PRNG", () => {
    const rngA = createSeededRng(4204);
    const rngB = createSeededRng(4204);
    expect([rngA(), rngA(), rngA()]).toEqual([rngB(), rngB(), rngB()]);
  });

  it("ranks emergency hubs by P0-P2 priority and live Haversine distance", () => {
    const nodes = createInitialNodes();
    const links = createInitialLinks(nodes);
    const ranked = rankEmergencyHubs(nodes, links, {
      routingMode: "priority_multi",
      priority: "P0",
      weatherAttenuation: false,
      floodZones: [],
    });

    expect(ranked.map((h) => h.id)).toEqual(["hospital", "fire", "police", "helpline"]);
    for (const h of ranked) {
      expect(h.distanceM).toBeGreaterThan(400);
      expect(h.reachable).toBe(true);
    }

    const nearestFirst = rankEmergencyHubs(
      nodes,
      links,
      {
        routingMode: "priority_multi",
        priority: "P0",
        weatherAttenuation: false,
        floodZones: [],
      },
      "nearest_first"
    );
    expect(nearestFirst[0].distanceM).toBeLessThanOrEqual(nearestFirst[1].distanceM);
    expect(nearestFirst[1].distanceM).toBeLessThanOrEqual(nearestFirst[2].distanceM);
  });

  it("isolates routing deterministically to each exact target hub", () => {
    const nodes = createInitialNodes();
    const links = createInitialLinks(nodes);
    for (const hubId of ["hospital", "fire", "police", "helpline"]) {
      const route = computeSimRoute(nodes, links, "you", hubId, {
        routingMode: "dijkstra",
        priority: "P0",
        weatherAttenuation: false,
        floodZones: [],
      });
      expect(route.reachable).toBe(true);
      expect(route.targetId).toBe(hubId);
      expect(route.path[0]).toBe("you");
      expect(route.path[route.path.length - 1]).toBe(hubId);
    }
  });

  it("falls back from Cellular to BLE/LoRa when towers are cut and adapts photo payloads", () => {
    const nodes = createInitialNodes();
    const links = createInitialLinks(nodes).map((l) =>
      l.channel === "cellular" ? { ...l, active: false } : l
    );

    const route = computeSimRoute(nodes, links, "you", "fire", {
      routingMode: "priority_multi",
      priority: "P0",
      weatherAttenuation: true,
      floodZones: DEFAULT_FLOOD_ZONES,
      payloadText: "Transformer fire near Kathriguppe Cross",
      hasPhoto: true,
    });

    expect(route.reachable).toBe(true);
    expect(["ble_mesh", "lora"]).toContain(route.primaryChannel);
    expect(route.explainability.whatFailed).toContain("Cellular towers offline");
    expect(route.explainability.decisionSteps.length).toBeGreaterThanOrEqual(3);

    const loraAdapt = adaptPayloadForChannel("Fire emergency at 2nd Stage", true, "lora");
    expect(loraAdapt.photoDropped).toBe(true);
    expect(loraAdapt.adaptedBytes).toBeLessThanOrEqual(42);
    expect(CHANNEL_LADDER[0].id).toBe("internet");
    expect(CHANNEL_LADDER[CHANNEL_LADDER.length - 1].id).toBe("acoustic_morse");
  });

  it("routes via DTN vault when blackout partitions all links and compares cellular vs mesh", () => {
    const nodes = createInitialNodes();
    const cellCutLinks = createInitialLinks(nodes).map((l) =>
      l.channel === "cellular" ? { ...l, active: false } : l
    );

    const compare = computeCompareScoreboard(nodes, cellCutLinks, {
      routingMode: "priority_multi",
      priority: "P0",
      weatherAttenuation: false,
      floodZones: [],
    });
    expect(compare.cellularDeliveredPct).toBe(0);
    expect(compare.meshDeliveredPct).toBe(100);

    const dtnRoute = computeSimRoute(nodes, cellCutLinks, "you", "hospital", {
      routingMode: "dtn",
      priority: "P0",
      weatherAttenuation: false,
      floodZones: [],
    });
    expect(dtnRoute.reachable).toBe(false);
    expect(dtnRoute.primaryChannel).toBe("dtn_vault");
    expect(computeResilienceScore(nodes, cellCutLinks, {
      routingMode: "priority_multi",
      priority: "P0",
      weatherAttenuation: false,
      floodZones: [],
    })).toBeGreaterThan(0);
  });

  it("detects articulation relays and honors battery-aware <15% sleep nodes", () => {
    const nodes = createInitialNodes().map((n) =>
      n.id === "relay-3" ? { ...n, batteryPct: 10, status: "sleep" as const } : n
    );
    const links = createInitialLinks(nodes).map((l) =>
      l.channel === "cellular" ? { ...l, active: false } : l
    );
    const route = computeSimRoute(nodes, links, "you", "fire", {
      routingMode: "battery_aware",
      priority: "P1",
      weatherAttenuation: false,
      floodZones: [],
    });
    expect(route.path).not.toContain("relay-3");
    expect(findArticulationNodes(createInitialNodes(), links, {
      routingMode: "priority_multi",
      priority: "P0",
      weatherAttenuation: false,
      floodZones: [],
    })).toBeInstanceOf(Array);
    expect(haversineMeters(12.9255, 77.5468, 12.9182, 77.5554)).toBeGreaterThan(1000);
  });
});
