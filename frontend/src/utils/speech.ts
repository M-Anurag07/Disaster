import type { LanguageCode } from "../sim/types";

const BCP47_MAP: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  ta: "ta-IN",
  ml: "ml-IN",
  te: "te-IN",
};

export function isTtsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakText(text: string, lang: LanguageCode): boolean {
  if (!isTtsSupported() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = BCP47_MAP[lang] ?? "en-IN";
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function isVoiceInputSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  lang: LanguageCode,
  onTranscript: (text: string) => void,
  onUnsupportedOrError: (reason: string) => void
): () => void {
  if (!isVoiceInputSupported()) {
    onUnsupportedOrError("Voice input is not supported in this browser.");
    return () => {};
  }
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    onUnsupportedOrError("SpeechRecognition unavailable.");
    return () => {};
  }

  const rec = new Ctor();
  rec.lang = BCP47_MAP[lang] ?? "en-IN";
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  rec.onresult = (ev: SpeechRecognitionEventLike) => {
    const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
    if (transcript.trim()) {
      onTranscript(transcript.trim());
    }
  };
  rec.onerror = () => {
    onUnsupportedOrError("Microphone permission denied or voice capture failed.");
  };

  try {
    rec.start();
  } catch {
    onUnsupportedOrError("Could not start voice capture.");
  }

  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
