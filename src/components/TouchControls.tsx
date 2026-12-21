import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Zap } from 'lucide-react';
import { LayoutConfig } from './LayoutSettingsModal';

interface TouchControlsProps {
  inVehicle: boolean;
  aiming?: boolean;
  layout?: LayoutConfig;
  onInput: (move: { x: number; y: number }, fire: boolean, brake: boolean) => void;
  onAction: (action: string) => void;
}

export function TouchControls({ inVehicle, aiming, layout, onInput, onAction }: TouchControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const stickPtrRef = useRef<number | null>(null);
  const steerLeftPtrRef = useRef<number | null>(null);
  const steerRightPtrRef = useRef<number | null>(null);
  const gasPtrRef = useRef<number | null>(null);
  const revPtrRef = useRef<number | null>(null);
  const firePtrRef = useRef<number | null>(null);
  const brakePtrRef = useRef<number | null>(null);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [steerDir, setSteerDir] = useState<-1 | 0 | 1>(0);
  const [pedalPressed, setPedalPressed] = useState({ brake: false, rev: false, gas: false });

  const moveRef = useRef({ x: 0, y: 0 });
  const fireRef = useRef(false);
  const brakeRef = useRef(false);

  const scale = layout?.controlScale ?? 1;
  const opacity = layout?.controlOpacity ?? 0.9;
  const swapSides = Boolean(layout?.swapSides);
  const ctrlStyle = { transform: `scale(${scale})`, opacity };

  const emit = () => onInput({ ...moveRef.current }, fireRef.current, brakeRef.current);

  useEffect(() => {
    stickPtrRef.current = null;
    steerLeftPtrRef.current = null;
    steerRightPtrRef.current = null;
    gasPtrRef.current = null;
    revPtrRef.current = null;
    firePtrRef.current = null;
    brakePtrRef.current = null;
    setKnob({ x: 0, y: 0 });
    setSteerDir(0);
    setPedalPressed({ brake: false, rev: false, gas: false });
    moveRef.current = { x: 0, y: 0 };
    fireRef.current = false;
    brakeRef.current = false;
    emit();
  }, [inVehicle]);

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = r.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    moveRef.current = { x: dx / maxR, y: dy / maxR };
    emit();
  };

  const resetStick = () => {
    stickPtrRef.current = null;
    setKnob({ x: 0, y: 0 });
    moveRef.current = { x: 0, y: 0 };
    emit();
  };

  return (
    <div
      className={`fixed inset-x-0 bottom-28 z-20 flex items-end justify-between px-4 pointer-events-none select-none touch-none ${
        swapSides ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Left side: Twin steering arrows in vehicle, analog stick on foot */}
      {inVehicle ? (
        <div
          style={ctrlStyle}
          className={`flex items-center gap-2.5 pointer-events-auto touch-none ${
            swapSides ? 'origin-bottom-right' : 'origin-bottom-left'
          }`}
        >
          <button
            type="button"
            aria-label="Girar izquierda"
            onPointerDown={(e) => {
              if (steerLeftPtrRef.current !== null) return;
              steerLeftPtrRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              setSteerDir(-1);
              moveRef.current.x = -1;
              emit();
            }}
            onPointerUp={(e) => {
              if (steerLeftPtrRef.current !== e.pointerId) return;
              steerLeftPtrRef.current = null;
              const nextDir: -1 | 0 | 1 = steerRightPtrRef.current !== null ? 1 : 0;
              setSteerDir(nextDir);
              moveRef.current.x = nextDir;
              emit();
            }}
            onPointerCancel={(e) => {
              if (steerLeftPtrRef.current !== e.pointerId) return;
              steerLeftPtrRef.current = null;
              const nextDir: -1 | 0 | 1 = steerRightPtrRef.current !== null ? 1 : 0;
              setSteerDir(nextDir);
              moveRef.current.x = nextDir;
              emit();
            }}
            className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center touch-none transition-transform shadow-lg ${
              steerDir === -1
                ? 'bg-[#f5b841] border-white text-[#0b1014] scale-95'
                : 'bg-black/70 border-white/30 text-white'
            }`}
          >
            <ArrowLeft className="w-8 h-8 stroke-[2.5]" />
          </button>
          <button
            type="button"
            aria-label="Girar derecha"
            onPointerDown={(e) => {
              if (steerRightPtrRef.current !== null) return;
              steerRightPtrRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              setSteerDir(1);
              moveRef.current.x = 1;
              emit();
            }}
            onPointerUp={(e) => {
              if (steerRightPtrRef.current !== e.pointerId) return;
              steerRightPtrRef.current = null;
              const nextDir: -1 | 0 | 1 = steerLeftPtrRef.current !== null ? -1 : 0;
              setSteerDir(nextDir);
              moveRef.current.x = nextDir;
              emit();
            }}
            onPointerCancel={(e) => {
              if (steerRightPtrRef.current !== e.pointerId) return;
              steerRightPtrRef.current = null;
              const nextDir: -1 | 0 | 1 = steerLeftPtrRef.current !== null ? -1 : 0;
              setSteerDir(nextDir);
              moveRef.current.x = nextDir;
              emit();
            }}
            className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center touch-none transition-transform shadow-lg ${
              steerDir === 1
                ? 'bg-[#f5b841] border-white text-[#0b1014] scale-95'
                : 'bg-black/70 border-white/30 text-white'
            }`}
          >
            <ArrowRight className="w-8 h-8 stroke-[2.5]" />
          </button>
        </div>
      ) : (
        <div
          ref={baseRef}
          style={ctrlStyle}
          className={`relative w-24 h-24 rounded-full bg-black/35 border border-white/20 pointer-events-auto touch-none ${
            swapSides ? 'origin-bottom-right' : 'origin-bottom-left'
          }`}
          onPointerDown={(e) => {
            if (stickPtrRef.current !== null) return;
            stickPtrRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (stickPtrRef.current !== e.pointerId) return;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (stickPtrRef.current !== e.pointerId) return;
            resetStick();
          }}
          onPointerCancel={(e) => {
            if (stickPtrRef.current !== e.pointerId) return;
            resetStick();
          }}
        >
          <div
            className="absolute left-1/2 top-1/2 w-10 h-10 -ml-5 -mt-5 rounded-full bg-white/70 border border-white pointer-events-none"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      )}

      {/* Right side: Driving pedals & quick car controls vs on-foot combat controls */}
      {inVehicle ? (
        <div
          style={ctrlStyle}
          className={`flex flex-col items-end gap-2 pointer-events-auto touch-none ${
            swapSides ? 'origin-bottom-left' : 'origin-bottom-right'
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAction('use')}
              className="w-11 h-11 rounded-full bg-[#f5b841]/90 text-[#0b1014] font-bold text-xs shadow touch-none"
            >
              E
            </button>
            <button
              type="button"
              onClick={() => onAction('horn')}
              className="w-11 h-11 rounded-full bg-black/60 border border-white/25 text-white font-semibold text-[10px] touch-none"
            >
              Claxon
            </button>
            <button
              type="button"
              onClick={() => onAction('car')}
              className="w-11 h-11 rounded-full bg-black/60 border border-white/25 text-white font-bold text-[10px] touch-none"
            >
              Salir
            </button>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                if (brakePtrRef.current !== null) return;
                brakePtrRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                brakeRef.current = true;
                setPedalPressed((p) => ({ ...p, brake: true }));
                emit();
              }}
              onPointerUp={(e) => {
                if (brakePtrRef.current !== e.pointerId) return;
                brakePtrRef.current = null;
                brakeRef.current = false;
                setPedalPressed((p) => ({ ...p, brake: false }));
                emit();
              }}
              onPointerCancel={(e) => {
                if (brakePtrRef.current !== e.pointerId) return;
                brakePtrRef.current = null;
                brakeRef.current = false;
                setPedalPressed((p) => ({ ...p, brake: false }));
                emit();
              }}
              className={`w-12 h-14 rounded-xl border-2 font-extrabold text-[10px] flex flex-col items-center justify-center gap-1 touch-none transition-transform shadow-lg ${
                pedalPressed.brake
                  ? 'bg-[#ff3b3f] border-white text-white scale-95 translate-y-0.5'
                  : 'bg-[#361519]/90 border-[#ff595e]/70 text-[#ffd6d6]'
              }`}
            >
              <span className="w-6 h-1 rounded-full bg-current opacity-60" />
              <span className="leading-none">MANO</span>
              <span className="w-6 h-1 rounded-full bg-current opacity-60" />
            </button>

            <button
              type="button"
              aria-label="Pedal de freno y reversa"
              onPointerDown={(e) => {
                if (revPtrRef.current !== null) return;
                revPtrRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                moveRef.current.y = 1;
                setPedalPressed((p) => ({ ...p, rev: true }));
                emit();
              }}
              onPointerUp={(e) => {
                if (revPtrRef.current !== e.pointerId) return;
                revPtrRef.current = null;
                moveRef.current.y = gasPtrRef.current !== null ? -1 : 0;
                setPedalPressed((p) => ({ ...p, rev: false }));
                emit();
              }}
              onPointerCancel={(e) => {
                if (revPtrRef.current !== e.pointerId) return;
                revPtrRef.current = null;
                moveRef.current.y = gasPtrRef.current !== null ? -1 : 0;
                setPedalPressed((p) => ({ ...p, rev: false }));
                emit();
              }}
              className={`w-13 h-18 rounded-xl border-2 font-extrabold text-[10px] flex flex-col items-center justify-between py-2 touch-none transition-transform shadow-lg ${
                pedalPressed.rev
                  ? 'bg-[#ff595e] border-white text-white scale-95 translate-y-1'
                  : 'bg-[#192028]/92 border-white/35 text-white'
              }`}
            >
              <span className="w-8 h-1.5 rounded-full bg-[#ff595e]" />
              <div className="flex flex-col gap-1 w-7 opacity-45">
                <span className="h-[2px] w-full bg-white rounded-full" />
                <span className="h-[2px] w-full bg-white rounded-full" />
                <span className="h-[2px] w-full bg-white rounded-full" />
              </div>
              <span className="text-[9px] tracking-wider leading-none">FRENO</span>
            </button>

            <button
              type="button"
              aria-label="Pedal acelerador"
              onPointerDown={(e) => {
                if (gasPtrRef.current !== null) return;
                gasPtrRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                moveRef.current.y = -1;
                setPedalPressed((p) => ({ ...p, gas: true }));
                emit();
              }}
              onPointerUp={(e) => {
                if (gasPtrRef.current !== e.pointerId) return;
                gasPtrRef.current = null;
                moveRef.current.y = revPtrRef.current !== null ? 1 : 0;
                setPedalPressed((p) => ({ ...p, gas: false }));
                emit();
              }}
              onPointerCancel={(e) => {
                if (gasPtrRef.current !== e.pointerId) return;
                gasPtrRef.current = null;
                moveRef.current.y = revPtrRef.current !== null ? 1 : 0;
                setPedalPressed((p) => ({ ...p, gas: false }));
                emit();
              }}
              className={`w-14 h-22 rounded-xl border-2 font-extrabold text-xs flex flex-col items-center justify-between py-2 touch-none transition-transform shadow-xl ${
                pedalPressed.gas
                  ? 'bg-[#38d36e] border-white text-[#0b1014] scale-95 translate-y-1'
                  : 'bg-[#11291b]/94 border-[#38d36e]/75 text-[#86efac]'
              }`}
            >
              <Zap className="w-4 h-4" />
              <div className="flex flex-col gap-1.5 w-9 opacity-55">
                <span className="h-[2.5px] w-full bg-current rounded-full" />
                <span className="h-[2.5px] w-full bg-current rounded-full" />
                <span className="h-[2.5px] w-full bg-current rounded-full" />
                <span className="h-[2.5px] w-full bg-current rounded-full" />
              </div>
              <span className="text-[10px] tracking-wider leading-none">GAS</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          style={ctrlStyle}
          className={`grid grid-cols-2 gap-2 pointer-events-auto touch-none ${
            swapSides ? 'origin-bottom-left' : 'origin-bottom-right'
          }`}
        >
          <button
            type="button"
            onClick={() => onAction('use')}
            className="w-12 h-12 rounded-full bg-[#f5b841]/90 text-[#0b1014] font-bold text-xs shadow touch-none"
          >
            E
          </button>
          <button
            type="button"
            onClick={() => onAction('car')}
            className="w-12 h-12 rounded-full bg-black/55 border border-white/25 text-white font-bold text-xs touch-none"
          >
            Auto
          </button>
          <button
            type="button"
            onClick={() => onAction('aim')}
            className={`w-12 h-12 rounded-full border font-bold text-[10px] touch-none ${
              aiming
                ? 'bg-[#38d36e] border-white text-[#0b1014] shadow'
                : 'bg-black/65 border-[#48c6ff]/60 text-[#48c6ff]'
            }`}
          >
            Apuntar
          </button>
          <button
            type="button"
            onClick={() => onAction('reload')}
            className="w-12 h-12 rounded-full bg-black/55 border border-white/25 text-white font-bold text-xs touch-none"
          >
            R
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              if (firePtrRef.current !== null) return;
              firePtrRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              fireRef.current = true;
              emit();
            }}
            onPointerUp={(e) => {
              if (firePtrRef.current !== e.pointerId) return;
              firePtrRef.current = null;
              fireRef.current = false;
              emit();
            }}
            onPointerCancel={(e) => {
              if (firePtrRef.current !== e.pointerId) return;
              firePtrRef.current = null;
              fireRef.current = false;
              emit();
            }}
            className="col-span-2 w-full h-12 rounded-full bg-[#ff595e]/90 border border-white/35 text-white font-extrabold text-xs shadow touch-none"
          >
            Fuego
          </button>
        </div>
      )}
    </div>
  );
}
