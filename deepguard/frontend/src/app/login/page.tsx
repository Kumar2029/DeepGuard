"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, User, Lock, ArrowRight, Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (localStorage.getItem("deepguard_user")) {
      router.push("/");
    }
  }, [router]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!username || !password) {
      setError("Please enter both username and password");
      return;
    }

    setIsLoading(true);

    // Simulate a brief delay for a "forensic" feel
    setTimeout(() => {
      localStorage.setItem("deepguard_user", username);
      router.push("/");
    }, 800);
  };

  return (
    <div className="fixed inset-0 bg-[#0A0A0F] flex items-center justify-center p-6">
      {/* BACKGROUND DECORATION */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent-red/5 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-blue/5 rounded-full blur-[100px]" />
      </div>

      <div className="w-full max-w-md z-10 animate-in fade-in zoom-in duration-500">
        <div className="bg-[#151D2E] border border-[#1E293B] rounded-3xl p-8 shadow-2xl relative overflow-hidden">
          {/* SCANLINE EFFECT */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/[0.02] to-transparent h-[200%] w-full animate-scanline pointer-events-none" />

          {/* LOGO */}
          <div className="flex flex-col items-center mb-10">
            <div className="w-16 h-16 bg-[#0E1420] border border-[#1E293B] rounded-2xl flex items-center justify-center mb-4 text-accent-red shadow-lg">
              <ShieldAlert className="w-10 h-10" />
            </div>
            <h1 className="text-2xl font-bold tracking-[0.2em] text-white">DEEPGUARD</h1>
            <p className="text-text-secondary text-[10px] uppercase tracking-widest mt-2">Forensic Intelligence Portal</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest pl-1">Identification Node</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input 
                  type="text" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  className="w-full bg-[#0E1420] border border-[#2C2C2E] rounded-xl py-3.5 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-accent-red/50 transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest pl-1">Access Protocol</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full bg-[#0E1420] border border-[#2C2C2E] rounded-xl py-3.5 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-accent-red/50 transition-all"
                />
              </div>
            </div>

            {error && (
              <div className="bg-accent-red/10 border border-accent-red/20 text-accent-red text-[10px] font-bold uppercase tracking-widest p-3 rounded-lg text-center">
                {error}
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoading}
              className="w-full bg-accent-red hover:bg-accent-red/90 disabled:opacity-50 text-white py-4 rounded-xl font-bold uppercase tracking-[0.2em] text-xs transition-all flex items-center justify-center gap-3 shadow-[0_0_20px_rgba(255,45,85,0.2)]"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Establish Connection
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-[9px] text-text-muted text-center mt-10 tracking-widest leading-relaxed">
            SECURE ACCESS ONLY. ALL ANALYTICS ARE STORED ON LOCAL TERMINAL.<br />
            UNAUTHORIZED ACCESS TO FORENSIC NODES IS STRICTLY PROHIBITED.
          </p>
        </div>
      </div>
    </div>
  );
}
