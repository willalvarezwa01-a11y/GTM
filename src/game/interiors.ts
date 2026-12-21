import { Building, ShopEntry } from './types';
import { T } from './data';

export type InteriorCategory = 'home' | 'shop' | 'work' | 'gov';

export type FurnitureKind =
  | 'rug'
  | 'bed'
  | 'blanket'
  | 'table'
  | 'sofa'
  | 'tvStand'
  | 'tv'
  | 'counter'
  | 'register'
  | 'shelf'
  | 'stock'
  | 'bench'
  | 'crate'
  | 'desk'
  | 'safe'
  | 'plant'
  | 'chair';

export interface InteriorFurniture {
  kind: FurnitureKind;
  /** Offset from building center in 2D world pixels */
  ox: number;
  oy: number;
  w: number;
  h: number;
  /** Visual height in 3D meters (computed from w/h) */
  heightM: number;
  /** Base elevation above floor in 3D meters */
  baseY: number;
  color: string;
  solid: boolean;
}

export type LootKind = 'money' | 'jewelry' | 'laptop' | 'safe' | 'med' | 'ammo';

export interface InteriorLootDef {
  id: string;
  kind: LootKind;
  label: string;
  value: number;
  /** Offset from building center in 2D world pixels */
  ox: number;
  oy: number;
  /** Height above floor in 3D meters */
  heightM: number;
}

export interface BuildingInterior {
  buildingId: number;
  name: string;
  category: InteriorCategory;
  cx: number;
  cy: number;
  wPx: number;
  hPx: number;
  floorColor: string;
  wallColor: string;
  furniture: InteriorFurniture[];
  loot: InteriorLootDef[];
}

export interface TrafficLightNode {
  col: number;
  row: number;
  x: number;
  y: number;
}

/**
 * Deterministic traffic light phase shared between 2D and 3D:
 *  - 'ns_green': North-South cars go, East-West cars stop
 *  - 'ns_yellow': North-South yellow, East-West stop
 *  - 'ew_green': East-West cars go, North-South stop
 *  - 'ew_yellow': East-West yellow, North-South stop
 */
export function getTrafficLightPhase(
  col: number,
  row: number,
  timeSec: number
): 'ns_green' | 'ns_yellow' | 'ew_green' | 'ew_yellow' {
  const cycle = 16;
  const offset = ((col * 3 + row * 5) % 4) * 4;
  const t = ((timeSec + offset) % cycle + cycle) % cycle;
  if (t < 6.2) return 'ns_green';
  if (t < 8.0) return 'ns_yellow';
  if (t < 14.2) return 'ew_green';
  return 'ew_yellow';
}

export function buildBuildingInterior(
  b: Building,
  shop?: ShopEntry
): BuildingInterior | null {
  const wPx = b.w * T;
  const hPx = b.h * T;
  // Minimum footprint so interior feels spacious and walkable
  if (b.w < 4 || b.h < 4 || shop?.k === 'igl') return null;

  const category: InteriorCategory =
    b.pol || b.mil || shop?.k === 'banco' || shop?.k === 'casino' || shop?.k === 'hotel'
      ? 'gov'
      : shop?.k === 'taller' || shop?.k === 'armeria' || b.milName === 'Hangar'
      ? 'work'
      : shop
      ? 'shop'
      : 'home';

  const name =
    shop?.n || (b.pol ? 'Comandancia' : b.milName || `Casa Madera #${b.id}`);

  const cx = (b.x + b.w / 2) * T;
  const cy = (b.y + b.h / 2) * T;

  const iw = Math.max(40, wPx - 16);
  const ih = Math.max(40, hPx - 16);

  const floorColor =
    category === 'home'
      ? '#7c5f43'
      : category === 'shop'
      ? '#c8cfd6'
      : category === 'work'
      ? '#5b6169'
      : '#a8a39a';
  const wallColor =
    category === 'home'
      ? '#e8dccb'
      : category === 'shop'
      ? '#eef2f6'
      : category === 'work'
      ? '#7d8590'
      : '#d9d3c7';

  const furniture: InteriorFurniture[] = [];
  const loot: InteriorLootDef[] = [];

  if (category === 'home') {
    furniture.push(
      {
        kind: 'rug',
        ox: 0,
        oy: ih * 0.08,
        w: iw * 0.48,
        h: ih * 0.36,
        heightM: 0.05,
        baseY: 0.22,
        color: '#8f3030',
        solid: false,
      },
      {
        kind: 'bed',
        ox: -iw * 0.28,
        oy: -ih * 0.24,
        w: Math.min(24, iw * 0.32),
        h: Math.min(28, ih * 0.36),
        heightM: 0.65,
        baseY: 0.55,
        color: '#f1f5f9',
        solid: true,
      },
      {
        kind: 'blanket',
        ox: -iw * 0.28,
        oy: -ih * 0.18,
        w: Math.min(24.5, iw * 0.32),
        h: Math.min(18, ih * 0.22),
        heightM: 0.28,
        baseY: 0.78,
        color: '#3b6d9c',
        solid: false,
      },
      {
        kind: 'table',
        ox: iw * 0.24,
        oy: -ih * 0.16,
        w: Math.min(22, iw * 0.3),
        h: Math.min(14, ih * 0.22),
        heightM: 0.92,
        baseY: 0.68,
        color: '#7c5536',
        solid: true,
      },
      {
        kind: 'chair',
        ox: iw * 0.24,
        oy: -ih * 0.02,
        w: 7,
        h: 7,
        heightM: 0.55,
        baseY: 0.48,
        color: '#5a3d28',
        solid: false,
      },
      {
        kind: 'sofa',
        ox: 0,
        oy: ih * 0.18,
        w: Math.min(28, iw * 0.42),
        h: Math.min(12, ih * 0.18),
        heightM: 0.85,
        baseY: 0.64,
        color: '#355c7d',
        solid: true,
      },
      {
        kind: 'tvStand',
        ox: 0,
        oy: -ih * 0.38,
        w: Math.min(20, iw * 0.3),
        h: 7,
        heightM: 0.7,
        baseY: 0.56,
        color: '#4a3220',
        solid: true,
      },
      {
        kind: 'tv',
        ox: 0,
        oy: -ih * 0.38,
        w: Math.min(17, iw * 0.26),
        h: 2.5,
        heightM: 0.95,
        baseY: 1.4,
        color: '#1e293b',
        solid: false,
      },
      {
        kind: 'plant',
        ox: -iw * 0.38,
        oy: ih * 0.32,
        w: 7,
        h: 7,
        heightM: 1.35,
        baseY: 0.75,
        color: '#2e6f40',
        solid: true,
      }
    );
    loot.push(
      {
        id: `${b.id}_0`,
        kind: 'money',
        label: 'Efectivo en mesa',
        value: 180 + (b.id % 7) * 35,
        ox: iw * 0.24,
        oy: -ih * 0.16,
        heightM: 1.38,
      },
      {
        id: `${b.id}_1`,
        kind: 'jewelry',
        label: 'Joyería',
        value: 310 + (b.id % 5) * 45,
        ox: -iw * 0.28,
        oy: -ih * 0.24,
        heightM: 1.15,
      },
      {
        id: `${b.id}_2`,
        kind: 'laptop',
        label: 'Laptop',
        value: 260 + (b.id % 4) * 50,
        ox: 0,
        oy: -ih * 0.3,
        heightM: 1.25,
      }
    );
    if (b.id % 2 === 0) {
      loot.push({
        id: `${b.id}_3`,
        kind: 'med',
        label: 'Botiquín',
        value: 50,
        ox: iw * 0.32,
        oy: ih * 0.24,
        heightM: 0.72,
      });
    }
  } else if (category === 'shop') {
    furniture.push(
      {
        kind: 'counter',
        ox: 0,
        oy: -ih * 0.24,
        w: iw * 0.56,
        h: 11,
        heightM: 1.1,
        baseY: 0.75,
        color: '#8c6642',
        solid: true,
      },
      {
        kind: 'register',
        ox: 0,
        oy: -ih * 0.24,
        w: 8,
        h: 6,
        heightM: 0.45,
        baseY: 1.5,
        color: '#475569',
        solid: false,
      },
      {
        kind: 'shelf',
        ox: -iw * 0.34,
        oy: 0.1 * ih,
        w: 10,
        h: ih * 0.46,
        heightM: 2.0,
        baseY: 1.2,
        color: '#4a3220',
        solid: true,
      },
      {
        kind: 'stock',
        ox: -iw * 0.34,
        oy: 0.1 * ih,
        w: 10.6,
        h: ih * 0.4,
        heightM: 0.45,
        baseY: 1.65,
        color: '#f59e0b',
        solid: false,
      },
      {
        kind: 'shelf',
        ox: iw * 0.34,
        oy: 0.1 * ih,
        w: 10,
        h: ih * 0.46,
        heightM: 2.0,
        baseY: 1.2,
        color: '#4a3220',
        solid: true,
      },
      {
        kind: 'stock',
        ox: iw * 0.34,
        oy: 0.1 * ih,
        w: 10.6,
        h: ih * 0.4,
        heightM: 0.45,
        baseY: 1.65,
        color: '#3b82f6',
        solid: false,
      }
    );
    loot.push(
      {
        id: `${b.id}_0`,
        kind: 'money',
        label: 'Caja registradora',
        value: 320 + (b.id % 6) * 45,
        ox: 0,
        oy: -ih * 0.14,
        heightM: 1.6,
      },
      {
        id: `${b.id}_1`,
        kind: 'ammo',
        label: 'Caja de munición',
        value: 15,
        ox: -iw * 0.24,
        oy: ih * 0.12,
        heightM: 1.35,
      },
      {
        id: `${b.id}_2`,
        kind: 'med',
        label: 'Botiquín',
        value: 50,
        ox: iw * 0.24,
        oy: ih * 0.12,
        heightM: 1.35,
      }
    );
  } else if (category === 'work') {
    furniture.push(
      {
        kind: 'bench',
        ox: -iw * 0.12,
        oy: -ih * 0.24,
        w: iw * 0.48,
        h: 12,
        heightM: 1.0,
        baseY: 0.7,
        color: '#475569',
        solid: true,
      },
      {
        kind: 'crate',
        ox: iw * 0.28,
        oy: ih * 0.16,
        w: 14,
        h: 14,
        heightM: 1.3,
        baseY: 0.85,
        color: '#8f6b43',
        solid: true,
      },
      {
        kind: 'crate',
        ox: -iw * 0.3,
        oy: ih * 0.2,
        w: 12,
        h: 12,
        heightM: 1.15,
        baseY: 0.78,
        color: '#6d5336',
        solid: true,
      }
    );
    loot.push(
      {
        id: `${b.id}_0`,
        kind: 'ammo',
        label: 'Munición táctica',
        value: 15,
        ox: -iw * 0.12,
        oy: -ih * 0.2,
        heightM: 1.45,
      },
      {
        id: `${b.id}_1`,
        kind: 'laptop',
        label: 'Equipo diagnóstico',
        value: 340,
        ox: iw * 0.28,
        oy: ih * 0.16,
        heightM: 1.75,
      }
    );
  } else {
    furniture.push(
      {
        kind: 'rug',
        ox: 0,
        oy: 0,
        w: iw * 0.56,
        h: ih * 0.44,
        heightM: 0.05,
        baseY: 0.22,
        color: '#1e3a5f',
        solid: false,
      },
      {
        kind: 'desk',
        ox: 0,
        oy: -ih * 0.16,
        w: iw * 0.44,
        h: 13,
        heightM: 0.98,
        baseY: 0.7,
        color: '#4a3220',
        solid: true,
      },
      {
        kind: 'safe',
        ox: iw * 0.32,
        oy: -ih * 0.3,
        w: 14,
        h: 12,
        heightM: 1.9,
        baseY: 1.15,
        color: '#334155',
        solid: true,
      },
      {
        kind: 'plant',
        ox: -iw * 0.36,
        oy: -ih * 0.32,
        w: 8,
        h: 8,
        heightM: 1.45,
        baseY: 0.8,
        color: '#2e6f40',
        solid: true,
      }
    );
    loot.push(
      {
        id: `${b.id}_0`,
        kind: 'safe',
        label: 'Caja fuerte',
        value: 780 + (b.id % 4) * 120,
        ox: iw * 0.32,
        oy: -ih * 0.18,
        heightM: 1.4,
      },
      {
        id: `${b.id}_1`,
        kind: 'laptop',
        label: 'Expediente / Laptop',
        value: 390,
        ox: 0,
        oy: -ih * 0.16,
        heightM: 1.45,
      }
    );
  }

  return {
    buildingId: b.id,
    name,
    category,
    cx,
    cy,
    wPx,
    hPx,
    floorColor,
    wallColor,
    furniture,
    loot,
  };
}
