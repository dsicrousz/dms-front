'use client';

import type { CSSProperties } from 'react';
import { HeartPulse, Users, Activity, FileText, ShieldCheck } from 'lucide-react';

const BG_IMAGE =
  'https://cdn.prod.website-files.com/6466101d017ab9d60c8d0137/65df25f0a339915ec6c00de7_Out%20of%20Hospital%20Costs_Savings%20for%20Medical%20Schemes.jpg';

const STATS = [
  { label: 'Patients suivis',  value: '1 240+', icon: Users,     color: '#60A5FA', glow: 'rgba(96,165,250,0.3)'  },
  { label: 'Consultations',    value: '8 500+', icon: Activity,  color: '#34D399', glow: 'rgba(52,211,153,0.3)'  },
  { label: 'Dossiers actifs',  value: '980',    icon: FileText,  color: '#A78BFA', glow: 'rgba(167,139,250,0.3)' },
];

const PARTICLES = [
  { top: '12%', left: '10%',  s: 4,  op: 0.5, dur: '7s',  delay: '0s',   dx1: '14px', dy1: '-20px', dx2: '-8px',  dy2: '-10px' },
  { top: '22%', right: '12%', s: 3,  op: 0.4, dur: '9s',  delay: '1.5s', dx1: '-12px',dy1: '-14px', dx2: '8px',   dy2: '-18px' },
  { top: '58%', left: '7%',   s: 5,  op: 0.35,dur: '11s', delay: '3s',   dx1: '10px', dy1: '-22px', dx2: '-14px', dy2: '-8px'  },
  { top: '70%', right: '8%',  s: 3,  op: 0.45,dur: '8s',  delay: '2s',   dx1: '-8px', dy1: '-16px', dx2: '12px',  dy2: '-12px' },
  { top: '40%', left: '4%',   s: 6,  op: 0.3, dur: '13s', delay: '4s',   dx1: '16px', dy1: '-10px', dx2: '-6px',  dy2: '-20px' },
  { top: '85%', left: '20%',  s: 4,  op: 0.4, dur: '10s', delay: '1s',   dx1: '-10px',dy1: '-18px', dx2: '14px',  dy2: '-6px'  },
  { top: '15%', left: '45%',  s: 3,  op: 0.25,dur: '12s', delay: '5s',   dx1: '8px',  dy1: '-24px', dx2: '-10px', dy2: '-12px' },
];

export function AuthCover() {
  return (
    <div className="relative w-full h-full min-h-screen flex flex-col overflow-hidden">

      {/* ── Background image ── */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `url(${BG_IMAGE})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center 30%',
          filter: 'brightness(0.28) saturate(0.7) blur(1px)',
          transform: 'scale(1.04)',
        }}
      />

      {/* ── Deep gradient overlay ── */}
      <div className="absolute inset-0" style={{
        background: 'linear-gradient(150deg, rgba(4,14,38,0.97) 0%, rgba(7,24,60,0.90) 40%, rgba(5,18,50,0.95) 100%)',
      }} />

      {/* ── Ambient glows ── */}
      <div className="absolute pointer-events-none glow-breathe"
        style={{ '--dur': '5s' } as CSSProperties}
      >
        <div style={{
          position: 'absolute', top: '-10%', left: '-15%',
          width: 480, height: 480, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(37,99,235,0.22) 0%, transparent 68%)',
          filter: 'blur(40px)',
        }} />
      </div>
      <div className="absolute bottom-0 right-0 pointer-events-none"
        style={{
          width: 400, height: 400, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(16,185,129,0.15) 0%, transparent 65%)',
          filter: 'blur(50px)',
        }}
      />
      <div className="absolute pointer-events-none"
        style={{
          top: '40%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 320, height: 320, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99,102,241,0.09) 0%, transparent 70%)',
          filter: 'blur(30px)',
        }}
      />

      {/* ── Dot grid ── */}
      <div className="absolute inset-0 pointer-events-none" style={{
        opacity: 0.055,
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,1) 1px, transparent 1px)',
        backgroundSize: '30px 30px',
      }} />

      {/* ── Floating particles ── */}
      {PARTICLES.map((p, i) => (
        <div
          key={i}
          className="absolute rounded-full pointer-events-none particle"
          style={{
            top: p.top,
            left: 'left' in p ? (p as { left: string }).left : undefined,
            right: 'right' in p ? (p as { right: string }).right : undefined,
            width: p.s, height: p.s,
            background: 'rgba(148,163,184,0.7)',
            '--op': p.op,
            '--dur': p.dur,
            '--delay': p.delay,
            '--dx1': p.dx1, '--dy1': p.dy1,
            '--dx2': p.dx2, '--dy2': p.dy2,
          } as CSSProperties}
        />
      ))}

      {/* ── 3D decorative rings ── */}
      <div className="absolute pointer-events-none"
        style={{ top: '18%', right: '-6%', width: 200, height: 200 }}
      >
        <div className="ring-3d" style={{
          '--dur': '16s',
          width: 200, height: 200, borderRadius: '50%',
          border: '1.5px solid rgba(96,165,250,0.18)',
          boxShadow: '0 0 30px rgba(96,165,250,0.08)',
        } as CSSProperties} />
      </div>
      <div className="absolute pointer-events-none"
        style={{ bottom: '22%', left: '-4%', width: 160, height: 160 }}
      >
        <div className="ring-3d-rev" style={{
          '--dur': '20s',
          width: 160, height: 160, borderRadius: '50%',
          border: '1.5px solid rgba(52,211,153,0.15)',
        } as CSSProperties} />
      </div>

      {/* ── Floating cross / plus marks ── */}
      {[
        { top: '28%', right: '16%', size: 24, color: 'rgba(96,165,250,0.22)', cls: 'float3d-a', dur: '10s', delay: '0.5s' },
        { top: '62%', left: '9%',   size: 18, color: 'rgba(52,211,153,0.18)', cls: 'float3d-b', dur: '12s', delay: '2.5s' },
        { top: '48%', right: '5%',  size: 14, color: 'rgba(167,139,250,0.2)', cls: 'float3d-c', dur: '8s',  delay: '1s'   },
      ].map((el, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={`absolute pointer-events-none select-none ${el.cls}`}
          style={{
            top: el.top,
            left: 'left' in el ? (el as { left: string }).left : undefined,
            right: 'right' in el ? (el as { right: string }).right : undefined,
            width: el.size, height: el.size,
            '--dur': el.dur, '--delay': el.delay,
          } as CSSProperties}
        >
          <rect x="10" y="2"  width="4" height="20" rx="1" fill={el.color} />
          <rect x="2"  y="10" width="20" height="4"  rx="1" fill={el.color} />
        </svg>
      ))}

      {/* ── Logo ── */}
      <div className="relative z-10 p-7 pb-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, #1D4ED8, #3B82F6)',
              boxShadow: '0 8px 28px rgba(37,99,235,0.55), inset 0 1px 0 rgba(255,255,255,0.15)',
            }}
          >
            <HeartPulse size={22} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-lg leading-tight tracking-tight">DME</p>
            <p className="text-blue-300/40 text-xs leading-tight">Dossier Médical Électronique</p>
          </div>
        </div>
        {/* Live indicator */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
          style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-emerald-400/80 text-[10px] font-semibold tracking-wide">EN LIGNE</span>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col justify-center relative z-10 px-9 py-6">

        {/* University badge */}
        <div className="mb-6">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold tracking-widest uppercase"
            style={{
              background: 'rgba(37,99,235,0.15)',
              border: '1px solid rgba(37,99,235,0.3)',
              color: 'rgba(147,197,253,0.9)',
            }}
          >
            <ShieldCheck size={11} />
            CROUSZ · Ziguinchor
          </span>
        </div>

        {/* Headline */}
        <div className="mb-10">
          <h1 className="text-[2.1rem] xl:text-[2.4rem] font-black text-white leading-[1.15] tracking-tight mb-4">
            Système de Santé<br />
            <span
              className="gradient-shift"
              style={{
                background: 'linear-gradient(135deg, #93C5FD, #60A5FA, #34D399, #6EE7B7)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Universitaire Intégré
            </span>
          </h1>
          <p className="text-slate-400/70 text-sm leading-relaxed max-w-[290px]">
            Plateforme médicale sécurisée pour le suivi et la prise en charge des étudiants.
          </p>
        </div>

        {/* 3D Stats cards */}
        <div className="flex flex-col gap-3 max-w-[300px]">
          {STATS.map(({ label, value, icon: Icon, color, glow }, i) => (
            <div
              key={label}
              className="stat-float"
              style={{
                '--dur': `${7 + i * 1.5}s`,
                '--delay': `${i * 0.6}s`,
              } as CSSProperties}
            >
              <div
                className="flex items-center gap-4 px-4 py-3.5 rounded-2xl"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  backdropFilter: 'blur(12px)',
                  boxShadow: `0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)`,
                }}
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: `${color}18`,
                    border: `1px solid ${color}35`,
                    boxShadow: `0 4px 16px ${glow}`,
                  }}
                >
                  <Icon size={18} style={{ color }} />
                </div>
                <div className="flex-1">
                  <p className="text-white font-bold text-xl leading-tight" style={{ textShadow: `0 0 20px ${glow}` }}>
                    {value}
                  </p>
                  <p className="text-white/40 text-xs mt-0.5">{label}</p>
                </div>
                {/* Mini sparkline bar */}
                <div className="flex items-end gap-0.5 h-6 opacity-40">
                  {[4, 7, 5, 9, 6, 10, 8].map((h, j) => (
                    <div
                      key={j}
                      className="w-1 rounded-sm"
                      style={{ height: `${h * 10}%`, background: color }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── ECG wave ── */}
      <div className="relative z-10 h-12 px-6 opacity-60">
        <svg viewBox="0 0 500 40" className="w-full h-full" preserveAspectRatio="none">
          <path
            d="M0,20 L60,20 L65,18 L70,20 L82,20 L86,6 L89,0 L92,38 L95,20 L100,18 L106,20 L166,20 L171,18 L176,20 L188,20 L192,6 L195,0 L198,38 L201,20 L206,18 L212,20 L272,20 L277,18 L282,20 L294,20 L298,6 L301,0 L304,38 L307,20 L312,18 L318,20 L378,20 L383,18 L388,20 L400,20 L404,6 L407,0 L410,38 L413,20 L418,18 L424,20 L500,20"
            fill="none"
            stroke="rgba(96,165,250,0.7)"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="ecg-path"
            style={{ animationDuration: '4s' }}
          />
        </svg>
      </div>

      {/* ── Footer ── */}
      <div className="relative z-10 px-7 pb-5 pt-1">
        <p className="text-white/12 text-[11px] text-center tracking-wide">
          © 2025 CROUSZ · Ziguinchor, Sénégal
        </p>
      </div>
    </div>
  );
}
