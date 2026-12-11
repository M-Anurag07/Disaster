import { useState } from "react";
import {
  Activity,
  BatteryLow,
  CheckSquare,
  Download,
  Pause,
  Play,
  Printer,
  Radio,
  ShieldCheck,
  UserCheck,
  Volume2,
} from "lucide-react";
import type {
  CompareScoreboard,
  PriorityLevel,
  RescuerTask,
  SafeRegistryEntry,
  SimNode,
  UserRole,
} from "../sim/types";
import { decodeMorse, encodeMorse, playMorseAudio } from "../utils/morse";

interface UtilitiesAndCommandProps {
  role: UserRole;
  resilienceScore: number;
  articulationNodes: string[];
  compareMode: boolean;
  compareScoreboard: CompareScoreboard;
  timelineHour: number;
  timelinePlaying: boolean;
  timelineSpeed: 1 | 2 | 4;
  nodes: SimNode[];
  safeRegistry: SafeRegistryEntry[];
  rescuerTasks: RescuerTask[];
  onToggleCompare: (v: boolean) => void;
  onTimelineHour: (h: number) => void;
  onTimelinePlaying: (p: boolean) => void;
  onTimelineSpeed: (s: 1 | 2 | 4) => void;
  onAddSafeEntry: (name: string, status: "safe" | "missing", note: string) => void;
  onAddRescuerTask: (title: string, hubId: string, prio: PriorityLevel, assignee: string) => void;
  onCycleTaskStatus: (id: string) => void;
  onExportJson: () => void;
}

export function UtilitiesAndCommand({
  role,
  resilienceScore,
  articulationNodes,
  compareMode,
  compareScoreboard,
  timelineHour,
  timelinePlaying,
  timelineSpeed,
  nodes,
  safeRegistry,
  rescuerTasks,
  onToggleCompare,
  onTimelineHour,
  onTimelinePlaying,
  onTimelineSpeed,
  onAddSafeEntry,
  onAddRescuerTask,
  onCycleTaskStatus,
  onExportJson,
}: UtilitiesAndCommandProps) {
  const [safeName, setSafeName] = useState("");
  const [safeStatus, setSafeStatus] = useState<"safe" | "missing">("safe");
  const [safeNote, setSafeNote] = useState("");

  const [morseInput, setMorseInput] = useState("SOS FIRE BSK");
  const [morseMode, setMorseMode] = useState<"encode" | "decode">("encode");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("Unit Alpha");

  const youNode = nodes.find((n) => n.id === "you");
  const lowBatteryNodes = nodes.filter((n) => n.batteryPct < 30);

  const morseOutput =
    morseMode === "encode" ? encodeMorse(morseInput) : decodeMorse(morseInput);

  return (
    <>
      {/* Compare Mode Scoreboard & Timeline (Command Center / Rescuer) */}
      {(role === "command" || role === "rescuer") && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">
                <Activity size={15} color="#10b981" />
                <span>{role === "command" ? "Command Center Telemetry" : "Rescuer Coordination"}</span>
              </h2>
              <p className="section-sub">
                Resilience Score:{" "}
                <b style={{ color: resilienceScore >= 70 ? "#34d399" : "#fbbf24" }}>
                  {resilienceScore}/100
                </b>
              </p>
            </div>
            <div style={{ display: "flex", gap: 5 }}>
              <button
                type="button"
                className="btn"
                style={{ padding: "4px 8px", fontSize: "0.71rem" }}
                onClick={onExportJson}
                title="Export JSON Snapshot"
              >
                <Download size={12} />
                <span>JSON</span>
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: "4px 8px", fontSize: "0.71rem" }}
                onClick={() => window.print()}
                title="Printable Report"
              >
                <Printer size={12} />
              </button>
            </div>
          </div>

          {role === "command" && (
            <>
              <div style={{ fontSize: "0.74rem", marginBottom: 8 }}>
                <b>Articulation / Repeater Advice:</b>{" "}
                {articulationNodes.length > 0 ? (
                  <span style={{ color: "#fbbf24" }}>
                    Critical SPOFs: {articulationNodes.join(", ")} — deploy backup LoRa repeater.
                  </span>
                ) : (
                  <span style={{ color: "#34d399" }}>No single-point-of-failure relays.</span>
                )}
              </div>

              <div className="field-row">
                <div className="field-label">
                  <span>Outage Timeline: T+{timelineHour}h / 72h</span>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button
                      type="button"
                      className="mini-chip"
                      onClick={() => onTimelinePlaying(!timelinePlaying)}
                    >
                      {timelinePlaying ? <Pause size={10} /> : <Play size={10} />}
                    </button>
                    {([1, 2, 4] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        className="mini-chip"
                        style={
                          timelineSpeed === sp
                            ? { borderColor: "#38bdf8", color: "#38bdf8" }
                            : undefined
                        }
                        onClick={() => onTimelineSpeed(sp)}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={72}
                  step={2}
                  value={timelineHour}
                  onChange={(e) => onTimelineHour(Number(e.target.value))}
                  style={{ width: "100%", accentColor: "#38bdf8" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 700 }}>Compare: Cell-Only vs Mesh</span>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => onToggleCompare(!compareMode)}
                >
                  {compareMode ? "Hide" : "Show"}
                </button>
              </div>
              {compareMode && (
                <div className="compare-grid">
                  <div className="compare-box">
                    <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>Cellular-Only</div>
                    <div style={{ fontWeight: 800, color: "#f87171" }}>
                      {compareScoreboard.cellularDeliveredPct}% ({compareScoreboard.cellularReachableHubs}/4)
                    </div>
                    <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>
                      {compareScoreboard.cellularAvgDelayMs} ms avg
                    </div>
                  </div>
                  <div className="compare-box">
                    <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>PulseMesh Resilient</div>
                    <div style={{ fontWeight: 800, color: "#34d399" }}>
                      {compareScoreboard.meshDeliveredPct}% ({compareScoreboard.meshReachableHubs}/4)
                    </div>
                    <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>
                      {compareScoreboard.meshAvgDelayMs} ms avg
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {role === "rescuer" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onAddRescuerTask(taskTitle, "hospital", "P1", taskAssignee);
                  setTaskTitle("");
                }}
                style={{ display: "flex", gap: 6 }}
              >
                <input
                  className="input"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="New rescue task..."
                />
                <input
                  className="input"
                  style={{ width: 95 }}
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  placeholder="Team"
                />
                <button type="submit" className="btn btn-primary" style={{ padding: "6px 10px" }}>
                  Add
                </button>
              </form>
              {rescuerTasks.map((tk) => (
                <button
                  key={tk.id}
                  type="button"
                  className="feed-item"
                  style={{ textAlign: "left", cursor: "pointer", color: "#f1f5f9" }}
                  onClick={() => onCycleTaskStatus(tk.id)}
                >
                  <div className="feed-top">
                    <span>
                      <CheckSquare size={12} style={{ display: "inline", marginRight: 4 }} />
                      <b>{tk.title}</b>
                    </span>
                    <span className="plain-status sent_mesh">{tk.status}</span>
                  </div>
                  <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>
                    {tk.priority} • {tk.assignee} • Tap to cycle status
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* People-First Utilities: Safe/Missing Registry, Morse Audio, Battery Advisor */}
      <section className="section-card">
        <div className="section-head">
          <h2 className="section-title">
            <ShieldCheck size={15} color="#34d399" />
            <span>I&apos;m Safe &amp; Missing Registry</span>
          </h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddSafeEntry(safeName, safeStatus, safeNote);
            setSafeName("");
            setSafeNote("");
          }}
          style={{ display: "grid", gap: 6, marginBottom: 8 }}
        >
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="input"
              value={safeName}
              onChange={(e) => setSafeName(e.target.value)}
              placeholder="Person name..."
            />
            <select
              className="select"
              style={{ width: 105 }}
              value={safeStatus}
              onChange={(e) => setSafeStatus(e.target.value as "safe" | "missing")}
            >
              <option value="safe">I&apos;m Safe</option>
              <option value="missing">Missing</option>
            </select>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="input"
              value={safeNote}
              onChange={(e) => setSafeNote(e.target.value)}
              placeholder="Location note..."
            />
            <button type="submit" className="btn btn-primary" disabled={!safeName.trim()}>
              <UserCheck size={13} />
              <span>Save</span>
            </button>
          </div>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 120, overflowY: "auto" }}>
          {safeRegistry.map((entry) => (
            <div key={entry.id} className="feed-item" style={{ padding: "6px 8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.74rem" }}>
                <b>{entry.personName}</b>
                <span className={`plain-status ${entry.status === "safe" ? "delivered" : "queued"}`}>
                  {entry.status === "safe" ? "Safe" : "Missing"}
                </span>
              </div>
              <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>{entry.locationNote}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Acoustic Morse Tone + Battery-Saver Advisor */}
      <section className="section-card">
        <div className="section-head">
          <h2 className="section-title">
            <Radio size={15} color="#f43f5e" />
            <span>Morse Audio &amp; Battery Advisor</span>
          </h2>
          <button
            type="button"
            className="mini-chip"
            onClick={() => setMorseMode((m) => (m === "encode" ? "decode" : "encode"))}
          >
            {morseMode === "encode" ? "Text → Morse" : "Morse → Text"}
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
          <input
            className="input"
            value={morseInput}
            onChange={(e) => setMorseInput(e.target.value)}
            placeholder={morseMode === "encode" ? "Text to encode..." : "... --- ..."}
          />
          <button
            type="button"
            className="btn"
            onClick={() => playMorseAudio(morseMode === "encode" ? morseOutput : morseInput)}
            title="Play Web Audio Morse Tone"
          >
            <Volume2 size={14} color="#f43f5e" />
          </button>
        </div>
        <div
          style={{
            fontFamily: "monospace",
            fontSize: "0.75rem",
            color: "#fda4af",
            background: "rgba(6,11,20,0.65)",
            padding: "6px 8px",
            borderRadius: 8,
            marginBottom: 8,
            wordBreak: "break-word",
          }}
        >
          {morseOutput || "—"}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.73rem", color: "#cbd5e1" }}>
          <BatteryLow size={15} color={lowBatteryNodes.length > 0 ? "#fbbf24" : "#34d399"} />
          <span>
            <b>Battery Advisor:</b> Handheld {youNode?.batteryPct ?? 86}%.{" "}
            {lowBatteryNodes.length > 0
              ? `${lowBatteryNodes.length} node(s) <30% — enable Battery-Aware (<15% sleep) mode.`
              : "Power healthy. Drop photos to extend LoRa battery life."}
          </span>
        </div>
      </section>
    </>
  );
}
