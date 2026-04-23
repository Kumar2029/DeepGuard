"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  UploadCloud, CheckCircle2, AlertCircle, Loader2, Check, 
  ShieldCheck, Activity, Eye, Mic, Brain, Fingerprint, Search,
  Terminal, Database, Zap
} from "lucide-react";

/* ══════════════════════════════════════════════
   CONSTANTS & MOCKS
   ══════════════════════════════════════════════ */
const INVESTIGATION_PIPELINE = [
  "Frame Extraction",
  "Facial Landmark Mapping",
  "Behavioral Analysis",
  "Cross-Modal Validation",
  "Temporal Anomaly Detection",
  "Forensic Report Generation",
];

const SYSTEM_STATUS = [
  { label: "AI Engine Ready", active: true },
  { label: "Video Processing Ready", active: true },
  { label: "Audio Analysis Ready", active: true },
  { label: "Forensic Pipeline Initialized", active: true },
];

const SYSTEM_CAPABILITIES = [
  "Detects facial inconsistencies",
  "Analyzes eye & mouth behavior",
  "Identifies temporal anomalies",
  "Evaluates lip-audio synchronization",
  "Generates forensic intelligence reports",
];

const RECENT_INVESTIGATIONS = [
  { id: "JOB-3924", status: "Suspicious", score: 43 },
  { id: "JOB-3923", status: "Likely Real", score: 28 },
  { id: "JOB-3922", status: "Manipulated", score: 78 },
];

/* ══════════════════════════════════════════════
   COMPONENTS
   ══════════════════════════════════════════════ */
function StatusBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-mono text-gray-400">
      <div className={`w-1.5 h-1.5 rounded-full ${active ? "bg-accent-green animate-pulse shadow-[0_0_8px_rgba(52,199,89,0.6)]" : "bg-gray-600"}`} />
      {label}
    </div>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-[#151D2E] border border-[#2C2C2E] rounded-2xl p-5 ${className}`}>
      <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#7A8899] mb-4">{title}</h3>
      {children}
    </div>
  );
}

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pipelineStep, setPipelineStep] = useState(-1);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setError(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setError(null);
    setPipelineStep(0);

    // Start pipeline animation
    const stepInterval = setInterval(() => {
      setPipelineStep((prev) => {
        if (prev >= INVESTIGATION_PIPELINE.length - 1) {
          clearInterval(stepInterval);
          return prev;
        }
        return prev + 1;
      });
    }, 1200);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("http://localhost:8000/detect", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Backend returned an error");

      const data = await res.json();
      
      clearInterval(stepInterval);
      setPipelineStep(INVESTIGATION_PIPELINE.length); // Mark all as done
      
      // Save to History (User Specific)
      const user = localStorage.getItem("deepguard_user") || "anonymous";
      const historyKey = `deepguard_history_${user}`;
      
      const historyItem = {
        id: data.job_id || "JOB-" + Math.floor(Math.random() * 100000),
        file_name: file.name,
        classification: data.classification?.label || "Unknown",
        score: data.final_analysis?.final_score || 0,
        timestamp: new Date().toISOString(),
        data: data
      };
      const existingHistory = JSON.parse(localStorage.getItem(historyKey) || "[]");
      const newHistory = [historyItem, ...existingHistory].slice(0, 10);
      localStorage.setItem(historyKey, JSON.stringify(newHistory));

      await new Promise((r) => setTimeout(r, 1000));
      sessionStorage.setItem("deepguard_result", JSON.stringify(data));
      router.push(`/result/${historyItem.id}`);
    } catch (err) {
      clearInterval(stepInterval);
      setError("Forensic analysis failed. Ensure the identification node is online.");
      setIsUploading(false);
      setPipelineStep(-1);
    }
  };

  return (
    <div className="max-w-6xl mx-auto pb-12 animate-in fade-in slide-in-from-bottom-4 duration-1000">
      
      {/* ── STEP 1: PAGE HEADER ── */}
      <div className="mb-10">
        <div className="flex items-center gap-2 mb-2">
          <Terminal className="w-4 h-4 text-accent-red" />
          <span className="text-[10px] font-mono text-accent-red font-bold tracking-widest uppercase">Protocol: Initial_Analysis_v4.2</span>
        </div>
        <h1 className="text-3xl font-bold text-white mb-1">Forensic Investigation Portal</h1>
        <p className="text-sm text-[#7A8899]">Upload suspicious media to initiate deep multi-layer forensic analysis</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* ── LEFT COLUMN ── */}
        <div className="lg:col-span-3 space-y-6">
          {/* STEP 2: INVESTIGATION PIPELINE */}
          <Panel title="Investigation Pipeline">
            <div className="space-y-4">
              {INVESTIGATION_PIPELINE.map((step, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                    isUploading && pipelineStep >= i ? "bg-accent-green/20 border-accent-green text-accent-green" : "border-[#2C2C2E] text-[#7A8899]"
                  }`}>
                    {isUploading && pipelineStep > i ? <Check className="w-3 h-3" /> : i + 1}
                  </div>
                  <span className={`text-[11px] font-medium ${isUploading && pipelineStep === i ? "text-white" : "text-[#7A8899]"}`}>{step}</span>
                </div>
              ))}
            </div>
          </Panel>

          {/* STEP 3: SYSTEM STATUS PANEL */}
          <Panel title="System Status">
            <div className="space-y-3">
              {SYSTEM_STATUS.map((status, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-[11px] text-[#7A8899]">{status.label}</span>
                  <CheckCircle2 className="w-3 h-3 text-accent-green" />
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* ── MIDDLE COLUMN (CENTER FOCUS) ── */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* STEP 4: UPLOAD BOX */}
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-accent-red/20 to-accent-blue/20 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            <div
              className={`relative w-full bg-[#151D2E] border-2 border-dashed border-[#2C2C2E] rounded-2xl p-12 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 hover:scale-[1.01] hover:border-accent-red/40 ${
                isUploading ? "pointer-events-none opacity-50" : ""
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              <input
                id="file-upload"
                type="file"
                className="hidden"
                accept="video/mp4,video/avi,video/mov,audio/wav,audio/mp3"
                onChange={handleFileChange}
              />

              {file ? (
                <div className="text-center animate-in zoom-in duration-300">
                  <div className="w-20 h-20 bg-accent-green/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent-green/30">
                    <CheckCircle2 className="w-10 h-10 text-accent-green" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">{file.name}</h3>
                  <p className="text-[#7A8899] text-xs font-mono">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB • READY_FOR_ANALYSIS
                  </p>
                </div>
              ) : (
                <div className="text-center">
                  <div className="w-20 h-20 bg-[#0E1420] rounded-full flex items-center justify-center mx-auto mb-6 border border-[#2C2C2E] group-hover:border-accent-red/30 transition-colors">
                    <UploadCloud className="w-10 h-10 text-[#7A8899] group-hover:text-accent-red transition-colors" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Drop Evidence Here</h3>
                  <div className="flex flex-col gap-1 text-[#7A8899] text-[11px] font-mono mb-8">
                    <span>VIDEO: MP4, MOV, AVI</span>
                    <span>AUDIO: WAV, MP3</span>
                    <span className="text-accent-red/60 mt-1">MAX SIZE: 50MB</span>
                  </div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">All files undergo multi-layer forensic analysis</p>
                </div>
              )}
            </div>
          </div>

          {/* STEP 5: BUTTON */}
          {file && !isUploading && (
            <button
              onClick={handleUpload}
              className="w-full bg-accent-red hover:bg-accent-red/90 text-white py-4 rounded-xl font-bold text-sm tracking-widest uppercase transition-all duration-300 shadow-[0_0_25px_rgba(255,45,85,0.2)] hover:shadow-[0_0_35px_rgba(255,45,85,0.3)] flex items-center justify-center gap-3"
            >
              <Zap className="w-4 h-4 fill-current" />
              Initiate Analysis Protocol
            </button>
          )}

          {/* STEP 7: RECENT INVESTIGATIONS */}
          <Panel title="Recent Investigations">
            <div className="space-y-3">
              {RECENT_INVESTIGATIONS.map((job, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-[#0E1420] rounded-xl border border-[#2C2C2E] hover:border-[#3C3C3E] transition-colors cursor-default">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      job.status === "Manipulated" ? "bg-accent-red" : 
                      job.status === "Suspicious" ? "bg-accent-yellow" : "bg-accent-green"
                    }`} />
                    <span className="text-[11px] font-mono text-white font-bold">{job.id}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-[10px] font-bold uppercase ${
                      job.status === "Manipulated" ? "text-accent-red" : 
                      job.status === "Suspicious" ? "text-accent-yellow" : "text-accent-green"
                    }`}>{job.status}</span>
                    <span className="text-[11px] font-mono text-[#7A8899]">{job.score}%</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {error && (
            <div className="bg-accent-red/10 border border-accent-red/30 text-accent-red p-4 rounded-xl flex items-center gap-3 animate-in shake duration-500">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="text-xs font-bold uppercase tracking-wider">{error}</p>
            </div>
          )}
        </div>

        {/* ── RIGHT COLUMN ── */}
        <div className="lg:col-span-3 space-y-6">
          {/* STEP 6: SYSTEM CAPABILITIES */}
          <Panel title="System Capabilities">
            <div className="space-y-4">
              {SYSTEM_CAPABILITIES.map((cap, i) => (
                <div key={i} className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-accent-red mt-0.5" />
                  <span className="text-[11px] text-[#7A8899] leading-relaxed">{cap}</span>
                </div>
              ))}
            </div>
          </Panel>

          {/* REAL-TIME DIAGNOSTIC */}
          <Panel title="Real-time Diagnostics">
            <div className="space-y-4">
              <div className="h-2 w-full bg-[#0E1420] rounded-full overflow-hidden">
                <div className="h-full bg-accent-red animate-pulse w-[45%]" />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#7A8899]">
                <span>GPU LOAD</span>
                <span>45.2%</span>
              </div>
              <div className="h-2 w-full bg-[#0E1420] rounded-full overflow-hidden">
                <div className="h-full bg-accent-blue animate-pulse w-[12%]" />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#7A8899]">
                <span>LATENCY</span>
                <span>12ms</span>
              </div>
            </div>
          </Panel>
        </div>

      </div>

      {/* ── OVERLAY LOADING (WHILE PROCESSING) ── */}
      {isUploading && (
        <div className="fixed inset-0 bg-[#0E1420]/90 backdrop-blur-md z-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#151D2E] border border-[#2C2C2E] rounded-3xl p-10 text-center shadow-2xl">
            <div className="relative w-24 h-24 mx-auto mb-8">
              <div className="absolute inset-0 border-4 border-accent-red/20 rounded-full" />
              <div 
                className="absolute inset-0 border-4 border-accent-red rounded-full border-t-transparent animate-spin" 
                style={{ animationDuration: '0.6s' }} 
              />
              <Loader2 className="absolute inset-0 m-auto w-10 h-10 text-accent-red animate-pulse" />
            </div>
            
            <h2 className="text-2xl font-bold text-white mb-2">Forensic Intelligence Processing</h2>
            <p className="text-sm text-[#7A8899] font-mono mb-8">ANALYZING: {file?.name}</p>

            <div className="space-y-3">
              {INVESTIGATION_PIPELINE.map((step, i) => {
                const done = i < pipelineStep;
                const active = i === pipelineStep;
                return (
                  <div 
                    key={i} 
                    className={`flex items-center gap-4 p-3 rounded-xl transition-all duration-500 ${
                      done ? "bg-accent-green/10 text-accent-green" : 
                      active ? "bg-[#2C2C2E] text-white scale-[1.02]" : "text-gray-600"
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-4 h-4" /> : 
                     active ? <Activity className="w-4 h-4 animate-pulse" /> : 
                     <div className="w-4 h-4 rounded-full border border-gray-800" />}
                    <span className="text-xs font-mono tracking-tight">{step}</span>
                    {active && <span className="ml-auto text-[10px] animate-pulse">RUNNING...</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
