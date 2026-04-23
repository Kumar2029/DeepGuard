"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { LogOut, User as UserIcon } from "lucide-react";

export default function AuthWrapper({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem("deepguard_user");
    if (!storedUser && pathname !== "/login") {
      router.push("/login");
    } else {
      setUser(storedUser);
    }
    setIsLoaded(true);
  }, [pathname, router]);

  const handleLogout = () => {
    localStorage.removeItem("deepguard_user");
    router.push("/login");
  };

  if (!isLoaded) return null;

  // If on login page, don't wrap with layout
  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="flex h-full w-full">
      {/* This component will be used to inject user data into the layout if needed, 
          but for now it handles redirects and provides children. */}
      {children}
      
      {/* TOP RIGHT USER DISPLAY (Injectable into Header) */}
      {user && (
        <div className="fixed top-4 right-8 z-[100] flex items-center gap-4 bg-[#151D2E]/80 backdrop-blur border border-[#1E293B] px-4 py-2 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-accent-blue/20 rounded-full flex items-center justify-center text-accent-blue">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
            <span className="text-[10px] font-bold text-white uppercase tracking-wider">{user}</span>
          </div>
          <div className="w-px h-4 bg-[#1E293B]" />
          <button 
            onClick={handleLogout}
            className="text-text-muted hover:text-accent-red transition-colors"
            title="Logout"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
