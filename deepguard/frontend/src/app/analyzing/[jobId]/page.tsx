"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AnalyzingPage({ params }: { params: { jobId: string } }) {
  const router = useRouter();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Mock the analysis processing time because the real PyTorch inference takes minutes.
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          router.push(`/result/${params.jobId}`);
          return 100;
        }
        return prev + Math.floor(Math.random() * 15) + 5;
      });
    }, 600);

    return () => clearInterval(interval);
  }, [params.jobId, router]);

  return (
    <div className="h-full flex flex-col items-center justify-center -mt-20">
      <div className="relative">
        <Loader2 className="w-24 h-24 text-accent-red animate-spin opacity-20" />
        <Loader2 className="w-24 h-24 text-accent-red animate-spin absolute top-0 left-0" style={{ animationDirection: 'reverse', animationDuration: '3s' }} />
      </div>
      
      <h2 className="text-2xl font-bold mt-8 mb-2 tracking-widest text-text-primary uppercase">Analyzing Media</h2>
      <p className="text-text-secondary font-mono tracking-wider mb-8">JOB ID: {params.jobId}</p>
      
      <div className="w-full max-w-md">
        <div className="flex justify-between text-sm font-mono text-text-secondary mb-2">
          <span>RUNNING NEURAL NETWORK MODEL...</span>
          <span>{Math.min(progress, 100)}%</span>
        </div>
        <div className="w-full bg-[#2C2C2E] rounded-full h-3 overflow-hidden">
          <div 
            className="bg-accent-red h-full transition-all duration-300 ease-out"
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
