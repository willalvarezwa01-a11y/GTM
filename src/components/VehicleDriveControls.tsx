import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { fastTapProps } from './fastTap';

const GEARS: { value: number; label: string }[] = [
  { value: 5, label: '5' },
  { value: 4, label: '4' },
  { value: 3, label: '3' },
  { value: 2, label: '2' },
  { value: 1, label: '1' },
  { value: 0, label: 'N' },
  { value: -1, label: 'R' },
];

export interface GearShifterControlProps {
  gear: string; // 'R', 'N', '1'..'5', or 'G1'..'G5'
  trans: 'auto' | 'manual';
  onToggleTrans: () => void;
  onSetGear: (gear: number) => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
}

export function GearShifterControl({
  gear,
  trans,
  onToggleTrans,
  onSetGear,
  onShiftUp,
  onShiftDown,
}: GearShifterControlProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const railPtrRef = useRef<number | null>(null);
  const lastGearRef = useRef<number | null>(null);

  const normGear = gear.replace(/^G/i, '').toUpperCase();
  const activeIdx = GEARS.findIndex((g) => g.label === normGear);
  const knobPct = activeIdx >= 0 ? (activeIdx / (GEARS.length - 1)) * 100 : 83.3;

  const pickGearAtY = (clientY: number) => {
    const el = railRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientY - r.top) / Math.max(1, r.height)));
    const idx = Math.min(GEARS.length - 1, Math.floor(frac * GEARS.length));
    const chosen = GEARS[idx];
    if (chosen && chosen.value !== lastGearRef.current) {
      lastGearRef.current = chosen.value;
      onSetGear(chosen.value);
    }
  };

  const releaseRail = (pointerId?: number) => {
    if (pointerId !== undefined && railPtrRef.current !== pointerId) return;
    railPtrRef.current = null;
    lastGearRef.current = null;
  };

  useEffect(() => {
    const onBlur = () => releaseRail();
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="flex flex-col items-center gap-1 bg-[#0b1014]/88 border border-white/20 rounded-xl px-1.5 py-1.5 shadow-xl select-none touch-none pointer-events-auto"
    >
      <button
        type="button"
        {...fastTapProps('shifter-trans', onToggleTrans)}
        aria-label="Cambiar transmisión Automática o Manual"
        className={`w-full px-1.5 py-0.5 rounded text-[9px] font-mono font-black tracking-wider border transition-colors cursor-pointer touch-none ${
          trans === 'manual'
            ? 'bg-[#f5b841] border-[#fde68a] text-[#0b1014]'
            : 'bg-[#16202a] border-white/15 text-[#7dd3fc]'
        }`}
      >
        {trans === 'manual' ? 'MAN' : 'AUTO'}
      </button>

      <div className="flex items-stretch gap-1">
        {/* Draggable vertical gear rail */}
        <div
          ref={railRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (railPtrRef.current !== null) return;
            railPtrRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            lastGearRef.current = null;
            pickGearAtY(e.clientY);
          }}
          onPointerMove={(e) => {
            if (railPtrRef.current !== e.pointerId) return;
            e.stopPropagation();
            pickGearAtY(e.clientY);
          }}
          onPointerUp={(e) => releaseRail(e.pointerId)}
          onPointerCancel={(e) => releaseRail(e.pointerId)}
          onLostPointerCapture={() => releaseRail()}
          role="slider"
          aria-label="Palanca de cambios"
          aria-valuemin={-1}
          aria-valuemax={5}
          aria-valuenow={activeIdx >= 0 ? GEARS[activeIdx].value : 0}
          className="relative flex flex-col justify-between bg-[#06090c] border border-white/15 rounded-lg p-0.5 h-[116px] sm:h-[130px] [@media(max-height:460px)]:h-[100px] w-7 sm:w-8 touch-none cursor-ns-resize"
        >
          <span
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-[3px] top-2 bottom-2 bg-white/15 rounded-full"
            aria-hidden="true"
          />
          <span
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-5 h-4 -mt-2 rounded bg-[#f5b841]/25 border border-[#f5b841]/70 transition-all duration-100"
            style={{ top: `calc(8px + (100% - 16px) * ${knobPct / 100})` }}
            aria-hidden="true"
          />
          {GEARS.map((g) => {
            const active = normGear === g.label;
            const tone =
              g.label === 'R'
                ? active
                  ? 'text-[#fca5a5]'
                  : 'text-[#f87171]/60'
                : g.label === 'N'
                  ? active
                    ? 'text-white'
                    : 'text-white/50'
                  : active
                    ? 'text-[#4ade80]'
                    : 'text-white/55';
            return (
              <span
                key={g.label}
                className={`relative z-10 flex-1 flex items-center justify-center text-[9px] sm:text-[10px] font-mono font-black leading-none pointer-events-none ${tone}`}
              >
                {g.label}
              </span>
            );
          })}
        </div>

        {/* Shift Up / Down knob buttons */}
        <div className="flex flex-col justify-between gap-1">
          <button
            type="button"
            {...fastTapProps('shifter-up', onShiftUp)}
            aria-label="Subir velocidad"
            className="w-7 h-10 sm:w-8 sm:h-11 rounded-lg bg-[#16202a]/95 active:bg-[#f5b841] active:text-[#0b1014] border border-white/20 text-[#eef2f5] flex items-center justify-center shadow transition-colors cursor-pointer touch-none"
          >
            <ChevronUp className="w-4 h-4 pointer-events-none" />
          </button>

          <div className="w-7 sm:w-8 h-7 sm:h-8 rounded-full bg-[#1a222b] border-2 border-[#f5b841]/75 shadow-inner flex items-center justify-center pointer-events-none">
            <span
              className={`text-[11px] font-mono font-black ${
                normGear === 'R'
                  ? 'text-[#ff6b6b]'
                  : normGear === 'N'
                    ? 'text-white'
                    : 'text-[#4ade80]'
              }`}
            >
              {normGear || 'N'}
            </span>
          </div>

          <button
            type="button"
            {...fastTapProps('shifter-down', onShiftDown)}
            aria-label="Bajar velocidad"
            className="w-7 h-10 sm:w-8 sm:h-11 rounded-lg bg-[#16202a]/95 active:bg-[#f5b841] active:text-[#0b1014] border border-white/20 text-[#eef2f5] flex items-center justify-center shadow transition-colors cursor-pointer touch-none"
          >
            <ChevronDown className="w-4 h-4 pointer-events-none" />
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PedalsControlProps {
  trans: 'auto' | 'manual';
  onGas: (pressed: boolean) => void;
  onBrake: (pressed: boolean) => void;
}

export function PedalsControl({ trans, onGas, onBrake }: PedalsControlProps) {
  const gasPtrRef = useRef<number | null>(null);
  const brakePtrRef = useRef<number | null>(null);
  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);

  const onGasRef = useRef(onGas);
  const onBrakeRef = useRef(onBrake);
  onGasRef.current = onGas;
  onBrakeRef.current = onBrake;

  const releaseAll = () => {
    gasPtrRef.current = null;
    brakePtrRef.current = null;
    setGasPressed(false);
    setBrakePressed(false);
    onGasRef.current(false);
    onBrakeRef.current(false);
  };

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVis);
      releaseAll();
    };
  }, []);

  const releaseBrake = (pointerId?: number) => {
    if (pointerId !== undefined && brakePtrRef.current !== pointerId) return;
    brakePtrRef.current = null;
    setBrakePressed(false);
    onBrakeRef.current(false);
  };

  const releaseGas = (pointerId?: number) => {
    if (pointerId !== undefined && gasPtrRef.current !== pointerId) return;
    gasPtrRef.current = null;
    setGasPressed(false);
    onGasRef.current(false);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="flex items-end gap-2 sm:gap-2.5 select-none touch-none pointer-events-auto"
    >
      {/* Brake / Reverse Pedal (FRENO) */}
      <button
        type="button"
        aria-label={trans === 'auto' ? 'Pedal de freno y reversa' : 'Pedal de freno'}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (brakePtrRef.current !== null) return;
          brakePtrRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          setBrakePressed(true);
          onBrakeRef.current(true);
        }}
        onPointerUp={(e) => releaseBrake(e.pointerId)}
        onPointerCancel={(e) => releaseBrake(e.pointerId)}
        onLostPointerCapture={() => releaseBrake()}
        className={`relative w-[56px] sm:w-[66px] h-[74px] sm:h-[86px] [@media(max-height:460px)]:w-[50px] [@media(max-height:460px)]:h-[64px] rounded-xl border-2 flex flex-col items-center justify-between py-2 px-1.5 shadow-xl touch-none transition-transform cursor-pointer ${
          brakePressed
            ? 'bg-[#3b1216]/95 border-[#ff595e] scale-95 translate-y-1'
            : 'bg-[#1a1d22]/90 border-[#ef4444]/70'
        }`}
      >
        <div className="w-full flex flex-col gap-1.5 opacity-70 pointer-events-none">
          <span className="block h-[3px] w-full rounded bg-white/30" />
          <span className="block h-[3px] w-full rounded bg-white/30" />
          <span className="block h-[3px] w-full rounded bg-white/30" />
        </div>
        <span
          className={`text-[9px] sm:text-[10px] font-black tracking-wide pointer-events-none ${
            brakePressed ? 'text-white' : 'text-[#f87171]'
          }`}
        >
          {trans === 'auto' ? 'FRENO/R' : 'FRENO'}
        </span>
      </button>

      {/* Gas Pedal (GAS) */}
      <button
        type="button"
        aria-label="Pedal de acelerador"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (gasPtrRef.current !== null) return;
          gasPtrRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          setGasPressed(true);
          onGasRef.current(true);
        }}
        onPointerUp={(e) => releaseGas(e.pointerId)}
        onPointerCancel={(e) => releaseGas(e.pointerId)}
        onLostPointerCapture={() => releaseGas()}
        className={`relative w-[54px] sm:w-[64px] h-[106px] sm:h-[124px] [@media(max-height:460px)]:w-[50px] [@media(max-height:460px)]:h-[90px] rounded-xl border-2 flex flex-col items-center justify-between py-2.5 px-1.5 shadow-xl touch-none transition-transform cursor-pointer ${
          gasPressed
            ? 'bg-[#103820]/95 border-[#4ade80] scale-95 translate-y-1'
            : 'bg-[#1a1d22]/90 border-[#22c55e]/75'
        }`}
      >
        <div className="w-full flex flex-col gap-2 opacity-75 pointer-events-none">
          <span className="block h-[3px] w-full rounded bg-white/30" />
          <span className="block h-[3px] w-full rounded bg-white/30" />
          <span className="block h-[3px] w-full rounded bg-white/30" />
          <span className="block h-[3px] w-full rounded bg-white/30" />
          <span className="block h-[3px] w-full rounded bg-white/30" />
        </div>
        <span
          className={`text-[10px] sm:text-[11px] font-black tracking-wider pointer-events-none ${
            gasPressed ? 'text-white' : 'text-[#4ade80]'
          }`}
        >
          GAS
        </span>
      </button>
    </div>
  );
}

interface VehicleDriveControlsProps extends GearShifterControlProps, PedalsControlProps {}

export function VehicleDriveControls({
  gear,
  trans,
  onGas,
  onBrake,
  onToggleTrans,
  onSetGear,
  onShiftUp,
  onShiftDown,
}: VehicleDriveControlsProps) {
  return (
    <div className="flex items-end gap-2 sm:gap-2.5 select-none touch-none pointer-events-auto">
      <GearShifterControl
        gear={gear}
        trans={trans}
        onToggleTrans={onToggleTrans}
        onSetGear={onSetGear}
        onShiftUp={onShiftUp}
        onShiftDown={onShiftDown}
      />
      <PedalsControl trans={trans} onGas={onGas} onBrake={onBrake} />
    </div>
  );
}
