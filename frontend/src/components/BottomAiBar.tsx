import { useState } from "react";
import { Bot, Mic, PhoneCall, Send, Volume2 } from "lucide-react";
import { api } from "../api";
import type { LanguageCode, RankedHub } from "../sim/types";
import type { ChatResponse } from "../types";
import { answerOfflineQuery } from "../utils/offlineChat";
import { speakText, startVoiceRecognition } from "../utils/speech";

interface BottomAiBarProps {
  language: LanguageCode;
  selectedHubId: string;
  hubs: RankedHub[];
  blackoutActive: boolean;
  onAction: (action: NonNullable<ChatResponse["suggested_action"]>, hubId: string | null) => void;
  onAutoCallNearest: (hub: RankedHub | undefined) => void;
}

const QUICK_PROMPTS = [
  "Nearest hospital?",
  "Nearest police & fire?",
  "Flood safety steps?",
  "First aid bleeding?",
  "Call nearest rescue",
];

export function BottomAiBar({
  language,
  selectedHubId,
  hubs,
  blackoutActive,
  onAction,
  onAutoCallNearest,
}: BottomAiBarProps) {
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState<ChatResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setQuery("");
    setBusy(true);
    try {
      let res: ChatResponse;
      if (language === "en" || language === "hi" || language === "kn") {
        try {
          res = await api.askChat({
            message: trimmed,
            language,
            selected_hub_id: selectedHubId,
          });
        } catch {
          res = answerOfflineQuery(trimmed, language, hubs, blackoutActive, selectedHubId);
        }
      } else {
        res = answerOfflineQuery(trimmed, language, hubs, blackoutActive, selectedHubId);
      }
      setReply(res);
    } finally {
      setBusy(false);
    }
  };

  const handleVoiceAsk = () => {
    if (listening) return;
    setListening(true);
    startVoiceRecognition(
      language,
      (transcript) => {
        setListening(false);
        void ask(transcript);
      },
      () => setListening(false)
    );
  };

  const nearest = hubs[0];

  return (
    <footer className="bottom-ai-bar" aria-label="LIFELINE AI Voice Assistant">
      <div className="bottom-ai-top">
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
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
              flexShrink: 0,
            }}
          >
            <Bot size={17} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: "0.82rem" }}>
              LIFELINE AI Voice Assistant{" "}
              <span style={{ color: "#34d399", fontWeight: 600, fontSize: "0.7rem" }}>
                • Offline Rulebook Ready
              </span>
            </div>
            {reply && (
              <div style={{ fontSize: "0.75rem", color: "#cbd5e1", marginTop: 2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span>{reply.reply}</span>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => speakText(reply.reply, language)}
                >
                  <Volume2 size={11} style={{ display: "inline", marginRight: 3 }} />
                  Listen
                </button>
                {reply.suggested_action && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: "2px 8px", fontSize: "0.69rem" }}
                    onClick={() => onAction(reply.suggested_action!, reply.recommended_hub_id)}
                  >
                    Apply Action
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-danger"
          style={{ padding: "6px 11px", fontSize: "0.75rem", flexShrink: 0 }}
          onClick={() => onAutoCallNearest(nearest)}
        >
          <PhoneCall size={13} />
          <span>Auto-Call Nearest ({nearest?.phone ?? "112"})</span>
        </button>
      </div>

      <div className="bottom-ai-controls">
        <div className="chip-row" style={{ marginBottom: 0 }}>
          {QUICK_PROMPTS.map((qp) => (
            <button key={qp} type="button" className="mini-chip" onClick={() => void ask(qp)}>
              {qp}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(query);
          }}
          style={{ display: "flex", gap: 6, flex: 1, minWidth: 220 }}
        >
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask LIFELINE AI in any of 6 languages..."
          />
          <button
            type="button"
            className={`btn ${listening ? "btn-danger" : ""}`}
            onClick={handleVoiceAsk}
            title="Voice Query"
          >
            <Mic size={14} />
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !query.trim()}>
            <Send size={14} />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </footer>
  );
}
