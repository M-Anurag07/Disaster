import { useEffect, useState } from "react";
import { CheckCircle2, Info, Play, ShieldAlert } from "lucide-react";
import { CHANNEL_LADDER } from "../sim/ladder";
import type { ExplainabilityRecord } from "../sim/types";

interface ExplainabilityPanelProps {
  explainability: ExplainabilityRecord;
  ackStatus: "ACKNOWLEDGED" | "QUEUED_DTN" | "BROADCAST_RF";
}

export function ExplainabilityPanel({ explainability, ackStatus }: ExplainabilityPanelProps) {
  const [replayIdx, setReplayIdx] = useState<number | null>(null);

  useEffect(() => {
    if (replayIdx === null) return;
    if (replayIdx >= explainability.decisionSteps.length - 1) {
      const doneTimer = window.setTimeout(() => setReplayIdx(null), 1600);
      return () => window.clearTimeout(doneTimer);
    }
    const nextTimer = window.setTimeout(() => setReplayIdx((i) => (i ?? 0) + 1), 1100);
    return () => window.clearTimeout(nextTimer);
  }, [replayIdx, explainability.decisionSteps.length]);

  const ackColor =
    ackStatus === "ACKNOWLEDGED"
      ? "#34d399"
      : ackStatus === "BROADCAST_RF"
      ? "#d8b4fe"
      : "#fbbf24";

  return (
    <section className="section-card">
      <div className="section-head">
        <div>
          <h2 className="section-title">
            <Info size={15} color="#38bdf8" />
            <span>What Happened to Your Message?</span>
          </h2>
          <p className="section-sub">
            <span style={{ color: ackColor, fontWeight: 800, marginRight: 6 }}>{ackStatus}</span>
            • {explainability.priority} • {Math.round(explainability.deliveryProbability * 100)}% prob.
          </p>
        </div>
        <button
          type="button"
          className="btn"
          style={{ padding: "4px 8px", fontSize: "0.71rem" }}
          onClick={() => setReplayIdx(0)}
        >
          <Play size={12} />
          <span>Replay</span>
        </button>
      </div>

      {/* 9-Rung Fallback Ladder Strip */}
      <div className="ladder-strip" aria-label="Channel Fallback Ladder">
        {CHANNEL_LADDER.map((rung) => {
          const isChosen = explainability.chosenChannel === rung.id;
          const isRejected = explainability.rejectedAlternatives.some((r) => r.channel === rung.id);
          return (
            <span
              key={rung.id}
              className={`ladder-rung ${isChosen ? "chosen" : isRejected ? "rejected" : ""}`}
              title={`${rung.label} (${rung.rangeLabel})`}
            >
              {rung.label.split(" ")[0]}
            </span>
          );
        })}
      </div>

      <div style={{ fontSize: "0.74rem", color: "#cbd5e1", marginTop: 8, display: "grid", gap: 4 }}>
        <div>
          <b>Hops:</b> {explainability.hops.join(" → ")} ({explainability.expectedDelayMs} ms)
        </div>
        <div>
          <b>Adaptation:</b>{" "}
          <span style={{ color: explainability.adaptation.photoDropped ? "#fbbf24" : "#34d399" }}>
            {explainability.adaptation.summary}
          </span>
        </div>
        {explainability.whatFailed.length > 0 && (
          <div style={{ color: "#fca5a5" }}>
            <b>Bypassed:</b> {explainability.whatFailed.join(" • ")}
          </div>
        )}
        <div style={{ color: "#94a3b8" }}>
          <b>Contingency:</b> {explainability.contingency}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 8 }}>
        {explainability.decisionSteps.map((st, idx) => {
          const active = replayIdx === idx;
          return (
            <div
              key={st.step}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 6,
                padding: "5px 7px",
                borderRadius: 8,
                fontSize: "0.72rem",
                background: active ? "rgba(56, 189, 248, 0.18)" : "rgba(6, 11, 20, 0.45)",
                border: active ? "1px solid #38bdf8" : "1px solid transparent",
              }}
            >
              {st.status === "ok" ? (
                <CheckCircle2 size={13} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
              ) : (
                <ShieldAlert size={13} color="#fbbf24" style={{ marginTop: 2, flexShrink: 0 }} />
              )}
              <div>
                <b>{st.title}:</b> {st.detail}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
