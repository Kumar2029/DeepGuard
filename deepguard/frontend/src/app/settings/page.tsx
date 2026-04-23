"use client";

import { useState, useEffect } from "react";
import { 
  Settings, Shield, Zap, Sliders, FileText, 
  ToggleLeft, Check, RotateCcw, Cpu, Info, 
  Activity, AlertCircle, Save, Fingerprint, Brain
} from "lucide-react";

/* ══════════════════════════════════════════════
   TYPES & DEFAULTS
   ══════════════════════════════════════════════ */
const DEFAULT_SETTINGS = {
  analysisMode: "standard",
  sensitivity: "medium",
  reportLevel: "detailed",
  heatmap: true,
  temporal: true,
  crossModal: true
};

/* ══════════════════════════════════════════════
   COMPONENTS
   ══════════════════════════════════════════════ */
function SectionCard({ title, icon, children, description }: { title: string; icon: React.ReactNode; children: React.ReactNode; description?: string }) {
  return (
    <div className="bg-card border border-[#2C2C2E] rounded-2xl p-6 transition-all duration-300 hover:scale-[1.01] mb-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="text-accent-red">{icon}</div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-white">{title}</h3>
      </div>
      {description && <p className="text-xs text-text-secondary mb-6">{description}</p>}
      {children}
    </div>
  );
}

function ToggleButton({ label, active, onClick, color = "bg-accent-red" }: { label: string; active: boolean; onClick: () => void; color?: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest transition-all duration-300 border ${
        active 
          ? `${color} border-transparent text-white shadow-[0_0_15px_rgba(255,45,85,0.2)]` 
          : "bg-transparent border-[#2C2C2E] text-text-secondary hover:border-[#3C3C3E]"
      }`}
    >
      {label}
    </button>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showToast, setShowToast] = useState(false);

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("deepguard_settings");
    if (saved) {
      try {
        setSettings(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse settings", e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save to localStorage
  const updateSetting = (key: keyof typeof DEFAULT_SETTINGS, value: any) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    localStorage.setItem("deepguard_settings", JSON.stringify(newSettings));
    
    // Show toast
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.setItem("deepguard_settings", JSON.stringify(DEFAULT_SETTINGS));
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  if (!isLoaded) return null;

  return (
    <div className="max-w-4xl mx-auto pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* ── HEADER ── */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-2">
          <Settings className="w-8 h-8 text-accent-red" />
          <h1 className="text-3xl font-bold text-white tracking-tight">Forensic System Settings</h1>
        </div>
        <p className="text-text-secondary">Configure analysis parameters and biometric detection behavior.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
        
        {/* ── COLUMN 1: CORE CONFIG ── */}
        <div>
          {/* STEP 3: ANALYSIS CONFIGURATION */}
          <SectionCard 
            title="Analysis Configuration" 
            icon={<Zap className="w-4 h-4" />}
            description="Deep Scan increases frame sampling density and detection strictness for high-stakes forensics."
          >
            <div className="flex gap-3">
              <ToggleButton 
                label="Standard" 
                active={settings.analysisMode === "standard"} 
                onClick={() => updateSetting("analysisMode", "standard")} 
              />
              <ToggleButton 
                label="Deep Scan" 
                active={settings.analysisMode === "deep"} 
                onClick={() => updateSetting("analysisMode", "deep")} 
              />
            </div>
          </SectionCard>

          {/* STEP 4: DETECTION SENSITIVITY */}
          <SectionCard 
            title="Detection Sensitivity" 
            icon={<Sliders className="w-4 h-4" />}
            description="High sensitivity identifies subtle anomalies but may increase false positives."
          >
            <div className="flex gap-2">
              {["Low", "Medium", "High"].map((level) => (
                <ToggleButton 
                  key={level}
                  label={level} 
                  active={settings.sensitivity === level.toLowerCase()} 
                  onClick={() => updateSetting("sensitivity", level.toLowerCase())} 
                />
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 text-[10px] font-mono text-text-muted">
              <Info className="w-3 h-3" />
              {settings.sensitivity === "low" ? "Recommended for quick verification." : 
               settings.sensitivity === "high" ? "Strict biometric enforcement active." : "Balanced forensic profiling active."}
            </div>
          </SectionCard>

          {/* STEP 5: REPORT DETAIL LEVEL */}
          <SectionCard 
            title="Report Detail Level" 
            icon={<FileText className="w-4 h-4" />}
            description="Control the depth of intelligence provided in the final forensic report."
          >
            <div className="space-y-3">
              {[
                { id: "summary", label: "Summary", desc: "Basic detection status and scores." },
                { id: "detailed", label: "Detailed", desc: "Full behavioral breakdown and logic." },
                { id: "expert", label: "Expert", desc: "Raw metrics, debug insights, and data points." }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => updateSetting("reportLevel", item.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all duration-300 ${
                    settings.reportLevel === item.id 
                      ? "bg-accent-red/10 border-accent-red/40" 
                      : "bg-[#0E1420] border-[#2C2C2E] hover:border-[#3C3C3E]"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold text-white uppercase tracking-wider">{item.label}</span>
                    {settings.reportLevel === item.id && <Check className="w-3 h-3 text-accent-red" />}
                  </div>
                  <p className="text-[10px] text-text-secondary">{item.desc}</p>
                </button>
              ))}
            </div>
          </SectionCard>
        </div>

        {/* ── COLUMN 2: FEATURES & SYSTEM ── */}
        <div>
          {/* STEP 6: FEATURE TOGGLES */}
          <SectionCard 
            title="Feature Controls" 
            icon={<Shield className="w-4 h-4" />}
            description="Manage active forensic diagnostic layers. Disabling features may reduce overall confidence."
          >
            <div className="space-y-4">
              {[
                { id: "heatmap", label: "Enable Heatmap Overlay", key: "heatmap" },
                { id: "temporal", label: "Enable Temporal Analysis", key: "temporal" },
                { id: "crossModal", label: "Enable Cross-Modal Sync", key: "crossModal" }
              ].map((feature) => (
                <div key={feature.id} className="flex items-center justify-between">
                  <span className="text-xs text-text-primary">{feature.label}</span>
                  <button
                    onClick={() => updateSetting(feature.key as any, !settings[feature.key as keyof typeof settings])}
                    className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${
                      settings[feature.key as keyof typeof settings] ? "bg-accent-green" : "bg-gray-700"
                    }`}
                  >
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-300 ${
                      settings[feature.key as keyof typeof settings] ? "left-6" : "left-1"
                    }`} />
                  </button>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* STEP 7: SYSTEM INFORMATION */}
          <SectionCard title="System Information" icon={<Info className="w-4 h-4" />}>
            <div className="space-y-3 font-mono">
              {[
                { label: "DeepGuard Version", value: "v1.0.4-forensic", icon: <Fingerprint className="w-3 h-3" /> },
                { label: "Analysis Engine", value: "Heuristic Fusion v2", icon: <Brain className="w-3 h-3" /> },
                { label: "Processing Mode", value: "Local (Secure)", icon: <Cpu className="w-3 h-3" /> },
                { label: "GPU Acceleration", value: "Active (Optional)", icon: <Activity className="w-3 h-3" /> }
              ].map((info, i) => (
                <div key={i} className="flex items-center justify-between text-[10px]">
                  <div className="flex items-center gap-2 text-text-muted">
                    {info.icon}
                    <span>{info.label}</span>
                  </div>
                  <span className="text-text-primary font-bold">{info.value}</span>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* RESET BUTTON */}
          <div className="mt-10">
            <button
              onClick={resetSettings}
              className="flex items-center gap-2 text-[10px] font-bold text-accent-red uppercase tracking-[0.2em] hover:underline"
            >
              <RotateCcw className="w-3 h-3" />
              Reset All to Defaults
            </button>
          </div>
        </div>
      </div>

      {/* ── STEP 10: SAVE TOAST ── */}
      {showToast && (
        <div className="fixed bottom-10 right-10 bg-accent-green text-white px-6 py-3 rounded-xl shadow-lg border border-accent-green/20 flex items-center gap-3 animate-in slide-in-from-right-10 duration-300">
          <Save className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-widest">Configuration Synchronized</span>
        </div>
      )}
    </div>
  );
}
