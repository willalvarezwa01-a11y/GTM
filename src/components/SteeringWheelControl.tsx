import { useEffect, useRef, useState } from 'react';

interface SteeringWheelControlProps {
  onSteer: (value: number) => void;
}

const MAX_DEG = 135;
const MAX_RAD = (MAX_DEG * Math.PI) / 180;

function normalizeDelta(rad: number): number {
  let d = rad;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function SteeringWheelControl({ onSteer }: SteeringWheelControlProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const ptrRef = useRef<number | null>(null);
  const lastAngleRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const angleRef = useRef(0); // radians, [-MAX_RAD, +MAX_RAD]
  const rafRef = useRef<number | null>(null);
  const onSteerRef = useRef(onSteer);
  onSteerRef.current = onSteer;

  const [deg, setDeg] = useState(0);
  const [active, setActive] = useState(false);

  const applyAngle = (rad: number) => {
    const clamped = Math.max(-MAX_RAD, Math.min(MAX_RAD, rad));
    angleRef.current = clamped;
    const nextDeg = (clamped * 180) / Math.PI;
    setDeg(nextDeg);
    onSteerRef.current(clamped / MAX_RAD);
  };

  const stopReturnAnim = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startReturnAnim = () => {
    stopReturnAnim();
    let prev = performance.now();
    const step = (now: number) => {
      if (ptrRef.current !== null) {
        rafRef.current = null;
        return;
      }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const next = angleRef.current * Math.exp(-12.5 * dt);
      if (Math.abs(next) < 0.015) {
        applyAngle(0);
        rafRef.current = null;
        return;
      }
      applyAngle(next);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const forceRelease = () => {
    ptrRef.current = null;
    lastAngleRef.current = null;
    setActive(false);
    startReturnAnim();
  };

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) forceRelease();
    };
    window.addEventListener('blur', forceRelease);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', forceRelease);
      document.removeEventListener('visibilitychange', onVis);
      stopReturnAnim();
      onSteerRef.current(0);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (ptrRef.current !== null) return;
    stopReturnAnim();
    ptrRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if browser rejects capture
    }
    setActive(true);
    lastXRef.current = e.clientX;
    const el = wheelRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      lastAngleRef.current = Math.hypot(dx, dy) > 14 ? Math.atan2(dy, dx) : null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (ptrRef.current !== e.pointerId) return;
    e.stopPropagation();
    const el = wheelRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > 14) {
      const curAngle = Math.atan2(dy, dx);
      if (lastAngleRef.current !== null) {
        const delta = normalizeDelta(curAngle - lastAngleRef.current);
        applyAngle(angleRef.current + delta);
      } else {
        const moveX = e.clientX - lastXRef.current;
        applyAngle(angleRef.current + moveX * 0.032);
      }
      lastAngleRef.current = curAngle;
    } else {
      const moveX = e.clientX - lastXRef.current;
      applyAngle(angleRef.current + moveX * 0.032);
      lastAngleRef.current = null;
    }
    lastXRef.current = e.clientX;
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (ptrRef.current !== e.pointerId) return;
    e.stopPropagation();
    forceRelease();
  };

  const turnPct = Math.round((deg / MAX_DEG) * 100);

  return (
    <div
      ref={wheelRef}
      role="slider"
      aria-label="Volante de dirección"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={turnPct}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onLostPointerCapture={forceRelease}
      className={`relative w-[114px] h-[114px] sm:w-[132px] sm:h-[132px] [@media(max-height:460px)]:w-[94px] [@media(max-height:460px)]:h-[94px] rounded-full flex items-center justify-center pointer-events-auto touch-none select-none cursor-grab active:cursor-grabbing ${
        active ? 'drop-shadow-[0_0_12px_rgba(245,184,65,0.45)]' : 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]'
      }`}
    >
      {/* Subtle fixed center marker at top */}
      <span
        className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/70"
        aria-hidden="true"
      />

      {/* Rotating Steering Wheel SVG */}
      <svg
        viewBox="0 0 140 140"
        className="w-full h-full pointer-events-none will-change-transform"
        style={{ transform: `rotate(${deg}deg)` }}
      >
        <defs>
          <radialGradient id="gtmWheelHub" cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>
        </defs>

        {/* Outer rim base */}
        <circle
          cx="70"
          cy="70"
          r="58"
          fill="none"
          stroke="#11161c"
          strokeWidth="16"
        />
        {/* Leather grip highlight */}
        <circle
          cx="70"
          cy="70"
          r="58"
          fill="none"
          stroke={active ? '#3a4654' : '#262f3a'}
          strokeWidth="12"
        />
        {/* Inner brushed metal edge */}
        <circle
          cx="70"
          cy="70"
          r="52"
          fill="none"
          stroke="#64748b"
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />

        {/* Grip thumb notches */}
        <circle cx="17" cy="52" r="2.2" fill="#0b1014" fillOpacity="0.55" />
        <circle cx="123" cy="52" r="2.2" fill="#0b1014" fillOpacity="0.55" />

        {/* 12 o'clock centering racing stripe */}
        <rect
          x="66"
          y="6"
          width="8"
          height="13"
          rx="2.5"
          fill={active ? '#ffca5c' : '#f5b841'}
        />

        {/* Left spoke */}
        <path
          d="M 16 64 L 54 62 L 54 78 L 16 74 Z"
          fill="#28323e"
          stroke="#475569"
          strokeWidth="1"
        />
        {/* Right spoke */}
        <path
          d="M 124 64 L 86 62 L 86 78 L 124 74 Z"
          fill="#28323e"
          stroke="#475569"
          strokeWidth="1"
        />
        {/* Bottom double-slot sport spoke */}
        <path
          d="M 60 82 L 80 82 L 77 124 L 63 124 Z"
          fill="#28323e"
          stroke="#475569"
          strokeWidth="1"
        />
        <rect x="67.5" y="92" width="5" height="20" rx="2.5" fill="#0b1014" />

        {/* Side metallic trim accents */}
        <rect x="26" y="68" width="16" height="4" rx="2" fill="#94a3b8" fillOpacity="0.55" />
        <rect x="98" y="68" width="16" height="4" rx="2" fill="#94a3b8" fillOpacity="0.55" />

        {/* Center airbag hub */}
        <circle
          cx="70"
          cy="70"
          r="21"
          fill="url(#gtmWheelHub)"
          stroke={active ? '#f5b841' : '#64748b'}
          strokeWidth="2.5"
        />
        <text
          x="70"
          y="73.5"
          textAnchor="middle"
          fill="#f5b841"
          fontSize="10"
          fontWeight="800"
          fontFamily="monospace"
          letterSpacing="1"
        >
          GTM
        </text>
      </svg>

      {/* Small bottom steering arc readout */}
      <div className="pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0b1014]/88 border border-white/15 text-[8px] font-mono font-bold text-[#eef2f5]/80 tabular-nums">
        {turnPct === 0 ? '0°' : `${Math.round(deg)}°`}
      </div>
    </div>
  );
}
