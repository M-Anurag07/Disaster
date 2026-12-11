import { useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  CloudRain,
  Compass,
  Cross,
  Flame,
  LifeBuoy,
  Map as MapIcon,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Shield,
  Sun,
  Volume2,
  Waves,
  X,
} from "lucide-react";
import type { TranslationDict } from "../i18n";
import { CHANNEL_SPEC_BY_ID } from "../sim/ladder";
import type {
  FloodZone,
  LanguageCode,
  PacketAnimation,
  RankedHub,
  SimLink,
  SimNode,
  SimRouteResult,
} from "../sim/types";
import { speakText } from "../utils/speech";
import { GoogleMapView } from "./GoogleMapView";

interface MeshMapProps {
  language: LanguageCode;
  nodes: SimNode[];
  links: SimLink[];
  hubs: RankedHub[];
  floodZones: FloodZone[];
  packets: PacketAnimation[];
  selectedHubId: string;
  activeRoute: SimRouteResult | null;
  droneDeployed: boolean;
  towersOnline: boolean;
  blackoutActive: boolean;
  weatherAttenuation: boolean;
  showFloodLayer: boolean;
  showPowerLayer: boolean;
  articulationNodes: string[];
  tourHighlight: boolean;
  mapDisplayMode?: "offline" | "google";
  t: TranslationDict;
  onSelectHubAndRoute: (hubId: string) => void;
  onClearRoute: () => void;
  onMoveNode: (nodeId: string, lat: number, lng: number) => void;
  onToggleNodeFailure: (nodeId: string) => void;
  onDrainNodeBattery: (nodeId: string) => void;
  onToggleLayerFlag: (flag: "weatherAttenuation" | "showFloodLayer" | "showPowerLayer", v: boolean) => void;
  onMapDisplayModeChange?: (mode: "offline" | "google") => void;
}

const SVG_W = 1000;
const SVG_H = 680;

function formatDist(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

export function MeshMap({
  language,
  nodes,
  links,
  hubs,
  floodZones,
  packets,
  selectedHubId,
  activeRoute,
  droneDeployed,
  towersOnline,
  blackoutActive,
  weatherAttenuation,
  showFloodLayer,
  showPowerLayer,
  articulationNodes,
  tourHighlight,
  mapDisplayMode,
  t,
  onSelectHubAndRoute,
  onClearRoute,
  onMoveNode,
  onToggleNodeFailure,
  onDrainNodeBattery,
  onToggleLayerFlag,
  onMapDisplayModeChange,
}: MeshMapProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [localGoogleMaps, setLocalGoogleMaps] = useState(false);
  const useGoogleMaps = mapDisplayMode ? mapDisplayMode === "google" : localGoogleMaps;
  const setUseGoogleMaps = (val: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof val === "function" ? val(useGoogleMaps) : val;
    if (onMapDisplayModeChange) {
      onMapDisplayModeChange(next ? "google" : "offline");
    } else {
      setLocalGoogleMaps(next);
    }
  };
  const [inspectedNodeId, setInspectedNodeId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const dragRef = useRef<{
    mode: "none" | "pan" | "node";
    nodeId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ mode: "none", startX: 0, startY: 0, origX: 0, origY: 0 });

  const [layers, setLayers] = useState({
    ble_mesh: true,
    lora: true,
    cellular: true,
    satellite: true,
  });

  const bounds = useMemo(() => {
    const lats = nodes.map((n) => n.lat);
    const lngs = nodes.map((n) => n.lng);
    const minLat = Math.min(...lats, 12.917);
    const maxLat = Math.max(...lats, 12.9345);
    const minLng = Math.min(...lngs, 77.5355);
    const maxLng = Math.max(...lngs, 77.557);

    const meanLat = (minLat + maxLat) / 2;
    const cosLat = Math.cos((meanLat * Math.PI) / 180);
    const rawSpanX = Math.max(0.004, (maxLng - minLng) * cosLat);
    const rawSpanY = Math.max(0.004, maxLat - minLat);

    const pad = 115;
    const scale = Math.min((SVG_W - pad * 2) / rawSpanX, (SVG_H - pad * 2) / rawSpanY);
    const centerLng = (minLng + maxLng) / 2;
    const centerLat = (minLat + maxLat) / 2;

    return { cosLat, scale, centerLng, centerLat };
  }, [nodes]);

  const project = useMemo(() => {
    const { cosLat, scale, centerLng, centerLat } = bounds;
    return (lat: number, lng: number): [number, number] => {
      const dx = (lng - centerLng) * cosLat * scale;
      const dy = (centerLat - lat) * scale;
      return [SVG_W / 2 + dx, SVG_H / 2 + dy];
    };
  }, [bounds]);

  const unproject = (svgX: number, svgY: number): [number, number] => {
    const { cosLat, scale, centerLng, centerLat } = bounds;
    const lng = centerLng + (svgX - SVG_W / 2) / (cosLat * scale);
    const lat = centerLat - (svgY - SVG_H / 2) / scale;
    return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
  };

  const nodeCoords = useMemo(() => {
    const map: Record<string, [number, number]> = {};
    for (const n of nodes) {
      map[n.id] = project(n.lat, n.lng);
    }
    return map;
  }, [nodes, project]);

  const clientToSvgCoords = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [SVG_W / 2, SVG_H / 2];
    const rect = svg.getBoundingClientRect();
    const viewX = ((clientX - rect.left) / rect.width) * SVG_W;
    const viewY = ((clientY - rect.top) / rect.height) * SVG_H;
    // Invert pan and zoom around center
    const unzoomedX = (viewX - pan.x - SVG_W / 2) / zoom + SVG_W / 2;
    const unzoomedY = (viewY - pan.y - SVG_H / 2) / zoom + SVG_H / 2;
    return [unzoomedX, unzoomedY];
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    const nodeEl = (e.target as HTMLElement).closest("[data-node-id]");
    if (nodeEl) {
      const nodeId = nodeEl.getAttribute("data-node-id") ?? undefined;
      dragRef.current = {
        mode: "node",
        nodeId,
        startX: e.clientX,
        startY: e.clientY,
        origX: 0,
        origY: 0,
      };
      return;
    }
    dragRef.current = {
      mode: "pan",
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragRef.current.mode === "pan") {
      setPan({
        x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
        y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
      });
    } else if (dragRef.current.mode === "node" && dragRef.current.nodeId) {
      const movedDist = Math.hypot(
        e.clientX - dragRef.current.startX,
        e.clientY - dragRef.current.startY
      );
      if (movedDist > 4) {
        const [sx, sy] = clientToSvgCoords(e.clientX, e.clientY);
        const [lat, lng] = unproject(sx, sy);
        onMoveNode(dragRef.current.nodeId, lat, lng);
      }
    }
  };

  const handleMouseUp = () => {
    dragRef.current.mode = "none";
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.min(2.6, Math.max(0.7, Number((z * factor).toFixed(2)))));
  };

  const selectedHub = hubs.find((h) => h.id === selectedHubId) ?? hubs[0];
  const inspectedNode = nodes.find((n) => n.id === inspectedNodeId) ?? null;

  const renderHubIcon = (hubType: string) => {
    if (hubType === "hospital") return <Cross size={13} />;
    if (hubType === "police") return <Shield size={13} />;
    if (hubType === "fire") return <Flame size={13} />;
    return <LifeBuoy size={13} />;
  };

  const getLabelOffset = (node: SimNode): { dx: number; dy: number; anchor: "start" | "end" | "middle" } => {
    if (node.id === "you") return { dx: 0, dy: 30, anchor: "middle" };
    if (node.id === "hospital") return { dx: 18, dy: 6, anchor: "start" };
    if (node.id === "police") return { dx: 18, dy: -6, anchor: "start" };
    if (node.id === "fire") return { dx: -18, dy: 6, anchor: "end" };
    if (node.id === "helpline") return { dx: -18, dy: -6, anchor: "end" };
    if (node.id === "drone-1") return { dx: 18, dy: -10, anchor: "start" };
    if (node.id === "relay-1" || node.id === "relay-4") return { dx: 14, dy: 4, anchor: "start" };
    return { dx: -14, dy: 4, anchor: "end" };
  };

  const routePoints = useMemo(() => {
    if (!activeRoute) return "";
    return activeRoute.path
      .map((nid) => nodeCoords[nid])
      .filter((pt): pt is [number, number] => Boolean(pt))
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" ");
  }, [activeRoute, nodeCoords]);

  const youCoords = nodeCoords["you"] ?? [SVG_W / 2, SVG_H / 2];
  const canUseGoogle =
    Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()) &&
    towersOnline &&
    !blackoutActive &&
    typeof navigator !== "undefined" &&
    navigator.onLine;

  return (
    <div className={`map-stage ${tourHighlight ? "tour-highlight" : ""}`}>
      {/* Top Map HUD: Quick Hub Selector Chips (min-width: 0, clean wrapping, zero clipping) */}
      <div className="map-hud-top">
        <div className="map-quick-chips" role="group" aria-label="Quick Hub Select">
          {hubs.map((hub) => (
            <button
              key={hub.id}
              type="button"
              className={`hub-quick-chip ${selectedHubId === hub.id ? "active" : ""}`}
              onClick={() => onSelectHubAndRoute(hub.id)}
              title={t.hubFullNames[hub.id] ?? hub.name}
            >
              {renderHubIcon(hub.hubType)}
              <span>{t.hubShortNames[hub.id] ?? hub.name}</span>
              <span style={{ opacity: 0.72, fontWeight: 500 }}>{formatDist(hub.distanceM)}</span>
            </button>
          ))}
        </div>

        <div className="map-mode-switch">
          <button
            type="button"
            className={`layer-pill ${weatherAttenuation ? "on" : ""}`}
            onClick={() => onToggleLayerFlag("weatherAttenuation", !weatherAttenuation)}
            title="Weather & Rain RF Attenuation"
          >
            <CloudRain size={13} color={weatherAttenuation ? "#38bdf8" : "#64748b"} />
            <span>Storm</span>
          </button>
          <button
            type="button"
            className={`layer-pill ${showFloodLayer ? "on" : ""}`}
            onClick={() => onToggleLayerFlag("showFloodLayer", !showFloodLayer)}
            title="Flood Elevation Zones"
          >
            <Waves size={13} color={showFloodLayer ? "#0ea5e9" : "#64748b"} />
            <span>Flood</span>
          </button>
          <button
            type="button"
            className={`layer-pill ${showPowerLayer ? "on" : ""}`}
            onClick={() => onToggleLayerFlag("showPowerLayer", !showPowerLayer)}
            title="Battery & Solar Layer"
          >
            <BatteryCharging size={13} color={showPowerLayer ? "#10b981" : "#64748b"} />
            <span>Power</span>
          </button>
          {canUseGoogle && (
            <button
              type="button"
              className={`layer-pill ${useGoogleMaps ? "on" : ""}`}
              onClick={() => setUseGoogleMaps((v) => !v)}
            >
              <MapIcon size={13} color={useGoogleMaps ? "#22c55e" : "#64748b"} />
              <span>{useGoogleMaps ? "Offline Mesh" : "Google Maps"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Map Surface: Dual-Mode (Google Maps when online+key+selected, else Offline Tactical Canvas) */}
      <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
        {useGoogleMaps && canUseGoogle ? (
          <GoogleMapView
            nodes={nodes}
            hubs={hubs}
            activeRoute={activeRoute}
            onSelectHub={onSelectHubAndRoute}
            onFallbackToOffline={() => setUseGoogleMaps(false)}
          />
        ) : (
          <svg
            ref={svgRef}
            className="map-svg"
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          >
            <defs>
              <pattern id="gridPattern" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
              </pattern>
              <filter id="glowCyan" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <rect width={SVG_W} height={SVG_H} fill="url(#gridPattern)" />

            <g
              transform={`translate(${pan.x}, ${pan.y}) translate(${SVG_W / 2}, ${SVG_H / 2}) scale(${zoom}) translate(${-SVG_W / 2}, ${-SVG_H / 2})`}
            >
              {/* Banashankari arterial roads */}
              <g opacity="0.28" stroke="#64748b" fill="none">
                <path d="M 90 485 Q 480 430 920 510" strokeWidth="3.5" />
                <path d="M 140 165 Q 500 220 880 155" strokeWidth="2.8" />
                <path d="M 270 70 L 315 620" strokeWidth="2.4" />
                <path d="M 695 65 L 660 620" strokeWidth="2.4" />
                <path d="M 485 60 L 495 620" strokeWidth="2" strokeDasharray="6 6" />
              </g>

              <g fill="#64748b" fontSize="11" fontWeight="600" opacity="0.65">
                <text x="115" y="473">Outer Ring Rd • Banashankari</text>
                <text x="415" y="146">Kathriguppe / 24th Main</text>
                <text x="330" y="612">Padmanabhanagar</text>
                <text x="675" y="612">Kadirenahalli</text>
              </g>

              {/* Flood Elevation Zones */}
              {showFloodLayer &&
                floodZones.map((fz) => {
                  const [fx, fy] = project(fz.centerLat, fz.centerLng);
                  const rad = fz.severity === "severe" ? 76 : 58;
                  return (
                    <g key={fz.id}>
                      <circle
                        cx={fx}
                        cy={fy}
                        r={rad}
                        fill={
                          fz.severity === "severe"
                            ? "rgba(14, 165, 233, 0.22)"
                            : "rgba(56, 189, 248, 0.14)"
                        }
                        stroke="#0ea5e9"
                        strokeWidth={1.5}
                        strokeDasharray="5 4"
                      />
                      <text
                        x={fx}
                        y={fy + rad + 13}
                        textAnchor="middle"
                        fill="#7dd3fc"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {fz.name} ({fz.depthM}m)
                      </text>
                    </g>
                  );
                })}

              {/* Range rings centered on YOU */}
              <circle
                cx={youCoords[0]}
                cy={youCoords[1]}
                r={135}
                fill="rgba(56, 189, 248, 0.03)"
                stroke="rgba(56, 189, 248, 0.18)"
                strokeDasharray="4 5"
              />
              <circle
                cx={youCoords[0]}
                cy={youCoords[1]}
                r={260}
                fill="none"
                stroke="rgba(168, 85, 247, 0.16)"
                strokeDasharray="6 8"
              />

              {/* Wireless Links */}
              {links.map((link) => {
                if (!layers[link.channel as keyof typeof layers]) return null;
                const src = nodeCoords[link.sourceId];
                const dst = nodeCoords[link.targetId];
                if (!src || !dst) return null;
                const color = CHANNEL_SPEC_BY_ID[link.channel]?.color ?? "#94a3b8";

                if (!link.active) {
                  return (
                    <line
                      key={link.id}
                      x1={src[0]}
                      y1={src[1]}
                      x2={dst[0]}
                      y2={dst[1]}
                      stroke={link.channel === "satellite" ? "transparent" : "rgba(239, 68, 68, 0.22)"}
                      strokeWidth={1.2}
                      strokeDasharray="3 6"
                    />
                  );
                }

                const isAnimated = link.channel !== "cellular";
                return (
                  <line
                    key={link.id}
                    x1={src[0]}
                    y1={src[1]}
                    x2={dst[0]}
                    y2={dst[1]}
                    stroke={color}
                    strokeWidth={link.channel === "satellite" ? 2.6 : link.channel === "ble_mesh" ? 2.1 : 1.7}
                    strokeOpacity={link.channel === "cellular" ? 0.35 : 0.72}
                    className={isAnimated ? "mesh-dash-anim" : undefined}
                  />
                );
              })}

              {/* Active Navigation Route Polyline */}
              {activeRoute && routePoints && (
                <g>
                  <polyline
                    points={routePoints}
                    fill="none"
                    stroke={activeRoute.reachable ? "#22d3ee" : "#f59e0b"}
                    strokeWidth={7}
                    strokeOpacity={0.28}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={routePoints}
                    fill="none"
                    stroke={activeRoute.reachable ? "#38bdf8" : "#fbbf24"}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="route-flow-anim"
                    filter="url(#glowCyan)"
                  />
                </g>
              )}

              {/* Live Packet Animation Badges */}
              {packets.slice(0, 2).map((pkt) => {
                if (pkt.path.length < 2) return null;
                const midIdx = Math.floor(pkt.path.length / 2);
                const pt = nodeCoords[pkt.path[midIdx]];
                if (!pt) return null;
                return (
                  <g key={pkt.id} transform={`translate(${pt[0]}, ${pt[1] - 22})`}>
                    <rect x="-36" y="-10" width="72" height="18" rx="9" fill="#0ea5e9" />
                    <text textAnchor="middle" y="3" fill="#04101f" fontSize="9.5" fontWeight="800">
                      {pkt.label}
                    </text>
                  </g>
                );
              })}

              {/* Nodes (Draggable + Clickable) */}
              {nodes.map((node) => {
                const coords = nodeCoords[node.id];
                if (!coords) return null;
                const [x, y] = coords;
                const label = getLabelOffset(node);
                const isSelectedHub = node.id === selectedHubId;
                const isSpof = articulationNodes.includes(node.id);

                if (node.id === "you") {
                  return (
                    <g key={node.id} data-node-id="you" style={{ cursor: "grab" }}>
                      <circle cx={x} cy={y} r={24} fill="rgba(56, 189, 248, 0.16)" />
                      <circle cx={x} cy={y} r={14} fill="#0ea5e9" stroke="#e0f2fe" strokeWidth={3} />
                      <circle cx={x} cy={y} r={5} fill="#04101f" />
                      <rect x={x - 32} y={y + 18} width={64} height={20} rx={10} fill="#0ea5e9" />
                      <text x={x} y={y + 32} textAnchor="middle" fill="#04101f" fontSize="11" fontWeight="800">
                        YOU
                      </text>
                    </g>
                  );
                }

                if (node.role === "drone") {
                  const active = droneDeployed && node.status === "deployed";
                  return (
                    <g
                      key={node.id}
                      data-node-id={node.id}
                      opacity={active ? 1 : 0.45}
                      style={{ cursor: "pointer" }}
                      onClick={() => setInspectedNodeId(node.id)}
                    >
                      {active && (
                        <circle
                          cx={x}
                          cy={y}
                          r={24}
                          fill="rgba(249, 115, 22, 0.18)"
                          stroke="#f97316"
                          strokeDasharray="4 4"
                        />
                      )}
                      <polygon
                        points={`${x},${y - 12} ${x + 12},${y + 8} ${x - 12},${y + 8}`}
                        fill={active ? "#f97316" : "#475569"}
                        stroke="#fff7ed"
                        strokeWidth={1.6}
                      />
                      <text
                        x={x + label.dx}
                        y={y + label.dy}
                        textAnchor={label.anchor}
                        fill={active ? "#fdba74" : "#94a3b8"}
                        fontSize="11"
                        fontWeight="700"
                      >
                        {active ? "SkyRelay Drone (ON)" : "Drone (Standby)"}
                      </text>
                    </g>
                  );
                }

                if (node.role === "relay") {
                  const online = node.status !== "offline" && node.status !== "sleep";
                  return (
                    <g
                      key={node.id}
                      data-node-id={node.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => setInspectedNodeId(node.id)}
                    >
                      {isSpof && (
                        <circle cx={x} cy={y} r={14} fill="none" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="3 2" />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={8.5}
                        fill={online ? "#1e293b" : "#3f1d24"}
                        stroke={node.status === "sleep" ? "#f59e0b" : online ? "#38bdf8" : "#ef4444"}
                        strokeWidth={2}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={3}
                        fill={node.status === "sleep" ? "#f59e0b" : online ? "#38bdf8" : "#ef4444"}
                      />
                      <text
                        x={x + label.dx}
                        y={y + label.dy}
                        textAnchor={label.anchor}
                        fill={online ? "#94a3b8" : "#f87171"}
                        fontSize="10"
                        fontWeight="600"
                      >
                        {node.id.toUpperCase()}
                        {showPowerLayer ? ` (${node.batteryPct}%${node.solarCharging ? "☀" : ""})` : ""}
                      </text>
                    </g>
                  );
                }

                // Emergency Hub Pin
                const hubColor =
                  node.hubType === "hospital"
                    ? "#ef4444"
                    : node.hubType === "police"
                    ? "#38bdf8"
                    : node.hubType === "fire"
                    ? "#f97316"
                    : "#10b981";
                const hubSummary = hubs.find((h) => h.id === node.id);

                return (
                  <g
                    key={node.id}
                    data-node-id={node.id}
                    style={{ cursor: "pointer" }}
                    onClick={() => onSelectHubAndRoute(node.id)}
                  >
                    {isSelectedHub && (
                      <circle
                        cx={x}
                        cy={y}
                        r={24}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        strokeDasharray="5 3"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={15}
                      fill={node.status === "offline" ? "#334155" : hubColor}
                      stroke={isSelectedHub ? "#ffffff" : "#0f172a"}
                      strokeWidth={isSelectedHub ? 3 : 2}
                    />
                    <text x={x} y={y + 4} textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">
                      {node.hubType === "hospital"
                        ? "+"
                        : node.hubType === "police"
                        ? "P"
                        : node.hubType === "fire"
                        ? "F"
                        : "H"}
                    </text>

                    <g transform={`translate(${x + label.dx}, ${y + label.dy})`}>
                      <text textAnchor={label.anchor} fill="#f8fafc" fontSize="12" fontWeight="800">
                        {t.hubShortNames[node.id] ?? node.name}
                      </text>
                      {hubSummary && (
                        <text y={14} textAnchor={label.anchor} fill="#94a3b8" fontSize="10.5" fontWeight="600">
                          {formatDist(hubSummary.distanceM)} • {Math.round(hubSummary.walkingEtaMin)}m
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}
            </g>

            {/* Compass Rose */}
            <g transform="translate(946, 86)" opacity="0.8">
              <circle r="22" fill="rgba(12,20,36,0.85)" stroke="rgba(148,163,184,0.3)" />
              <polygon points="0,-16 4,-2 0,-6 -4,-2" fill="#38bdf8" />
              <polygon points="0,16 4,2 0,6 -4,2" fill="#64748b" />
              <text y="-7" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="800">
                N
              </text>
            </g>
          </svg>
        )}

        {/* Map Zoom Controls */}
        {!useGoogleMaps && (
          <div className="map-zoom-controls">
            <button
              type="button"
              className="zoom-btn"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.2).toFixed(2))))}
              aria-label="Zoom in"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className="zoom-btn"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(2))))}
              aria-label="Zoom out"
            >
              <Minus size={16} />
            </button>
            <button
              type="button"
              className="zoom-btn"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title={t.mapLayers.fitAll}
            >
              <Maximize2 size={15} />
            </button>
          </div>
        )}

        {/* Node Quick-Action Inspector (Click-to-fail / Drain Battery / Restore) */}
        {inspectedNode && (
          <div className="node-inspector-pop">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <strong style={{ fontSize: "0.79rem" }}>{inspectedNode.name}</strong>
              <button
                type="button"
                className="btn"
                style={{ padding: "2px 6px" }}
                onClick={() => setInspectedNodeId(null)}
              >
                <X size={12} />
              </button>
            </div>
            <div style={{ fontSize: "0.71rem", color: "#94a3b8", margin: "4px 0 8px" }}>
              Status: <b>{inspectedNode.status}</b> • Battery: <b>{inspectedNode.batteryPct}%</b>{" "}
              {inspectedNode.solarCharging && <Sun size={11} style={{ display: "inline" }} />}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="btn"
                style={{ padding: "4px 8px", fontSize: "0.72rem" }}
                onClick={() => onToggleNodeFailure(inspectedNode.id)}
              >
                {inspectedNode.status === "offline" ? "Restore Node" : "Fail Node"}
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: "4px 8px", fontSize: "0.72rem" }}
                onClick={() => onDrainNodeBattery(inspectedNode.id)}
              >
                Drain -25%
              </button>
            </div>
          </div>
        )}

        {/* Interactive Directions Drawer */}
        {activeRoute && (
          <div className="directions-drawer" role="region" aria-label={t.directionsPanel.title}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Navigation size={16} color="#38bdf8" />
                <div>
                  <div style={{ fontWeight: 800, fontSize: "0.86rem" }}>
                    {t.directionsPanel.title} →{" "}
                    {t.hubFullNames[activeRoute.targetId] ?? selectedHub?.name ?? activeRoute.targetId}
                  </div>
                  <div style={{ fontSize: "0.73rem", color: "#94a3b8", display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span>{formatDist(activeRoute.totalDistanceM)}</span>
                    <span>
                      • {Math.round(activeRoute.walkingEtaMin)} {t.walkMin}
                    </span>
                    <span>
                      • {t.directionsPanel.bearing}: {Math.round(activeRoute.bearingDeg)}° {activeRoute.cardinal}
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 5 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "4px 7px" }}
                  title={t.readAloudBtn}
                  onClick={() =>
                    speakText(
                      activeRoute.steps.map((s) => s.instruction).join(". "),
                      language
                    )
                  }
                >
                  <Volume2 size={14} />
                </button>
                <button type="button" className="btn" style={{ padding: "4px 8px" }} onClick={onClearRoute}>
                  <X size={14} />
                  <span>{t.clearRouteBtn}</span>
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              <span className="status-pill offline-mesh">
                <Compass size={12} />
                {activeRoute.primaryChannel === "dtn_vault"
                  ? "Phone DTN Vault"
                  : CHANNEL_SPEC_BY_ID[activeRoute.primaryChannel]?.label ?? activeRoute.primaryChannel}
              </span>
              {activeRoute.reachable ? (
                <span className="status-pill">
                  {activeRoute.hopCount} {t.directionsPanel.hops} • {activeRoute.estimatedLatencyMs} ms
                </span>
              ) : (
                <span className="status-pill mode-blackout">{t.directionsPanel.offlineWalkNote}</span>
              )}
            </div>

            <div className="directions-steps">
              {activeRoute.steps.map((step) => (
                <div key={step.stepNumber} className="dir-step">
                  <span className="dir-num">{step.stepNumber}</span>
                  <span>{step.instruction}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Wrapping Bearer Legend Bar (Fixes Top-Bar Legend Clipping!) */}
      <div className="map-legend-bar" aria-label="Bearer Legend">
        <div className="legend-items">
          {(
            [
              ["ble_mesh", t.mapLayers.ble, CHANNEL_SPEC_BY_ID.ble_mesh.color],
              ["lora", t.mapLayers.lora, CHANNEL_SPEC_BY_ID.lora.color],
              ["cellular", t.mapLayers.cell, CHANNEL_SPEC_BY_ID.cellular.color],
              ["satellite", t.mapLayers.drone, CHANNEL_SPEC_BY_ID.satellite.color],
            ] as const
          ).map(([key, label, color]) => (
            <button
              key={key}
              type="button"
              className={`layer-pill ${layers[key] ? "on" : ""}`}
              onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
            >
              <span className="layer-dot" style={{ background: layers[key] ? color : "#475569" }} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <span style={{ fontSize: "0.7rem", color: "#94a3b8" }}>
          Tip: Drag <b>YOU</b> to move GPS • Click relays to fail/drain
        </span>
      </div>
    </div>
  );
}
