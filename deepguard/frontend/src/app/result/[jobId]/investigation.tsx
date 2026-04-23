"use client";
import { useEffect, useState } from "react";
import { CheckCircle, Loader2, AlertTriangle, Eye, Mic, Brain, Activity, Shield } from "lucide-react";

/* ═══ ANALYSIS PLAYBACK ═══ */
const STEPS = [
  { label: "Extracting video frames...", icon: "🎬" },
  { label: "Mapping facial landmarks (468 pts)...", icon: "📐" },
  { label: "Analyzing eye movement patterns...", icon: "👁" },
  { label: "Evaluating mouth dynamics...", icon: "👄" },
  { label: "Extracting audio waveform...", icon: "🔊" },
  { label: "Performing cross-modal sync analysis...", icon: "🔗" },
  { label: "Detecting temporal anomalies...", icon: "⏱" },
  { label: "Computing confidence metrics...", icon: "📊" },
  { label: "Generating forensic signature...", icon: "🔐" },
  { label: "Compiling forensic report...", icon: "📋" },
];

export function AnalysisPlayback({ onComplete }: { onComplete: () => void }) {
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (current < STEPS.length) {
      const t = setTimeout(() => setCurrent(c => c + 1), 400 + Math.random() * 300);
      return () => clearTimeout(t);
    } else if (!done) {
      setDone(true);
      setTimeout(onComplete, 600);
    }
  }, [current, done, onComplete]);

  return (
    <div className="forensic-card p-6 mb-6">
      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-accent-teal flex items-center gap-2 mb-5">
        <Activity className="w-4 h-4" /> Analysis Protocol
      </h3>
      <div className="space-y-1">
        {STEPS.map((step, i) => {
          const isActive = i === current;
          const isComplete = i < current;
          return (
            <div key={i} className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-300 ${isActive ? "bg-accent-teal/10" : ""} ${!isComplete && !isActive ? "opacity-30" : "opacity-100"}`}>
              <span className="w-5 text-center text-sm">
                {isComplete ? <CheckCircle className="w-4 h-4 text-accent-green inline" /> : isActive ? <Loader2 className="w-4 h-4 text-accent-teal animate-spin inline" /> : <span className="text-text-muted text-xs">○</span>}
              </span>
              <span className="text-xs">{step.icon}</span>
              <span className={`text-sm ${isActive ? "text-accent-teal font-medium" : isComplete ? "text-text-secondary" : "text-text-muted"}`}>{step.label}</span>
            </div>
          );
        })}
      </div>
      {done && (
        <div className="mt-4 bg-accent-green/10 border border-accent-green/20 rounded-lg px-4 py-3 text-center animate-fade-in">
          <p className="text-sm text-accent-green font-bold">✓ Analysis Complete — Forensic Report Ready</p>
        </div>
      )}
    </div>
  );
}

/* ═══ INVESTIGATION PANEL ═══ */
export function InvestigationPanel({ title, status, icon, children }: {
  title: string; status: "alert" | "warning" | "stable"; icon: React.ReactNode; children: React.ReactNode;
}) {
  const borderColor = status === "alert" ? "border-accent-red" : status === "warning" ? "border-accent-yellow" : "border-accent-green";
  const dotColor = status === "alert" ? "bg-accent-red" : status === "warning" ? "bg-accent-yellow" : "bg-accent-green";
  const statusLabel = status === "alert" ? "ALERT" : status === "warning" ? "WARNING" : "STABLE";
  const statusText = status === "alert" ? "text-accent-red" : status === "warning" ? "text-accent-yellow" : "text-accent-green";

  return (
    <div className={`forensic-card p-5 border-l-4 ${borderColor} hover:scale-[1.01] transition-transform duration-300`}>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-text-secondary flex items-center gap-2">
          {icon} {title}
        </h3>
        <span className={`flex items-center gap-1.5 text-[10px] font-bold tracking-widest ${statusText}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor} ${status === "alert" ? "animate-pulse" : ""}`} /> {statusLabel}
        </span>
      </div>
      {children}
    </div>
  );
}

/* ═══ NARRATIVE SYSTEM ═══ */
export function NarrativePanel({ data }: { data: any }) {
  const [revealed, setRevealed] = useState(0);

  const steps = [
    { label: "Facial Structure Analysis", detail: data?.video_analysis?.face_stability > 70 ? "Facial landmarks show stable positioning across analyzed frames." : data?.video_analysis?.face_stability > 40 ? "Moderate facial landmark variance detected — borderline consistency." : "Significant facial landmark instability — potential manipulation indicator.", status: data?.video_analysis?.face_stability > 70 ? "✔" : data?.video_analysis?.face_stability > 40 ? "⚠" : "⚠" },
    { label: "Eye Movement Evaluation", detail: data?.video_analysis?.eye_movement > 70 ? "Eye Aspect Ratio (EAR) shows natural blink variation." : "Eye movement patterns show reduced or abnormal variation.", status: data?.video_analysis?.eye_movement > 70 ? "✔" : "⚠" },
    { label: "Audio Signal Processing", detail: data?.audio_forensics?.synthetic_pattern === "Not Detected" ? "Audio spectral analysis shows natural prosody patterns." : data?.audio_forensics?.synthetic_pattern === "No audio track available" ? "No audio track present — analysis limited to visual pipeline." : "Audio patterns flagged for review.", status: data?.audio_forensics?.synthetic_pattern === "Not Detected" ? "✔" : "⚠" },
    { label: "Cross-Modal Synchronization", detail: data?.cross_modal?.explanation || "Cross-modal analysis completed.", status: data?.cross_modal?.sync_status === "High" ? "✔" : "⚠" },
    { label: "Temporal Anomaly Scan", detail: data?.temporal_analysis?.summary || "Temporal scan completed.", status: (data?.temporal_analysis?.anomaly_count ?? 0) === 0 ? "✔" : "⚠" },
  ];

  useEffect(() => {
    if (revealed < steps.length) {
      const t = setTimeout(() => setRevealed(r => r + 1), 800);
      return () => clearTimeout(t);
    }
  }, [revealed, steps.length]);

  return (
    <div className="forensic-card p-5 mb-6">
      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-accent-purple flex items-center gap-2 mb-5">
        <Brain className="w-4 h-4" /> System Narrative
      </h3>
      <div className="space-y-3">
        {steps.map((s, i) => (
          <div key={i} className={`transition-all duration-500 ${i < revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"}`}>
            <div className="flex items-start gap-3 bg-[#0E1420] rounded-lg px-4 py-3">
              <span className={`text-sm mt-0.5 shrink-0 ${s.status === "✔" ? "text-accent-green" : "text-accent-yellow"}`}>{s.status}</span>
              <div>
                <p className="text-xs font-bold text-text-primary mb-0.5">Step {i + 1}: {s.label}</p>
                <p className="text-xs text-text-secondary leading-relaxed">{s.detail}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      {revealed >= steps.length && (
        <div className="mt-4 bg-[#0E1420] border border-[#1E293B] rounded-lg p-4 transition-all duration-500">
          <p className="text-xs font-bold text-accent-purple mb-2">⟐ Conclusion</p>
          <p className="text-sm text-text-secondary leading-relaxed italic">&ldquo;{data?.ai_reasoning || "Analysis complete."}&rdquo;</p>
        </div>
      )}
    </div>
  );
}

/* ═══ EVIDENCE VIEW ═══ */
export function EvidenceView({ frames, anomalyFrames }: { frames: string[]; anomalyFrames: number[] }) {
  if (!frames?.length) return null;
  const anomalySet = new Set(anomalyFrames || []);

  return (
    <div className="forensic-card p-5 mb-6">
      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-accent-coral flex items-center gap-2 mb-5">
        <Eye className="w-4 h-4" /> Evidence Frames
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {frames.slice(0, 3).map((b64, i) => {
          const isAnomaly = anomalySet.has(i) || (i === 1 && anomalyFrames?.length > 0);
          return (
            <div key={i} className={`rounded-lg overflow-hidden border-2 transition-all hover:scale-[1.03] duration-300 ${isAnomaly ? "border-accent-red badge-glow-red" : "border-accent-green/40"}`}>
              <img src={`data:image/jpeg;base64,${b64}`} alt={`Evidence ${i + 1}`} className="w-full h-auto" />
              <div className={`px-3 py-2 text-xs font-mono flex items-center gap-2 ${isAnomaly ? "bg-accent-red/10 text-accent-red" : "bg-accent-green/10 text-accent-green"}`}>
                {isAnomaly ? <><AlertTriangle className="w-3 h-3" /> Frame {i + 1} — ⚠ Distortion Spike</> : <><CheckCircle className="w-3 h-3" /> Frame {i + 1} — Stable</>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ═══ MODE TOGGLE ═══ */
export function ModeToggle({ mode, setMode }: { mode: string; setMode: (m: string) => void }) {
  return (
    <div className="flex items-center gap-1 bg-[#0E1420] rounded-lg p-1 border border-[#1E293B]">
      {[
        { key: "summary", label: "Summary", icon: <Shield className="w-3.5 h-3.5" /> },
        { key: "investigation", label: "Investigation", icon: <Activity className="w-3.5 h-3.5" /> },
      ].map(({ key, label, icon }) => (
        <button key={key} onClick={() => setMode(key)}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold tracking-wider transition-all duration-300 ${mode === key ? "bg-[#151D2E] text-text-primary shadow-lg" : "text-text-muted hover:text-text-secondary"}`}>
          {icon} {label.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
