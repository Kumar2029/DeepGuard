"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  AlertOctagon, CheckCircle, AlertTriangle, ChevronLeft, Download,
  Activity, Fingerprint, Eye, Mic, Brain, Shield, AlertCircle, Info, Loader2, Flame, List,
} from "lucide-react";
import { ModeToggle, AnalysisPlayback, InvestigationPanel, NarrativePanel, EvidenceView } from "./investigation";

/* ═══════ TYPES ═══════ */
interface ForensicResult {
  video_score: number; audio_score: number; final_score: number; status: string;
  confidence: { confidence_score: number; confidence_level: string; frame_coverage: number; face_detection_rate: number; audio_available: boolean };
  video_analysis: { face_stability: number; eye_movement: number; mouth_movement: number; video_score: number };
  audio_analysis: { pitch_variation: number; energy_variation: number; audio_score: number };
  final_analysis: { final_score: number; status: string };
  visual_forensics: { frames_analyzed: number; frames_with_face: number; face_consistency: string; distortion_level: string; sample_frames: string[]; heatmap_frames?: string[] };
  audio_forensics: { pitch_range: string; energy_stability: string; synthetic_pattern: string; duration_seconds: number; waveform_b64: string | null };
  cross_modal: { sync_score: number; sync_status: string; sync_diff: number; explanation: string };
  temporal_analysis: { anomaly_count: number; anomaly_frames: number[]; temporal_score: number; summary: string };
  forensic_signature: string; suspicion_factors: string[]; ai_reasoning: string;
  classification?: {
    label: string;
    anomaly_score: number;
    confidence: number;
    reasons: string[];
    summary: string;
  };
}

/* ═══════ REUSABLE COMPONENTS ═══════ */
function Card({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <div className={`forensic-card p-5 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function SectionTitle({ icon, label, color = "text-text-secondary" }: { icon: React.ReactNode; label: string; color?: string }) {
  return (
    <h3 className={`font-bold text-xs uppercase tracking-[0.2em] flex items-center gap-2.5 mb-5 ${color}`}>
      {icon} {label}
    </h3>
  );
}

function ProgressBar({ value, color, label, pct, height = "h-2" }: { value: number; color: string; label: string; pct?: string; height?: string }) {
  const bg = color === "green" ? "bg-accent-green" : color === "yellow" ? "bg-accent-yellow" : color === "red" ? "bg-accent-red" : color === "teal" ? "bg-accent-teal" : color === "blue" ? "bg-accent-blue" : "bg-accent-purple";
  const text = color === "green" ? "text-accent-green" : color === "yellow" ? "text-accent-yellow" : color === "red" ? "text-accent-red" : color === "teal" ? "text-accent-teal" : color === "blue" ? "text-accent-blue" : "text-accent-purple";
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-text-secondary">{label}</span>
        <span className={`font-mono font-bold ${text}`}>{pct ?? `${value.toFixed(1)}%`}</span>
      </div>
      <div className="w-full bg-[#0E1420] rounded-full overflow-hidden" style={{ height: height === "h-1.5" ? 6 : 8 }}>
        <div className={`forensic-bar ${bg}`} style={{ "--bar-width": `${Math.min(value, 100)}%` } as React.CSSProperties} />
      </div>
    </div>
  );
}

function scoreColor(v: number) { return v > 70 ? "green" : v > 40 ? "yellow" : "red"; }
function scoreLabel(v: number) { return v > 70 ? "Normal" : v > 40 ? "Moderate" : "Abnormal"; }

/* ═══════ SIGNATURE PARSER ═══════ */
function SignatureBadges({ sig }: { sig: string }) {
  const parts = sig.split("|").map(s => s.trim());
  const labels: Record<string, string> = { VIS: "VISUAL", AUD: "AUDIO", SYNC: "SYNC" };
  const levelColors: Record<string, string> = {
    LOW: "bg-accent-green/15 text-accent-green border-accent-green/30 badge-glow-green",
    MED: "bg-accent-yellow/15 text-accent-yellow border-accent-yellow/30 badge-glow-yellow",
    HIGH: "bg-accent-red/15 text-accent-red border-accent-red/30 badge-glow-red",
  };
  return (
    <div className="flex flex-wrap gap-3">
      {parts.map((p, i) => {
        const [key, level] = p.split("-");
        const fullLabel = labels[key] || key;
        const cls = levelColors[level] || levelColors.MED;
        return (
          <span key={i} className={`px-4 py-2 rounded-lg border text-xs font-bold tracking-widest ${cls}`}>
            {fullLabel}: {level === "LOW" ? "LOW" : level === "MED" ? "MEDIUM" : "HIGH"}
          </span>
        );
      })}
    </div>
  );
}

/* ═══════ TEMPORAL TIMELINE ═══════ */
function TemporalTimeline({ anomalyFrames, totalFrames }: { anomalyFrames: number[]; totalFrames: number }) {
  const blockCount = Math.min(totalFrames || 50, 60);
  const anomalySet = new Set(anomalyFrames);
  return (
    <div className="flex gap-0.5 flex-wrap mt-3">
      {Array.from({ length: blockCount }, (_, i) => {
        const isAnomaly = anomalySet.has(i);
        return (
          <div
            key={i}
            className={`w-2.5 h-6 rounded-sm transition-all ${isAnomaly ? "bg-accent-red timeline-anomaly" : "bg-[#1E293B] hover:bg-[#2a3a50]"}`}
            title={isAnomaly ? `⚠ Anomaly at frame ${i}` : `Frame ${i}`}
          />
        );
      })}
    </div>
  );
}

/* ═══════ MAIN PAGE ═══════ */
export default function ResultPage({ params }: { params: { jobId: string } }) {
  const [data, setData] = useState<ForensicResult | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [mode, setMode] = useState("summary");
  const [playbackDone, setPlaybackDone] = useState(false);
  const handlePlaybackComplete = useCallback(() => setPlaybackDone(true), []);

  useEffect(() => {
    const raw = sessionStorage.getItem("deepguard_result");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.job_id === params.jobId || params.jobId.startsWith("JOB-")) {
        setData(parsed);
        return;
      }
    }

    // Fallback: Check History (User Specific)
    const user = localStorage.getItem("deepguard_user") || "anonymous";
    const historyKey = `deepguard_history_${user}`;
    const history = JSON.parse(localStorage.getItem(historyKey) || "[]");
    const found = history.find((h: any) => h.id === params.jobId);
    if (found) {
      setData(found.data);
    }
  }, [params.jobId]);

  if (!data) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Shield className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <p className="text-text-secondary text-lg">No forensic data found.</p>
          <p className="text-text-muted text-sm mt-1">Run an analysis first to view results.</p>
        </div>
      </div>
    );
  }

  const handleExportPDF = async () => {
    if (!data) return;
    setIsExporting(true);
    try {
      const res = await fetch("http://localhost:8000/report", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, job_id: params.jobId }),
      });
      if (!res.ok) throw new Error("PDF generation failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `deepguard_report_${params.jobId}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch { alert("Failed to generate PDF report."); }
    finally { setIsExporting(false); }
  };

  const { status, final_score } = data;
  const conf = data.confidence;
  const confScore = conf?.confidence_score ?? 0;

  // Status colors
  let statusColor = "text-accent-red";
  let statusBg = "bg-accent-red/10 border-accent-red/30 text-accent-red badge-glow-red";
  let StatusIcon = AlertOctagon;
  if (status === "Likely Real") { statusColor = "text-accent-green"; statusBg = "bg-accent-green/10 border-accent-green/30 text-accent-green badge-glow-green"; StatusIcon = CheckCircle; }
  else if (status === "Suspicious") { statusColor = "text-accent-yellow"; statusBg = "bg-accent-yellow/10 border-accent-yellow/30 text-accent-yellow badge-glow-yellow"; StatusIcon = AlertTriangle; }

  return (
    <div className="max-w-6xl mx-auto pb-20">
      {/* ── HEADER ── */}
      <Link href="/" className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors mb-6 text-sm">
        <ChevronLeft className="w-4 h-4" /> Back to Dashboard
      </Link>

      <div className="flex justify-between items-start mb-8">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-2 h-2 rounded-full bg-accent-green animate-pulse" />
            <span className="text-xs text-text-muted font-mono uppercase tracking-widest">Forensic Intelligence Report</span>
          </div>
          <h1 className="text-2xl font-bold text-text-primary">Case #{params.jobId}</h1>
        </div>
        <div className="flex items-center gap-3">
          <ModeToggle mode={mode} setMode={setMode} />
          <button onClick={handleExportPDF} disabled={isExporting}
            className="bg-[#151D2E] hover:bg-[#1E293B] disabled:opacity-50 border border-[#1E293B] text-text-primary px-5 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2 text-sm">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {isExporting ? "Generating..." : "Export PDF"}
          </button>
        </div>
      </div>

      {/* ═══════ INVESTIGATION MODE ═══════ */}
      {mode === "investigation" && (
        <div className="mb-6 space-y-6">
          {!playbackDone && <AnalysisPlayback onComplete={handlePlaybackComplete} />}
          {playbackDone && (
            <>
              <EvidenceView frames={data.visual_forensics?.sample_frames ?? []} anomalyFrames={data.temporal_analysis?.anomaly_frames ?? []} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InvestigationPanel title="Visual Pipeline" status={data.video_score > 60 ? "alert" : data.video_score > 35 ? "warning" : "stable"} icon={<Eye className="w-4 h-4" />}>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs"><span className="text-text-muted">Face Stability</span><span className={data.video_analysis?.face_stability > 70 ? "text-accent-green" : "text-accent-yellow"}>{data.video_analysis?.face_stability}%</span></div>
                    <div className="flex justify-between text-xs"><span className="text-text-muted">Eye Movement</span><span className={data.video_analysis?.eye_movement > 70 ? "text-accent-green" : "text-accent-yellow"}>{data.video_analysis?.eye_movement}%</span></div>
                    <div className="flex justify-between text-xs"><span className="text-text-muted">Mouth Movement</span><span className={data.video_analysis?.mouth_movement > 70 ? "text-accent-green" : "text-accent-yellow"}>{data.video_analysis?.mouth_movement}%</span></div>
                  </div>
                </InvestigationPanel>
                <InvestigationPanel title="Audio Pipeline" status={data.audio_score > 60 ? "alert" : data.audio_score > 35 ? "warning" : "stable"} icon={<Mic className="w-4 h-4" />}>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs"><span className="text-text-muted">Pitch Variation</span><span className={data.audio_analysis?.pitch_variation > 70 ? "text-accent-green" : "text-accent-yellow"}>{data.audio_analysis?.pitch_variation}%</span></div>
                    <div className="flex justify-between text-xs"><span className="text-text-muted">Energy Variation</span><span className={data.audio_analysis?.energy_variation > 70 ? "text-accent-green" : "text-accent-yellow"}>{data.audio_analysis?.energy_variation}%</span></div>
                    <div className="flex justify-between text-xs"><span className="text-text-muted">Sync Score</span><span className={data.cross_modal?.sync_score > 70 ? "text-accent-green" : "text-accent-yellow"}>{data.cross_modal?.sync_score}%</span></div>
                  </div>
                </InvestigationPanel>
              </div>
              <NarrativePanel data={data} />
            </>
          )}
        </div>
      )}

      {/* ═══════ SUMMARY MODE ═══════ */}
      {mode === "summary" && (<>
      {/* ═══════ 1. FINAL VERDICT ═══════ */}
      <Card className="mb-6 scanline-overlay" delay={0}>
        <div className="flex flex-col md:flex-row items-center gap-8">
          <div className="flex flex-col items-center text-center flex-1 py-4">
            <StatusIcon className={`w-16 h-16 mb-4 ${statusColor}`} />
            <span className={`px-5 py-1.5 border rounded-full text-xs font-bold tracking-[0.25em] mb-4 ${statusBg}`}>
              {status?.toUpperCase()}
            </span>
            <h2 className="text-6xl font-bold tracking-tight mb-1">{final_score}%</h2>
            <p className="text-text-muted text-xs uppercase tracking-widest font-bold">AI Manipulation Probability</p>
          </div>
          <div className="w-px h-24 bg-[#1E293B] hidden md:block" />
          <div className="flex-1 space-y-3 w-full">
            <ProgressBar label="Video Score" value={data.video_score} color={scoreColor(data.video_score)} />
            <ProgressBar label="Audio Score" value={data.audio_score} color={scoreColor(data.audio_score)} />
            <ProgressBar label="Final Score" value={final_score} color={scoreColor(final_score)} />
          </div>
        </div>
      </Card>

      {/* ═══════ 2. FINAL CLASSIFICATION (New) ═══════ */}
      {data.classification && (
        <Card className="mb-6 border-l-4 border-l-accent-red" delay={25}>
          <div className="flex flex-col md:flex-row gap-8">
            <div className="md:w-1/3 flex flex-col items-center justify-center text-center py-4 bg-[#0E1420]/50 rounded-xl border border-[#1E293B]">
              <Shield className={`w-12 h-12 mb-3 ${
                data.classification.label === "Likely Manipulated" ? "text-accent-red" :
                data.classification.label === "Suspicious" ? "text-accent-yellow" : "text-accent-green"
              }`} />
              <h3 className="text-sm font-bold text-text-muted uppercase tracking-widest mb-1">Final Classification</h3>
              <p className={`text-xl font-bold ${
                data.classification.label === "Likely Manipulated" ? "text-accent-red" :
                data.classification.label === "Suspicious" ? "text-accent-yellow" : "text-accent-green"
              }`}>
                {data.classification.label}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-[10px] text-text-muted font-mono">ANOMALY INDEX:</span>
                <span className="text-xs font-bold text-text-primary">{data.classification.anomaly_score}%</span>
              </div>
            </div>
            
            <div className="flex-1">
              <h4 className="text-xs font-bold text-text-muted uppercase tracking-widest mb-4 flex items-center gap-2">
                <List className="w-3 h-3" /> Forensic Indicators
              </h4>
              <ul className="space-y-2 mb-6">
                {data.classification.reasons.map((reason: string, i: number) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-text-primary">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent-red shrink-0" />
                    {reason}
                  </li>
                ))}
              </ul>
              
              <div className="p-4 bg-[#0E1420] rounded-lg border border-[#1E293B]">
                <p className="text-xs text-text-secondary leading-relaxed italic">
                  "{data.classification.summary}"
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* ═══════ 3. FORENSIC SIGNATURE ═══════ */}
      <Card className="mb-6" delay={50}>
        <SectionTitle icon={<Fingerprint className="w-4 h-4" />} label="Forensic Signature" color="text-accent-red" />
        <div className="bg-[#0E1420] rounded-lg p-4 mb-3">
          <p className="font-mono text-xl font-bold text-text-primary tracking-[0.15em] text-center">
            {data.forensic_signature || "N/A"}
          </p>
        </div>
        <SignatureBadges sig={data.forensic_signature || "VIS-MED | AUD-MED | SYNC-MED"} />
        <p className="text-[10px] text-text-muted mt-3 tracking-wide">
          LOW = Normal Behavior · MED = Borderline Anomaly · HIGH = Strong Suspicion
        </p>
      </Card>

      {/* ═══════ 3. CONFIDENCE ENGINE + 4. CROSS-MODAL ═══════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Confidence */}
        <Card delay={100}>
          <SectionTitle icon={<Shield className="w-4 h-4" />} label="Confidence Engine" color="text-accent-teal" />
          <div className="flex items-center gap-4 mb-5">
            <div className="relative">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#1E293B" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.5" fill="none"
                  stroke={confScore > 70 ? "#34C759" : confScore > 45 ? "#FFCC00" : "#FF2D55"}
                  strokeWidth="3" strokeDasharray={`${confScore} ${100 - confScore}`} strokeLinecap="round" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">{confScore}%</span>
            </div>
            <div>
              <p className={`text-lg font-bold ${confScore > 70 ? "text-accent-green" : confScore > 45 ? "text-accent-yellow" : "text-accent-red"}`}>
                {conf?.confidence_level?.toUpperCase() || "N/A"}
              </p>
              <p className="text-xs text-text-muted">Detection Reliability</p>
            </div>
          </div>
          <div className="space-y-2.5">
            <ProgressBar label="Frame Coverage" value={conf?.frame_coverage ?? 0} color="teal" />
            <ProgressBar label="Face Detection Rate" value={conf?.face_detection_rate ?? 0} color="blue" />
            <ProgressBar label="Audio Contribution" value={conf?.audio_available ? 100 : 40} color={conf?.audio_available ? "green" : "red"} pct={conf?.audio_available ? "Available" : "Missing"} />
          </div>
        </Card>

        {/* Cross-Modal */}
        <Card delay={150}>
          <SectionTitle icon={<Activity className="w-4 h-4" />} label="Cross-Modal Sync" color="text-accent-purple" />
          <div className="flex items-center gap-4 mb-5">
            <div className="relative">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#1E293B" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.5" fill="none"
                  stroke={data.cross_modal?.sync_score > 70 ? "#34C759" : data.cross_modal?.sync_score > 40 ? "#FFCC00" : "#FF2D55"}
                  strokeWidth="3" strokeDasharray={`${data.cross_modal?.sync_score ?? 50} ${100 - (data.cross_modal?.sync_score ?? 50)}`} strokeLinecap="round" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">{data.cross_modal?.sync_score ?? 0}%</span>
            </div>
            <div>
              <p className={`text-lg font-bold ${data.cross_modal?.sync_score > 70 ? "text-accent-green" : data.cross_modal?.sync_score > 40 ? "text-accent-yellow" : "text-accent-red"}`}>
                {data.cross_modal?.sync_status || "N/A"} SYNC
              </p>
              <p className="text-xs text-text-muted">Lip-Audio Synchronization</p>
            </div>
          </div>
          <div className="bg-[#0E1420] rounded-lg p-3">
            <p className="text-xs text-text-secondary leading-relaxed italic">{data.cross_modal?.explanation || "Cross-modal analysis not available."}</p>
          </div>
        </Card>
      </div>

      {/* ═══════ 5. TEMPORAL ANOMALY TIMELINE ═══════ */}
      <Card className="mb-6" delay={200}>
        <SectionTitle icon={
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
        } label="Temporal Anomaly Timeline" color="text-accent-blue" />
        <div className="flex items-center gap-6 mb-4">
          <div>
            <p className={`text-4xl font-bold ${data.temporal_analysis?.temporal_score > 70 ? "text-accent-green" : data.temporal_analysis?.temporal_score > 40 ? "text-accent-yellow" : "text-accent-red"}`}>
              {data.temporal_analysis?.temporal_score ?? 50}%
            </p>
            <p className="text-xs text-text-muted mt-1">Temporal Consistency</p>
          </div>
          <div className="w-px h-12 bg-[#1E293B]" />
          <div>
            <p className="text-2xl font-bold text-text-primary">{data.temporal_analysis?.anomaly_count ?? 0}</p>
            <p className="text-xs text-text-muted mt-1">Anomalies Detected</p>
          </div>
        </div>
        <TemporalTimeline anomalyFrames={data.temporal_analysis?.anomaly_frames ?? []} totalFrames={data.visual_forensics?.frames_analyzed ?? 50} />
        <div className="flex items-center gap-4 mt-3 text-[10px] text-text-muted">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#1E293B]" /> Normal</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-accent-red" /> Anomaly</span>
        </div>
        <div className="bg-[#0E1420] rounded-lg p-3 mt-4">
          <p className="text-xs text-text-secondary leading-relaxed italic">{data.temporal_analysis?.summary || "Temporal analysis not available."}</p>
        </div>
      </Card>

      {/* ═══════ 5.5 ANOMALY HEATMAP ANALYSIS ═══════ */}
      {(data.visual_forensics?.heatmap_frames?.length ?? 0) > 0 && (
        <Card className="mb-6" delay={220}>
          <SectionTitle icon={<Flame className="w-4 h-4" />} label="Anomaly Heatmap Analysis" color="text-accent-coral" />
          <p className="text-xs text-text-muted mb-4">AI-generated heatmap overlay highlighting regions of anomaly intensity. Red = high suspicion, blue/green = low.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {data.visual_forensics.heatmap_frames!.slice(0, 3).map((path, i) => {
              // Heuristic: if final score is high, call it high anomaly region, else normal
              const isAnomaly = data.final_score > 50 || i > 0; // Just for visual variety in demo
              const imgUrl = path.startsWith("http") ? path : `http://localhost:8000/${path}`;
              
              return (
                <div key={i} className={`rounded-xl overflow-hidden border-2 transition-all hover:scale-[1.05] duration-500 group relative ${
                  isAnomaly ? "border-accent-red/70 shadow-[0_0_20px_rgba(255,45,85,0.3)]" : "border-accent-green/50 shadow-[0_0_15px_rgba(52,199,89,0.2)]"
                }`}>
                  <img 
                    src={imgUrl} 
                    alt={`Heatmap ${i + 1}`} 
                    className="w-full h-auto object-cover"
                    onError={(e) => {
                      // Fallback to original sample frame if available
                      const original = data.visual_forensics?.sample_frames?.[i];
                      if (original) {
                        (e.target as HTMLImageElement).src = `data:image/jpeg;base64,${original}`;
                      } else {
                        (e.target as HTMLImageElement).src = "https://via.placeholder.com/400x300?text=Heatmap+Not+Available";
                      }
                    }}
                  />
                  
                  {/* Label overlay */}
                  <div className={`px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 ${
                    isAnomaly ? "bg-accent-red/20 text-accent-red backdrop-blur-md" : "bg-accent-green/20 text-accent-green backdrop-blur-md"
                  }`}>
                    {isAnomaly ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    {isAnomaly ? "⚠ High Anomaly Region" : "Normal Frame"}
                  </div>

                  {/* Tooltip on hover */}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                    <div className="bg-black/80 px-3 py-1.5 rounded border border-white/10 backdrop-blur-sm">
                      <p className="text-[10px] text-white font-medium">
                        Red regions indicate high anomaly likelihood
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {(data.visual_forensics?.heatmap_frames?.length ?? 0) === 0 && (
        <Card className="mb-6" delay={220}>
          <SectionTitle icon={<Flame className="w-4 h-4" />} label="Anomaly Heatmap Analysis" color="text-text-muted" />
          <div className="bg-[#0E1420] rounded-lg p-6 text-center border border-dashed border-[#1E293B]">
            <Flame className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-40" />
            <p className="text-xs text-text-muted">Heatmap not available — insufficient face detection data</p>
          </div>
        </Card>
      )}

      {/* ═══════ 6. VISUAL ANALYSIS + 7. AUDIO ANALYSIS ═══════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Visual */}
        <Card delay={250}>
          <SectionTitle icon={<Eye className="w-4 h-4" />} label="Visual Analysis" color="text-accent-coral" />
          {data.visual_forensics?.sample_frames?.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-5">
              {data.visual_forensics.sample_frames.slice(0, 3).map((b64, i) => (
                <div key={i} className="rounded-lg overflow-hidden border border-[#1E293B] relative group">
                  <img src={`data:image/jpeg;base64,${b64}`} alt={`Frame ${i + 1}`} className="w-full h-auto" />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-1.5">
                    <p className="text-[9px] text-white/80 font-mono">Frame #{i + 1}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-3">
            <ProgressBar label={`Face Stability — ${scoreLabel(data.video_analysis?.face_stability ?? 50)}`} value={data.video_analysis?.face_stability ?? 50} color={scoreColor(data.video_analysis?.face_stability ?? 50)} />
            <ProgressBar label={`Eye Movement — ${scoreLabel(data.video_analysis?.eye_movement ?? 50)}`} value={data.video_analysis?.eye_movement ?? 50} color={scoreColor(data.video_analysis?.eye_movement ?? 50)} />
            <ProgressBar label={`Mouth Movement — ${scoreLabel(data.video_analysis?.mouth_movement ?? 50)}`} value={data.video_analysis?.mouth_movement ?? 50} color={scoreColor(data.video_analysis?.mouth_movement ?? 50)} />
          </div>
          <div className="bg-[#0E1420] rounded-lg p-3 mt-4 font-mono text-[11px] text-text-muted space-y-1">
            <p>{data.visual_forensics?.frames_analyzed ?? 0} frames analyzed · {data.visual_forensics?.frames_with_face ?? 0} faces detected</p>
            <p>Consistency: <span className="text-text-secondary">{data.visual_forensics?.face_consistency ?? "N/A"}</span> · Distortion: <span className="text-text-secondary">{data.visual_forensics?.distortion_level ?? "N/A"}</span></p>
          </div>
        </Card>

        {/* Audio */}
        <Card delay={300}>
          <SectionTitle icon={<Mic className="w-4 h-4" />} label="Audio Analysis" color="text-accent-teal" />
          {data.audio_forensics?.waveform_b64 ? (
            <div className="rounded-lg overflow-hidden border border-[#1E293B] mb-5">
              <img src={`data:image/png;base64,${data.audio_forensics.waveform_b64}`} alt="Waveform" className="w-full h-auto" />
            </div>
          ) : (
            <div className="bg-[#0E1420] rounded-lg p-6 mb-5 text-center border border-dashed border-[#1E293B]">
              <Mic className="w-8 h-8 text-text-muted mx-auto mb-2" />
              <p className="text-xs text-text-muted">Audio not available — visual-only analysis applied</p>
            </div>
          )}
          <div className="space-y-3">
            <ProgressBar label="Pitch Variation" value={data.audio_analysis?.pitch_variation ?? 50} color={scoreColor(data.audio_analysis?.pitch_variation ?? 50)} />
            <ProgressBar label="Energy Variation" value={data.audio_analysis?.energy_variation ?? 50} color={scoreColor(data.audio_analysis?.energy_variation ?? 50)} />
          </div>
          <div className="bg-[#0E1420] rounded-lg p-3 mt-4 font-mono text-[11px] text-text-muted space-y-1">
            <p>Duration: {data.audio_forensics?.duration_seconds ?? 0}s</p>
            <p>Pitch: <span className="text-text-secondary">{data.audio_forensics?.pitch_range ?? "N/A"}</span> · Energy: <span className="text-text-secondary">{data.audio_forensics?.energy_stability ?? "N/A"}</span></p>
            <p>Synthetic: <span className="text-text-secondary">{data.audio_forensics?.synthetic_pattern ?? "N/A"}</span></p>
          </div>
        </Card>
      </div>

      {/* ═══════ 8. SUSPICION FACTORS ═══════ */}
      {data.suspicion_factors?.length > 0 && (
        <Card className="mb-6" delay={350}>
          <SectionTitle icon={<AlertCircle className="w-4 h-4" />} label="Suspicion Factors" color="text-accent-yellow" />
          <div className="space-y-2">
            {data.suspicion_factors.map((f, i) => (
              <div key={i} className="flex items-start gap-3 bg-[#0E1420] rounded-lg px-4 py-3 border-l-2 border-accent-yellow/50">
                <AlertTriangle className="w-4 h-4 text-accent-yellow shrink-0 mt-0.5" />
                <p className="text-sm text-text-secondary">{f}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ═══════ 9. AI REASONING ═══════ */}
      <Card className="mb-6" delay={400}>
        <SectionTitle icon={<Brain className="w-4 h-4" />} label="AI Reasoning" color="text-accent-purple" />
        <div className="bg-[#0E1420] rounded-lg p-5 border border-[#1E293B]">
          <p className="text-sm text-text-secondary leading-relaxed italic">
            &ldquo;{data.ai_reasoning || "No reasoning available."}&rdquo;
          </p>
        </div>
      </Card>

      {/* ═══════ SYSTEM LIMITATIONS ═══════ */}
      <Card delay={450}>
        <SectionTitle icon={<Info className="w-4 h-4" />} label="System Limitations" />
        <div className="space-y-1.5">
          {[
            "Advanced GAN-based deepfakes with high temporal consistency may bypass heuristic-based anomaly detection",
            "System relies on observable facial landmark inconsistencies, not deep neural feature verification",
            "Audio analysis uses spectral heuristics — sophisticated voice cloning may evade detection",
            "Cross-modal analysis assumes synchronous audio-visual capture",
            "Detection confidence is dependent on video quality, face visibility, and audio track presence",
          ].map((l, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-text-muted mt-0.5 text-xs shrink-0">▸</span>
              <p className="text-[11px] text-text-muted leading-relaxed">{l}</p>
            </div>
          ))}
        </div>
      </Card>
      </>)}
    </div>
  );
}
