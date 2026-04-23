"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  History, Search, Calendar, FileText, 
  ChevronRight, Trash2, Filter, AlertCircle,
  Clock, Shield, ArrowUpRight
} from "lucide-react";

interface HistoryItem {
  id: string;
  file_name: string;
  classification: string;
  score: number;
  timestamp: string;
  data: any;
}

export default function HistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const user = localStorage.getItem("deepguard_user") || "anonymous";
    const historyKey = `deepguard_history_${user}`;
    const saved = localStorage.getItem(historyKey);
    if (saved) {
      setHistory(JSON.parse(saved));
    }
    setIsLoaded(true);
  }, []);

  const clearHistory = () => {
    if (confirm("Are you sure you want to permanently delete all investigation logs?")) {
      const user = localStorage.getItem("deepguard_user") || "anonymous";
      const historyKey = `deepguard_history_${user}`;
      localStorage.removeItem(historyKey);
      setHistory([]);
    }
  };

  const openResult = (item: HistoryItem) => {
    sessionStorage.setItem("deepguard_result", JSON.stringify(item.data));
    router.push(`/result/${item.id}`);
  };

  const filteredHistory = history.filter(item => {
    const matchesSearch = item.file_name.toLowerCase().includes(search.toLowerCase()) || 
                          item.id.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" || item.classification.toLowerCase().includes(filter.toLowerCase());
    return matchesSearch && matchesFilter;
  });

  if (!isLoaded) return null;

  return (
    <div className="max-w-6xl mx-auto pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* ── HEADER ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <History className="w-8 h-8 text-accent-red" />
            <h1 className="text-3xl font-bold text-white tracking-tight">Investigation History</h1>
          </div>
          <p className="text-text-secondary text-sm">Secure local log of previous forensic analyses.</p>
        </div>

        <button 
          onClick={clearHistory}
          className="flex items-center gap-2 text-[10px] font-bold text-text-muted hover:text-accent-red uppercase tracking-[0.2em] transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Clear All Logs
        </button>
      </div>

      {/* ── FILTERS ── */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input 
            type="text"
            placeholder="Search by Job ID or filename..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#0E1420] border border-[#2C2C2E] rounded-xl py-3 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-accent-red/50 transition-all"
          />
        </div>

        <div className="flex gap-2">
          {["all", "Manipulated", "Suspicious", "Real"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${
                filter === f 
                  ? "bg-accent-red border-transparent text-white" 
                  : "bg-[#0E1420] border-[#2C2C2E] text-text-secondary hover:border-[#3C3C3E]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ── LIST ── */}
      {filteredHistory.length === 0 ? (
        <div className="bg-card border border-dashed border-[#2C2C2E] rounded-2xl p-20 flex flex-col items-center text-center">
          <AlertCircle className="w-12 h-12 text-text-muted mb-4" />
          <h3 className="text-lg font-bold text-white mb-2">No previous investigations found</h3>
          <p className="text-sm text-text-secondary max-w-xs">Start a new analysis to populate your forensic investigation log.</p>
          <Link href="/upload" className="mt-8 px-8 py-3 bg-accent-red text-white rounded-xl font-bold uppercase tracking-widest text-xs hover:scale-105 transition-all">
            Initiate New Analysis
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredHistory.map((item) => (
            <div 
              key={item.id}
              onClick={() => openResult(item)}
              className="bg-card border border-[#2C2C2E] rounded-2xl p-5 flex items-center justify-between hover:scale-[1.01] hover:border-accent-red/30 cursor-pointer transition-all duration-300 group shadow-lg"
            >
              <div className="flex items-center gap-6">
                <div className="w-12 h-12 bg-[#0E1420] rounded-xl flex items-center justify-center border border-[#1E293B] text-accent-red">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-[10px] font-mono text-accent-red font-bold uppercase tracking-widest">#{item.id}</span>
                    <span className="text-text-muted text-[10px]">•</span>
                    <div className="flex items-center gap-1 text-[10px] text-text-muted">
                      <Clock className="w-3 h-3" />
                      {new Date(item.timestamp).toLocaleDateString()} {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-white truncate max-w-[200px] md:max-w-md">{item.file_name}</h3>
                </div>
              </div>

              <div className="flex items-center gap-8">
                <div className="text-right hidden md:block">
                  <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest mb-1">Probability</p>
                  <p className="text-lg font-bold text-white leading-none">{item.score}%</p>
                </div>
                
                <div className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest border ${
                  item.classification === "Likely Manipulated" ? "bg-accent-red/10 border-accent-red/40 text-accent-red" :
                  item.classification === "Suspicious" ? "bg-accent-yellow/10 border-accent-yellow/40 text-accent-yellow" :
                  "bg-accent-green/10 border-accent-green/40 text-accent-green"
                }`}>
                  {item.classification}
                </div>

                <div className="w-10 h-10 rounded-full border border-[#2C2C2E] flex items-center justify-center text-text-muted group-hover:bg-accent-red group-hover:text-white group-hover:border-transparent transition-all">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── FOOTER INFO ── */}
      <div className="mt-12 p-6 bg-accent-red/5 border border-accent-red/10 rounded-2xl flex items-center gap-4">
        <Shield className="w-6 h-6 text-accent-red shrink-0" />
        <p className="text-[11px] text-text-secondary leading-relaxed">
          <strong className="text-white block mb-1">Local Data Security Notice:</strong>
          These logs are stored exclusively in your browser's local storage. Clearing your browser data or clicking "Clear All Logs" will permanently delete this history. No data is stored on DeepGuard's forensic nodes.
        </p>
      </div>
    </div>
  );
}
