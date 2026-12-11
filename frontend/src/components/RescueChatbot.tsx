import { useEffect, useState } from "react";
import { Bot, MessageSquare, Send, Sparkles, Volume2, X } from "lucide-react";
import { api } from "../api";
import type { TranslationDict } from "../i18n";
import type { LanguageCode, RankedHub } from "../sim/types";
import type { ChatResponse } from "../types";
import { answerOfflineQuery } from "../utils/offlineChat";
import { speakText } from "../utils/speech";

interface ChatEntry {
  id: string;
  sender: "bot" | "user";
  text: string;
  mode?: string;
  recommendedHubId?: string | null;
  suggestedAction?: ChatResponse["suggested_action"];
}

interface RescueChatbotProps {
  language: LanguageCode;
  selectedHubId: string;
  hubs: RankedHub[];
  blackoutActive: boolean;
  t: TranslationDict;
  tourHighlight: boolean;
  onAction: (action: NonNullable<ChatResponse["suggested_action"]>, hubId: string | null) => void;
}

export function RescueChatbot({
  language,
  selectedHubId,
  hubs,
  blackoutActive,
  t,
  tourHighlight,
  onAction,
}: RescueChatbotProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    { id: "welcome", sender: "bot", text: t.chat.welcome, mode: "offline_rulebook" },
  ]);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === "welcome"
        ? [{ id: "welcome", sender: "bot", text: t.chat.welcome, mode: "offline_rulebook" }]
        : prev
    );
  }, [t.chat.welcome]);

  const submitQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setInput("");

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: trimmed },
    ]);
    setLoading(true);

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

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: res.reply,
          mode: res.mode,
          recommendedHubId: res.recommended_hub_id,
          suggestedAction: res.suggested_action,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className="chat-fab"
        style={tourHighlight ? { boxShadow: "0 0 0 4px rgba(56,189,248,0.5)" } : undefined}
        onClick={() => setOpen(true)}
      >
        <MessageSquare size={17} />
        <span>{t.chat.title}</span>
      </button>
    );
  }

  return (
    <div className="chat-panel" role="dialog" aria-label={t.chat.title}>
      <div className="chat-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Bot size={18} color="#38bdf8" />
          <div>
            <div style={{ fontWeight: 800, fontSize: "0.85rem" }}>{t.chat.title}</div>
            <div style={{ fontSize: "0.69rem", color: "#94a3b8" }}>{t.chat.subtitle}</div>
          </div>
        </div>
        <button type="button" className="btn" style={{ padding: "4px 7px" }} onClick={() => setOpen(false)}>
          <X size={14} />
        </button>
      </div>

      <div className="chat-messages">
        {messages.map((m) => (
          <div key={m.id} className={`chat-bubble ${m.sender}`}>
            <div>{m.text}</div>
            {m.sender === "bot" && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.65rem", color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <Sparkles size={10} />
                  {m.mode === "llm" ? t.chat.llmBadge : t.chat.offlineBadge}
                </span>
                <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: "2px 6px", fontSize: "0.68rem" }}
                    onClick={() => speakText(m.text, language)}
                    title={t.readAloudBtn}
                  >
                    <Volume2 size={12} />
                  </button>
                  {m.suggestedAction && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: "3px 8px", fontSize: "0.7rem" }}
                      onClick={() => onAction(m.suggestedAction!, m.recommendedHubId ?? null)}
                    >
                      {t.chat.actions[m.suggestedAction]}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ padding: "0 12px 6px" }}>
        <div className="chip-row" style={{ marginBottom: 0 }}>
          {t.chat.quickPrompts.map((q) => (
            <button key={q} type="button" className="mini-chip" onClick={() => void submitQuery(q)}>
              {q}
            </button>
          ))}
        </div>
      </div>

      <form
        className="chat-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuery(input);
        }}
      >
        <input
          className="input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.chat.placeholder}
        />
        <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
          <Send size={14} />
          <span>{t.chat.send}</span>
        </button>
      </form>
    </div>
  );
}
