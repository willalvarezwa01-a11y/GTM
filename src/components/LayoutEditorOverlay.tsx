import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Car,
  Check,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Footprints,
  Grid3x3,
  Move,
  Palette,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  applyCleanPreset,
  clamp,
  copyLayoutBetweenModes,
  getDefaultElement,
  getElementLayout,
  getMetaList,
  HudElementLayout,
  HudPanelStyle,
  HudRadiusStyle,
  LayoutConfig,
  LayoutElementId,
  LayoutElementMeta,
  LayoutPreviewContext,
  LayoutViewMode,
  mirrorLayoutElements,
  placedStyle,
} from '../game/layout';

interface LayoutEditorOverlayProps {
  layout: LayoutConfig;
  initialMode: LayoutViewMode;
  onChange: (next: LayoutConfig) => void;
  onClose: () => void;
}

type ElementFilter = 'all' | 'hud' | 'touch';

function renderPreviewVisual(meta: LayoutElementMeta, ctx: LayoutPreviewContext, accent: string) {
  switch (meta.id) {
    case 'info':
      return (
        <div className="w-full h-full px-2 py-1 flex flex-col justify-center text-left leading-tight">
          <div className="text-[9px] font-bold text-[#eef2f5] truncate">Av. Independencia</div>
          <div className="text-[7px] font-mono text-[#eef2f5]/70">DÍA 1 · 14:30 · Despejado</div>
        </div>
      );
    case 'money':
      return (
        <div className="w-full h-full px-2 py-1 flex items-center justify-between gap-2">
          <span className="font-mono font-bold text-[12px] text-[#38d36e]">$1,250</span>
          <span className="text-[9px] tracking-tight" style={{ color: accent }}>
            ★★☆☆☆
          </span>
        </div>
      );
    case 'topActions':
      return (
        <div className="flex items-center gap-1 px-1 text-[7px] font-bold">
          {['3D', 'MAPA', 'CEL', 'MOCH', 'RAD', 'AJ'].map((lbl) => (
            <span
              key={lbl}
              className="px-1.5 py-1 rounded bg-[#14202b] border border-white/20 text-[#eef2f5]/90"
            >
              {lbl}
            </span>
          ))}
        </div>
      );
    case 'missionToast':
      return (
        <div
          className="w-full h-full px-2 py-1 flex flex-col justify-center items-center text-center leading-tight"
          style={{ borderColor: accent }}
        >
          <span className="text-[8px] font-bold truncate max-w-full" style={{ color: accent }}>
            MISIÓN: Patrullar Centro · 120m
          </span>
          <span className="text-[7px] text-[#eef2f5]/75">+$350 · Avisos del juego</span>
        </div>
      );
    case 'contextBanner':
      return (
        <div className="flex items-center gap-1.5 px-2 text-[8px] font-bold">
          <span
            className="px-1.5 py-0.5 rounded bg-[#0d1822] border text-[#eef2f5]"
            style={{ borderColor: accent }}
          >
            [E] Interactuar
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#0f2938] border border-[#48c6ff]/70 text-[#7dd3fc]">
            Arrestar
          </span>
        </div>
      );
    case 'crosshair':
      return (
        <div className="relative w-9 h-9 flex items-center justify-center">
          <span className="absolute w-7 h-[1.5px] bg-white/80" />
          <span className="absolute h-7 w-[1.5px] bg-white/80" />
          <span
            className="w-2.5 h-2.5 rounded-full border-2"
            style={{ borderColor: accent }}
          />
        </div>
      );
    case 'radar':
      return (
        <div className="w-full h-full p-1.5 flex flex-col justify-between bg-[#0e1a24]/80 rounded">
          <div className="flex-1 rounded border border-white/15 bg-[linear-gradient(135deg,#183044_25%,#234538_55%,#1b2c3b_100%)] relative overflow-hidden">
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#48c6ff] shadow" />
          </div>
          <div className="flex justify-between text-[7px] font-mono text-white/80 pt-0.5">
            <span>CENTRO</span>
            <span style={{ color: accent }}>95m</span>
          </div>
        </div>
      );
    case 'vitals':
      return (
        <div className="w-full h-full px-2 py-1.5 flex flex-col justify-center gap-1">
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div className="w-[82%] h-full bg-[#38d36e]" />
          </div>
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div className="w-[55%] h-full bg-[#48c6ff]" />
          </div>
          <div className="h-1 rounded-full bg-white/15 overflow-hidden">
            <div className="w-[70%] h-full" style={{ backgroundColor: accent }} />
          </div>
        </div>
      );
    case 'quickBar':
      return (
        <div className="flex items-center gap-1 px-1 text-[7px] font-bold">
          <span className="px-1.5 py-1 rounded bg-[#1a2630] border border-white/15" style={{ color: accent }}>
            Refuerzos
          </span>
          <span className="px-1.5 py-1 rounded bg-[#1a2630] border border-white/15 text-[#eef2f5]">
            Auto
          </span>
          <span className="px-1.5 py-1 rounded bg-[#1a2630] border border-white/15 text-[#48c6ff]">
            R
          </span>
          <span className="px-1.5 py-1 rounded bg-[#1a2630] border border-white/15 text-[#38d36e]">
            Q
          </span>
          <span className="px-1.5 py-1 rounded bg-[#1a2630] border border-white/15 text-[#eef2f5]">
            C
          </span>
        </div>
      );
    case 'dock':
      return (
        <div className="flex items-center gap-1 px-1 text-[7px] font-bold">
          <span className="px-1.5 py-1 rounded bg-[#1a2630] border border-white/15 text-[#eef2f5]">
            Zonas
          </span>
          <span className="px-1.5 py-1 rounded text-[#0b1014]" style={{ backgroundColor: accent }}>
            Subir/Bajar
          </span>
          <span className="px-1.5 py-1 rounded bg-[#0f2938] border border-[#48c6ff]/70 text-[#7dd3fc]">
            Arrestar
          </span>
        </div>
      );
    case 'statusReadout':
      return ctx === 'vehicle' ? (
        <div className="w-full h-full px-2 py-1 flex items-center justify-between gap-2">
          <div>
            <div className="text-[12px] font-mono font-bold text-[#eef2f5] leading-none">86 km/h</div>
            <div className="text-[7px] font-mono text-white/60">PATRULLA · G3</div>
          </div>
          <span className="text-[8px] font-mono font-bold" style={{ color: accent }}>
            74%
          </span>
        </div>
      ) : (
        <div className="w-full h-full px-2 py-1 flex flex-col justify-center leading-tight">
          <span className="text-[8px] font-bold text-[#eef2f5]">Pistola 9mm</span>
          <span className="text-[10px] font-mono font-bold" style={{ color: accent }}>
            15 / 60
          </span>
        </div>
      );
    case 'leftControl':
      return ctx === 'vehicle' ? (
        <div className="w-[82px] h-[82px] rounded-full border-[10px] border-[#26313d] flex items-center justify-center relative bg-black/25">
          <span
            className="absolute -top-[10px] w-2.5 h-3.5 rounded"
            style={{ backgroundColor: accent }}
          />
          <span
            className="w-7 h-7 rounded-full bg-[#18212b] border text-[8px] font-mono font-bold flex items-center justify-center"
            style={{ borderColor: accent, color: accent }}
          >
            VOL
          </span>
        </div>
      ) : (
        <div className="w-[74px] h-[74px] rounded-full border-2 border-white/40 bg-black/35 flex items-center justify-center">
          <div className="w-9 h-9 rounded-full bg-[#1d2732] border-2 border-white/80 flex items-center justify-center text-[10px] font-black text-white">
            L
          </div>
        </div>
      );
    case 'rightControl':
      return (
        <div className="relative w-[78px] h-[78px]">
          <span className="absolute left-1/2 top-0 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1e1b09] border border-[#eab308] text-[#facc15] text-[9px] font-black flex items-center justify-center">
            Y
          </span>
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#0d192b] border border-[#3b82f6] text-[#60a5fa] text-[9px] font-black flex items-center justify-center">
            X
          </span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#2a0f12] border border-[#ef4444] text-[#f87171] text-[9px] font-black flex items-center justify-center">
            B
          </span>
          <span className="absolute left-1/2 bottom-0 -translate-x-1/2 w-6 h-6 rounded-full bg-[#0b2314] border border-[#22c55e] text-[#4ade80] text-[9px] font-black flex items-center justify-center">
            A
          </span>
        </div>
      );
    case 'pedals':
      return (
        <div className="flex items-end gap-2">
          <div className="w-10 h-14 rounded-lg border border-[#ef4444]/80 bg-[#1a1d22]/90 flex items-end justify-center pb-1.5 text-[7px] font-black text-[#f87171]">
            FRENO
          </div>
          <div className="w-10 h-20 rounded-lg border border-[#22c55e]/80 bg-[#1a1d22]/90 flex items-end justify-center pb-1.5 text-[8px] font-black text-[#4ade80]">
            GAS
          </div>
        </div>
      );
    case 'shifter':
      return (
        <div
          className="flex flex-col items-center gap-0.5 px-1.5 py-1 rounded bg-black/55 border border-white/25 text-[7px] font-mono font-bold"
          style={{ color: accent }}
        >
          <span>AUTO/MAN</span>
          <div className="flex items-center gap-1">
            <div className="flex flex-col leading-tight text-white/75">
              <span>5</span>
              <span>4</span>
              <span>3</span>
              <span>2</span>
              <span>1</span>
              <span>N</span>
              <span className="text-[#fca5a5]">R</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="px-1 rounded bg-white/15">+</span>
              <span
                className="px-1 rounded border"
                style={{ borderColor: accent, backgroundColor: 'rgba(255,255,255,0.1)' }}
              >
                N
              </span>
              <span className="px-1 rounded bg-white/15">-</span>
            </div>
          </div>
        </div>
      );
    case 'vehicleActions':
      return (
        <div className="flex items-center gap-1.5">
          {[
            ['Y', '#eab308'],
            ['X', '#3b82f6'],
            ['B', '#ef4444'],
            ['A', '#22c55e'],
          ].map(([lbl, col]) => (
            <span
              key={lbl}
              className="w-7 h-7 rounded-full border bg-black/60 text-[10px] font-black flex items-center justify-center"
              style={{ borderColor: col, color: col }}
            >
              {lbl}
            </span>
          ))}
        </div>
      );
    case 'quickVehicle':
      return (
        <div className="flex items-center gap-1 text-[8px] font-bold">
          <span
            className="px-1.5 py-1 rounded text-[#0b1014]"
            style={{ backgroundColor: accent }}
          >
            Subir/Bajar
          </span>
          <span className="px-1.5 py-1 rounded bg-[#0b1014]/90 border border-[#ff595e]/70 text-[#fca5a5]">
            Sirena
          </span>
          <span className="px-1.5 py-1 rounded bg-[#0f2938]/90 border border-[#48c6ff]/70 text-[#7dd3fc]">
            Arrestar
          </span>
        </div>
      );
    default:
      return (
        <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-[#eef2f5]/90 px-2 text-center leading-tight">
          <Move className="w-3 h-3 opacity-70 shrink-0" />
          <span>{meta.shortLabel}</span>
        </div>
      );
  }
}

export function LayoutEditorOverlay({
  layout,
  initialMode,
  onChange,
  onClose,
}: LayoutEditorOverlayProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: LayoutElementId;
    pointerId: number;
    grabX: number;
    grabY: number;
    elW: number;
    elH: number;
  } | null>(null);

  const [mode, setMode] = useState<LayoutViewMode>(initialMode);
  const [context, setContext] = useState<LayoutPreviewContext>('onFoot');
  const [filter, setFilter] = useState<ElementFilter>('all');
  const [showStyle, setShowStyle] = useState(false);
  const [selectedId, setSelectedId] = useState<LayoutElementId>('info');
  const [snapGrid, setSnapGrid] = useState(true);
  const [toolbarTop, setToolbarTop] = useState(true);
  const [copiedNote, setCopiedNote] = useState<string | null>(null);

  const metas = getMetaList(mode).filter(
    (m) =>
      (m.context === 'always' || m.context === context) &&
      (filter === 'all' || m.category === filter)
  );

  const selectedMeta = metas.find((m) => m.id === selectedId) ?? metas[0];
  const selectedPos = selectedMeta
    ? getElementLayout(layout, mode, selectedMeta.id)
    : getElementLayout(layout, mode, 'info');

  const writeElement = (id: LayoutElementId, patch: Partial<HudElementLayout>) => {
    const key = mode === '3d' ? 'elements3d' : 'elements2d';
    const cur = getElementLayout(layout, mode, id);
    const nextEl: HudElementLayout = {
      ...cur,
      ...patch,
    };
    const nextLayout: LayoutConfig = {
      ...layout,
      [key]: {
        ...layout[key],
        [id]: nextEl,
      },
    };
    if (mode === '2d' && id === 'quickBar' && typeof patch.hidden === 'boolean') {
      nextLayout.showQuickBar = !patch.hidden;
    }
    if (mode === '3d' && id === 'crosshair' && typeof patch.hidden === 'boolean') {
      nextLayout.showCrosshair3D = !patch.hidden;
    }
    onChange(nextLayout);
  };

  const handleMirrorAll = () => {
    const key = mode === '3d' ? 'elements3d' : 'elements2d';
    onChange({
      ...layout,
      swapSides: false,
      [key]: mirrorLayoutElements(layout, mode),
    });
  };

  const handleCopyOtherMode = () => {
    const target: LayoutViewMode = mode === '2d' ? '3d' : '2d';
    const key = target === '3d' ? 'elements3d' : 'elements2d';
    onChange({
      ...layout,
      [key]: copyLayoutBetweenModes(layout, mode, target),
    });
    setCopiedNote(`Copiado a ${target.toUpperCase()}`);
    window.setTimeout(() => setCopiedNote(null), 1600);
  };

  const handleApplyClean = () => {
    const key = mode === '3d' ? 'elements3d' : 'elements2d';
    onChange({
      ...layout,
      [key]: applyCleanPreset(layout, mode),
      ...(mode === '2d' ? { showQuickBar: false } : {}),
    });
  };

  const handleResetMode = () => {
    const key = mode === '3d' ? 'elements3d' : 'elements2d';
    onChange({
      ...layout,
      swapSides: false,
      [key]: {},
      ...(mode === '2d' ? { showQuickBar: true } : { showCrosshair3D: true }),
    });
  };

  const beginDrag = (e: React.PointerEvent<HTMLDivElement>, id: LayoutElementId) => {
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setSelectedId(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      grabX: e.clientX - rect.left,
      grabY: e.clientY - rect.top,
      elW: rect.width,
      elH: rect.height,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const stage = stageRef.current;
    if (!d || !stage || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const sr = stage.getBoundingClientRect();
    const availW = Math.max(1, sr.width - d.elW);
    const availH = Math.max(1, sr.height - d.elH);
    const lx = clamp(e.clientX - sr.left - d.grabX, 0, availW);
    const ly = clamp(e.clientY - sr.top - d.grabY, 0, availH);
    let x = (lx / availW) * 100;
    let y = (ly / availH) * 100;
    if (snapGrid) {
      x = Math.round(x / 2) * 2;
      y = Math.round(y / 2) * 2;
    } else {
      x = Math.round(x * 10) / 10;
      y = Math.round(y * 10) / 10;
    }
    writeElement(d.id, { x: clamp(x, 0, 100), y: clamp(y, 0, 100) });
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#06090c]/74 backdrop-blur-[2px] select-none touch-none overflow-hidden">
      {snapGrid && (
        <div
          className="fixed inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)',
            backgroundSize: '10% 10%',
          }}
        />
      )}

      {/* Center guide cross */}
      <div
        className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-px opacity-25 pointer-events-none"
        style={{ backgroundColor: layout.hudAccent }}
      />
      <div
        className="fixed inset-x-0 top-1/2 -translate-y-1/2 h-px opacity-25 pointer-events-none"
        style={{ backgroundColor: layout.hudAccent }}
      />

      {/* Safe-area draggable stage */}
      <div ref={stageRef} className="fixed inset-2.5 sm:inset-3.5 pointer-events-none">
        {metas.map((meta) => {
          const pos = getElementLayout(layout, mode, meta.id);
          const isSel = selectedMeta?.id === meta.id;
          const extraScale = meta.category === 'hud' ? layout.hudScale : layout.controlScale;
          const extraOpacity =
            (meta.category === 'hud' ? layout.hudOpacity : layout.controlOpacity) *
            (pos.hidden ? 0.28 : 1);
          return (
            <div
              key={`${mode}-${meta.id}`}
              style={{
                ...placedStyle(pos, extraScale, extraOpacity, isSel ? 45 : 20),
                width: `${meta.previewW}px`,
                height: `${meta.previewH}px`,
                borderColor: isSel ? layout.hudAccent : undefined,
              }}
              onPointerDown={(e) => beginDrag(e, meta.id)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onLostPointerCapture={() => {
                dragRef.current = null;
              }}
              className={`pointer-events-auto border-2 border-dashed flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-shadow touch-none ${
                meta.category === 'hud' ? 'hud-surface' : 'rounded-xl bg-[#0b1014]/72'
              } ${
                isSel
                  ? 'shadow-[0_0_20px_rgba(245,184,65,0.4)]'
                  : 'border-white/30 hover:border-white/55'
              }`}
              aria-label={`Mover ${meta.label}`}
            >
              <span
                className="absolute -top-2.5 left-1.5 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wide bg-[#0b1014] border truncate max-w-[95%] pointer-events-none"
                style={{
                  borderColor: isSel ? layout.hudAccent : meta.accent,
                  color: isSel ? layout.hudAccent : meta.accent,
                }}
              >
                {meta.shortLabel}
                {pos.hidden ? ' · OCULTO' : ''}
              </span>

              <div className="pointer-events-none w-full h-full flex items-center justify-center">
                {renderPreviewVisual(meta, context, layout.hudAccent)}
              </div>

              <span className="absolute bottom-0.5 right-1 text-[7px] font-mono text-white/55 pointer-events-none">
                {Math.round(pos.x)}%,{Math.round(pos.y)}%
              </span>
            </div>
          );
        })}
      </div>

      {/* Floating Compact Editor Toolbar (flippable top / bottom) */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-[80] w-[min(96vw,840px)] max-h-[48dvh] overflow-y-auto gtm-scroll rounded-xl bg-[#0d141b]/95 border border-white/20 shadow-2xl p-2 sm:p-2.5 [@media(max-height:460px)]:p-1.5 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 pointer-events-auto ${
          toolbarTop
            ? 'top-2 [@media(max-height:460px)]:top-1.5'
            : 'bottom-2 [@media(max-height:460px)]:bottom-1.5'
        }`}
      >
        {/* Top row: mode, context, filter, utility actions, Done */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {/* Mode toggle 2D / 3D */}
            <div className="flex rounded-md overflow-hidden border border-white/15 bg-[#080d12]">
              {(['2d', '3d'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-2 py-1 font-bold uppercase cursor-pointer ${
                    mode === m
                      ? 'text-[#0b1014]'
                      : 'text-[#eef2f5]/75 hover:text-white'
                  }`}
                  style={mode === m ? { backgroundColor: layout.hudAccent } : undefined}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Context toggle On Foot / Vehicle */}
            <div className="flex rounded-md overflow-hidden border border-white/15 bg-[#080d12]">
              <button
                type="button"
                onClick={() => setContext('onFoot')}
                className={`flex items-center gap-1 px-2 py-1 font-bold cursor-pointer ${
                  context === 'onFoot' ? 'bg-[#48c6ff] text-[#0b1014]' : 'text-[#eef2f5]/75'
                }`}
              >
                <Footprints className="w-3 h-3" />
                <span className="hidden sm:inline">A pie</span>
              </button>
              <button
                type="button"
                onClick={() => setContext('vehicle')}
                className={`flex items-center gap-1 px-2 py-1 font-bold cursor-pointer ${
                  context === 'vehicle' ? 'bg-[#48c6ff] text-[#0b1014]' : 'text-[#eef2f5]/75'
                }`}
              >
                <Car className="w-3 h-3" />
                <span className="hidden sm:inline">Auto</span>
              </button>
            </div>

            {/* Filter tabs: Todo / HUD / Controles */}
            <div className="flex rounded-md overflow-hidden border border-white/15 bg-[#080d12]">
              {(
                [
                  ['all', 'Todo'],
                  ['hud', 'HUD'],
                  ['touch', 'Controles'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2 py-1 font-bold cursor-pointer ${
                    filter === id ? 'bg-white/20 text-white' : 'text-[#eef2f5]/65 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setShowStyle((p) => !p)}
              title="Cambiar estilo visual global (panel, esquinas, acento)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md border font-semibold cursor-pointer ${
                showStyle
                  ? 'text-[#0b1014] border-transparent'
                  : 'bg-[#17222c] hover:bg-[#223240] border-white/15 text-[#eef2f5]'
              }`}
              style={showStyle ? { backgroundColor: layout.hudAccent } : undefined}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Estilo</span>
            </button>
            <button
              type="button"
              onClick={handleMirrorAll}
              title="Invertir toda la pantalla izquierda ↔ derecha"
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#17222c] hover:bg-[#223240] border border-white/15 font-semibold cursor-pointer"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5 text-[#48c6ff]" />
              <span className="hidden md:inline">Espejar</span>
            </button>
            <button
              type="button"
              onClick={handleCopyOtherMode}
              title={`Copiar posiciones de ${mode.toUpperCase()} a ${mode === '2d' ? '3D' : '2D'}`}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#17222c] hover:bg-[#223240] border border-white/15 font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#f5b841]" />
              <span className="hidden md:inline">
                {copiedNote || `→ ${mode === '2d' ? '3D' : '2D'}`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSnapGrid((prev) => !prev)}
              title="Ajustar a cuadrícula"
              className={`p-1.5 rounded-md border cursor-pointer ${
                snapGrid
                  ? 'bg-[#f5b841]/20 border-[#f5b841]/60 text-[#f5b841]'
                  : 'bg-[#17222c] border-white/15 text-[#eef2f5]/70'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setToolbarTop((prev) => !prev)}
              title="Mover barra arriba / abajo"
              className="p-1.5 rounded-md bg-[#17222c] hover:bg-[#223240] border border-white/15 text-[#eef2f5]/85 cursor-pointer"
            >
              {toolbarTop ? <ArrowDown className="w-3.5 h-3.5" /> : <ArrowUp className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleResetMode}
              title={`Restablecer layout ${mode.toUpperCase()}`}
              className="p-1.5 rounded-md bg-[#17222c] hover:bg-[#2a1719] border border-white/15 text-[#fca5a5] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1 rounded-md text-[#0b1014] font-black cursor-pointer"
              style={{ backgroundColor: layout.hudAccent }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Listo</span>
            </button>
          </div>
        </div>

        {/* Live Global Interface Style Drawer */}
        {showStyle && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1.5 border-t border-white/10 text-[10px]">
            <div className="flex items-center gap-1">
              <span className="text-[#eef2f5]/65">Panel:</span>
              {(
                [
                  ['cristal', 'Cristal'],
                  ['solido', 'Sólido'],
                  ['minimal', 'Minimal'],
                ] as [HudPanelStyle, string][]
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChange({ ...layout, hudPanelStyle: st })}
                  className={`px-2 py-0.5 rounded border font-semibold cursor-pointer ${
                    layout.hudPanelStyle === st
                      ? 'text-[#0b1014] border-transparent'
                      : 'bg-[#17222c] border-white/15 text-[#eef2f5]/80'
                  }`}
                  style={
                    layout.hudPanelStyle === st ? { backgroundColor: layout.hudAccent } : undefined
                  }
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[#eef2f5]/65">Borde:</span>
              {(
                [
                  ['recto', 'Recto'],
                  ['suave', 'Suave'],
                  ['redondo', 'Redondo'],
                ] as [HudRadiusStyle, string][]
              ).map(([rd, lbl]) => (
                <button
                  key={rd}
                  type="button"
                  onClick={() => onChange({ ...layout, hudRadius: rd })}
                  className={`px-2 py-0.5 rounded border font-semibold cursor-pointer ${
                    layout.hudRadius === rd
                      ? 'bg-[#48c6ff] text-[#0b1014] border-transparent'
                      : 'bg-[#17222c] border-white/15 text-[#eef2f5]/80'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[#eef2f5]/65">Acento:</span>
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.color}
                  type="button"
                  title={p.label}
                  onClick={() => onChange({ ...layout, hudAccent: p.color })}
                  className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                    layout.hudAccent === p.color ? 'scale-110 border-white' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: p.color }}
                />
              ))}
            </div>

            <label className="flex items-center gap-1.5 min-w-[118px] flex-1">
              <span className="text-[#eef2f5]/65 shrink-0">HUD Tam</span>
              <input
                type="range"
                min={70}
                max={135}
                value={Math.round(layout.hudScale * 100)}
                onChange={(e) =>
                  onChange({ ...layout, hudScale: Number(e.target.value) / 100 })
                }
                className="flex-1 accent-[#f5b841] h-1.5 cursor-pointer"
              />
              <span className="font-mono w-8 text-right">{Math.round(layout.hudScale * 100)}%</span>
            </label>

            <label className="flex items-center gap-1.5 min-w-[118px] flex-1">
              <span className="text-[#eef2f5]/65 shrink-0">HUD Opac</span>
              <input
                type="range"
                min={30}
                max={100}
                value={Math.round(layout.hudOpacity * 100)}
                onChange={(e) =>
                  onChange({ ...layout, hudOpacity: Number(e.target.value) / 100 })
                }
                className="flex-1 accent-[#48c6ff] h-1.5 cursor-pointer"
              />
              <span className="font-mono w-8 text-right">
                {Math.round(layout.hudOpacity * 100)}%
              </span>
            </label>

            <button
              type="button"
              onClick={handleApplyClean}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#1a2732] hover:bg-[#243645] border border-white/15 font-semibold text-[#eef2f5] cursor-pointer"
              title="Ocultar avisos y barra rápida para una vista más limpia"
            >
              <Sparkles className="w-3 h-3 text-[#48c6ff]" />
              Limpio
            </button>
          </div>
        )}

        {/* Selected element fine controls */}
        {selectedMeta && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1.5 border-t border-white/10 text-[10px]">
            <div className="font-bold truncate max-w-[195px]" style={{ color: layout.hudAccent }}>
              {selectedMeta.label}
            </div>

            <label className="flex items-center gap-1.5 flex-1 min-w-[118px]">
              <span className="text-[#eef2f5]/70 shrink-0">Tam</span>
              <input
                type="range"
                min={55}
                max={155}
                value={Math.round(selectedPos.scale * 100)}
                onChange={(e) =>
                  writeElement(selectedMeta.id, { scale: Number(e.target.value) / 100 })
                }
                className="flex-1 accent-[#f5b841] h-1.5 cursor-pointer"
              />
              <span className="font-mono w-8 text-right">{Math.round(selectedPos.scale * 100)}%</span>
            </label>

            <label className="flex items-center gap-1.5 flex-1 min-w-[118px]">
              <span className="text-[#eef2f5]/70 shrink-0">Opac</span>
              <input
                type="range"
                min={25}
                max={100}
                value={Math.round(selectedPos.opacity * 100)}
                onChange={(e) =>
                  writeElement(selectedMeta.id, { opacity: Number(e.target.value) / 100 })
                }
                className="flex-1 accent-[#48c6ff] h-1.5 cursor-pointer"
              />
              <span className="font-mono w-8 text-right">
                {Math.round(selectedPos.opacity * 100)}%
              </span>
            </label>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  writeElement(selectedMeta.id, {
                    x: clamp(Math.round((100 - selectedPos.x) * 10) / 10, 0, 100),
                  })
                }
                title="Cambiar de lado solo este elemento"
                className="flex items-center gap-1 px-2 py-1 rounded bg-[#17222c] hover:bg-[#223240] border border-white/15 font-semibold cursor-pointer"
              >
                <ArrowLeftRight className="w-3 h-3 text-[#48c6ff]" />
                Lado
              </button>
              {selectedMeta.hideable && (
                <button
                  type="button"
                  onClick={() =>
                    writeElement(selectedMeta.id, { hidden: !selectedPos.hidden })
                  }
                  className={`flex items-center gap-1 px-2 py-1 rounded border font-semibold cursor-pointer ${
                    selectedPos.hidden
                      ? 'bg-[#2a1719] border-[#ff595e]/50 text-[#fca5a5]'
                      : 'bg-[#17222c] border-white/15 text-[#eef2f5]'
                  }`}
                >
                  {selectedPos.hidden ? (
                    <>
                      <EyeOff className="w-3 h-3" />
                      Oculto
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3" />
                      Visible
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  writeElement(selectedMeta.id, { ...getDefaultElement(mode, selectedMeta.id) })
                }
                title="Restablecer solo este elemento"
                className="px-2 py-1 rounded bg-[#17222c] hover:bg-[#223240] border border-white/15 font-semibold text-[#eef2f5]/80 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
