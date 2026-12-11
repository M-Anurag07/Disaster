import { Bot, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { TranslationDict } from "../i18n";

interface GuidedTourProps {
  open: boolean;
  stepIndex: number;
  t: TranslationDict;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}

export function GuidedTour({ open, stepIndex, t, onStepChange, onClose }: GuidedTourProps) {
  if (!open) return null;

  const steps = t.tour.steps;
  const safeIndex = Math.max(0, Math.min(stepIndex, steps.length - 1));
  const current = steps[safeIndex];
  const isLast = safeIndex === steps.length - 1;

  return (
    <div className="tour-card" role="dialog" aria-label={t.tour.mascotName}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 10,
              background: "linear-gradient(135deg, #0ea5e9, #10b981)",
              color: "#04101f",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Bot size={18} />
          </div>
          <div>
            <div style={{ fontSize: "0.78rem", fontWeight: 800, color: "#38bdf8" }}>
              {t.tour.mascotName}
            </div>
            <div style={{ fontSize: "0.7rem", color: "#94a3b8" }}>
              {t.tour.stepOf
                .replace("{current}", String(safeIndex + 1))
                .replace("{total}", String(steps.length))}
            </div>
          </div>
        </div>

        <button type="button" className="btn" style={{ padding: "4px 8px" }} onClick={onClose}>
          <X size={14} />
          <span>{t.tour.skip}</span>
        </button>
      </div>

      <h3 style={{ margin: "0 0 6px", fontSize: "0.95rem", fontWeight: 800 }}>{current.title}</h3>
      <p style={{ margin: "0 0 12px", fontSize: "0.81rem", color: "#cbd5e1", lineHeight: 1.45 }}>
        {current.body}
      </p>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", gap: 4 }}>
          {steps.map((s, idx) => (
            <span
              key={s.target}
              style={{
                width: idx === safeIndex ? 18 : 7,
                height: 7,
                borderRadius: 999,
                background: idx === safeIndex ? "#38bdf8" : "rgba(148,163,184,0.3)",
                transition: "width 0.2s ease",
              }}
            />
          ))}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn"
            disabled={safeIndex === 0}
            onClick={() => onStepChange(safeIndex - 1)}
          >
            <ChevronLeft size={14} />
            <span>{t.tour.prev}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => (isLast ? onClose() : onStepChange(safeIndex + 1))}
          >
            <span>{isLast ? t.tour.finish : t.tour.next}</span>
            {!isLast && <ChevronRight size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
