import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  Cross,
  Flame,
  HeartPulse,
  Image as ImageIcon,
  LifeBuoy,
  LocateFixed,
  Map as MapIcon,
  Mic,
  Navigation,
  Plane,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Shield,
  ShieldCheck,
  Signal,
  SignalZero,
  Video,
  Volume2,
  WifiOff,
  Zap,
  ZapOff,
} from "lucide-react";
import { BottomAiBar } from "./components/BottomAiBar";
import { ExplainabilityPanel } from "./components/ExplainabilityPanel";
import { GuidedTour } from "./components/GuidedTour";
import { JudgeDemoBar } from "./components/JudgeDemoBar";
import { MeshMap } from "./components/MeshMap";
import { SplashIntro } from "./components/SplashIntro";
import { SurvivalGuide } from "./components/SurvivalGuide";
import { UtilitiesAndCommand } from "./components/UtilitiesAndCommand";
import { VideoSosModal } from "./components/VideoSosModal";
import { TRANSLATIONS } from "./i18n";
import { computeSimRoute } from "./sim/routing";
import { DEFAULT_BANASHANKARI_LAT, DEFAULT_BANASHANKARI_LNG } from "./sim/scenarios";
import { usePulseStore } from "./sim/store";
import type { LanguageCode, PriorityLevel, RankedHub, RoutingMode, UserRole } from "./sim/types";
import type { ChatResponse } from "./types";
import { speakText, startVoiceRecognition } from "./utils/speech";

function formatDist(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

function getPriorityTag(hubType: string): string {
  if (hubType === "hospital") return "P0 Medical";
  if (hubType === "fire") return "P0 Fire";
  if (hubType === "police") return "P1 Mobile Unit";
  return "P2 Command";
}

export function App() {
  const store = usePulseStore();
  const t = TRANSLATIONS[store.language];

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [sosText, setSosText] = useState("");
  const [listeningVoice, setListeningVoice] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [pagerFreq, setPagerFreq] = useState(915.0);
  const [pagerText, setPagerText] = useState("");
  const [rightTab, setRightTab] = useState<"map" | "survival" | "utilities">("map");

  const [showSplash, setShowSplash] = useState(true);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pagerSectionRef = useRef<HTMLElement | null>(null);
  const voiceStopRef = useRef<(() => void) | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  // Hydrate backend + start continuous watchPosition GPS tracking with Banashankari fallback
  useEffect(() => {
    void store.hydrateFromBackend();

    if (!navigator.geolocation) {
      void store.syncGps(DEFAULT_BANASHANKARI_LAT, DEFAULT_BANASHANKARI_LNG, false);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void store.syncGps(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        void store.syncGps(DEFAULT_BANASHANKARI_LAT, DEFAULT_BANASHANKARI_LNG, false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 5000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch right tab automatically when role changes so Rescuer/Command tools are immediately visible
  useEffect(() => {
    if (store.role === "rescuer" || store.role === "command") {
      setRightTab("utilities");
    } else {
      setRightTab("map");
    }
  }, [store.role]);

  // Timeline auto-play effect
  useEffect(() => {
    if (!store.timelinePlaying) return;
    const ms = Math.round(1400 / store.timelineSpeed);
    const id = window.setInterval(() => {
      const next = store.timelineHour + 2;
      if (next > 72) {
        store.setTimelinePlaying(false);
      } else {
        store.setTimelineHour(next);
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [store.timelinePlaying, store.timelineSpeed, store.timelineHour, store]);

  const handleSplashDismiss = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleSyncGps = () => {
    if (!navigator.geolocation) {
      void store.syncGps(DEFAULT_BANASHANKARI_LAT, DEFAULT_BANASHANKARI_LNG, false).then(() => {
        notify(t.toasts.gpsFallback);
      });
      return;
    }
    setBusyAction("gps");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void store
          .syncGps(pos.coords.latitude, pos.coords.longitude, true)
          .then(() => notify(t.toasts.gpsLive))
          .finally(() => setBusyAction(null));
      },
      () => {
        void store
          .syncGps(DEFAULT_BANASHANKARI_LAT, DEFAULT_BANASHANKARI_LNG, false)
          .then(() => notify(t.toasts.gpsFallback))
          .finally(() => setBusyAction(null));
      },
      { enableHighAccuracy: true, timeout: 4500 }
    );
  };

  const runScenario = async (scenarioId: string) => {
    setBusyAction(scenarioId);
    try {
      const res = await store.applyScenario(scenarioId);
      let msg =
        scenarioId === "cut_towers"
          ? t.toasts.towersCut
          : scenarioId === "blackout_isolated"
          ? t.toasts.blackoutActive
          : scenarioId === "drone_dtn_recovery"
          ? t.toasts.droneDeployed
          : t.toasts.resetComplete;
      if (res.flushedCount > 0) {
        msg = `${msg} (${res.flushedCount} ${t.toasts.flushedSuffix})`;
      }
      notify(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const dispatchSos = async (
    hubId: string,
    category: "medical" | "fire" | "police" | "rescue" | "custom",
    body: string
  ) => {
    const trimmed = body.trim();
    if (!trimmed) return;
    setBusyAction("sos");
    try {
      const created = await store.sendSos(hubId, category, trimmed);
      if (category === "custom") setSosText("");
      notify(created.status === "queued" ? t.toasts.sosQueued : t.toasts.sosSent);
    } finally {
      setBusyAction(null);
    }
  };

  const dispatchPager = async () => {
    const trimmed = pagerText.trim();
    if (!trimmed) return;
    setBusyAction("pager");
    try {
      await store.sendPager(store.selectedHubId, pagerFreq, trimmed);
      setPagerText("");
      notify(t.toasts.pagerSent);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSpeakSos = () => {
    if (listeningVoice) {
      voiceStopRef.current?.();
      setListeningVoice(false);
      return;
    }
    setListeningVoice(true);
    voiceStopRef.current = startVoiceRecognition(
      store.language,
      (transcript) => {
        setListeningVoice(false);
        setSosText(transcript);
        void dispatchSos(store.selectedHubId, "custom", `[Voice SOS] ${transcript}`);
      },
      (reason) => {
        setListeningVoice(false);
        notify(reason);
      }
    );
  };

  const handleIAmSafe = () => {
    store.addSafeEntry("YOU (Self Check-In)", "safe", "Banashankari 2nd Stage • Safe");
    notify("Marked I AM SAFE in local & mesh registry.");
  };

  const handleAutoCallNearest = (hub: RankedHub | undefined) => {
    const dial = hub?.phone ?? "112";
    const name = hub ? t.hubFullNames[hub.id] ?? hub.name : "Emergency Rescue";
    notify(`Initiating emergency call to ${name} (${dial})...`);
    try {
      window.open(`tel:${dial}`, "_self");
    } catch {
      // ignore on non-telephony browsers
    }
  };

  const handleChatAction = (
    action: NonNullable<ChatResponse["suggested_action"]>,
    hubId: string | null
  ) => {
    const target = hubId ?? store.selectedHubId;
    if (action === "route_hub") {
      setRightTab("map");
      store.selectHubAndRoute(target, true);
    } else if (action === "send_sos") {
      const cat =
        target === "hospital"
          ? "medical"
          : target === "fire"
          ? "fire"
          : target === "police"
          ? "police"
          : "rescue";
      void dispatchSos(target, cat, t.presets[cat].text);
    } else if (action === "deploy_drone") {
      void runScenario("drone_dtn_recovery");
    } else if (action === "send_pager") {
      store.selectHubAndRoute(target, false);
      pagerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mapMode: store.mapMode,
      resilienceScore: store.resilienceScore,
      compareScoreboard: store.compareScoreboard,
      rankedHubs: store.rankedHubs,
      messages: store.messages,
      safeRegistry: store.safeRegistry,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulsemesh-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Exported JSON emergency report.");
  };

  const liveExplainability = useMemo(() => {
    if (store.activeRoute) return store.activeRoute.explainability;
    return computeSimRoute(store.nodes, store.links, "you", store.selectedHubId, {
      routingMode: store.routingMode,
      priority: store.priority,
      weatherAttenuation: store.weatherAttenuation,
      floodZones: store.floodZones,
      payloadText: sosText || "SOS EMERGENCY",
      hasPhoto: store.hasPhotoAttachment,
    }).explainability;
  }, [
    store.activeRoute,
    store.nodes,
    store.links,
    store.selectedHubId,
    store.routingMode,
    store.priority,
    store.weatherAttenuation,
    store.floodZones,
    sosText,
    store.hasPhotoAttachment,
  ]);

  const dtnQueueCount = store.messages.filter((m) => m.status === "queued").length;
  const tourTarget = tourOpen ? t.tour.steps[tourStep]?.target : null;
  const modeLabel = t.modeLabels[store.mapMode] ?? t.modeLabels.normal;
  const selectedHubObj = store.rankedHubs.find((h) => h.id === store.selectedHubId);

  const renderHubIcon = (hubType: string) => {
    if (hubType === "hospital") return <Cross size={16} />;
    if (hubType === "police") return <Shield size={16} />;
    if (hubType === "fire") return <Flame size={16} />;
    return <LifeBuoy size={16} />;
  };

  return (
    <div className="app-shell">
      {/* Always-on automatic splash intro on every load (no Replay Intro button) */}
      <SplashIntro visible={showSplash} t={t} onDismiss={handleSplashDismiss} />

      {toast && (
        <div className="toast-banner" role="status">
          {toast}
        </div>
      )}

      <VideoSosModal
        open={videoModalOpen}
        targetHubName={t.hubFullNames[store.selectedHubId] ?? selectedHubObj?.name ?? "Emergency Hub"}
        onClose={() => setVideoModalOpen(false)}
        onQueueVideoSos={(clipSummary) => {
          store.setHasPhotoAttachment(true);
          void dispatchSos(store.selectedHubId, "custom", clipSummary);
        }}
      />

      <JudgeDemoBar
        open={store.judgeOpen}
        stepIndex={store.judgeStepIndex}
        onRunStep={(idx) => store.runJudgeStep(idx)}
        onClose={() => store.setJudgeOpen(false)}
      />

      {/* Top Navigation & Status Header */}
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-badge">
            <Radio size={20} />
          </div>
          <div>
            <div className="brand-name">PulseMesh / LIFELINE</div>
            <div className="brand-sub">{t.appTagline}</div>
          </div>
        </div>

        <div className="topbar-controls">
          <span className={`status-pill ${store.userGpsLive ? "live" : "offline-mesh"}`}>
            {store.userGpsLive ? <Signal size={13} /> : <WifiOff size={13} />}
            <span>{store.userGpsLive ? t.liveGpsPill : t.offlineMeshPill}</span>
          </span>

          <span className={`status-pill mode-${store.mapMode}`}>
            <Activity size={13} />
            <span>{modeLabel}</span>
          </span>

          {/* Role Switcher */}
          <div className="lang-switch" role="group" aria-label="Role Switcher">
            {(
              [
                ["civilian", "Civilian"],
                ["rescuer", "Rescuer"],
                ["command", "Command"],
              ] as Array<[UserRole, string]>
            ).map(([r, label]) => (
              <button
                key={r}
                type="button"
                className={`lang-btn ${store.role === r ? "active" : ""}`}
                onClick={() => store.setRole(r)}
              >
                {label}
              </button>
            ))}
          </div>

          <button type="button" className="btn" onClick={handleSyncGps} disabled={busyAction === "gps"}>
            <LocateFixed size={14} />
            <span>{t.syncGps}</span>
          </button>

          {/* 6-Language Switcher */}
          <div className="lang-switch" role="group" aria-label="Language">
            {(
              [
                ["en", "EN"],
                ["hi", "हिं"],
                ["kn", "ಕನ್ನಡ"],
                ["ta", "தமிழ்"],
                ["ml", "മലയാളം"],
                ["te", "తెలుగు"],
              ] as Array<[LanguageCode, string]>
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                className={`lang-btn ${store.language === code ? "active" : ""}`}
                onClick={() => store.setLanguage(code)}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn"
            style={{ borderColor: "rgba(245, 158, 11, 0.45)", color: "#fcd34d" }}
            onClick={() => {
              store.setJudgeOpen(true);
              void store.runJudgeStep(0);
            }}
          >
            <Award size={14} />
            <span>Judge Demo</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => {
              setTourStep(0);
              setTourOpen(true);
            }}
          >
            <BookOpen size={14} />
            <span>{t.tourGuide}</span>
          </button>
        </div>
      </header>

      {/* Top Action Strip: I NEED HELP (SOS), I AM SAFE, Speak SOS, Video SOS */}
      <div className="top-action-strip">
        <div className="sos-hero-group">
          <button
            type="button"
            className="btn btn-danger"
            style={{ padding: "9px 16px", fontSize: "0.86rem" }}
            disabled={busyAction !== null}
            onClick={() =>
              void dispatchSos(
                store.selectedHubId,
                store.selectedHubId === "hospital"
                  ? "medical"
                  : store.selectedHubId === "fire"
                  ? "fire"
                  : store.selectedHubId === "police"
                  ? "police"
                  : "rescue",
                `URGENT HELP NEEDED! Priority ${store.priority} alert from Banashankari GPS.`
              )
            }
          >
            <AlertTriangle size={16} />
            <span>I NEED HELP (SOS)</span>
          </button>

          <button
            type="button"
            className="btn"
            style={{
              background: "rgba(16, 185, 129, 0.2)",
              borderColor: "#10b981",
              color: "#34d399",
              padding: "9px 14px",
              fontWeight: 800,
            }}
            onClick={handleIAmSafe}
          >
            <ShieldCheck size={16} />
            <span>I AM SAFE</span>
          </button>

          <button
            type="button"
            className={`btn ${listeningVoice ? "btn-danger" : ""}`}
            style={{ padding: "9px 13px" }}
            onClick={handleSpeakSos}
          >
            <Mic size={15} />
            <span>{listeningVoice ? "Listening..." : "Speak SOS"}</span>
          </button>

          <button
            type="button"
            className="btn"
            style={{ padding: "9px 13px" }}
            onClick={() => setVideoModalOpen(true)}
          >
            <Video size={15} color="#38bdf8" />
            <span>Video SOS</span>
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn ${rightTab === "map" ? "btn-primary" : ""}`}
            onClick={() => setRightTab("map")}
          >
            <MapIcon size={14} />
            <span>Live Map &amp; Hubs</span>
          </button>
          <button
            type="button"
            className={`btn ${rightTab === "survival" ? "btn-primary" : ""}`}
            onClick={() => setRightTab("survival")}
          >
            <HeartPulse size={14} />
            <span>Survival Guide</span>
          </button>
          <button
            type="button"
            className={`btn ${rightTab === "utilities" ? "btn-primary" : ""}`}
            onClick={() => setRightTab("utilities")}
          >
            <Activity size={14} />
            <span>{store.role === "command" ? "Command Center" : store.role === "rescuer" ? "Rescuer Ops" : "Tools & Safe List"}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <main className="workspace">
        {/* Left Column: Nearby Rescue Services + Explainability + Scenarios + Quick SOS + Pager + Feed */}
        <aside className="rail">
          {/* Nearby Rescue Services (Priority & Nearest) */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  <Navigation size={15} color="#38bdf8" />
                  <span>Nearby Rescue Services</span>
                </h2>
                <p className="section-sub">{t.hubsSubtitle}</p>
              </div>
            </div>

            <div className="hub-list">
              {store.rankedHubs.map((hub) => {
                const isSelected = hub.id === store.selectedHubId;
                const localizedName = t.hubFullNames[hub.id] ?? hub.name;
                return (
                  <div
                    key={hub.id}
                    className={`hub-card ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      setRightTab("map");
                      store.selectHubAndRoute(hub.id, true);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setRightTab("map");
                        store.selectHubAndRoute(hub.id, true);
                      }
                    }}
                  >
                    <div className={`hub-icon-box hub-icon-${hub.hubType}`}>
                      {renderHubIcon(hub.hubType)}
                    </div>
                    <div className="hub-meta">
                      <div className="hub-name">{localizedName}</div>
                      <div className="hub-stats">
                        <span style={{ color: "#38bdf8", fontWeight: 700 }}>{getPriorityTag(hub.hubType)}</span>
                        <span>• {formatDist(hub.distanceM)}</span>
                        <span>
                          • {Math.round(hub.walkingEtaMin)} {t.walkMin}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`btn ${isSelected ? "btn-primary" : ""}`}
                      style={{ padding: "5px 9px", fontSize: "0.72rem", flexShrink: 0 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setRightTab("map");
                        store.selectHubAndRoute(hub.id, true);
                      }}
                    >
                      {t.directionsBtn}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* What Happened to Your Message? (Explainability Card) */}
          <ExplainabilityPanel explainability={liveExplainability} ackStatus={store.lastAckStatus} />

          {/* Scenario & Chaos Controls */}
          <section className={`section-card ${tourTarget === "scenarios" ? "tour-highlight" : ""}`}>
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  <AlertTriangle size={15} color="#f59e0b" />
                  <span>{t.scenariosTitle}</span>
                </h2>
                <p className="section-sub">{t.scenariosSubtitle}</p>
              </div>
            </div>
            <div className="scenario-grid">
              <button
                type="button"
                className={`scenario-btn ${!store.towersOnline && !store.blackoutActive ? "active-amber" : ""}`}
                disabled={busyAction !== null}
                onClick={() => void runScenario("cut_towers")}
              >
                <SignalZero size={14} />
                <span>{t.cutTowers}</span>
              </button>

              <button
                type="button"
                className={`scenario-btn ${store.blackoutActive ? "active-red" : ""}`}
                disabled={busyAction !== null}
                onClick={() => void runScenario("blackout_isolated")}
              >
                <ZapOff size={14} />
                <span>{t.blackout}</span>
              </button>

              <button
                type="button"
                className={`scenario-btn ${store.droneDeployed ? "active-orange" : ""}`}
                disabled={busyAction !== null}
                onClick={() => void runScenario("drone_dtn_recovery")}
              >
                <Plane size={14} />
                <span>{t.droneLink}</span>
              </button>

              <button
                type="button"
                className="scenario-btn"
                disabled={busyAction !== null}
                onClick={() => void runScenario("normal")}
              >
                <RotateCcw size={14} />
                <span>{t.reset}</span>
              </button>

              <button
                type="button"
                className="scenario-btn"
                onClick={() => {
                  store.triggerChaos();
                  notify("Chaos injected: random relay outages & storm attenuation.");
                }}
              >
                <Zap size={14} color="#f59e0b" />
                <span>Chaos</span>
              </button>

              <button
                type="button"
                className="scenario-btn"
                onClick={() => {
                  void store.healAll().then(() => notify("Network healed to baseline."));
                }}
              >
                <HeartPulse size={14} color="#10b981" />
                <span>Heal</span>
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: 6, marginTop: 9 }}>
              <select
                className="select"
                aria-label="Routing Mode"
                value={store.routingMode}
                onChange={(e) => store.setRoutingMode(e.target.value as RoutingMode)}
              >
                <option value="priority_multi">Priority-Aware Multi-Metric</option>
                <option value="dijkstra">Shortest Path (Dijkstra)</option>
                <option value="epidemic_flood">Epidemic / Flood (TTL)</option>
                <option value="dtn">Store-and-Forward (DTN)</option>
                <option value="battery_aware">Battery-Aware (&lt;15% Sleep)</option>
              </select>
              <select
                className="select"
                aria-label="SOS Priority"
                value={store.priority}
                onChange={(e) => store.setPriority(e.target.value as PriorityLevel)}
              >
                <option value="P0">P0 Life</option>
                <option value="P1">P1 Crit</option>
                <option value="P2">P2 High</option>
                <option value="P3">P3 Med</option>
                <option value="P4">P4 Low</option>
                <option value="P5">P5 Info</option>
              </select>
            </div>
          </section>

          {/* One-Tap Quick SOS */}
          <section className={`section-card ${tourTarget === "sos" ? "tour-highlight" : ""}`}>
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  <AlertTriangle size={15} color="#ef4444" />
                  <span>{t.sosTitle}</span>
                </h2>
                <p className="section-sub">{t.sosSubtitle}</p>
              </div>
              <button
                type="button"
                className="mini-chip"
                style={
                  store.hasPhotoAttachment
                    ? { borderColor: "#f59e0b", color: "#fbbf24" }
                    : undefined
                }
                onClick={() => store.setHasPhotoAttachment(!store.hasPhotoAttachment)}
              >
                <ImageIcon size={11} style={{ display: "inline", marginRight: 3 }} />
                {store.hasPhotoAttachment ? "Photo 240KB" : "+ Photo"}
              </button>
            </div>

            <div className="preset-grid">
              <button
                type="button"
                className="preset-btn"
                disabled={busyAction !== null}
                onClick={() => void dispatchSos("hospital", "medical", t.presets.medical.text)}
              >
                <Cross size={16} color="#f87171" />
                <span>{t.presets.medical.label}</span>
              </button>
              <button
                type="button"
                className="preset-btn"
                disabled={busyAction !== null}
                onClick={() => void dispatchSos("fire", "fire", t.presets.fire.text)}
              >
                <Flame size={16} color="#fb923c" />
                <span>{t.presets.fire.label}</span>
              </button>
              <button
                type="button"
                className="preset-btn"
                disabled={busyAction !== null}
                onClick={() => void dispatchSos("police", "police", t.presets.police.text)}
              >
                <Shield size={16} color="#38bdf8" />
                <span>{t.presets.police.label}</span>
              </button>
              <button
                type="button"
                className="preset-btn"
                disabled={busyAction !== null}
                onClick={() => void dispatchSos("helpline", "rescue", t.presets.rescue.text)}
              >
                <LifeBuoy size={16} color="#34d399" />
                <span>{t.presets.rescue.label}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void dispatchSos(store.selectedHubId, "custom", sosText);
              }}
              style={{ display: "flex", gap: 6 }}
            >
              <input
                className="input"
                value={sosText}
                onChange={(e) => setSosText(e.target.value)}
                placeholder={t.customSosPlaceholder}
              />
              <button type="submit" className="btn btn-danger" disabled={busyAction !== null || !sosText.trim()}>
                <Send size={14} />
                <span>{t.sendSosBtn}</span>
              </button>
            </form>
          </section>

          {/* 915 MHz LoRa Radio Pager */}
          <section
            ref={pagerSectionRef}
            className={`section-card ${tourTarget === "pager" ? "tour-highlight" : ""}`}
          >
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  <Radio size={15} color="#a855f7" />
                  <span>{t.pagerTitle}</span>
                </h2>
                <p className="section-sub">{t.pagerSubtitle}</p>
              </div>
              <span style={{ color: "#d8b4fe", fontWeight: 700, fontSize: "0.75rem" }}>
                {pagerFreq.toFixed(1)} MHz
              </span>
            </div>

            <input
              type="range"
              min={914.0}
              max={918.0}
              step={0.2}
              value={pagerFreq}
              onChange={(e) => setPagerFreq(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#a855f7", marginBottom: 8 }}
            />

            <div className="chip-row">
              {t.pagerPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="mini-chip"
                  onClick={() => setPagerText(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void dispatchPager();
              }}
              style={{ display: "flex", gap: 6 }}
            >
              <input
                className="input"
                value={pagerText}
                onChange={(e) => setPagerText(e.target.value)}
                placeholder={t.pagerPlaceholder}
              />
              <button type="submit" className="btn" disabled={busyAction !== null || !pagerText.trim()}>
                <Radio size={14} color="#a855f7" />
                <span>{t.sendPagerBtn}</span>
              </button>
            </form>
          </section>

          {/* Persisted Feed & DTN Queue */}
          <section className={`section-card ${tourTarget === "feed" ? "tour-highlight" : ""}`}>
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  <span>{t.feedTitle}</span>
                </h2>
                {dtnQueueCount > 0 && (
                  <p className="section-sub" style={{ color: "#fbbf24" }}>
                    {dtnQueueCount} • {t.dtnBadge}
                  </p>
                )}
              </div>
              {dtnQueueCount > 0 && (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "4px 9px", fontSize: "0.72rem" }}
                  onClick={() =>
                    void store.flushDtn().then((count) => {
                      notify(count > 0 ? `${count} ${t.toasts.flushedSuffix}` : t.toasts.sosQueued);
                    })
                  }
                >
                  {t.flushNow}
                </button>
              )}
            </div>

            <div className="feed-list">
              {store.messages.length === 0 && (
                <div style={{ color: "#94a3b8", fontSize: "0.77rem", padding: "6px 0" }}>
                  {t.feedEmpty}
                </div>
              )}
              {store.messages.map((m) => {
                const statusText =
                  t.statusPlain[m.status as keyof typeof t.statusPlain] ?? m.status;
                return (
                  <div key={m.id} className="feed-item">
                    <div className="feed-top">
                      <strong style={{ fontSize: "0.76rem" }}>
                        → {t.hubShortNames[m.target_hub_id] ?? m.target_hub_id}
                      </strong>
                      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                        <span className={`plain-status ${m.status}`}>{statusText}</span>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: "2px 6px", fontSize: "0.66rem" }}
                          title="One-tap SOS Rebroadcast"
                          onClick={() => void dispatchSos(m.target_hub_id, "rescue", m.body)}
                        >
                          <RefreshCw size={10} />
                        </button>
                      </div>
                    </div>
                    <div style={{ color: "#e2e8f0", marginBottom: 5 }}>{m.body}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: "0.69rem", color: "#94a3b8" }}>
                      <span>{m.bearer_used}</span>
                      {m.frequency_mhz && <span>• {m.frequency_mhz.toFixed(1)} MHz</span>}
                      <span>• {m.hop_count} hops</span>
                      <span>• {formatDist(m.route_distance_m)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>

        {/* Right Column: Real-World Grid + Sorting & Map Mode Bar + Ranked Hub Cards + Map / Survival / Role Tools */}
        <section className="right-column">
          {/* Real-World Nearby Hospitals, Police & Fire Stations Grid */}
          <div className="realworld-grid" aria-label="Real-World Nearby Emergency Facilities">
            {store.rankedHubs.map((hub) => {
              const isSelected = hub.id === store.selectedHubId;
              const localizedName = t.hubFullNames[hub.id] ?? hub.name;
              return (
                <div
                  key={hub.id}
                  className={`realworld-card ${isSelected ? "selected" : ""}`}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <span className="status-pill offline-mesh" style={{ padding: "2px 7px", fontSize: "0.64rem" }}>
                      Cached / Offline
                    </span>
                    <span style={{ fontSize: "0.69rem", color: "#38bdf8", fontWeight: 700 }}>
                      {hub.priorityLabel}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "0.8rem" }}>{localizedName}</div>
                  <div style={{ fontSize: "0.71rem", color: "#94a3b8" }}>
                    {formatDist(hub.distanceM)} • {Math.round(hub.walkingEtaMin)} {t.walkMin} • {hub.cardinal}
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: "4px 8px", fontSize: "0.7rem" }}
                      onClick={() =>
                        speakText(
                          `${localizedName}, ${formatDist(hub.distanceM)}, ${Math.round(hub.walkingEtaMin)} minutes walk ${hub.cardinal}`,
                          store.language
                        )
                      }
                    >
                      <Volume2 size={12} />
                      <span>Listen</span>
                    </button>
                    <button
                      type="button"
                      className={`btn ${isSelected ? "btn-primary" : ""}`}
                      style={{ padding: "4px 9px", fontSize: "0.7rem", flex: 1 }}
                      onClick={() => {
                        setRightTab("map");
                        store.selectHubAndRoute(hub.id, true);
                      }}
                    >
                      {t.directionsBtn}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sorting & Map Mode Bar */}
          <div className="sort-map-bar">
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.72rem", color: "#94a3b8", fontWeight: 600 }}>Sort:</span>
              <button
                type="button"
                className={`lang-btn ${store.sortMode === "priority_nearest" ? "active" : ""}`}
                onClick={() => store.setSortMode("priority_nearest")}
              >
                Priority + Nearest
              </button>
              <button
                type="button"
                className={`lang-btn ${store.sortMode === "nearest_first" ? "active" : ""}`}
                onClick={() => store.setSortMode("nearest_first")}
              >
                Nearest First
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.72rem", color: "#94a3b8", fontWeight: 600 }}>Map:</span>
              <button
                type="button"
                className={`lang-btn ${store.mapDisplayMode === "offline" ? "active" : ""}`}
                onClick={() => store.setMapDisplayMode("offline")}
              >
                Offline Vector Map
              </button>
              <button
                type="button"
                className={`lang-btn ${store.mapDisplayMode === "google" ? "active" : ""}`}
                onClick={() => {
                  if (!import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()) {
                    notify("No Google Maps key set — staying on Offline Vector Map.");
                    store.setMapDisplayMode("offline");
                    return;
                  }
                  store.setMapDisplayMode("google");
                }}
              >
                Google Maps (Online)
              </button>
            </div>
          </div>

          {/* Active Right Tab Content */}
          {rightTab === "map" && (
            <div style={{ flex: 1, minHeight: 430, display: "flex", flexDirection: "column", borderRadius: 16, overflow: "hidden", border: "1px solid rgba(148,163,184,0.16)" }}>
              <MeshMap
                language={store.language}
                nodes={store.nodes}
                links={store.links}
                hubs={store.rankedHubs}
                floodZones={store.floodZones}
                packets={store.packets}
                selectedHubId={store.selectedHubId}
                activeRoute={store.activeRoute}
                droneDeployed={store.droneDeployed}
                towersOnline={store.towersOnline}
                blackoutActive={store.blackoutActive}
                weatherAttenuation={store.weatherAttenuation}
                showFloodLayer={store.showFloodLayer}
                showPowerLayer={store.showPowerLayer}
                articulationNodes={store.articulationNodes}
                tourHighlight={tourTarget === "map"}
                mapDisplayMode={store.mapDisplayMode}
                t={t}
                onSelectHubAndRoute={(hubId) => store.selectHubAndRoute(hubId, true)}
                onClearRoute={store.clearRoute}
                onMoveNode={store.moveNode}
                onToggleNodeFailure={store.toggleNodeFailure}
                onDrainNodeBattery={store.drainNodeBattery}
                onToggleLayerFlag={(flag, v) => store.setLayerFlag(flag, v)}
                onMapDisplayModeChange={store.setMapDisplayMode}
              />
            </div>
          )}

          {rightTab === "survival" && <SurvivalGuide language={store.language} />}

          {rightTab === "utilities" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <UtilitiesAndCommand
                role={store.role}
                resilienceScore={store.resilienceScore}
                articulationNodes={store.articulationNodes}
                compareMode={store.compareMode}
                compareScoreboard={store.compareScoreboard}
                timelineHour={store.timelineHour}
                timelinePlaying={store.timelinePlaying}
                timelineSpeed={store.timelineSpeed}
                nodes={store.nodes}
                safeRegistry={store.safeRegistry}
                rescuerTasks={store.rescuerTasks}
                onToggleCompare={(v) => store.setLayerFlag("compareMode", v)}
                onTimelineHour={store.setTimelineHour}
                onTimelinePlaying={store.setTimelinePlaying}
                onTimelineSpeed={store.setTimelineSpeed}
                onAddSafeEntry={store.addSafeEntry}
                onAddRescuerTask={store.addRescuerTask}
                onCycleTaskStatus={store.cycleRescuerTaskStatus}
                onExportJson={handleExportJson}
              />
            </div>
          )}
        </section>
      </main>

      {/* Bottom LIFELINE AI Voice Assistant Bar */}
      <BottomAiBar
        language={store.language}
        selectedHubId={store.selectedHubId}
        hubs={store.rankedHubs}
        blackoutActive={store.blackoutActive}
        onAction={handleChatAction}
        onAutoCallNearest={handleAutoCallNearest}
      />

      <GuidedTour
        open={tourOpen}
        stepIndex={tourStep}
        t={t}
        onStepChange={setTourStep}
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
}

export default App;
