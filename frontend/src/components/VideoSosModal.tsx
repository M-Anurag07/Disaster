import { useEffect, useRef, useState } from "react";
import { Camera, Send, Video, X } from "lucide-react";

interface VideoSosModalProps {
  open: boolean;
  targetHubName: string;
  onClose: () => void;
  onQueueVideoSos: (summaryText: string) => void;
}

export function VideoSosModal({
  open,
  targetHubName,
  onClose,
  onQueueVideoSos,
}: VideoSosModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [note, setNote] = useState("Visual SOS: trapped near flooded junction, need urgent rescue.");

  useEffect(() => {
    if (!open) {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      setCameraReady(false);
      return;
    }

    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera API unavailable — attaching simulated 240 KB video/keyframe metadata.");
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraReady(true);
        setCameraError(null);
      })
      .catch(() => {
        setCameraError("Camera permission denied or unavailable — using fallback clip metadata.");
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
  }, [open]);

  if (!open) return null;

  const handleQueue = () => {
    const clipMeta = `[Video/Snapshot SOS • ${cameraReady ? "LiveCam 6s keyframe" : "Fallback clip"} • 240 KB -> compressed for mesh/DTN] ${note.trim()}`;
    onQueueVideoSos(clipMeta);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-label="Video SOS Capture">
      <div className="modal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Video size={18} color="#38bdf8" />
            <strong style={{ fontSize: "0.95rem" }}>Video SOS → {targetHubName}</strong>
          </div>
          <button type="button" className="btn" style={{ padding: "4px 7px" }} onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div
          style={{
            background: "#040811",
            border: "1px solid rgba(148,163,184,0.2)",
            borderRadius: 12,
            height: 190,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            marginBottom: 10,
          }}
        >
          {cameraReady ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div style={{ textAlign: "center", padding: 14, color: "#94a3b8", fontSize: "0.78rem" }}>
              <Camera size={28} style={{ marginBottom: 6, opacity: 0.7 }} />
              <div>{cameraError ?? "Initializing camera preview..."}</div>
            </div>
          )}
        </div>

        <p style={{ fontSize: "0.72rem", color: "#fbbf24", margin: "0 0 8px" }}>
          Simulated relay note: Full video is stored in your phone DTN vault; on LoRa/Morse links, heavy media is dropped and compressed to a 42 B keyframe+GPS alert.
        </p>

        <input
          className="input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ marginBottom: 10 }}
          placeholder="Describe visual hazard..."
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleQueue}>
            <Send size={14} />
            <span>Queue / Send Video SOS</span>
          </button>
        </div>
      </div>
    </div>
  );
}
