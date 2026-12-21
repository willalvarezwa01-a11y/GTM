import { useEffect, useRef, useState } from 'react';
import { LayoutConfig } from './LayoutSettingsModal';

interface TouchControlsProps {
  inVehicle: boolean;
  aiming?: boolean;
  hasPrompt?: boolean;
  layout?: LayoutConfig;
  onInput: (
    move: { x: number; y: number },
    fire: boolean,
    brake: boolean,
    aim: { x: number; y: number },
    sprint: boolean
  ) => void;
  onAction: (action: string) => void;
}

export function TouchControls({
  inVehicle,
  aiming,
  hasPrompt,
  layout,
  onInput,
  onAction,
}: TouchControlsProps) {
  const leftBaseRef = useRef<HTMLDivElement | null>(null);
  const rightBaseRef = useRef<HTMLDivElement | null>(null);
  const leftPtrRef = useRef<number | null>(null);
  const rightPtrRef = useRef<number | null>(null);
  const bPtrRef = useRef<number | null>(null);
  const aPtrRef = useRef<number | null>(null);

  const [leftKnob, setLeftKnob] = useState({ x: 0, y: 0 });
  const [rightKnob, setRightKnob] = useState({ x: 0, y: 0 });
  const [bPressed, setBPressed] = useState(false);
  const [aPressed, setAPressed] = useState(false);

  const moveRef = useRef({ x: 0, y: 0 });
  const aimRef = useRef({ x: 0, y: 0 });
  const fireRef = useRef(false);
  const brakeRef = useRef(false);
  const sprintRef = useRef(false);

  const scale = layout?.controlScale ?? 1;
  const opacity = layout?.controlOpacity ?? 0.9;
  const swapSides = Boolean(layout?.swapSides);
  const ctrlStyle = { transform: `scale(${scale})`, opacity };

  const emit = () =>
    onInput(
      { ...moveRef.current },
      fireRef.current,
      brakeRef.current,
      { ...aimRef.current },
      sprintRef.current
    );

  useEffect(() => {
    leftPtrRef.current = null;
    rightPtrRef.current = null;
    bPtrRef.current = null;
    aPtrRef.current = null;
    setLeftKnob({ x: 0, y: 0 });
    setRightKnob({ x: 0, y: 0 });
    setBPressed(false);
    setAPressed(false);
    moveRef.current = { x: 0, y: 0 };
    aimRef.current = { x: 0, y: 0 };
    fireRef.current = false;
    brakeRef.current = false;
    sprintRef.current = false;
    emit();
  }, [inVehicle]);

  const updateStick = (
    el: HTMLDivElement | null,
    clientX: number,
    clientY: number,
    setKnob: (k: { x: number; y: number }) => void,
    targetRef: { current: { x: number; y: number } }
  ) => {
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
    targetRef.current = { x: dx / maxR, y: dy / maxR };
    emit();
  };

  const resetLeftStick = () => {
    leftPtrRef.current = null;
    setLeftKnob({ x: 0, y: 0 });
    moveRef.current = { x: 0, y: 0 };
    emit();
  };

  const resetRightStick = () => {
    rightPtrRef.current = null;
    setRightKnob({ x: 0, y: 0 });
    aimRef.current = { x: 0, y: 0 };
    emit();
  };

  return (
    <div
      className={`fixed inset-x-0 bottom-20 sm:bottom-24 z-20 flex items-end justify-between px-3 sm:px-5 pointer-events-none select-none touch-none ${
        swapSides ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Left Joystick (L) - Move on foot / Steer & gas-reverse in vehicle */}
      <div
        ref={leftBaseRef}
        style={ctrlStyle}
        aria-label="Joystick izquierdo L"
        className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0b1014]/65 border-2 border-white/25 pointer-events-auto touch-none shadow-lg ${
          swapSides ? 'origin-bottom-right' : 'origin-bottom-left'
        }`}
        onPointerDown={(e) => {
          if (leftPtrRef.current !== null) return;
          leftPtrRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(leftBaseRef.current, e.clientX, e.clientY, setLeftKnob, moveRef);
        }}
        onPointerMove={(e) => {
          if (leftPtrRef.current !== e.pointerId) return;
          updateStick(leftBaseRef.current, e.clientX, e.clientY, setLeftKnob, moveRef);
        }}
        onPointerUp={(e) => {
          if (leftPtrRef.current !== e.pointerId) return;
          resetLeftStick();
        }}
        onPointerCancel={(e) => {
          if (leftPtrRef.current !== e.pointerId) return;
          resetLeftStick();
        }}
      >
        <span className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-px bg-white/10 pointer-events-none" />
        <span className="absolute inset-y-3 left-1/2 -translate-x-1/2 w-px bg-white/10 pointer-events-none" />
        <div
          className="absolute left-1/2 top-1/2 w-10 h-10 sm:w-12 sm:h-12 -ml-5 -mt-5 sm:-ml-6 sm:-mt-6 rounded-full bg-[#1a222a]/95 border-2 border-white/75 shadow-lg flex items-center justify-center pointer-events-none"
          style={{ transform: `translate(${leftKnob.x}px, ${leftKnob.y}px)` }}
        >
          <span className="text-[10px] font-black text-white/90 tracking-tighter">L</span>
        </div>
      </div>

      {/* Right Side: Right Joystick (R) + Xbox Diamond X Y B A */}
      <div
        style={ctrlStyle}
        className={`flex items-end gap-2 sm:gap-3.5 pointer-events-auto touch-none ${
          swapSides ? 'flex-row-reverse origin-bottom-left' : 'flex-row origin-bottom-right'
        }`}
      >
        {/* Right Joystick (R) - 360° Aiming */}
        <div
          ref={rightBaseRef}
          aria-label="Joystick derecho R"
          className="relative w-[74px] h-[74px] sm:w-24 sm:h-24 rounded-full bg-[#0b1014]/65 border-2 border-white/25 touch-none shadow-lg mb-1"
          onPointerDown={(e) => {
            if (rightPtrRef.current !== null) return;
            rightPtrRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(rightBaseRef.current, e.clientX, e.clientY, setRightKnob, aimRef);
          }}
          onPointerMove={(e) => {
            if (rightPtrRef.current !== e.pointerId) return;
            updateStick(rightBaseRef.current, e.clientX, e.clientY, setRightKnob, aimRef);
          }}
          onPointerUp={(e) => {
            if (rightPtrRef.current !== e.pointerId) return;
            resetRightStick();
          }}
          onPointerCancel={(e) => {
            if (rightPtrRef.current !== e.pointerId) return;
            resetRightStick();
          }}
        >
          <span className="absolute inset-x-2.5 top-1/2 -translate-y-1/2 h-px bg-white/10 pointer-events-none" />
          <span className="absolute inset-y-2.5 left-1/2 -translate-x-1/2 w-px bg-white/10 pointer-events-none" />
          <div
            className="absolute left-1/2 top-1/2 w-8 h-8 sm:w-10 sm:h-10 -ml-4 -mt-4 sm:-ml-5 sm:-mt-5 rounded-full bg-[#1a222a]/95 border-2 border-[#48c6ff]/80 shadow-lg flex items-center justify-center pointer-events-none"
            style={{ transform: `translate(${rightKnob.x}px, ${rightKnob.y}px)` }}
          >
            <span className="text-[10px] font-black text-[#48c6ff]">R</span>
          </div>
        </div>

        {/* Xbox Diamond Cluster: Y (top), X (left), B (right), A (bottom) */}
        <div className="relative w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] shrink-0">
          {/* Y - Top (Yellow): Enter / Exit vehicle */}
          <button
            type="button"
            onClick={() => onAction('car')}
            aria-label="Botón Y: Auto / Salir"
            className="absolute left-1/2 top-0 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#1e1b09]/95 active:scale-90 border-2 border-[#eab308] text-[#facc15] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform"
          >
            <span className="text-xs sm:text-sm leading-none">Y</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5">
              {inVehicle ? 'Salir' : 'Auto'}
            </span>
          </button>

          {/* X - Left (Blue): Context use / Reload / Lights */}
          <button
            type="button"
            onClick={() => {
              if (hasPrompt) onAction('use');
              else if (inVehicle) onAction('lights');
              else onAction('reload');
            }}
            aria-label="Botón X: Usar / Recargar"
            className={`absolute left-0 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full active:scale-90 border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform ${
              hasPrompt
                ? 'bg-[#1d4ed8] border-white text-white'
                : 'bg-[#0d192b]/95 border-[#3b82f6] text-[#60a5fa]'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none">X</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5">
              {hasPrompt ? 'Usar' : inVehicle ? 'Luces' : 'Recarg'}
            </span>
          </button>

          {/* B - Right (Red): Hold Fire on foot / Handbrake in vehicle */}
          <button
            type="button"
            aria-label={inVehicle ? 'Botón B: Freno de mano' : 'Botón B: Disparar'}
            onPointerDown={(e) => {
              if (bPtrRef.current !== null) return;
              bPtrRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              setBPressed(true);
              if (inVehicle) brakeRef.current = true;
              else fireRef.current = true;
              emit();
            }}
            onPointerUp={(e) => {
              if (bPtrRef.current !== e.pointerId) return;
              bPtrRef.current = null;
              setBPressed(false);
              fireRef.current = false;
              brakeRef.current = false;
              emit();
            }}
            onPointerCancel={(e) => {
              if (bPtrRef.current !== e.pointerId) return;
              bPtrRef.current = null;
              setBPressed(false);
              fireRef.current = false;
              brakeRef.current = false;
              emit();
            }}
            className={`absolute right-0 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform ${
              bPressed
                ? 'bg-[#ef4444] border-white text-white scale-90'
                : 'bg-[#2a0f12]/95 border-[#ef4444] text-[#f87171]'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none">B</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5">
              {inVehicle ? 'Freno' : 'Fuego'}
            </span>
          </button>

          {/* A - Bottom (Green): Aim toggle on foot / Turbo in vehicle */}
          <button
            type="button"
            aria-label={inVehicle ? 'Botón A: Turbo' : 'Botón A: Apuntar'}
            onPointerDown={(e) => {
              if (aPtrRef.current !== null) return;
              aPtrRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              setAPressed(true);
              if (inVehicle) {
                sprintRef.current = true;
                emit();
              } else {
                onAction('aim');
              }
            }}
            onPointerUp={(e) => {
              if (aPtrRef.current !== e.pointerId) return;
              aPtrRef.current = null;
              setAPressed(false);
              if (sprintRef.current) {
                sprintRef.current = false;
                emit();
              }
            }}
            onPointerCancel={(e) => {
              if (aPtrRef.current !== e.pointerId) return;
              aPtrRef.current = null;
              setAPressed(false);
              if (sprintRef.current) {
                sprintRef.current = false;
                emit();
              }
            }}
            className={`absolute left-1/2 bottom-0 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform ${
              aPressed || (!inVehicle && aiming)
                ? 'bg-[#22c55e] border-white text-[#07140c] scale-90'
                : 'bg-[#0b2314]/95 border-[#22c55e] text-[#4ade80]'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none">A</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5">
              {inVehicle ? 'Turbo' : 'Mira'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
