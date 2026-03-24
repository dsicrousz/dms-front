'use client';

import type { ReactNode } from 'react';
import { AuthCover } from './AuthCover';
import { HeartPulse } from 'lucide-react';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex">
      {/* Left cover panel */}
      <div className="hidden lg:block lg:w-[48%] xl:w-[50%] shrink-0 sticky top-0 h-screen">
        <AuthCover />
      </div>

      {/* Right form panel */}
      <div
        className="flex-1 flex flex-col items-center justify-center min-h-screen p-6 lg:px-12 xl:px-16 relative overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #F0F4FF 0%, #F8FAFF 40%, #EFF6FF 100%)',
        }}
      >
        {/* Subtle background grid */}
        <div className="absolute inset-0 pointer-events-none" style={{
          opacity: 0.4,
          backgroundImage: 'radial-gradient(circle, rgba(37,99,235,0.08) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />

        {/* Corner glows */}
        <div className="absolute -top-32 -right-32 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.08) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.06) 0%, transparent 70%)' }} />

        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-3 mb-8 self-start relative z-10">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md"
            style={{ background: 'linear-gradient(135deg, #2563EB, #3B82F6)' }}
          >
            <HeartPulse size={20} className="text-white" />
          </div>
          <div>
            <p className="text-slate-900 font-bold text-base leading-tight">DME</p>
            <p className="text-slate-400 text-xs leading-tight">Dossier Médical Électronique</p>
          </div>
        </div>

        {/* Form content */}
        <div className="w-full max-w-[420px] relative z-10">
          {children}
        </div>
      </div>
    </div>
  );
}
