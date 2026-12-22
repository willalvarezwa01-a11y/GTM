import {
  Copy,
  Download,
  FlipHorizontal2,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  applyCleanPreset,
  applyCompactPreset,
  copyLayoutBetweenModes,
  DEFAULT_LAYOUT,
  HudPanelStyle,
  HudRadiusStyle,
  LayoutConfig,
  LayoutViewMode,
  loadLayoutConfig,
  mirrorLayoutElements,
  RadarSize,
  saveLayoutConfig,
  TouchMode,
} from '../game/layout';
import { PWAInstallButton } from './PWAInstallButton';

export type { LayoutConfig, RadarSize, TouchMode };
export { DEFAULT_LAYOUT, loadLayoutConfig, saveLayoutConfig };

interface LayoutSettingsModalProps {
  layout: LayoutConfig;
  currentMode: LayoutViewMode;
  isFullscreen: boolean;
  onChange: (next: LayoutConfig) => void;
  onOpenEditor: (mode: LayoutViewMode) => void;
  onToggleFullscreen: () => void;
  onOpenUpdates: () => void;
  onClose: () => void;
}

export function LayoutSettingsModal({
  layout,
  currentMode,
  isFullscreen,
  onChange,
  onOpenEditor,
  onToggleFullscreen,
  onOpenUpdates,
  onClose,
}: LayoutSettingsModalProps) {
  const update = (patch: Partial<LayoutConfig>) => onChange({ ...layout, ...patch });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="w-full max-w-md [@media(max-height:520px)]:max-w-xl max-h-[94dvh] flex flex-col rounded-lg bg-[#0d141a] border border-white/15 text-[#eef2f5] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 sm:py-3 border-b border-white/10 bg-[#121c24] shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#f5b841]" />
            <h2 className="text-sm font-bold tracking-wide">Pantalla y Layout (2D y 3D)</h2>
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

        <div className="gtm-scroll flex-1 p-3 sm:p-4 flex flex-col gap-3 sm:gap-4 overflow-y-auto text-xs">
          {/* Interactive drag-and-drop layout editor launchers */}
          <div className="rounded-lg bg-[#121d27] border border-[#f5b841]/40 p-3 flex flex-col gap-2">
            <div className="font-bold text-[#f5b841] flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5" />
              Reacomodar toda la pantalla
            </div>
            <p className="text-[11px] text-[#eef2f5]/70 leading-snug">
              Arrastra libremente volante, joystick, pedales, palanca, botones X/Y/B/A, minimapa, vida, dinero y barra de acciones.
            </p>
            <div className="grid grid-cols-2 gap-1.5 mt-0.5">
              <button
                type="button"
                onClick={() => onOpenEditor('2d')}
                className={`py-2 rounded-md font-bold cursor-pointer transition-colors ${
                  currentMode === '2d'
                    ? 'bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014]'
                    : 'bg-[#1b2936] hover:bg-[#243647] text-[#eef2f5] border border-white/15'
                }`}
              >
                Editar Layout 2D
              </button>
              <button
                type="button"
                onClick={() => onOpenEditor('3d')}
                className={`py-2 rounded-md font-bold cursor-pointer transition-colors ${
                  currentMode === '3d'
                    ? 'bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014]'
                    : 'bg-[#1b2936] hover:bg-[#243647] text-[#eef2f5] border border-white/15'
                }`}
              >
                Editar Layout 3D
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...layout,
                    swapSides: false,
                    elements2d: mirrorLayoutElements(layout, '2d'),
                    elements3d: mirrorLayoutElements(layout, '3d'),
                  })
                }
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-[#17222b] hover:bg-[#21313e] text-[#7dd3fc] font-semibold cursor-pointer"
              >
                <FlipHorizontal2 className="w-3 h-3" />
                Espejar
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...layout,
                    elements2d: applyCompactPreset(layout, '2d'),
                    elements3d: applyCompactPreset(layout, '3d'),
                  })
                }
                className="py-1.5 rounded bg-[#17222b] hover:bg-[#21313e] text-[#eef2f5] font-semibold cursor-pointer"
              >
                Compacto
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...layout,
                    showQuickBar: false,
                    elements2d: applyCleanPreset(layout, '2d'),
                    elements3d: applyCleanPreset(layout, '3d'),
                  })
                }
                className="py-1.5 rounded bg-[#17222b] hover:bg-[#21313e] text-[#38d36e] font-semibold cursor-pointer"
              >
                Limpio
              </button>
              <button
                type="button"
                onClick={() => {
                  const target: LayoutViewMode = currentMode === '2d' ? '3d' : '2d';
                  const key = target === '3d' ? 'elements3d' : 'elements2d';
                  onChange({
                    ...layout,
                    [key]: copyLayoutBetweenModes(layout, currentMode, target),
                  });
                }}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-[#17222b] hover:bg-[#21313e] text-[#f5b841] font-semibold cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {currentMode.toUpperCase()} → {currentMode === '2d' ? '3D' : '2D'}
              </button>
            </div>
          </div>

          {/* Global Interface Style */}
          <div className="rounded-lg bg-[#101922] border border-white/12 p-3 flex flex-col gap-2.5">
            <div className="font-bold text-[#eef2f5]">Estilo de toda la interfaz (2D y 3D)</div>

            <div>
              <div className="text-[11px] text-[#eef2f5]/65 mb-1">Estilo de paneles</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['cristal', 'Cristal'],
                    ['solido', 'Sólido'],
                    ['minimal', 'Minimal'],
                  ] as [HudPanelStyle, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => update({ hudPanelStyle: id })}
                    className={`py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                      layout.hudPanelStyle === id
                        ? 'text-[#0b1014]'
                        : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                    }`}
                    style={
                      layout.hudPanelStyle === id
                        ? { backgroundColor: layout.hudAccent }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#eef2f5]/65 mb-1">Esquinas</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['recto', 'Recto'],
                    ['suave', 'Suave'],
                    ['redondo', 'Redondo'],
                  ] as [HudRadiusStyle, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => update({ hudRadius: id })}
                    className={`py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                      layout.hudRadius === id
                        ? 'bg-[#48c6ff] text-[#0b1014]'
                        : 'bg-[#17222b] text-[#eef2f5]/80 hover:bg-[#21313e]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#eef2f5]/65 mb-1.5">Color de acento</div>
              <div className="flex items-center gap-2">
                {ACCENT_PRESETS.map((p) => (
                  <button
                    key={p.color}
                    type="button"
                    onClick={() => update({ hudAccent: p.color })}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                      layout.hudAccent === p.color
                        ? 'border-white bg-white/10 text-white'
                        : 'border-white/15 bg-[#17222b] text-[#eef2f5]/75'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/30"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="hidden sm:inline">{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[11px]">Escala global HUD</span>
                  <span className="font-mono text-[#f5b841] text-[11px]">
                    {Math.round(layout.hudScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={135}
                  value={Math.round(layout.hudScale * 100)}
                  onChange={(e) => update({ hudScale: Number(e.target.value) / 100 })}
                  className="w-full accent-[#f5b841] cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[11px]">Opacidad global HUD</span>
                  <span className="font-mono text-[#48c6ff] text-[11px]">
                    {Math.round(layout.hudOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={Math.round(layout.hudOpacity * 100)}
                  onChange={(e) => update({ hudOpacity: Number(e.target.value) / 100 })}
                  className="w-full accent-[#48c6ff] cursor-pointer"
                />
              </div>
            </div>
          </div>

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

          {/* In-game Web & APK updater */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <div className="font-semibold">Actualizaciones del juego y APK</div>
              <div className="text-[11px] text-[#eef2f5]/60">
                Revisa nuevas versiones web o descarga el último APK sin perder tu partida
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenUpdates}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md font-bold cursor-pointer transition-colors shrink-0 bg-[#122a38] hover:bg-[#1a3c50] text-[#7dd3fc] border border-[#48c6ff]/40"
            >
              <Download className="w-3.5 h-3.5" />
              Buscar
            </button>
          </div>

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

          {/* Global Scale */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold">Escala global táctil</span>
              <span className="font-mono text-[#f5b841]">{Math.round(layout.controlScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={135}
              value={Math.round(layout.controlScale * 100)}
              onChange={(e) => update({ controlScale: Number(e.target.value) / 100 })}
              className="w-full accent-[#f5b841] cursor-pointer"
            />
          </div>

          {/* Global Opacity */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold">Opacidad global táctil</span>
              <span className="font-mono text-[#f5b841]">{Math.round(layout.controlOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={35}
              max={100}
              value={Math.round(layout.controlOpacity * 100)}
              onChange={(e) => update({ controlOpacity: Number(e.target.value) / 100 })}
              className="w-full accent-[#48c6ff] cursor-pointer"
            />
          </div>

          {/* Radar size */}
          <div>
            <div className="font-semibold mb-1.5">Tamaño del radar (2D y 3D)</div>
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
                onChange={(e) =>
                  onChange({
                    ...layout,
                    showQuickBar: e.target.checked,
                    elements2d: {
                      ...layout.elements2d,
                      ...(layout.elements2d.quickBar
                        ? {
                            quickBar: {
                              ...layout.elements2d.quickBar,
                              hidden: !e.target.checked,
                            },
                          }
                        : {}),
                    },
                  })
                }
                className="accent-[#f5b841] w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="font-semibold">Mostrar mira central en 3D</span>
              <input
                type="checkbox"
                checked={layout.showCrosshair3D}
                onChange={(e) =>
                  onChange({
                    ...layout,
                    showCrosshair3D: e.target.checked,
                    elements3d: {
                      ...layout.elements3d,
                      ...(layout.elements3d.crosshair
                        ? {
                            crosshair: {
                              ...layout.elements3d.crosshair,
                              hidden: !e.target.checked,
                            },
                          }
                        : {}),
                    },
                  })
                }
                className="accent-[#f5b841] w-4 h-4"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-white/10 bg-[#121c24]">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_LAYOUT, elements2d: {}, elements3d: {} })}
            className="flex items-center gap-1.5 text-xs text-[#eef2f5]/70 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer todo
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
