import { useEffect, useState } from "react";
import { Award, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { JUDGE_DEMO_SCRIPT } from "../sim/scenarios";

interface JudgeDemoBarProps {
  open: boolean;
  stepIndex: number;
  onRunStep: (idx: number) => Promise<void>;
  onClose: () => void;
}

export function JudgeDemoBar({ open, stepIndex, onRunStep, onClose }: JudgeDemoBarProps) {
  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    if (!open || !autoPlay) return;
    if (stepIndex >= JUDGE_DEMO_SCRIPT.length - 1) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void onRunStep(stepIndex + 1);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [open, autoPlay, stepIndex, onRunStep]);

  if (!open) return null;

  const current = JUDGE_DEMO_SCRIPT[stepIndex] ?? JUDGE_DEMO_SCRIPT[0];

  return (
    <div className="judge-bar" role="region" aria-label="Judge Demo Mode">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Award size={17} color="#fbbf24" />
          <strong style={{ fontSize: "0.84rem", color: "#fde68a" }}>
            Judge Demo ({current.step}/{JUDGE_DEMO_SCRIPT.length}): {current.title}
          </strong>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            className="btn"
            style={{ padding: "4px 8px", fontSize: "0.72rem" }}
            disabled={stepIndex === 0}
            onClick={() => void onRunStep(stepIndex - 1)}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: "4px 9px", fontSize: "0.72rem" }}
            onClick={() => setAutoPlay((p) => !p)}
          >
            {autoPlay ? <Pause size={13} /> : <Play size={13} />}
            <span>{autoPlay ? "Pause" : "Auto-Play"}</span>
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: "4px 8px", fontSize: "0.72rem" }}
            disabled={stepIndex >= JUDGE_DEMO_SCRIPT.length - 1}
            onClick={() => void onRunStep(stepIndex + 1)}
          >
            <ChevronRight size={13} />
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: "4px 7px" }}
            onClick={() => {
              setAutoPlay(false);
              onClose();
            }}
          >
            <X size={13} />
          </button>
        </div>
      </div>
      <div style={{ fontSize: "0.76rem", color: "#e2e8f0", marginTop: 6 }}>{current.caption}</div>
      <div style={{ fontSize: "0.72rem", color: "#38bdf8", marginTop: 2, fontWeight: 600 }}>
        {current.beforeAfter}
      </div>
    </div>
  );
}
