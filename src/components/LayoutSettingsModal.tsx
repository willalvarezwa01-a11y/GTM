import { Maximize2, Minimize2, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export type TouchMode = 'auto' | 'always' | 'off';
export type RadarSize = 'sm' | 'md' | 'lg';

export interface LayoutConfig {
  controlScale: number;
  controlOpacity: number;
  touchMode: TouchMode;
  swapSides: boolean;
  radarSize: RadarSize;
  showQuickBar: boolean;
  showCrosshair3D: boolean;
}

export const DEFAULT_LAYOUT: LayoutConfig = {
  controlScale: 1,
  controlOpacity: 0.88,
  touchMode: 'auto',
  swapSides: false,
  radarSize: 'md',
  showQuickBar: true,
  showCrosshair3D: true,
};

const STORAGE_KEY = 'gtm_layout_v1';

export function loadLayoutConfig(): LayoutConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LAYOUT };
    const parsed = JSON.parse(raw) as Partial<LayoutConfig>;
    return {
      controlScale:
        typeof parsed.controlScale === 'number'
          ? Math.max(0.75, Math.min(1.3, parsed.controlScale))
          : DEFAULT_LAYOUT.controlScale,
      controlOpacity:
        typeof parsed.controlOpacity === 'number'
          ? Math.max(0.45, Math.min(1, parsed.controlOpacity))
          : DEFAULT_LAYOUT.controlOpacity,
      touchMode:
        parsed.touchMode === 'auto' || parsed.touchMode === 'always' || parsed.touchMode === 'off'
          ? parsed.touchMode
          : DEFAULT_LAYOUT.touchMode,
      swapSides: Boolean(parsed.swapSides),
      radarSize:
        parsed.radarSize === 'sm' || parsed.radarSize === 'md' || parsed.radarSize === 'lg'
          ? parsed.radarSize
          : DEFAULT_LAYOUT.radarSize,
      showQuickBar: parsed.showQuickBar !== false,
      showCrosshair3D: parsed.showCrosshair3D !== false,
    };
  } catch {
    return { ...DEFAULT_LAYOUT };
  }
}

export function saveLayoutConfig(cfg: LayoutConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

interface LayoutSettingsModalProps {
  layout: LayoutConfig;
  isFullscreen: boolean;
  onChange: (next: LayoutConfig) => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

export function LayoutSettingsModal({
  layout,
  isFullscreen,
  onChange,
  onToggleFullscreen,
  onClose,
}: LayoutSettingsModalProps) {
  const update = (patch: Partial<LayoutConfig>) => onChange({ ...layout, ...patch });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-lg bg-[#0d141a] border border-white/15 text-[#eef2f5] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#121c24]">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#f5b841]" />
            <h2 className="text-sm font-bold tracking-wide">Pantalla y Layout</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 text-[#eef2f5]/75 hover:text-white cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 max-h-[80vh] overflow-y-auto text-xs">
          {/* Fullscreen toggle */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <div className="font-semibold">Pantalla completa</div>
              <div className="text-[11px] text-[#eef2f5]/60">Oculta barras del navegador para jugar estilo consola</div>
            </div>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md font-bold cursor-pointer transition-colors shrink-0 ${
                isFullscreen
                  ? 'bg-[#f5b841] text-[#0b1014]'
                  : 'bg-[#1a2732] hover:bg-[#243645] text-[#eef2f5] border border-white/15'
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {isFullscreen ? 'Salir' : 'Activar'}
            </button>
          </div>

          {/* PWA install */}
          <PWAInstallButton variant="settings" />

          {/* Touch controls mode */}
          <div>
            <div className="font-semibold mb-1.5">Controles táctiles (2D y 3D)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['auto', 'Automático'],
                  ['always', 'Siempre'],
                  ['off', 'Ocultar'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ touchMode: id })}
                  className={`py-2 rounded font-semibold cursor-pointer transition-colors ${
                    layout.touchMode === id
                      ? 'bg-[#f5b841] text-[#0b1014]'
                      : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Control side */}
          <div>
            <div className="font-semibold mb-1.5">Posición del joystick</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => update({ swapSides: false })}
                className={`py-2 rounded font-semibold cursor-pointer transition-colors ${
                  !layout.swapSides
                    ? 'bg-[#48c6ff] text-[#0b1014]'
                    : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                }`}
              >
                Izquierda (Estándar)
              </button>
              <button
                type="button"
                onClick={() => update({ swapSides: true })}
                className={`py-2 rounded font-semibold cursor-pointer transition-colors ${
                  layout.swapSides
                    ? 'bg-[#48c6ff] text-[#0b1014]'
                    : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                }`}
              >
                Derecha (Invertido)
              </button>
            </div>
          </div>

          {/* Scale */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold">Tamaño de botones</span>
              <span className="font-mono text-[#f5b841]">{Math.round(layout.controlScale * 100)}%</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  [0.85, 'Compacto'],
                  [1, 'Normal'],
                  [1.2, 'Grande'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => update({ controlScale: val })}
                  className={`py-1.5 rounded font-semibold cursor-pointer ${
                    Math.abs(layout.controlScale - val) < 0.05
                      ? 'bg-[#f5b841] text-[#0b1014]'
                      : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Opacity */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold">Transparencia táctil</span>
              <span className="font-mono text-[#f5b841]">{Math.round(layout.controlOpacity * 100)}%</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  [0.58, 'Sutil'],
                  [0.82, 'Media'],
                  [1, 'Sólida'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => update({ controlOpacity: val })}
                  className={`py-1.5 rounded font-semibold cursor-pointer ${
                    Math.abs(layout.controlOpacity - val) < 0.08
                      ? 'bg-[#f5b841] text-[#0b1014]'
                      : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Radar size (2D) */}
          <div>
            <div className="font-semibold mb-1.5">Tamaño del radar (2D)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['sm', 'Chico'],
                  ['md', 'Mediano'],
                  ['lg', 'Grande'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update({ radarSize: id })}
                  className={`py-1.5 rounded font-semibold cursor-pointer ${
                    layout.radarSize === id
                      ? 'bg-[#48c6ff] text-[#0b1014]'
                      : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-col gap-2 pt-1 border-t border-white/10">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="font-semibold">Mostrar barra rápida inferior (2D)</span>
              <input
                type="checkbox"
                checked={layout.showQuickBar}
                onChange={(e) => update({ showQuickBar: e.target.checked })}
                className="accent-[#f5b841] w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="font-semibold">Mostrar mira central en 3D</span>
              <input
                type="checkbox"
                checked={layout.showCrosshair3D}
                onChange={(e) => update({ showCrosshair3D: e.target.checked })}
                className="accent-[#f5b841] w-4 h-4"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-white/10 bg-[#121c24]">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_LAYOUT })}
            className="flex items-center gap-1.5 text-xs text-[#eef2f5]/70 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] text-xs font-bold cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
