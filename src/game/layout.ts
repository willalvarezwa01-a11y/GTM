import type { CSSProperties } from 'react';

export type TouchMode = 'auto' | 'always' | 'off';
export type RadarSize = 'sm' | 'md' | 'lg';
export type LayoutViewMode = '2d' | '3d';
export type LayoutPreviewContext = 'onFoot' | 'vehicle';
export type HudPanelStyle = 'cristal' | 'solido' | 'minimal';
export type HudRadiusStyle = 'recto' | 'suave' | 'redondo';
export type HudAccentPreset = '#f5b841' | '#48c6ff' | '#38d36e' | '#ff595e' | '#eef2f5';

export const ACCENT_PRESETS: { color: HudAccentPreset; label: string }[] = [
  { color: '#f5b841', label: 'Ámbar' },
  { color: '#48c6ff', label: 'Cian' },
  { color: '#38d36e', label: 'Verde' },
  { color: '#ff595e', label: 'Rojo' },
  { color: '#eef2f5', label: 'Blanco' },
];

export type LayoutElementId =
  | 'info'
  | 'money'
  | 'topActions'
  | 'missionToast'
  | 'contextBanner'
  | 'crosshair'
  | 'radar'
  | 'vitals'
  | 'quickBar'
  | 'dock'
  | 'statusReadout'
  | 'leftControl'
  | 'quickVehicle'
  | 'rightControl'
  | 'pedals'
  | 'shifter'
  | 'vehicleActions';

export interface HudElementLayout {
  /** 0..100 anchored percentage inside the safe viewport container */
  x: number;
  /** 0..100 anchored percentage inside the safe viewport container */
  y: number;
  /** 0.5..1.65 multiplier */
  scale: number;
  /** 0.2..1.0 opacity */
  opacity: number;
  /** Whether the user hid this element */
  hidden?: boolean;
}

export type LayoutElementsMap = Partial<Record<LayoutElementId, HudElementLayout>>;

export interface LayoutElementMeta {
  id: LayoutElementId;
  label: string;
  shortLabel: string;
  category: 'hud' | 'touch';
  context: 'always' | 'onFoot' | 'vehicle';
  previewW: number;
  previewH: number;
  hideable: boolean;
  accent: string;
}

export const LAYOUT_ELEMENTS_2D: LayoutElementMeta[] = [
  { id: 'info', label: 'Ubicación / Hora / Clima', shortLabel: 'UBICACIÓN / HORA', category: 'hud', context: 'always', previewW: 176, previewH: 48, hideable: true, accent: '#eef2f5' },
  { id: 'money', label: 'Dinero y Estrellas', shortLabel: 'DINERO / ★', category: 'hud', context: 'always', previewW: 140, previewH: 40, hideable: true, accent: '#38d36e' },
  { id: 'topActions', label: 'Botones sup. (3D / Mapa / Cel / Radio)', shortLabel: 'BOTONES SUP.', category: 'hud', context: 'always', previewW: 244, previewH: 36, hideable: true, accent: '#f5b841' },
  { id: 'missionToast', label: 'Misión / Historia / Avisos', shortLabel: 'MISIÓN / TOAST', category: 'hud', context: 'always', previewW: 206, previewH: 44, hideable: true, accent: '#f5b841' },
  { id: 'contextBanner', label: 'Aviso contextual / Arrestar', shortLabel: 'ACCIÓN / ARRESTO', category: 'hud', context: 'always', previewW: 192, previewH: 38, hideable: true, accent: '#48c6ff' },
  { id: 'radar', label: 'Minimapa / Radar', shortLabel: 'RADAR', category: 'hud', context: 'always', previewW: 142, previewH: 102, hideable: true, accent: '#48c6ff' },
  { id: 'vitals', label: 'Vida, Chaleco y Estamina', shortLabel: 'VIDA / CHALECO', category: 'hud', context: 'always', previewW: 142, previewH: 50, hideable: true, accent: '#38d36e' },
  { id: 'quickBar', label: 'Barra rápida (Refuerzos / Auto / R / Q / C)', shortLabel: 'BARRA RÁPIDA', category: 'hud', context: 'always', previewW: 214, previewH: 34, hideable: true, accent: '#f5b841' },
  { id: 'statusReadout', label: 'Arma / Velocímetro / Radio', shortLabel: 'ARMA / KM/H', category: 'hud', context: 'always', previewW: 168, previewH: 68, hideable: true, accent: '#f5b841' },
  { id: 'leftControl', label: 'Joystick (L) / Volante', shortLabel: 'JOYSTICK / VOLANTE', category: 'touch', context: 'always', previewW: 112, previewH: 112, hideable: false, accent: '#f5b841' },
  { id: 'quickVehicle', label: 'Subir / Bajar · Sirena · Arrestar', shortLabel: 'AUTO / ARRESTO', category: 'touch', context: 'always', previewW: 164, previewH: 36, hideable: true, accent: '#48c6ff' },
  { id: 'rightControl', label: 'Botones Xbox (X / Y / B / A)', shortLabel: 'X Y B A', category: 'touch', context: 'onFoot', previewW: 110, previewH: 110, hideable: false, accent: '#22c55e' },
  { id: 'vehicleActions', label: 'Botones Y/X/B/A (en auto)', shortLabel: 'Y X B A AUTO', category: 'touch', context: 'vehicle', previewW: 158, previewH: 38, hideable: true, accent: '#eab308' },
  { id: 'shifter', label: 'Palanca de cambios (AUTO/MAN)', shortLabel: 'PALANCA', category: 'touch', context: 'vehicle', previewW: 74, previewH: 136, hideable: true, accent: '#f5b841' },
  { id: 'pedals', label: 'Pedales GAS / FRENO', shortLabel: 'PEDALES', category: 'touch', context: 'vehicle', previewW: 120, previewH: 108, hideable: false, accent: '#4ade80' },
];

export const LAYOUT_ELEMENTS_3D: LayoutElementMeta[] = [
  { id: 'info', label: 'Zona / Calle / Brújula 3D', shortLabel: 'ZONA / BRÚJULA', category: 'hud', context: 'always', previewW: 178, previewH: 46, hideable: true, accent: '#eef2f5' },
  { id: 'money', label: 'Dinero, Estrellas y GPS', shortLabel: 'DINERO / ★', category: 'hud', context: 'always', previewW: 150, previewH: 38, hideable: true, accent: '#38d36e' },
  { id: 'vitals', label: 'Vida y Chaleco 3D', shortLabel: 'VIDA / CHALECO', category: 'hud', context: 'always', previewW: 162, previewH: 42, hideable: true, accent: '#38d36e' },
  { id: 'radar', label: 'Minimapa 3D en vivo', shortLabel: 'RADAR 3D', category: 'hud', context: 'always', previewW: 136, previewH: 98, hideable: true, accent: '#48c6ff' },
  { id: 'topActions', label: 'Botones sup. (Mapa / Cel / Cám / 2D)', shortLabel: 'BOTONES SUP.', category: 'hud', context: 'always', previewW: 256, previewH: 36, hideable: true, accent: '#f5b841' },
  { id: 'missionToast', label: 'Misión / Historia / Avisos / Aliados', shortLabel: 'MISIÓN / TOAST', category: 'hud', context: 'always', previewW: 210, previewH: 44, hideable: true, accent: '#f5b841' },
  { id: 'contextBanner', label: 'Interactuar / Robar / Puerta / Arrestar', shortLabel: 'ACCIÓN / ARRESTO', category: 'hud', context: 'always', previewW: 196, previewH: 38, hideable: true, accent: '#48c6ff' },
  { id: 'crosshair', label: 'Mira central 3D / Objetivo fijado', shortLabel: 'MIRA 3D', category: 'hud', context: 'onFoot', previewW: 66, previewH: 66, hideable: true, accent: '#ff595e' },
  { id: 'dock', label: 'Zonas / Subir / Sirena / Arrestar', shortLabel: 'ZONAS / AUTO', category: 'hud', context: 'always', previewW: 198, previewH: 36, hideable: true, accent: '#48c6ff' },
  { id: 'statusReadout', label: 'Arma / Velocímetro 3D', shortLabel: 'ARMA / KM/H', category: 'hud', context: 'always', previewW: 176, previewH: 38, hideable: true, accent: '#f5b841' },
  { id: 'leftControl', label: 'Joystick (L) / Volante', shortLabel: 'JOYSTICK / VOLANTE', category: 'touch', context: 'always', previewW: 112, previewH: 112, hideable: false, accent: '#f5b841' },
  { id: 'rightControl', label: 'Botones Xbox (X / Y / B / A)', shortLabel: 'X Y B A', category: 'touch', context: 'onFoot', previewW: 110, previewH: 110, hideable: false, accent: '#22c55e' },
  { id: 'vehicleActions', label: 'Botones Y/X/B/A (en auto)', shortLabel: 'Y X B A AUTO', category: 'touch', context: 'vehicle', previewW: 158, previewH: 38, hideable: true, accent: '#eab308' },
  { id: 'shifter', label: 'Palanca de cambios (AUTO/MAN)', shortLabel: 'PALANCA', category: 'touch', context: 'vehicle', previewW: 74, previewH: 136, hideable: true, accent: '#f5b841' },
  { id: 'pedals', label: 'Pedales GAS / FRENO', shortLabel: 'PEDALES', category: 'touch', context: 'vehicle', previewW: 120, previewH: 108, hideable: false, accent: '#4ade80' },
];

export const DEFAULT_ELEMENTS_2D: Record<LayoutElementId, HudElementLayout> = {
  info: { x: 0, y: 0, scale: 1, opacity: 1, hidden: false },
  money: { x: 0, y: 12, scale: 1, opacity: 1, hidden: false },
  topActions: { x: 100, y: 0, scale: 1, opacity: 1, hidden: false },
  missionToast: { x: 50, y: 2, scale: 1, opacity: 1, hidden: false },
  contextBanner: { x: 50, y: 74, scale: 1, opacity: 1, hidden: false },
  crosshair: { x: 50, y: 50, scale: 1, opacity: 1, hidden: false },
  radar: { x: 0, y: 40, scale: 1, opacity: 1, hidden: false },
  vitals: { x: 0, y: 22, scale: 1, opacity: 1, hidden: false },
  quickBar: { x: 50, y: 99, scale: 1, opacity: 1, hidden: false },
  dock: { x: 0, y: 100, scale: 1, opacity: 1, hidden: false },
  statusReadout: { x: 100, y: 18, scale: 1, opacity: 1, hidden: false },
  leftControl: { x: 2, y: 96, scale: 1, opacity: 0.92, hidden: false },
  quickVehicle: { x: 2, y: 69, scale: 1, opacity: 0.96, hidden: false },
  rightControl: { x: 98, y: 96, scale: 1, opacity: 0.92, hidden: false },
  vehicleActions: { x: 98, y: 56, scale: 1, opacity: 0.95, hidden: false },
  shifter: { x: 77, y: 96, scale: 1, opacity: 0.95, hidden: false },
  pedals: { x: 98, y: 96, scale: 1, opacity: 0.95, hidden: false },
};

export const DEFAULT_ELEMENTS_3D: Record<LayoutElementId, HudElementLayout> = {
  info: { x: 0, y: 0, scale: 1, opacity: 1, hidden: false },
  money: { x: 0, y: 11, scale: 1, opacity: 1, hidden: false },
  vitals: { x: 0, y: 21, scale: 1, opacity: 1, hidden: false },
  radar: { x: 0, y: 36, scale: 1, opacity: 1, hidden: false },
  topActions: { x: 100, y: 0, scale: 1, opacity: 1, hidden: false },
  missionToast: { x: 50, y: 2, scale: 1, opacity: 1, hidden: false },
  contextBanner: { x: 50, y: 22, scale: 1, opacity: 1, hidden: false },
  crosshair: { x: 50, y: 50, scale: 1, opacity: 1, hidden: false },
  quickBar: { x: 50, y: 98, scale: 1, opacity: 1, hidden: false },
  dock: { x: 0, y: 100, scale: 1, opacity: 1, hidden: false },
  statusReadout: { x: 100, y: 100, scale: 1, opacity: 1, hidden: false },
  leftControl: { x: 2, y: 86, scale: 1, opacity: 0.92, hidden: false },
  quickVehicle: { x: 2, y: 62, scale: 1, opacity: 0.96, hidden: false },
  rightControl: { x: 98, y: 86, scale: 1, opacity: 0.92, hidden: false },
  vehicleActions: { x: 98, y: 48, scale: 1, opacity: 0.95, hidden: false },
  shifter: { x: 77, y: 86, scale: 1, opacity: 0.95, hidden: false },
  pedals: { x: 98, y: 86, scale: 1, opacity: 0.95, hidden: false },
};

export interface LayoutConfig {
  controlScale: number;
  controlOpacity: number;
  hudScale: number;
  hudOpacity: number;
  hudPanelStyle: HudPanelStyle;
  hudRadius: HudRadiusStyle;
  hudAccent: HudAccentPreset;
  touchMode: TouchMode;
  swapSides: boolean;
  radarSize: RadarSize;
  showQuickBar: boolean;
  showCrosshair3D: boolean;
  elements2d: LayoutElementsMap;
  elements3d: LayoutElementsMap;
}

export const DEFAULT_LAYOUT: LayoutConfig = {
  controlScale: 1,
  controlOpacity: 0.9,
  hudScale: 1,
  hudOpacity: 1,
  hudPanelStyle: 'cristal',
  hudRadius: 'suave',
  hudAccent: '#f5b841',
  touchMode: 'auto',
  swapSides: false,
  radarSize: 'md',
  showQuickBar: true,
  showCrosshair3D: true,
  elements2d: {},
  elements3d: {},
};

const STORAGE_KEY_V2 = 'gtm_layout_v2';
const STORAGE_KEY_V1 = 'gtm_layout_v1';

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function sanitizeElement(raw: unknown): HudElementLayout | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<HudElementLayout>;
  if (typeof o.x !== 'number' || typeof o.y !== 'number') return null;
  return {
    x: clamp(o.x, 0, 100),
    y: clamp(o.y, 0, 100),
    scale: typeof o.scale === 'number' ? clamp(o.scale, 0.5, 1.65) : 1,
    opacity: typeof o.opacity === 'number' ? clamp(o.opacity, 0.2, 1) : 1,
    hidden: Boolean(o.hidden),
  };
}

function sanitizeElementsMap(raw: unknown): LayoutElementsMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: LayoutElementsMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const clean = sanitizeElement(v);
    if (clean) out[k as LayoutElementId] = clean;
  }
  return out;
}

const VALID_ACCENTS = new Set<string>(ACCENT_PRESETS.map((a) => a.color));

export function loadLayoutConfig(): LayoutConfig {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
    const raw = rawV2 || rawV1;
    if (!raw) return { ...DEFAULT_LAYOUT, elements2d: {}, elements3d: {} };
    const parsed = JSON.parse(raw) as Partial<LayoutConfig>;
    return {
      controlScale:
        typeof parsed.controlScale === 'number'
          ? clamp(parsed.controlScale, 0.65, 1.4)
          : DEFAULT_LAYOUT.controlScale,
      controlOpacity:
        typeof parsed.controlOpacity === 'number'
          ? clamp(parsed.controlOpacity, 0.3, 1)
          : DEFAULT_LAYOUT.controlOpacity,
      hudScale:
        typeof parsed.hudScale === 'number'
          ? clamp(parsed.hudScale, 0.7, 1.35)
          : DEFAULT_LAYOUT.hudScale,
      hudOpacity:
        typeof parsed.hudOpacity === 'number'
          ? clamp(parsed.hudOpacity, 0.3, 1)
          : DEFAULT_LAYOUT.hudOpacity,
      hudPanelStyle:
        parsed.hudPanelStyle === 'cristal' ||
        parsed.hudPanelStyle === 'solido' ||
        parsed.hudPanelStyle === 'minimal'
          ? parsed.hudPanelStyle
          : DEFAULT_LAYOUT.hudPanelStyle,
      hudRadius:
        parsed.hudRadius === 'recto' ||
        parsed.hudRadius === 'suave' ||
        parsed.hudRadius === 'redondo'
          ? parsed.hudRadius
          : DEFAULT_LAYOUT.hudRadius,
      hudAccent:
        typeof parsed.hudAccent === 'string' && VALID_ACCENTS.has(parsed.hudAccent)
          ? (parsed.hudAccent as HudAccentPreset)
          : DEFAULT_LAYOUT.hudAccent,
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
      elements2d: sanitizeElementsMap(parsed.elements2d),
      elements3d: sanitizeElementsMap(parsed.elements3d),
    };
  } catch {
    return { ...DEFAULT_LAYOUT, elements2d: {}, elements3d: {} };
  }
}

export function saveLayoutConfig(cfg: LayoutConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

export function applyLayoutThemeToRoot(cfg: LayoutConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.hudStyle = cfg.hudPanelStyle;
  root.dataset.hudRadius = cfg.hudRadius;
  root.style.setProperty('--gtm-accent', cfg.hudAccent);
}

export function getMetaList(mode: LayoutViewMode): LayoutElementMeta[] {
  return mode === '3d' ? LAYOUT_ELEMENTS_3D : LAYOUT_ELEMENTS_2D;
}

export function getDefaultElement(mode: LayoutViewMode, id: LayoutElementId): HudElementLayout {
  return mode === '3d' ? DEFAULT_ELEMENTS_3D[id] : DEFAULT_ELEMENTS_2D[id];
}

export function getElementLayout(
  layout: LayoutConfig,
  mode: LayoutViewMode,
  id: LayoutElementId
): HudElementLayout {
  const defaults = getDefaultElement(mode, id);
  const customMap = mode === '3d' ? layout.elements3d : layout.elements2d;
  const custom = customMap[id];
  if (custom) {
    return { ...custom };
  }
  const x = layout.swapSides ? 100 - defaults.x : defaults.x;
  const hidden =
    id === 'quickBar'
      ? !layout.showQuickBar
      : id === 'crosshair'
        ? !layout.showCrosshair3D
        : Boolean(defaults.hidden);
  return { ...defaults, x, hidden };
}

export function mirrorLayoutElements(
  layout: LayoutConfig,
  mode: LayoutViewMode
): LayoutElementsMap {
  const metas = getMetaList(mode);
  const next: LayoutElementsMap = {};
  for (const m of metas) {
    const cur = getElementLayout(layout, mode, m.id);
    next[m.id] = {
      ...cur,
      x: clamp(Math.round((100 - cur.x) * 10) / 10, 0, 100),
    };
  }
  return next;
}

export function copyLayoutBetweenModes(
  layout: LayoutConfig,
  from: LayoutViewMode,
  to: LayoutViewMode
): LayoutElementsMap {
  const targetMetas = getMetaList(to);
  const next: LayoutElementsMap = {};
  for (const m of targetMetas) {
    next[m.id] = { ...getElementLayout(layout, from, m.id) };
  }
  return next;
}

export function applyCompactPreset(
  layout: LayoutConfig,
  mode: LayoutViewMode
): LayoutElementsMap {
  const metas = getMetaList(mode);
  const next: LayoutElementsMap = {};
  for (const m of metas) {
    const cur = getElementLayout(layout, mode, m.id);
    next[m.id] = {
      ...cur,
      scale: m.category === 'touch' ? 0.85 : 0.88,
      opacity: m.category === 'touch' ? 0.78 : 0.9,
    };
  }
  return next;
}

export function applyCleanPreset(
  layout: LayoutConfig,
  mode: LayoutViewMode
): LayoutElementsMap {
  const metas = getMetaList(mode);
  const next: LayoutElementsMap = {};
  for (const m of metas) {
    const cur = getElementLayout(layout, mode, m.id);
    const hideInClean = m.id === 'missionToast' || m.id === 'quickBar';
    next[m.id] = {
      ...cur,
      hidden: hideInClean,
      opacity: m.category === 'hud' ? 0.75 : 0.8,
    };
  }
  return next;
}

/**
 * Generates exact anchored CSS positioning inside a safe viewport container.
 * At x=0, element's left edge aligns to 0%. At x=50, center aligns to 50%. At x=100, right edge aligns to 100%.
 * Scales from the same anchor point so edges never clip off-screen.
 */
export function placedStyle(
  pos: HudElementLayout,
  extraScale = 1,
  extraOpacity = 1,
  zIndex?: number
): CSSProperties {
  const s = clamp(pos.scale * extraScale, 0.45, 1.8);
  const op = clamp(pos.opacity * extraOpacity, 0.15, 1);
  return {
    position: 'absolute',
    left: `${pos.x}%`,
    top: `${pos.y}%`,
    transform: `translate(-${pos.x}%, -${pos.y}%) scale(${s})`,
    transformOrigin: `${pos.x}% ${pos.y}%`,
    opacity: op,
    zIndex,
  };
}
