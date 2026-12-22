import { useEffect, useRef, useState } from 'react';
import { Car, Shield, Siren } from 'lucide-react';
import {
  DEFAULT_LAYOUT,
  getElementLayout,
  LayoutConfig,
  placedStyle,
} from '../game/layout';
import { fastTapProps } from './fastTap';
import { SteeringWheelControl } from './SteeringWheelControl';
import { GearShifterControl, PedalsControl } from './VehicleDriveControls';

interface TouchControlsProps {
  inVehicle: boolean;
  isEmergencyVehicle?: boolean;
  aiming?: boolean;
  hasPrompt?: boolean;
  hasArrest?: boolean;
  arrestCuffed?: boolean;
  gear?: string;
  trans?: 'auto' | 'manual';
  layout?: LayoutConfig;
  onInput: (
    move: { x: number; y: number },
    fire: boolean,
    brake: boolean,
    aim: { x: number; y: number },
    sprint: boolean
  ) => void;
  onPedal?: (gas: boolean, brake: boolean) => void;
  onAction: (action: string) => void;
}

export function TouchControls({
  inVehicle,
  isEmergencyVehicle = false,
  aiming,
  hasPrompt,
  hasArrest = false,
  arrestCuffed = false,
  gear = 'N',
  trans = 'auto',
  layout = DEFAULT_LAYOUT,
  onInput,
  onPedal,
  onAction,
}: TouchControlsProps) {
  const leftBaseRef = useRef<HTMLDivElement | null>(null);
  const leftPtrRef = useRef<number | null>(null);
  const bPtrRef = useRef<number | null>(null);
  const aPtrRef = useRef<number | null>(null);

  const [leftKnob, setLeftKnob] = useState({ x: 0, y: 0 });
  const [bPressed, setBPressed] = useState(false);
  const [aPressed, setAPressed] = useState(false);

  const moveRef = useRef({ x: 0, y: 0 });
  const fireRef = useRef(false);
  const brakeRef = useRef(false);
  const sprintRef = useRef(false);
  const pedalGasRef = useRef(false);
  const pedalBrakeRef = useRef(false);

  const onInputRef = useRef(onInput);
  const onPedalRef = useRef(onPedal);
  const onActionRef = useRef(onAction);
  onInputRef.current = onInput;
  onPedalRef.current = onPedal;
  onActionRef.current = onAction;

  const globalScale = layout.controlScale ?? 1;
  const globalOpacity = layout.controlOpacity ?? 0.9;

  const emit = () =>
    onInputRef.current(
      { ...moveRef.current },
      fireRef.current,
      brakeRef.current,
      { x: 0, y: 0 },
      sprintRef.current
    );

  const emitPedals = () => onPedalRef.current?.(pedalGasRef.current, pedalBrakeRef.current);

  const resetAll = () => {
    leftPtrRef.current = null;
    bPtrRef.current = null;
    aPtrRef.current = null;
    setLeftKnob({ x: 0, y: 0 });
    setBPressed(false);
    setAPressed(false);
    moveRef.current = { x: 0, y: 0 };
    fireRef.current = false;
    brakeRef.current = false;
    sprintRef.current = false;
    pedalGasRef.current = false;
    pedalBrakeRef.current = false;
    emit();
    emitPedals();
  };

  useEffect(() => {
    resetAll();
  }, [inVehicle]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) resetAll();
    };
    window.addEventListener('blur', resetAll);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', resetAll);
      document.removeEventListener('visibilitychange', onVis);
      resetAll();
    };
  }, []);

  const updateStick = (clientX: number, clientY: number) => {
    const el = leftBaseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = Math.max(12, r.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setLeftKnob({ x: dx, y: dy });
    moveRef.current = { x: dx / maxR, y: dy / maxR };
    emit();
  };

  const resetLeftStick = (pointerId?: number) => {
    if (pointerId !== undefined && leftPtrRef.current !== pointerId) return;
    leftPtrRef.current = null;
    setLeftKnob({ x: 0, y: 0 });
    moveRef.current = { x: 0, y: 0 };
    emit();
  };

  const releaseB = (pointerId?: number) => {
    if (pointerId !== undefined && bPtrRef.current !== pointerId) return;
    bPtrRef.current = null;
    setBPressed(false);
    fireRef.current = false;
    brakeRef.current = false;
    emit();
  };

  const releaseA = (pointerId?: number) => {
    if (pointerId !== undefined && aPtrRef.current !== pointerId) return;
    aPtrRef.current = null;
    setAPressed(false);
    sprintRef.current = false;
    emit();
  };

  const fastTap = (action: string) =>
    fastTapProps(`tc-${action}`, () => onActionRef.current(action));

  const leftPos = getElementLayout(layout, '2d', 'leftControl');
  const quickPos = getElementLayout(layout, '2d', 'quickVehicle');
  const rightPos = getElementLayout(layout, '2d', 'rightControl');
  const vehActPos = getElementLayout(layout, '2d', 'vehicleActions');
  const shifterPos = getElementLayout(layout, '2d', 'shifter');
  const pedalsPos = getElementLayout(layout, '2d', 'pedals');

  return (
    <div className="fixed inset-2.5 sm:inset-3.5 z-20 pointer-events-none select-none touch-none">
      {/* Quick Subir / Bajar / Sirena / Arrestar cluster */}
      {!quickPos.hidden && (
        <div
          style={placedStyle(quickPos, globalScale, globalOpacity, 22)}
          className="flex flex-wrap items-center gap-1.5 pointer-events-auto touch-none"
        >
          <button
            type="button"
            {...fastTap('car')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f5b841] active:scale-95 text-[#0b1014] text-[11px] font-black shadow-lg touch-none transition-transform cursor-pointer"
          >
            <Car className="w-3.5 h-3.5 pointer-events-none" />
            <span className="pointer-events-none">{inVehicle ? 'Bajar' : 'Subir'}</span>
          </button>
          {inVehicle && isEmergencyVehicle && (
            <button
              type="button"
              {...fastTap('siren')}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0b1014]/90 active:scale-95 border border-[#ff595e]/70 text-[#fca5a5] text-[11px] font-bold shadow-lg touch-none transition-transform cursor-pointer"
            >
              <Siren className="w-3.5 h-3.5 pointer-events-none" />
              <span className="pointer-events-none">Sirena</span>
            </button>
          )}
          {hasArrest && (
            <button
              type="button"
              {...fastTap('arrest')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f2938]/95 active:scale-95 border border-[#48c6ff] text-[#7dd3fc] text-[11px] font-bold shadow-lg touch-none transition-transform cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 pointer-events-none" />
              <span className="pointer-events-none">{arrestCuffed ? 'Trasladar' : 'Arrestar'}</span>
            </button>
          )}
        </div>
      )}

      {/* Left Control: Steering Wheel (vehicle) OR Left Joystick (on foot) */}
      <div
        style={placedStyle(leftPos, globalScale, globalOpacity, 22)}
        className="pointer-events-auto touch-none"
      >
        {inVehicle ? (
          <SteeringWheelControl
            onSteer={(val) => {
              moveRef.current = { x: val, y: 0 };
              emit();
            }}
          />
        ) : (
          <div
            ref={leftBaseRef}
            aria-label="Joystick izquierdo L"
            className="relative w-24 h-24 sm:w-28 sm:h-28 [@media(max-height:460px)]:w-[88px] [@media(max-height:460px)]:h-[88px] rounded-full bg-[#0b1014]/65 border-2 border-white/25 pointer-events-auto touch-none shadow-lg"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (leftPtrRef.current !== null) return;
              leftPtrRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (leftPtrRef.current !== e.pointerId) return;
              e.stopPropagation();
              updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => resetLeftStick(e.pointerId)}
            onPointerCancel={(e) => resetLeftStick(e.pointerId)}
            onLostPointerCapture={() => resetLeftStick()}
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
        )}
      </div>

      {/* Vehicle mode: Independent compact Y/X/B/A row, Shifter, and Pedals */}
      {inVehicle ? (
        <>
          {!vehActPos.hidden && (
            <div
              style={placedStyle(vehActPos, globalScale, globalOpacity, 22)}
              className="flex items-center gap-1.5 pointer-events-auto touch-none"
            >
              <button
                type="button"
                {...fastTap('car')}
                aria-label="Botón Y: Salir"
                className="w-9 h-9 rounded-full bg-[#1e1b09]/95 active:scale-90 border-2 border-[#eab308] text-[#facc15] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer"
              >
                <span className="text-[11px] leading-none pointer-events-none">Y</span>
                <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Salir</span>
              </button>
              <button
                type="button"
                {...fastTap(hasPrompt ? 'use' : 'lights')}
                aria-label="Botón X: Luces"
                className="w-9 h-9 rounded-full bg-[#0d192b]/95 active:scale-90 border-2 border-[#3b82f6] text-[#60a5fa] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer"
              >
                <span className="text-[11px] leading-none pointer-events-none">X</span>
                <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
                  {hasPrompt ? 'Usar' : 'Luces'}
                </span>
              </button>
              <button
                type="button"
                aria-label="Botón B: Freno de mano"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (bPtrRef.current !== null) return;
                  bPtrRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setBPressed(true);
                  brakeRef.current = true;
                  emit();
                }}
                onPointerUp={(e) => releaseB(e.pointerId)}
                onPointerCancel={(e) => releaseB(e.pointerId)}
                onLostPointerCapture={() => releaseB()}
                className={`w-9 h-9 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                  bPressed
                    ? 'bg-[#ef4444] border-white text-white scale-90'
                    : 'bg-[#2a0f12]/95 border-[#ef4444] text-[#f87171]'
                }`}
              >
                <span className="text-[11px] leading-none pointer-events-none">B</span>
                <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Mano</span>
              </button>
              <button
                type="button"
                aria-label="Botón A: Turbo"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (aPtrRef.current !== null) return;
                  aPtrRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setAPressed(true);
                  sprintRef.current = true;
                  emit();
                }}
                onPointerUp={(e) => releaseA(e.pointerId)}
                onPointerCancel={(e) => releaseA(e.pointerId)}
                onLostPointerCapture={() => releaseA()}
                className={`w-9 h-9 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                  aPressed
                    ? 'bg-[#22c55e] border-white text-[#07140c] scale-90'
                    : 'bg-[#0b2314]/95 border-[#22c55e] text-[#4ade80]'
                }`}
              >
                <span className="text-[11px] leading-none pointer-events-none">A</span>
                <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Turbo</span>
              </button>
            </div>
          )}

          <div
            style={placedStyle(shifterPos, globalScale, globalOpacity, 22)}
            className="pointer-events-auto touch-none"
          >
            <GearShifterControl
              gear={gear}
              trans={trans}
              onToggleTrans={() => onActionRef.current('trans')}
              onSetGear={(g) => onActionRef.current(`setGear:${g}`)}
              onShiftUp={() => onActionRef.current('gearUp')}
              onShiftDown={() => onActionRef.current('gearDown')}
            />
          </div>

          <div
            style={placedStyle(pedalsPos, globalScale, globalOpacity, 22)}
            className="pointer-events-auto touch-none"
          >
            <PedalsControl
              trans={trans}
              onGas={(on) => {
                pedalGasRef.current = on;
                emitPedals();
              }}
              onBrake={(on) => {
                pedalBrakeRef.current = on;
                emitPedals();
              }}
            />
          </div>
        </>
      ) : (
        /* On foot: Xbox Diamond Cluster X / Y / B / A */
        <div
          style={placedStyle(rightPos, globalScale, globalOpacity, 22)}
          className="relative w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] [@media(max-height:460px)]:w-[96px] [@media(max-height:460px)]:h-[96px] pointer-events-auto touch-none"
        >
          {/* Y - Top (Yellow): Enter vehicle */}
          <button
            type="button"
            {...fastTap('car')}
            aria-label="Botón Y: Auto"
            className="absolute left-1/2 top-0 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#1e1b09]/95 active:scale-90 border-2 border-[#eab308] text-[#facc15] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer"
          >
            <span className="text-xs sm:text-sm leading-none pointer-events-none">Y</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
              Auto
            </span>
          </button>

          {/* X - Left (Blue): Context use / Reload */}
          <button
            type="button"
            {...fastTap(hasPrompt ? 'use' : 'reload')}
            aria-label="Botón X: Usar / Recargar"
            className={`absolute left-0 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full active:scale-90 border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
              hasPrompt
                ? 'bg-[#1d4ed8] border-white text-white'
                : 'bg-[#0d192b]/95 border-[#3b82f6] text-[#60a5fa]'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none pointer-events-none">X</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
              {hasPrompt ? 'Usar' : 'Recarg'}
            </span>
          </button>

          {/* B - Right (Red): Hold Fire on foot */}
          <button
            type="button"
            aria-label="Botón B: Disparar"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (bPtrRef.current !== null) return;
              bPtrRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              setBPressed(true);
              fireRef.current = true;
              emit();
            }}
            onPointerUp={(e) => releaseB(e.pointerId)}
            onPointerCancel={(e) => releaseB(e.pointerId)}
            onLostPointerCapture={() => releaseB()}
            className={`absolute right-0 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
              bPressed
                ? 'bg-[#ef4444] border-white text-white scale-90'
                : 'bg-[#2a0f12]/95 border-[#ef4444] text-[#f87171]'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none pointer-events-none">B</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
              Fuego
            </span>
          </button>

          {/* A - Bottom (Green): Aim toggle on foot */}
          <button
            type="button"
            aria-label="Botón A: Apuntar"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (aPtrRef.current !== null) return;
              aPtrRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              setAPressed(true);
              onActionRef.current('aim');
            }}
            onPointerUp={(e) => releaseA(e.pointerId)}
            onPointerCancel={(e) => releaseA(e.pointerId)}
            onLostPointerCapture={() => releaseA()}
            className={`absolute left-1/2 bottom-0 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
              aPressed || aiming
                ? 'bg-[#22c55e] border-white text-[#07140c] scale-90'
                : 'bg-[#0b2314]/95 border-[#22c55e] text-[#4ade80]'
            }`}
          >
            <span className="text-xs sm:text-sm leading-none pointer-events-none">A</span>
            <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
              Mira
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
