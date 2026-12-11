import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import type { TranslationDict } from "../i18n";

interface SplashIntroProps {
  visible: boolean;
  t: TranslationDict;
  onDismiss: () => void;
}

export function SplashIntro({ visible, t, onDismiss }: SplashIntroProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!visible) {
      setExiting(false);
      return;
    }
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2100);
    const doneTimer = window.setTimeout(() => {
      onDismiss();
    }, 2550);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [visible, onDismiss]);

  if (!visible) return null;

  const handleClose = () => {
    setExiting(true);
    window.setTimeout(onDismiss, 250);
  };

  return (
    <div className={`splash-overlay ${exiting ? "exiting" : ""}`} role="dialog" aria-label="PulseMesh Intro">
      <div className="ripple-logo-wrap">
        <span className="ripple-ring" />
        <span className="ripple-ring r2" />
        <span className="ripple-ring r3" />
        <div className="ripple-core">
          <Radio size={38} strokeWidth={2.4} />
        </div>
      </div>
      <h1 className="splash-title">PulseMesh</h1>
      <p className="splash-sub">{t.splash.subtitle}</p>
      <div className="splash-actions">
        <button type="button" className="btn btn-primary" onClick={handleClose}>
          {t.splash.enter}
        </button>
        <button type="button" className="btn" onClick={handleClose}>
          {t.splash.skip}
        </button>
      </div>
    </div>
  );
}
