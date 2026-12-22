import { useEffect, useRef } from 'react';
import { Navigation, X } from 'lucide-react';
import { DX, DY, T, TH, TW } from '../game/data';
import { GameEngine } from '../game/engine';

interface FullMapModalProps {
  engine: GameEngine;
  hasWaypoint: boolean;
  onWaypointChanged?: () => void;
  onClose: () => void;
}

export function FullMapModal({
  engine,
  hasWaypoint,
  onWaypointChanged,
  onClose,
}: FullMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (ctx) engine.drawMinimap(ctx, c.width, c.height, true);
  }, [engine, hasWaypoint]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    const scale = Math.min(c.width / TW, c.height / TH);
    const ox = (c.width - TW * scale) / 2;
    const oy = (c.height - TH * scale) / 2;
    const tx = (x - ox) / scale - DX;
    const ty = (y - oy) / scale - DY;
    const wx = tx * T;
    const wy = ty * T;
    engine.setWaypoint(wx, wy, engine.world.zoneNameAt(wx, wy));
    onWaypointChanged?.();
    const ctx = c.getContext('2d');
    if (ctx) engine.drawMinimap(ctx, c.width, c.height, true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-2 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="hud-surface-strong animate-fade-up w-full max-w-2xl max-h-[95dvh] flex flex-col rounded-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2 sm:py-3.5 shrink-0">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#eef2f5] leading-none">
              Mapa de Ciudad Madera
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#eef2f5]/65 [@media(max-height:460px)]:hidden">
              Toca cualquier punto para fijar tu GPS
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasWaypoint && (
              <button
                type="button"
                onClick={() => {
                  engine.clearWaypoint();
                  onWaypointChanged?.();
                  const c = canvasRef.current;
                  if (c) {
                    const ctx = c.getContext('2d');
                    if (ctx) engine.drawMinimap(ctx, c.width, c.height, true);
                  }
                }}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#48c6ff] hover:text-white px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/12 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Limpiar GPS
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-[#eef2f5]/60 hover:text-white p-1.5 rounded hover:bg-white/10 cursor-pointer"
              aria-label="Cerrar mapa"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-2.5 sm:p-4 flex flex-col items-center gap-2 overflow-y-auto">
          <canvas
            ref={canvasRef}
            width={660}
            height={504}
            onClick={handleMapClick}
            className="w-auto max-w-full max-h-[68dvh] [@media(max-height:520px)]:max-h-[70dvh] aspect-[660/504] rounded border border-white/15 cursor-crosshair pixel-canvas bg-[#142019]"
          />
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] sm:text-[11px] text-[#eef2f5]/75">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#38d36e] inline-block" /> Casa</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#ff595e] inline-block" /> Armería</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#58a6ff] inline-block" /> Hospital</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#ff9f1c] inline-block" /> Gasolinera</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#9be564] inline-block" /> Rancho / Parcela</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#f5b841] rounded-full inline-block" /> Misión</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 border-2 border-[#48c6ff] rounded-full inline-block" /> GPS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
