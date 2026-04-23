"use client";

import { useState } from "react";
import Link from "next/link";
import { 
  UploadCloud, CheckCircle2, AlertCircle, Loader2, 
  ChevronLeft, ArrowLeftRight, Flame, Shield, 
  Eye, Mic, Activity, AlertTriangle, Fingerprint, Info, Brain
} from "lucide-react";

/* ═══════ TYPES ═══════ */
interface ForensicResult {
  job_id: string;
  video_score: number;
  audio_score: number;
  final_score: number;
  status: string;
  visual_forensics: {
    sample_frames: string[];
    heatmap_frames: string[];
    frames_analyzed: number;
    frames_with_face: number;
  };
  audio_forensics: {
    waveform_b64: string;
    synthetic_pattern: string;
  };
  forensic_signature: string;
  cross_modal: { sync_score: number; sync_status: string };
  temporal_analysis: { anomaly_count: number; temporal_score: number };
}

interface ComparisonData {
  video_A: ForensicResult;
  video_B: ForensicResult;
  comparison: {
    score_difference: number;
    key_insights: string[];
    dominant_anomalies: string;
  };
}

/* ═══════ HELPER COMPONENTS ═══════ */
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-surface border border-[#2C2C2E] rounded-2xl p-6 ${className}`}>
      {children}
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-[#2C2C2E] last:border-0">
      <span className="text-text-secondary text-xs">{label}</span>
      <span className={`font-mono font-bold text-xs ${color}`}>{value}</span>
    </div>
  );
}

export default function ComparePage() {
  const [file1, setFile1] = useState<File | null>(null);
  const [file2, setFile2] = useState<File | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [result, setResult] = useState<ComparisonData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async () => {
    if (!file1 || !file2) return;
    setIsComparing(true);
    setError(null);

    const formData = new FormData();
    formData.append("file1", file1);
    formData.append("file2", file2);

    try {
      const res = await fetch("http://localhost:8000/compare", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Comparison failed");

      const data = await res.json();
      setResult(data);
    } catch (err) {
      console.error(err);
      setError("Failed to run comparative analysis. Ensure backend is active.");
    } finally {
      setIsComparing(false);
    }
  };

  const reset = () => {
    setResult(null);
    setFile1(null);
    setFile2(null);
    setError(null);
  };

  return (
    <div className="max-w-6xl mx-auto pb-20">
      {/* ── HEADER ── */}
      <div className="flex justify-between items-center mb-10">
        <Link href="/" className="inline-flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors text-sm">
          <ChevronLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
        {result && (
          <button onClick={reset} className="text-xs text-accent-red font-bold uppercase tracking-widest hover:underline">
            New Comparison
          </button>
        )}
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <ArrowLeftRight className="w-8 h-8 text-accent-red" />
          Comparative Forensic Analysis
        </h1>
        <p className="text-text-secondary">
          Upload two media samples to identify regional behavioral discrepancies.
        </p>
      </div>

      {/* ═══════ UPLOAD STATE ═══════ */}
      {!result && !isComparing && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {[
            { file: file1, setFile: setFile1, label: "EVIDENCE_A" },
            { file: file2, setFile: setFile2, label: "EVIDENCE_B" }
          ].map((item, idx) => (
            <div 
              key={idx}
              className={`w-full bg-surface border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer transition-all ${
                item.file ? "border-accent-green/30 bg-accent-green/5" : "border-[#2C2C2E] hover:border-accent-red/40"
              }`}
              onClick={() => document.getElementById(`file-${idx}`)?.click()}
            >
              <input 
                id={`file-${idx}`} 
                type="file" 
                className="hidden" 
                onChange={(e) => item.setFile(e.target.files?.[0] || null)}
              />
              {item.file ? (
                <div className="text-center">
                  <CheckCircle2 className="w-12 h-12 text-accent-green mx-auto mb-3" />
                  <p className="font-mono text-xs text-text-muted mb-1">{item.label}</p>
                  <p className="font-bold text-sm truncate max-w-[200px]">{item.file.name}</p>
                </div>
              ) : (
                <div className="text-center">
                  <UploadCloud className="w-12 h-12 text-text-secondary mx-auto mb-3" />
                  <p className="font-mono text-xs text-text-muted mb-1">{item.label}</p>
                  <p className="text-sm font-medium">Select Evidence File</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {file1 && file2 && !result && !isComparing && (
        <div className="flex justify-center">
          <button 
            onClick={handleUpload}
            className="bg-accent-red hover:bg-accent-red/90 text-white px-10 py-4 rounded-xl font-bold transition-all shadow-[0_0_20px_rgba(255,45,85,0.3)] flex items-center gap-3"
          >
            RUN COMPARATIVE PROTOCOL
          </button>
        </div>
      )}

      {/* ═══════ LOADING STATE ═══════ */}
      {isComparing && (
        <div className="bg-surface rounded-2xl border border-[#2C2C2E] p-12 text-center">
          <Loader2 className="w-12 h-12 text-accent-red animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Synchronizing Analysis Pipelines</h2>
          <p className="text-text-secondary text-sm font-mono animate-pulse">
            Processing Evidence A & B in parallel...
          </p>
        </div>
      )}

      {error && (
        <div className="bg-accent-red/10 border border-accent-red/30 text-accent-red p-4 rounded-lg mt-6 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* ═══════ RESULT STATE ═══════ */}
      {result && (
        <div className="space-y-8 animate-in fade-in duration-700">
          
          {/* ── 1. COMPARATIVE INSIGHTS ── */}
          <Card className="border-l-4 border-accent-red bg-gradient-to-r from-accent-red/5 to-transparent">
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-accent-red mb-4 flex items-center gap-2">
              <Brain className="w-4 h-4" /> Comparative Insights
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 space-y-3">
                {result.comparison.key_insights.map((insight, i) => (
                  <div key={i} className="flex gap-3 items-start">
                    <span className="text-accent-red mt-1">•</span>
                    <p className="text-sm text-text-secondary leading-relaxed">{insight}</p>
                  </div>
                ))}
              </div>
              <div className="bg-[#0E1420] rounded-xl p-5 border border-[#1E293B] flex flex-col items-center justify-center text-center">
                <p className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Dominant Anomaly</p>
                <p className={`text-2xl font-bold ${result.comparison.dominant_anomalies === "Both" ? "text-accent-red" : "text-accent-yellow"}`}>
                  {result.comparison.dominant_anomalies}
                </p>
                <div className="mt-3 text-[40px] font-bold text-text-primary">
                  {Math.abs(result.comparison.score_difference)}%
                </div>
                <p className="text-[10px] text-text-muted font-mono">Score Variance</p>
              </div>
            </div>
          </Card>

          {/* ── 2. SIDE-BY-SIDE FORENSICS ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* VIDEO A */}
            <div className="space-y-6">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-accent-green" />
                <span className="text-[10px] font-mono font-bold text-text-muted uppercase tracking-[0.2em]">Evidence A — {result.video_A.job_id}</span>
              </div>
              
              <Card className={result.video_A.final_score > result.video_B.final_score ? "border-accent-red/20" : "border-accent-green/20"}>
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h2 className="text-4xl font-bold mb-1">{result.video_A.final_score}%</h2>
                    <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest">Manipulation Probability</p>
                  </div>
                  <div className={`px-3 py-1 rounded border text-[10px] font-bold ${
                    result.video_A.status === "Likely Real" ? "text-accent-green border-accent-green/30" : "text-accent-red border-accent-red/30"
                  }`}>
                    {result.video_A.status.toUpperCase()}
                  </div>
                </div>

                <div className="space-y-1 mb-6">
                  <MiniStat label="Video Metric" value={`${result.video_A.video_score}%`} color={result.video_A.video_score > 70 ? "text-accent-red" : "text-accent-green"} />
                  <MiniStat label="Audio Metric" value={`${result.video_A.audio_score}%`} color={result.video_A.audio_score > 70 ? "text-accent-red" : "text-accent-green"} />
                  <MiniStat label="Sync Score" value={`${result.video_A.cross_modal.sync_score}%`} color={result.video_A.cross_modal.sync_score < 40 ? "text-accent-red" : "text-accent-green"} />
                  <MiniStat label="Temporal Score" value={`${result.video_A.temporal_analysis.temporal_score}%`} color={result.video_A.temporal_analysis.temporal_score < 50 ? "text-accent-red" : "text-accent-green"} />
                </div>

                {/* Heatmap Thumbnail A */}
                {result.video_A.visual_forensics.heatmap_frames.length > 0 && (
                  <div className="relative rounded-xl overflow-hidden border border-[#2C2C2E]">
                    <img 
                      src={`http://localhost:8000/${result.video_A.visual_forensics.heatmap_frames[0]}`} 
                      alt="Heatmap A" 
                      className="w-full h-auto opacity-80" 
                    />
                    <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[9px] font-bold text-white/90 flex items-center gap-1">
                      <Flame className="w-3 h-3 text-accent-red" /> HEATMAP_A
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* VIDEO B */}
            <div className="space-y-6">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-accent-blue" />
                <span className="text-[10px] font-mono font-bold text-text-muted uppercase tracking-[0.2em]">Evidence B — {result.video_B.job_id}</span>
              </div>

              <Card className={result.video_B.final_score > result.video_A.final_score ? "border-accent-red/20" : "border-accent-green/20"}>
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h2 className="text-4xl font-bold mb-1">{result.video_B.final_score}%</h2>
                    <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest">Manipulation Probability</p>
                  </div>
                  <div className={`px-3 py-1 rounded border text-[10px] font-bold ${
                    result.video_B.status === "Likely Real" ? "text-accent-green border-accent-green/30" : "text-accent-red border-accent-red/30"
                  }`}>
                    {result.video_B.status.toUpperCase()}
                  </div>
                </div>

                <div className="space-y-1 mb-6">
                  <MiniStat label="Video Metric" value={`${result.video_B.video_score}%`} color={result.video_B.video_score > 70 ? "text-accent-red" : "text-accent-green"} />
                  <MiniStat label="Audio Metric" value={`${result.video_B.audio_score}%`} color={result.video_B.audio_score > 70 ? "text-accent-red" : "text-accent-green"} />
                  <MiniStat label="Sync Score" value={`${result.video_B.cross_modal.sync_score}%`} color={result.video_B.cross_modal.sync_score < 40 ? "text-accent-red" : "text-accent-green"} />
                  <MiniStat label="Temporal Score" value={`${result.video_B.temporal_analysis.temporal_score}%`} color={result.video_B.temporal_analysis.temporal_score < 50 ? "text-accent-red" : "text-accent-green"} />
                </div>

                {/* Heatmap Thumbnail B */}
                {result.video_B.visual_forensics.heatmap_frames.length > 0 && (
                  <div className="relative rounded-xl overflow-hidden border border-[#2C2C2E]">
                    <img 
                      src={`http://localhost:8000/${result.video_B.visual_forensics.heatmap_frames[0]}`} 
                      alt="Heatmap B" 
                      className="w-full h-auto opacity-80" 
                    />
                    <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded text-[9px] font-bold text-white/90 flex items-center gap-1">
                      <Flame className="w-3 h-3 text-accent-red" /> HEATMAP_B
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>

          {/* ── 3. VISUAL SIGNATURE COMPARISON ── */}
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-text-secondary mb-6 flex items-center gap-2">
              <Fingerprint className="w-4 h-4" /> Signature Comparison
            </h3>
            <div className="grid grid-cols-2 gap-8 text-center">
              <div>
                <p className="font-mono text-lg text-text-primary tracking-widest">{result.video_A.forensic_signature}</p>
                <p className="text-[10px] text-text-muted mt-2">SIG_A</p>
              </div>
              <div className="border-l border-[#2C2C2E]">
                <p className="font-mono text-lg text-text-primary tracking-widest">{result.video_B.forensic_signature}</p>
                <p className="text-[10px] text-text-muted mt-2">SIG_B</p>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
