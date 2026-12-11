import { useEffect, useRef, useState } from "react";
import type { RankedHub, SimNode, SimRouteResult } from "../sim/types";

interface GoogleMapViewProps {
  nodes: SimNode[];
  hubs: RankedHub[];
  activeRoute: SimRouteResult | null;
  onSelectHub: (hubId: string) => void;
  onFallbackToOffline: () => void;
}

declare global {
  interface Window {
    google?: {
      maps: {
        Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
          panTo: (pos: { lat: number; lng: number }) => void;
        };
        Marker: new (opts: Record<string, unknown>) => {
          addListener: (ev: string, fn: () => void) => void;
          setMap: (m: unknown) => void;
        };
        Polyline: new (opts: Record<string, unknown>) => {
          setMap: (m: unknown) => void;
        };
      };
    };
  }
}

export function GoogleMapView({
  nodes,
  hubs,
  activeRoute,
  onSelectHub,
  onFallbackToOffline,
}: GoogleMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? "";

  useEffect(() => {
    if (!apiKey || !navigator.onLine) {
      onFallbackToOffline();
      return;
    }

    if (window.google?.maps) {
      setReady(true);
      return;
    }

    const scriptId = "pulsemesh-gmaps-sdk";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
      script.onload = () => setReady(true);
      script.onerror = () => onFallbackToOffline();
      document.head.appendChild(script);
    }
  }, [apiKey, onFallbackToOffline]);

  useEffect(() => {
    if (!ready || !containerRef.current || !window.google?.maps) return;
    const you = nodes.find((n) => n.id === "you");
    const center = { lat: you?.lat ?? 12.9255, lng: you?.lng ?? 77.5468 };

    const gmap = new window.google.maps.Map(containerRef.current, {
      center,
      zoom: 15,
      disableDefaultUI: false,
      styles: [
        { elementType: "geometry", stylers: [{ color: "#0b1322" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#060b14" }] },
      ],
    });

    if (you) {
      new window.google.maps.Marker({
        position: { lat: you.lat, lng: you.lng },
        map: gmap,
        title: "YOU",
      });
    }

    for (const h of hubs) {
      const marker = new window.google.maps.Marker({
        position: { lat: h.lat, lng: h.lng },
        map: gmap,
        title: `${h.name} (${Math.round(h.distanceM)} m)`,
      });
      marker.addListener("click", () => onSelectHub(h.id));
    }

    if (activeRoute) {
      const byId = new Map(nodes.map((n) => [n.id, n]));
      const path = activeRoute.path
        .map((id) => byId.get(id))
        .filter((n): n is SimNode => Boolean(n))
        .map((n) => ({ lat: n.lat, lng: n.lng }));

      new window.google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: "#38bdf8",
        strokeOpacity: 0.95,
        strokeWeight: 4,
        map: gmap,
      });
    }
  }, [ready, nodes, hubs, activeRoute, onSelectHub]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={containerRef} style={{ width: "100%", height: "100%", minHeight: 380 }} />
      {!ready && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(6,11,20,0.85)",
            color: "#94a3b8",
            fontSize: "0.85rem",
          }}
        >
          Loading Google Maps (auto-falling back to offline mesh if unavailable)...
        </div>
      )}
    </div>
  );
}
