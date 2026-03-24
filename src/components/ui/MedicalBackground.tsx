'use client';

import {
  HeartPulse, Stethoscope, Pill, Activity, Plus,
  Syringe, Microscope, Thermometer, FlaskConical, Heart,
} from 'lucide-react';

// ── ECG heartbeat SVG ────────────────────────────────────────────────────────

function EcgLine({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 60" fill="none" className={className} aria-hidden>
      <path
        className="ecg-path"
        d="M0 30 L100 30 L120 30 L135 6 L148 54 L161 6 L174 54 L188 30 L300 30 L320 30 L335 6 L348 54 L361 6 L374 54 L388 30 L600 30"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

// ── Hexagon SVG ──────────────────────────────────────────────────────────────

function Hexagon({ size, style, className }: { size: number; style?: React.CSSProperties; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      className={className}
      style={style}
      aria-hidden
    >
      <polygon
        points="50,4 93,27.5 93,72.5 50,96 7,72.5 7,27.5"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="none"
      />
    </svg>
  );
}

// ── Cross shape ──────────────────────────────────────────────────────────────

function MedCross({ size, style, className }: { size: number; style?: React.CSSProperties; className?: string }) {
  const t = size / 3;
  return (
    <svg viewBox="0 0 90 90" width={size} height={size} className={className} style={style} aria-hidden>
      <rect x="30" y="5"  width="30" height="80" rx="8" fill="currentColor" />
      <rect x="5"  y="30" width="80" height="30" rx="8" fill="currentColor" />
    </svg>
  );
}

// ── Config ────────────────────────────────────────────────────────────────────

const ICONS = [
  { Icon: HeartPulse,   size: 34, x: 6,  y: 12, cls: 'med-float-a', dur: '9s',  delay: '0s'   },
  { Icon: Stethoscope,  size: 42, x: 87, y: 16, cls: 'med-float-b', dur: '11s', delay: '1.4s' },
  { Icon: Pill,         size: 24, x: 13, y: 70, cls: 'med-float-c', dur: '8s',  delay: '2.1s' },
  { Icon: Activity,     size: 46, x: 77, y: 62, cls: 'med-float-a', dur: '12s', delay: '0.7s' },
  { Icon: Syringe,      size: 28, x: 30, y: 83, cls: 'med-float-b', dur: '9.5s',delay: '1.8s' },
  { Icon: Microscope,   size: 38, x: 62, y: 88, cls: 'med-float-c', dur: '10s', delay: '0.4s' },
  { Icon: Thermometer,  size: 22, x: 2,  y: 46, cls: 'med-float-a', dur: '7.5s',delay: '3.8s' },
  { Icon: FlaskConical, size: 28, x: 56, y: 4,  cls: 'med-float-b', dur: '9s',  delay: '2.5s' },
  { Icon: Heart,        size: 20, x: 22, y: 33, cls: 'med-float-c', dur: '8.5s',delay: '3.2s' },
  { Icon: Plus,         size: 18, x: 94, y: 44, cls: 'med-float-a', dur: '6.5s',delay: '1.1s' },
  { Icon: Pill,         size: 14, x: 46, y: 72, cls: 'med-float-b', dur: '7s',  delay: '4.1s' },
  { Icon: Heart,        size: 16, x: 73, y: 8,  cls: 'med-float-c', dur: '8s',  delay: '0.9s' },
];

const HEXAGONS = [
  { size: 130, x: 38, y: 44, dur: '32s', delay: '0s',   opacity: 0.025 },
  { size: 80,  x: 82, y: 6,  dur: '22s', delay: '3s',   opacity: 0.03  },
  { size: 100, x: 4,  y: 78, dur: '28s', delay: '1.5s', opacity: 0.025 },
  { size: 60,  x: 65, y: 52, dur: '18s', delay: '6s',   opacity: 0.02  },
];

const CROSSES = [
  { size: 22, x: 50, y: 18, opacity: 0.04, delay: '1s'   },
  { size: 14, x: 18, y: 55, opacity: 0.03, delay: '3.5s' },
  { size: 18, x: 84, y: 75, opacity: 0.04, delay: '0.5s' },
];

// ── Component ─────────────────────────────────────────────────────────────────

interface MedicalBackgroundProps {
  /** base opacity multiplier — default 1 (0.05-ish) */
  intensity?: number;
  /** show ECG line at the bottom */
  ecg?: boolean;
  className?: string;
}

export function MedicalBackground({ intensity = 1, ecg = true, className }: MedicalBackgroundProps) {
  const base = 0.055 * intensity;

  return (
    <div
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none z-0 ${className ?? ''}`}
      aria-hidden
    >
      {/* Floating icons */}
      {ICONS.map(({ Icon, size, x, y, cls, dur, delay }, i) => (
        <div
          key={i}
          className={`absolute text-[var(--primary)] ${cls}`}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            opacity: base,
            ['--dur' as any]: dur,
            ['--delay' as any]: delay,
          }}
        >
          <Icon size={size} strokeWidth={1.2} />
        </div>
      ))}

      {/* Medical crosses */}
      {CROSSES.map(({ size, x, y, opacity, delay }, i) => (
        <MedCross
          key={i}
          size={size}
          className={`absolute text-[var(--primary)] med-float-a`}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            opacity: opacity * intensity,
            ['--dur' as any]: `${7 + i * 2}s`,
            ['--delay' as any]: delay,
          } as React.CSSProperties}
        />
      ))}

      {/* Rotating hexagons */}
      {HEXAGONS.map(({ size, x, y, dur, delay, opacity }, i) => (
        <Hexagon
          key={i}
          size={size}
          className={`absolute text-[var(--primary)] hex-spin`}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            opacity: opacity * intensity,
            ['--dur' as any]: dur,
            ['--delay' as any]: delay,
          } as React.CSSProperties}
        />
      ))}

      {/* Pulse rings around HeartPulse */}
      <div
        className="absolute"
        style={{ left: '6%', top: '12%' }}
      >
        <div
          className="pulse-ring absolute inset-0 rounded-full border border-[var(--primary)]"
          style={{ opacity: 0.12 * intensity }}
        />
        <div
          className="pulse-ring absolute inset-0 rounded-full border border-[var(--primary)]"
          style={{ opacity: 0.08 * intensity, animationDelay: '0.7s' }}
        />
      </div>

      {/* ECG line */}
      {ecg && (
        <div className="absolute bottom-8 left-0 right-0" style={{ opacity: 0.07 * intensity }}>
          <EcgLine className="w-full h-14 text-[var(--primary)]" />
        </div>
      )}
    </div>
  );
}

// ── Sidebar variant (smaller, more discreet) ──────────────────────────────────

const BG_IMAGE =
  'https://cdn.prod.website-files.com/6466101d017ab9d60c8d0137/65df25f0a339915ec6c00de7_Out%20of%20Hospital%20Costs_Savings%20for%20Medical%20Schemes.jpg';

const SB_PARTICLES = [
  { top: '8%',  left: '15%', s: 3, op: 0.45, dur: '7s',  delay: '0s'   },
  { top: '20%', left: '70%', s: 2, op: 0.35, dur: '9s',  delay: '1.8s' },
  { top: '45%', left: '10%', s: 4, op: 0.3,  dur: '11s', delay: '3.2s' },
  { top: '60%', left: '80%', s: 3, op: 0.4,  dur: '8s',  delay: '2s'   },
  { top: '75%', left: '30%', s: 2, op: 0.35, dur: '10s', delay: '0.5s' },
  { top: '88%', left: '60%', s: 3, op: 0.3,  dur: '13s', delay: '4s'   },
];

const SB_CROSSES = [
  { top: '18%', left: '65%', size: 16, cls: 'float3d-a', dur: '10s', delay: '0.5s' },
  { top: '52%', left: '8%',  size: 12, cls: 'float3d-b', dur: '13s', delay: '2.5s' },
  { top: '78%', left: '72%', size: 10, cls: 'float3d-c', dur: '9s',  delay: '1s'   },
];

export function SidebarBackground() {
  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
      aria-hidden
    >
      {/* Background image — same as AuthCover */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `url(${BG_IMAGE})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center 30%',
        filter: 'brightness(0.25) saturate(0.65) blur(1px)',
        transform: 'scale(1.05)',
      }} />

      {/* Deep gradient overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(160deg, rgba(4,14,38,0.97) 0%, rgba(7,24,60,0.92) 50%, rgba(5,18,50,0.96) 100%)',
      }} />

      {/* Top-left ambient glow */}
      <div style={{
        position: 'absolute', top: '-10%', left: '-20%',
        width: 280, height: 280, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(37,99,235,0.2) 0%, transparent 68%)',
        filter: 'blur(35px)',
      }} />
      {/* Bottom-right glow */}
      <div style={{
        position: 'absolute', bottom: '-5%', right: '-10%',
        width: 220, height: 220, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(16,185,129,0.13) 0%, transparent 65%)',
        filter: 'blur(30px)',
      }} />

      {/* Dot grid */}
      <div style={{
        position: 'absolute', inset: 0,
        opacity: 0.05,
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,1) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }} />

      {/* Particles */}
      {SB_PARTICLES.map((p, i) => (
        <div
          key={i}
          className="particle"
          style={{
            position: 'absolute',
            top: p.top, left: p.left,
            width: p.s, height: p.s,
            borderRadius: '50%',
            background: 'rgba(148,163,184,0.65)',
            ['--op' as string]: p.op,
            ['--dur' as string]: p.dur,
            ['--delay' as string]: p.delay,
            ['--dx1' as string]: '10px', ['--dy1' as string]: '-14px',
            ['--dx2' as string]: '-8px', ['--dy2' as string]: '-10px',
          } as React.CSSProperties}
        />
      ))}

      {/* Floating cross SVGs */}
      {SB_CROSSES.map((el, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={el.cls}
          style={{
            position: 'absolute',
            top: el.top, left: el.left,
            width: el.size, height: el.size,
            ['--dur' as string]: el.dur,
            ['--delay' as string]: el.delay,
          } as React.CSSProperties}
        >
          <rect x="10" y="2" width="4" height="20" rx="1" fill="rgba(96,165,250,0.2)" />
          <rect x="2" y="10" width="20" height="4" rx="1" fill="rgba(96,165,250,0.2)" />
        </svg>
      ))}

      {/* 3D ring top-right */}
      <div
        className="ring-3d"
        style={{
          position: 'absolute', top: '25%', right: '-18%',
          width: 120, height: 120, borderRadius: '50%',
          border: '1.5px solid rgba(96,165,250,0.15)',
          ['--dur' as string]: '18s',
        } as React.CSSProperties}
      />
      {/* 3D ring bottom-left */}
      <div
        className="ring-3d-rev"
        style={{
          position: 'absolute', bottom: '20%', left: '-12%',
          width: 90, height: 90, borderRadius: '50%',
          border: '1px solid rgba(52,211,153,0.12)',
          ['--dur' as string]: '22s',
        } as React.CSSProperties}
      />

      {/* ECG at bottom */}
      <div style={{ position: 'absolute', bottom: 96, left: 0, right: 0, opacity: 0.5 }}>
        <svg viewBox="0 0 300 36" style={{ width: '100%', height: 32 }} preserveAspectRatio="none">
          <path
            d="M0,18 L40,18 L44,14 L48,18 L55,18 L58,5 L61,0 L64,34 L67,18 L71,14 L76,18 L140,18 L144,14 L148,18 L155,18 L158,5 L161,0 L164,34 L167,18 L171,14 L176,18 L300,18"
            fill="none"
            stroke="rgba(96,165,250,0.65)"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="ecg-path"
            style={{ animationDuration: '4.5s' }}
          />
        </svg>
      </div>
    </div>
  );
}
