import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

import { Shield, ShieldAlert, Upload, Settings, ArrowLeftRight, History } from "lucide-react";
import Link from 'next/link';
import AuthWrapper from "@/components/AuthWrapper";

export const metadata: Metadata = {
  title: "DeepGuard Dashboard",
  description: "Multi-Modal Deepfake & Voice Clone Detection System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#0E1420] text-text-primary h-screen flex overflow-hidden`}
      >
        <AuthWrapper>
          {/* Sidebar */}
          <aside className="w-64 bg-[#0B1120] border-r border-[#1E293B] flex flex-col items-center py-6 px-4 shrink-0">
            <div className="flex items-center gap-3 mb-10 w-full pl-2">
              <ShieldAlert className="text-accent-red w-8 h-8" />
              <h1 className="text-xl font-bold tracking-widest text-text-primary">DEEPGUARD</h1>
            </div>
            
            <nav className="flex flex-col gap-2 w-full">
              <Link href="/" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-[#151D2E] transition-colors text-text-primary">
                <Shield className="w-5 h-5" />
                <span className="font-medium">Dashboard</span>
              </Link>
              <Link href="/history" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-[#151D2E] transition-colors text-text-secondary hover:text-text-primary">
                <History className="w-5 h-5" />
                <span className="font-medium">History</span>
              </Link>
              <Link href="/upload" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-[#151D2E] transition-colors text-text-secondary hover:text-text-primary">
                <Upload className="w-5 h-5" />
                <span className="font-medium">New Analysis</span>
              </Link>
              <Link href="/compare" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-[#151D2E] transition-colors text-text-secondary hover:text-text-primary">
                <ArrowLeftRight className="w-5 h-5" />
                <span className="font-medium">Compare Mode</span>
              </Link>
              <Link href="/settings" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-[#151D2E] transition-colors text-text-secondary hover:text-text-primary mt-auto">
                <Settings className="w-5 h-5" />
                <span className="font-medium">Settings</span>
              </Link>
            </nav>
          </aside>

          {/* Main Content */}
          <main className="flex-1 flex flex-col h-full overflow-y-auto">
            {/* Header */}
            <header className="h-16 border-b border-[#1E293B] bg-[#0E1420]/80 backdrop-blur flex items-center px-8 shrink-0 sticky top-0 z-10">
              <h2 className="text-sm font-mono text-text-muted">DEEPGUARD <span className="text-accent-green">● ONLINE</span></h2>
            </header>
            
            {/* Page Content */}
            <div className="flex-1 p-8">
              {children}
            </div>
          </main>
        </AuthWrapper>
      </body>
    </html>
  );
}
