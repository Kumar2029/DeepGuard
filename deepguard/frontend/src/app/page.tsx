import Link from "next/link";
import { Activity, CheckCircle, AlertTriangle, FileVideo, FileAudio } from "lucide-react";

export default function Dashboard() {
  const recentJobs = [
    { id: "JOB-9824", type: "video", name: "presidential_address_clip.mp4", status: "fake", score: 98.4, date: "2 mins ago" },
    { id: "JOB-9823", type: "audio", name: "voicemail_recording_772.wav", status: "real", score: 1.2, date: "15 mins ago" },
    { id: "JOB-9822", type: "video", name: "news_broadcast_segment.mp4", status: "suspicious", score: 65.8, date: "1 hour ago" },
  ];

  return (
    <div className="max-w-5xl">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Detection Overview</h1>
          <p className="text-text-secondary">Monitor and review recent media analyses.</p>
        </div>
        <Link href="/upload" className="bg-accent-red hover:bg-accent-red/80 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center gap-2">
          <span>Analyze Media</span>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-6 mb-10">
        <div className="bg-surface p-6 rounded-xl border border-[#2C2C2E]">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-text-secondary font-medium">Scans Today</h3>
            <Activity className="text-accent-green" />
          </div>
          <p className="text-3xl font-bold">142</p>
        </div>
        <div className="bg-surface p-6 rounded-xl border border-[#2C2C2E]">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-text-secondary font-medium">Detected Fakes</h3>
            <AlertTriangle className="text-accent-red" />
          </div>
          <p className="text-3xl font-bold">28</p>
        </div>
        <div className="bg-surface p-6 rounded-xl border border-[#2C2C2E]">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-text-secondary font-medium">Verified Genuine</h3>
            <CheckCircle className="text-accent-green" />
          </div>
          <p className="text-3xl font-bold">114</p>
        </div>
      </div>

      <h2 className="text-xl font-bold mb-4">Recent Analyses</h2>
      <div className="bg-surface rounded-xl border border-[#2C2C2E] overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-[#2C2C2E]/50">
            <tr>
              <th className="px-6 py-4 text-xs tracking-wider text-text-secondary font-medium uppercase">Job ID</th>
              <th className="px-6 py-4 text-xs tracking-wider text-text-secondary font-medium uppercase">File</th>
              <th className="px-6 py-4 text-xs tracking-wider text-text-secondary font-medium uppercase">Result</th>
              <th className="px-6 py-4 text-xs tracking-wider text-text-secondary font-medium uppercase">AI Probability</th>
              <th className="px-6 py-4 text-xs tracking-wider text-text-secondary font-medium uppercase">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2C2C2E]">
            {recentJobs.map((job) => (
              <tr key={job.id} className="hover:bg-[#2C2C2E]/30 transition-colors cursor-pointer">
                <td className="px-6 py-4 font-mono text-sm">{job.id}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    {job.type === 'video' ? <FileVideo className="w-4 h-4 text-text-secondary" /> : <FileAudio className="w-4 h-4 text-text-secondary" />}
                    <span className="font-medium text-sm">{job.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  {job.status === 'fake' && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-red/10 text-accent-red border border-accent-red/20">FAKE</span>}
                  {job.status === 'real' && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-green/10 text-accent-green border border-accent-green/20">GENUINE</span>}
                  {job.status === 'suspicious' && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-accent-yellow/10 text-accent-yellow border border-accent-yellow/20">SUSPICIOUS</span>}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="w-full bg-[#2C2C2E] rounded-full h-2 max-w-[100px]">
                      <div 
                        className={`h-2 rounded-full ${job.status === 'fake' ? 'bg-accent-red' : job.status === 'real' ? 'bg-accent-green' : 'bg-accent-yellow'}`}
                        style={{ width: `${job.score}%` }}
                      ></div>
                    </div>
                    <span className="text-sm font-mono">{job.score}%</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-text-secondary">{job.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
