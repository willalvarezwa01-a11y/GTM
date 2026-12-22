import {
  CX0,
  CXE,
  CY0,
  CYE,
  DX,
  DY,
  FARM_PLOT,
  HN,
  inCity,
  MIL_FACILITIES_DEF,
  MINIMAP_COLORS,
  NCX,
  NCY,
  POLICE_FACILITIES_DEF,
  POLICE_INTERIOR_FURNITURE,
  PT,
  RANCH_CORRAL,
  RANCH_FURNITURE_TILES,
  RANCH_HOUSE_X,
  RANCH_HOUSE_Y,
  ROOF_COLORS,
  RW,
  SH,
  T,
  TH,
  TILE_HP_INIT,
  TW,
  VN,
  WH,
  WW,
} from './data';
import {
  Building,
  Facility,
  Garage,
  PlaceLabel,
  ShopEntry,
  StreetLabel,
} from './types';
import { TrafficLightNode } from './interiors';

export const hash2 = (x: number, y: number, s = 0) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

export interface StreetLamp {
  x: number;
  y: number;
}

export interface GasStation {
  name: string;
  x: number;
  y: number;
}

export interface WorldData {
  tiles: Uint8Array;
  tileHp: Uint8Array;
  bid: Uint16Array;
  buildings: Building[];
  shops: ShopEntry[];
  placeLabels: PlaceLabel[];
  streetLabels: StreetLabel[];
  milFacilities: Facility[];
  polFacilities: Facility[];
  garages: Garage[];
  homeGarage: Garage | null;
  houseDoors: Array<{ b: Building; id: number }>;
  gasStations: GasStation[];
  lamps: StreetLamp[];
  trafficLights: TrafficLightNode[];
  homeBuildingId: number;
  ranchBuildingId: number;
  homeSpawn: { x: number; y: number };
  baseCanvas: HTMLCanvasElement;
  roofCanvas: HTMLCanvasElement;
  minimapCanvas: HTMLCanvasElement;
  minimapDirty: boolean;
  ti: (tx: number, ty: number) => number;
  tt: (tx: number, ty: number) => number;
  setT: (tx: number, ty: number, t: number) => void;
  redrawTile: (tx: number, ty: number) => void;
  refreshMinimap: () => void;
  streetNameAt: (wx: number, wy: number) => string;
  zoneNameAt: (wx: number, wy: number) => string;
}

function drawRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

export function generateWorld(): WorldData {
  const tiles = new Uint8Array(TW * TH);
  const tileHp = new Uint8Array(TW * TH);
  const bid = new Uint16Array(TW * TH);
  const buildings: Building[] = [];
  const shops: ShopEntry[] = [];
  const placeLabels: PlaceLabel[] = [
    { x: 80 * T, y: 15 * T, label: 'Cerro de la Cruz', kind: 'lbl' },
    { x: 20 * T, y: 84 * T, label: 'Laguna El 3', kind: 'lbl' },
    { x: 35 * T, y: 40 * T, label: 'Aserradero Don Chuy', kind: 'lbl' },
    { x: 52 * T, y: 83 * T, label: 'Yonke La Chatarra', kind: 'lbl' },
    { x: (RANCH_HOUSE_X + 3.5) * T, y: (RANCH_HOUSE_Y - 2) * T, label: 'Rancho Los Pinos', kind: 'lbl' },
    { x: (FARM_PLOT.x + FARM_PLOT.w / 2) * T, y: (FARM_PLOT.y - 2) * T, label: 'Parcela de Cultivo', kind: 'lbl' },
    { x: 73 * T, y: 122 * T, label: 'Comandancia Municipal', kind: 'lbl' },
    { x: 110 * T, y: 121 * T, label: 'Cuartel Militar', kind: 'lbl' },
    { x: 16 * T, y: 134 * T, label: 'Presa Peñitas', kind: 'lbl' },
    { x: 42 * T, y: 134 * T, label: 'Vertedero Peñitas', kind: 'lbl' },
    { x: 217 * T, y: -52 * T, label: 'Presón de Golondrinas', kind: 'lbl' },
    { x: 52 * T, y: -46 * T, label: 'Tres Ojitos', kind: 'lbl' },
    { x: 18 * T, y: -39 * T, label: 'Arroyo Tres Ojitos', kind: 'lbl' },
    { x: 36 * T, y: -2 * T, label: 'Arroyo La Cruz', kind: 'lbl' },
    { x: -40 * T, y: -15 * T, label: 'Nahuerachi', kind: 'lbl' },
    { x: -46 * T, y: 58 * T, label: 'Río Huápoca', kind: 'lbl' },
    { x: 108 * T, y: 184 * T, label: 'Río Sirupa', kind: 'lbl' },
    { x: 192 * T, y: 140 * T, label: 'Aeródromo Sierra Madre', kind: 'lbl' },
    { x: 216 * T, y: 68 * T, label: 'Zona Industrial Este', kind: 'lbl' },
  ];
  const streetLabels: StreetLabel[] = [];
  const milFacilities: Facility[] = [];
  const polFacilities: Facility[] = [];
  const lamps: StreetLamp[] = [];
  const trafficLights: TrafficLightNode[] = [];

  const ti = (x: number, y: number) => {
    const gx = x + DX;
    const gy = y + DY;
    return gx < 0 || gy < 0 || gx >= TW || gy >= TH ? -1 : gy * TW + gx;
  };

  const tt = (x: number, y: number) => {
    const i = ti(x, y);
    return i < 0 ? 7 : tiles[i];
  };

  const setT = (x: number, y: number, t: number) => {
    const i = ti(x, y);
    if (i >= 0) {
      tiles[i] = t;
      tileHp[i] = TILE_HP_INIT[t] || 0;
    }
  };

  const mkB = (x0: number, y0: number, w: number, h: number, col: string, dx: number) => {
    const id = buildings.length;
    buildings.push({ id, c: col, x: x0, y: y0, w, h, doorX: x0 + dx, doorY: y0 + h - 1 });
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const isWall = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
        setT(x, y, isWall ? 4 : 12);
        const idx = ti(x, y);
        if (idx >= 0) bid[idx] = id;
      }
    }
    const px = x0 + dx;
    const py = y0 + h - 1;
    setT(px, py, 9);
    const doorIdx = ti(px, py);
    if (doorIdx >= 0) bid[doorIdx] = id;
    return { x: px, y: py, id };
  };

  // Base terrain & sierra
  for (let y = -DY; y < TH - DY; y++) {
    for (let x = -DX; x < TW - DX; x++) {
      let t = 0;
      if (x < 66) {
        t = 1;
        const a = 22 + 8 * Math.sin(y * 0.09);
        if (x > a && x < a + 10 && Math.abs(y - 80) > 3 && Math.abs(y - 40) > 2) {
          t = 7;
        } else if (hash2(x, y) < 0.2 + (x > 30 ? 0.08 : 0)) {
          t = 2;
        }
      } else if (y >= 0 && (x >= 154 || (y < 22 && x >= 72))) {
        t = 8;
      } else if (y < 0) {
        t = hash2(x, y, 2) < 0.22 ? 2 : 1;
      }
      if (x < 2 - DX || y < 2 - DY || x > TW - DX - 3 || y > TH - DY - 3) t = 7;
      setT(x, y, t);
    }
  }

  // Western meadow
  for (let y = 48; y < 70; y++) {
    for (let x = 8; x < 22; x++) {
      if (tt(x, y) !== 7 && hash2(x, y, 3) < 0.9) setT(x, y, 8);
    }
  }

  // City grid roads & sidewalks
  for (let y = CY0; y <= CYE; y++) {
    for (let x = CX0; x <= CXE; x++) {
      setT(x, y, (x - CX0) % PT < RW || (y - CY0) % PT < RW ? 3 : 5);
    }
  }

  // City blocks & shops
  for (let i = 0; i < NCX; i++) {
    for (let j = 0; j < NCY; j++) {
      const bx = CX0 + PT * i + 2;
      const by = CY0 + PT * j + 2;
      const s = SH[`${i},${j}`];
      if (s && (s[0] === 'park' || s[0] === 'est')) {
        for (let y = by + 2; y <= by + 8; y++) {
          for (let x = bx + 2; x <= bx + 8; x++) {
            setT(x, y, 0);
            if (s[0] === 'park' && hash2(x, y, 4) < 0.12 && (x + y) % 3 !== 0) {
              setT(x, y, 2);
            }
          }
        }
        placeLabels.push({
          x: (bx + 5) * T,
          y: (by + 5) * T,
          label: s[1],
          kind: s[0] as 'park' | 'est',
        });
        continue;
      }
      if (s && s[0] === 'car') {
        shops.push({ k: 'car', n: 'Agencia de Autos', x: bx + 4, y: by + 4 });
        continue;
      }
      // Reserve block (5,3) exclusively for Gasolinera Los Cachorros Centro (off the intersection)
      if (i === 5 && j === 3) {
        for (let y = by + 4; y <= by + 10; y++) {
          for (let x = bx + 4; x <= bx + 10; x++) setT(x, y, 5);
        }
        continue;
      }
      if (s || hash2(i, j, 5) < 0.88) {
        const big = Boolean(s && (s[0] === 'casino' || s[0] === 'disco'));
        if (!big) {
          for (let q = 2; q <= 8; q++) {
            setT(bx + q, by + 2, 13);
            setT(bx + q, by + 8, 13);
            setT(bx + 2, by + q, 13);
            setT(bx + 8, by + q, 13);
          }
        }
        const b = mkB(
          bx + (big ? 2 : 3),
          by + (big ? 2 : 3),
          big ? 6 : 5,
          big ? 6 : 5,
          s && s[2] ? s[2] : ROOF_COLORS[(hash2(i, j, 2) * 6) | 0],
          big ? 3 : 2
        );
        if (s) {
          shops.push({
            k: s[0],
            n: s[1],
            x: b.x,
            y: b.y,
            bx: bx + (big ? 2 : 3),
            by: by + (big ? 2 : 3),
            id: b.id,
            col: s[2],
          });
        }
        if (!s && hash2(i, j, 8) < 0.45) setT(bx + 5, by + 5, 10);
      } else if (hash2(i, j, 6) < 0.85) {
        for (let y = by + 2; y <= by + 8; y++) {
          for (let x = bx + 2; x <= bx + 8; x++) {
            setT(x, y, 0);
            const h = hash2(x, y, 9);
            if (h < 0.15) setT(x, y, 2);
            else if (h < 0.2) setT(x, y, 10);
          }
        }
      }
    }
  }

  // Cerro de la Cruz clearing & rock peak
  for (let y = 8; y < 21; y++) {
    for (let x = 52; x < 68; x++) setT(x, y, 0);
  }
  for (let y = 11; y < 21; y++) {
    for (let x = 72; x < 90; x++) {
      if (Math.hypot((x - 80) / 8, (y - 16) / 5) < 1) setT(x, y, 7);
    }
  }

  // Rural dirt roads to Sierra, Sawmill, Yonke, Ranch
  for (let x = 14; x < 63; x++) {
    for (const y of [80, 81, 40, 41]) setT(x, y, 13);
  }
  for (let y = 80; y <= 85; y++) {
    for (let x = 56; x < CX0; x++) setT(x, y, 13);
  }
  for (let y = 38; y <= 39; y++) {
    for (let x = 43; x <= 44; x++) setT(x, y, 13);
  }
  for (let y = 14; y < 27; y++) {
    setT(68, y, 13);
    setT(69, y, 13);
  }

  // Laguna El 3
  for (let y = 72; y < 97; y++) {
    for (let x = 10; x < 30; x++) {
      if (Math.hypot(x - 20, y - 84) < 9 && tt(x, y) !== 13) setT(x, y, 0);
      if (Math.hypot((x - 20) / 4, (y - 84) / 3) < 1) setT(x, y, 6);
    }
  }

  // Presa Peñitas (expanded SW dam & deep reservoir)
  for (let y = 114; y <= 156; y++) {
    for (let x = -12; x <= 44; x++) {
      const dist = Math.hypot((x - 16) / 22, (y - 134) / 17);
      if (dist < 1.15 && dist >= 0.92 && tt(x, y) !== 13) setT(x, y, 0);
      if (dist < 0.92) setT(x, y, 6);
    }
  }
  // Dam concrete wall & scenic road on eastern rim of Presa Peñitas + spillway tailraces
  for (let y = 118; y <= 152; y++) {
    setT(39, y, 16);
    setT(40, y, 16);
    // Downstream concrete/stone apron & 3 active spillway chutes
    const inChute = (y >= 125 && y <= 127) || (y >= 133 && y <= 135) || (y >= 141 && y <= 143);
    if (inChute) {
      setT(41, y, 6);
      setT(42, y, 6);
      setT(43, y, 14);
    } else if (tt(41, y) !== 3 && tt(41, y) !== 16) {
      setT(41, y, 14);
    }
  }
  // Scenic boat pier on Presa Peñitas
  for (let x = 28; x <= 38; x++) setT(x, 134, 16);

  // Tres Ojitos (three crystal-clear spring ponds north-west of Rancho Los Pinos)
  const ojitos: Array<[number, number, number, number]> = [
    [42, -48, 6.2, 5.2],
    [54, -44, 6.8, 5.4],
    [62, -52, 5.8, 4.8],
  ];
  for (let y = -62; y <= -30; y++) {
    for (let x = 28; x <= 74; x++) {
      setT(x, y, hash2(x, y, 14) < 0.14 ? 2 : 0);
    }
  }
  for (const [ox, oy, rx, ry] of ojitos) {
    for (let y = Math.floor(oy - ry - 2); y <= Math.ceil(oy + ry + 2); y++) {
      for (let x = Math.floor(ox - rx - 2); x <= Math.ceil(ox + rx + 2); x++) {
        if (Math.hypot((x - ox) / rx, (y - oy) / ry) < 1) setT(x, y, 6);
      }
    }
  }
  // Lookout road connecting Tres Ojitos to Ranch & Sierra
  for (let x = 32; x <= 112; x++) {
    setT(x, -34, 13);
    setT(x, -33, 13);
  }
  for (let y = -34; y <= 14; y++) {
    setT(60, y, 13);
    setT(61, y, 13);
  }

  // Presón de Golondrinas (NE scenic reservoir & real weir dam outflow)
  for (let y = -74; y <= -28; y++) {
    for (let x = 190; x <= 246; x++) {
      const dist = Math.hypot((x - 217) / 22, (y + 52) / 17);
      if (dist < 1.25 && tt(x, y) !== 7) setT(x, y, hash2(x, y, 22) < 0.12 ? 2 : 0);
      if (dist < 0.88) setT(x, y, 6);
    }
  }
  // Concrete spillway weir & bridge on southern outflow of Presón de Golondrinas
  for (let x = 212; x <= 222; x++) {
    setT(x, -36, 16);
    setT(x, -35, 16);
  }
  // Pier at Presón de Golondrinas
  for (let x = 196; x <= 204; x++) setT(x, -52, 16);
  // Dirt road from Rancho Los Pinos northeast to Presón de Golondrinas & south to Periférico
  for (let x = 110; x <= 202; x++) {
    setT(x, -34, 13);
    setT(x, -33, 13);
  }
  for (let y = -34; y <= 28; y++) {
    setT(192, y, 13);
    setT(193, y, 13);
  }
  // Lakeside cabin at Presón de Golondrinas
  const golCabin = mkB(206, -32, 6, 5, '#7c5335', 2);
  shops.push({
    k: 'cafe',
    n: 'Cabaña Golondrinas',
    x: golCabin.x,
    y: golCabin.y,
    bx: 206,
    by: -32,
    id: golCabin.id,
  });

  // Nahuerachi (NW mountain ranchería village)
  for (let y = -44; y <= 14; y++) {
    for (let x = -64; x <= -12; x++) {
      if (tt(x, y) === 7) continue;
      setT(x, y, hash2(x, y, 19) < 0.09 ? 2 : 0);
    }
  }
  for (let x = -56; x <= 34; x++) {
    setT(x, -10, 13);
    setT(x, -9, 13);
  }
  for (let y = -28; y <= 6; y++) {
    setT(-38, y, 13);
    setT(-37, y, 13);
  }
  mkB(-52, -24, 6, 5, '#9b6b43', 2);
  mkB(-33, -24, 5, 5, '#a87d52', 2);
  const nahShop = mkB(-50, -4, 6, 5, '#8a5233', 3);
  shops.push({
    k: 'tienda',
    n: 'Abarrotes Nahuerachi',
    x: nahShop.x,
    y: nahShop.y,
    bx: -50,
    by: -4,
    id: nahShop.id,
  });
  mkB(-31, -4, 6, 6, '#c7b89c', 3); // Capilla Nahuerachi

  // Río Huápoca (meandering western canyon river with rocky banks)
  for (let y = -82; y <= 198; y++) {
    const cxRiver = Math.round(-44 + Math.sin(y * 0.045) * 9 + Math.cos(y * 0.09) * 3);
    for (let dx = -4; dx <= 4; dx++) {
      const rx = cxRiver + dx;
      if (rx <= 2 - DX || rx >= TW - DX - 3) continue;
      if (Math.abs(dx) <= 2) setT(rx, y, 6);
      else if (tt(rx, y) !== 6) setT(rx, y, hash2(rx, y, 41) < 0.35 ? 14 : 0);
    }
  }
  // 3 driveable wooden/concrete bridges across Río Huápoca
  for (const byBridge of [-10, 40, 80]) {
    const cxRiver = Math.round(-44 + Math.sin(byBridge * 0.045) * 9 + Math.cos(byBridge * 0.09) * 3);
    for (let dy = 0; dy <= 2; dy++) {
      for (let x = cxRiver - 6; x <= cxRiver + 6; x++) {
        setT(x, byBridge + dy, 16);
      }
    }
  }
  // Connect western dirt roads all the way to the Huápoca bridges
  for (let x = -48; x <= 14; x++) {
    for (const ry of [40, 41, 80, 81]) {
      if (tt(x, ry) !== 16 && tt(x, ry) !== 6) setT(x, ry, 13);
    }
  }
  // Connect Nahuerachi south toward Sawmill road
  for (let y = -10; y <= 40; y++) {
    setT(14, y, 13);
    setT(15, y, 13);
  }

  // Mountain Creeks (Arroyos): winding shallow streams with pebble banks & wooden trail bridges
  const carveCreek = (pts: Array<[number, number]>, radius = 1.0) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(12, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const cx = x0 + (x1 - x0) * f + Math.sin(f * Math.PI * 2 + i) * 1.4;
        const cy = y0 + (y1 - y0) * f + Math.cos(f * Math.PI * 2 + i) * 1.1;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const tx = Math.round(cx + dx);
            const ty = Math.round(cy + dy);
            if (tx <= 3 - DX || tx >= TW - DX - 4 || ty <= 3 - DY || ty >= TH - DY - 4) continue;
            if (inCity(tx, ty)) continue;
            const d = Math.hypot(tx - cx, ty - cy);
            const cur = tt(tx, ty);
            if (cur === 3 || cur === 4 || cur === 9 || cur === 11 || cur === 12 || cur === 17) continue;
            if (d <= radius) {
              if (cur === 13 || cur === 16) setT(tx, ty, 16); // wooden/stone creek bridge over dirt road
              else setT(tx, ty, 6);
            } else if (d <= radius + 1.15 && cur !== 6 && cur !== 13 && cur !== 16 && cur !== 7) {
              if (hash2(tx, ty, 71) < 0.55) setT(tx, ty, 14);
            }
          }
        }
      }
    }
  };
  // Arroyo Tres Ojitos -> Río Huápoca (north of Nahuerachi)
  carveCreek(
    [
      [40, -45],
      [25, -40],
      [5, -36],
      [-20, -32],
      [-45, -30],
    ],
    1.15
  );
  // Arroyo Cerro de la Cruz -> crosses Sierra trail & drains into Río Huápoca
  carveCreek(
    [
      [71, 13],
      [60, 4],
      [42, -2],
      [20, -4],
      [2, -6],
      [-22, -16],
      [-44, -18],
    ],
    0.95
  );
  // Arroyo Golondrinas -> drains from Presón de Golondrinas south along eastern valley into Río Sirupa
  carveCreek(
    [
      [217, -34],
      [220, -14],
      [230, 8],
      [246, 32],
      [248, 86],
      [247, 138],
      [236, 178],
    ],
    1.15
  );

  // Río Sirupa (southern meandering river feeding Presa Peñitas)
  for (let x = -56; x <= 238; x++) {
    const cyRiver = Math.round(180 + Math.sin(x * 0.04) * 7 + Math.cos(x * 0.085) * 3);
    for (let dy = -4; dy <= 4; dy++) {
      const ry = cyRiver + dy;
      if (ry <= 2 - DY || ry >= TH - DY - 3) continue;
      if (Math.abs(dy) <= 2) setT(x, ry, 6);
      else if (tt(x, ry) !== 6) setT(x, ry, hash2(x, ry, 55) < 0.35 ? 14 : 0);
    }
  }
  // Channel linking Presa Peñitas into Río Sirupa
  for (let y = 148; y <= 182; y++) {
    for (let x = 18; x <= 23; x++) setT(x, y, 6);
  }
  // 2 highway bridges across Río Sirupa
  for (const bxBridge of [76, 152]) {
    const cyRiver = Math.round(180 + Math.sin(bxBridge * 0.04) * 7 + Math.cos(bxBridge * 0.085) * 3);
    for (let dx = 0; dx <= 3; dx++) {
      for (let y = cyRiver - 6; y <= cyRiver + 6; y++) {
        setT(bxBridge + dx, y, 16);
      }
    }
  }
  // South extension scenic lookout road below Río Sirupa
  for (let x = 76; x <= 156; x++) {
    setT(x, 198, 13);
    setT(x, 199, 13);
  }
  for (let y = 152; y <= 199; y++) {
    if (tt(76, y) !== 16) setT(76, y, 3);
    if (tt(77, y) !== 16) setT(77, y, 3);
    if (tt(152, y) !== 16) setT(152, y, 13);
    if (tt(153, y) !== 16) setT(153, y, 13);
  }

  // Guarantee open walkable riverbanks/shores around all rivers, creeks, ponds & dams so swimming entry is always unobstructed
  for (let y = 4 - DY; y < TH - DY - 4; y++) {
    for (let x = 4 - DX; x < TW - DX - 4; x++) {
      const cur = tt(x, y);
      if (cur !== 2 && cur !== 7) continue;
      if (
        tt(x - 1, y) === 6 ||
        tt(x + 1, y) === 6 ||
        tt(x, y - 1) === 6 ||
        tt(x, y + 1) === 6
      ) {
        setT(x, y, hash2(x, y, 83) < 0.45 ? 14 : 0);
      }
    }
  }

  // Clearing for Sawmill & Yonke
  for (let y = 36; y <= 46; y++) {
    for (let x = 28; x <= 42; x++) setT(x, y, 13);
  }
  for (let y = 80; y <= 89; y++) {
    for (let x = 48; x <= 57; x++) setT(x, y, 13);
  }
  shops.push({ k: 'aserradero', n: 'Aserradero Don Chuy', x: 35, y: 41 });
  shops.push({ k: 'yonke', n: 'Yonke La Chatarra', x: 52, y: 84 });

  // Ranch esplanade & house
  for (let y = 6; y <= 26; y++) {
    for (let x = 76; x <= 105; x++) setT(x, y, 0);
  }
  for (let y = -44; y <= 23; y++) {
    for (const x of [109, 116]) {
      if (tt(x, y) !== 13) setT(x, y, 5);
    }
  }
  // Ranch road north from city
  for (let y = -35; y <= CY0; y++) {
    setT(110, y, 13);
    setT(111, y, 13);
  }
  // Clear ranch interior yard
  for (let y = RANCH_HOUSE_Y - 3; y <= RANCH_HOUSE_Y + 12; y++) {
    for (let x = RANCH_HOUSE_X - 2; x <= RANCH_CORRAL.x + RANCH_CORRAL.w + 2; x++) {
      if (tt(x, y) === 2) setT(x, y, 0);
    }
  }
  const ranchHouse = mkB(RANCH_HOUSE_X, RANCH_HOUSE_Y, 7, 7, '#8a5a2e', 3);
  for (const [fx, fy] of RANCH_FURNITURE_TILES) {
    setT(RANCH_HOUSE_X + fx, RANCH_HOUSE_Y + fy, 10);
  }
  // Ranch corral fence
  for (let x = RANCH_CORRAL.x; x < RANCH_CORRAL.x + RANCH_CORRAL.w; x++) {
    setT(x, RANCH_CORRAL.y, 15);
    setT(x, RANCH_CORRAL.y + RANCH_CORRAL.h - 1, 15);
  }
  for (let y = RANCH_CORRAL.y; y < RANCH_CORRAL.y + RANCH_CORRAL.h; y++) {
    setT(RANCH_CORRAL.x, y, 15);
    if (y !== RANCH_CORRAL.gateY) {
      setT(RANCH_CORRAL.x + RANCH_CORRAL.w - 1, y, 15);
    }
  }
  shops.push({
    k: 'rancho',
    n: 'Rancho Los Pinos',
    x: ranchHouse.x,
    y: ranchHouse.y,
    bx: RANCH_HOUSE_X,
    by: RANCH_HOUSE_Y,
    id: ranchHouse.id,
  });

  // Farm plot (Parcela de cultivo)
  for (let y = FARM_PLOT.y; y < FARM_PLOT.y + FARM_PLOT.h; y++) {
    for (let x = FARM_PLOT.x; x < FARM_PLOT.x + FARM_PLOT.w; x++) {
      const edge =
        x === FARM_PLOT.x ||
        x === FARM_PLOT.x + FARM_PLOT.w - 1 ||
        y === FARM_PLOT.y ||
        y === FARM_PLOT.y + FARM_PLOT.h - 1;
      if (edge && !(x === FARM_PLOT.gateX && y === FARM_PLOT.gateY)) {
        setT(x, y, 15);
      } else {
        setT(x, y, 13);
      }
    }
  }
  shops.push({ k: 'parcela', n: 'Parcela de Cultivo', x: FARM_PLOT.gateX, y: FARM_PLOT.gateY });

  // South extension & extended Carretera 16 (west to Presa Peñitas, east to Aeródromo & Industrial)
  for (let y = 118; y <= 165; y++) {
    for (let x = 44; x <= 242; x++) setT(x, y, 0);
  }
  for (let y = 117; y <= 118; y++) {
    for (let x = 39; x <= 242; x++) {
      if (tt(x, y) !== 16) setT(x, y, 3);
    }
  }
  // Access road to military base
  for (let x = 98; x <= 134; x++) {
    for (let y = 152; y <= 153; y++) setT(x, y, 3);
  }
  for (let y = 118; y <= 153; y++) {
    for (let x = 132; x <= 133; x++) setT(x, y, 3);
  }
  for (let x = 124; x <= 133; x++) {
    for (let y = 145; y <= 146; y++) setT(x, y, 3);
  }
  // Police HQ compound (Comandancia Municipal) fully delimited with perimeter wall, patrol yard & north gate
  for (let y = 121; y <= 151; y++) {
    for (let x = 64; x <= 85; x++) setT(x, y, 5);
  }
  // North driveway from Carretera 16 (y=117..118) into patrol gate (x=74..79, y=121)
  for (let y = 118; y <= 149; y++) {
    for (let x = 74; x <= 79; x++) setT(x, y, 3);
  }
  // Internal patrol parking lot & east maneuvering apron (east of pol_lockers x=79 & south of pol_garage)
  for (let y = 131; y <= 149; y++) {
    for (let x = 74; x <= 84; x++) setT(x, y, 3);
  }
  // Clear walkway between pol_hq / pol_armory / pol_cells
  for (let y = 139; y <= 142; y++) {
    for (let x = 66; x <= 74; x++) setT(x, y, 5);
  }
  for (let y = 130; y <= 132; y++) {
    for (let x = 66; x <= 79; x++) setT(x, y, 5);
  }
  // Perimeter fence/wall around Police HQ (north gate at x=74..79)
  for (let x = 64; x <= 85; x++) {
    if (x < 74 || x > 79) setT(x, 121, 15);
    setT(x, 151, 15);
  }
  for (let y = 121; y <= 151; y++) {
    setT(64, y, 15);
    setT(85, y, 15);
  }

  // Aeródromo Sierra Madre (paved tarmac runway, taxiway, hangar & control tower)
  for (let y = 126; y <= 162; y++) {
    for (let x = 150; x <= 236; x++) {
      setT(x, y, 0);
    }
  }
  for (let y = 140; y <= 148; y++) {
    for (let x = 154; x <= 232; x++) {
      setT(x, y, 17);
    }
  }
  // Taxiway connecting north from runway to Carretera 16
  for (let y = 119; y <= 140; y++) {
    for (let x = 160; x <= 164; x++) setT(x, y, 17);
  }
  for (let y = 131; y <= 140; y++) {
    for (let x = 174; x <= 198; x++) setT(x, y, 17);
  }
  const hangar = mkB(176, 127, 11, 7, '#4d5c6b', 5);
  const tower = mkB(190, 127, 5, 5, '#cfd8dc', 2);
  buildings[hangar.id].milName = 'Hangar';
  buildings[tower.id].milName = 'Torre Control';
  shops.push({
    k: 'tal',
    n: 'Hangar Sierra Madre',
    x: hangar.x,
    y: hangar.y,
    bx: 176,
    by: 127,
    id: hangar.id,
  });

  // Zona Industrial / Bodegas Este
  for (let y = 32; y <= 116; y++) {
    for (let x = 190; x <= 240; x++) setT(x, y, 5);
  }
  for (let y = 32; y <= 117; y++) {
    for (let x = 194; x <= 197; x++) setT(x, y, 3);
    for (let x = 232; x <= 235; x++) setT(x, y, 3);
  }
  for (let x = 186; x <= 236; x++) {
    for (const ry of [56, 57, 88, 89]) setT(x, ry, 3);
  }
  const wh1 = mkB(202, 40, 12, 8, '#5f6f7a', 6);
  const wh2 = mkB(202, 64, 14, 9, '#6d5e4f', 7);
  const wh3 = mkB(202, 95, 12, 8, '#546458', 6);
  shops.push(
    { k: 'ferreteria', n: 'Bodega Maderera', x: wh1.x, y: wh1.y, bx: 202, by: 40, id: wh1.id },
    { k: 'super', n: 'Distribuidora Sierra', x: wh2.x, y: wh2.y, bx: 202, by: 64, id: wh2.id },
    { k: 'yonke', n: 'Patio de Carga', x: wh3.x, y: wh3.y, bx: 202, by: 95, id: wh3.id }
  );

  // Military base facilities
  for (const f of MIL_FACILITIES_DEF) {
    const b = mkB(f.x, f.y, f.w, f.h, f.c, f.dx);
    buildings[b.id].mil = 1;
    buildings[b.id].milName = f.name;
    milFacilities.push({ ...f, door: { x: b.x * T + 8, y: b.y * T + 8 }, buildingId: b.id });
  }
  // Military compound perimeter fence (with gate opening south)
  for (let x = 92; x <= 130; x++) {
    setT(x, 122, 15);
    if (x < 107 || x > 111) setT(x, 149, 15);
  }
  for (let y = 122; y <= 149; y++) {
    setT(92, y, 15);
    if (y < 144 || y > 147) setT(130, y, 15);
  }

  // Police HQ facilities
  for (const f of POLICE_FACILITIES_DEF) {
    const b = mkB(f.x, f.y, f.w, f.h, f.c, f.dx);
    buildings[b.id].pol = 1;
    buildings[b.id].polName = f.name;
    polFacilities.push({ ...f, door: { x: b.x * T + 8, y: b.y * T + 8 }, buildingId: b.id });
  }
  for (const [fx, fy] of POLICE_INTERIOR_FURNITURE) {
    setT(fx, fy, 10);
  }

  // Street labels across city grid (aligned to actual PT=11 pitch and RW=4 road center)
  for (let k = 0; k <= NCX; k++) {
    const vx = (CX0 + RW / 2 + PT * k) * T;
    for (let j = 0; j < NCY; j++) {
      if (k < VN.length) {
        streetLabels.push({ text: VN[k], x: vx, y: (CY0 + PT * j + PT * 0.68) * T, rot: 1 });
      }
    }
  }
  for (let k = 0; k <= NCY; k++) {
    const hy = (CY0 + RW / 2 + PT * k) * T;
    for (let j = 0; j < NCX; j++) {
      if (k < HN.length) {
        streetLabels.push({ text: HN[k], x: (CX0 + PT * j + PT * 0.68) * T, y: hy, rot: 0 });
      }
    }
  }

  // Streetlamps at every city intersection corner & traffic lights at urban junctions
  for (let i = 0; i <= NCX; i++) {
    for (let j = 0; j <= NCY; j++) {
      const ix = CX0 + i * PT;
      const iy = CY0 + j * PT;
      // Alternating diagonal corner lamp pair so avenues are richly lit
      lamps.push({ x: (ix - 0.35) * T, y: (iy - 0.35) * T });
      if ((i + j) % 2 === 0 || (i >= 2 && i <= NCX - 2 && j >= 2 && j <= NCY - 2)) {
        lamps.push({ x: (ix + RW + 0.35) * T, y: (iy + RW + 0.35) * T });
      }
      // Mid-block avenue lamp for main commercial corridors
      if (i < NCX && (j === 2 || j === 4 || j === 6)) {
        lamps.push({ x: (ix + PT * 0.5) * T, y: (iy - 0.35) * T });
      }
      // Traffic lights at interior downtown city intersections
      if (i >= 1 && i < NCX && j >= 1 && j < NCY && (i + j) % 2 === 0) {
        trafficLights.push({
          col: i,
          row: j,
          x: (ix + RW / 2) * T,
          y: (iy + RW / 2) * T,
        });
      }
    }
  }
  lamps.push(
    { x: 73 * T, y: 121 * T },
    { x: 80 * T, y: 121 * T },
    { x: 73 * T, y: 138 * T },
    { x: 83 * T, y: 144 * T },
    { x: 106 * T, y: 149 * T },
    { x: 112 * T, y: 149 * T },
    { x: 109 * T, y: 131 * T },
    { x: (RANCH_HOUSE_X + 3) * T, y: (RANCH_HOUSE_Y + 8) * T },
    { x: 162 * T, y: 136 * T },
    { x: 196 * T, y: 116 * T },
    { x: 196 * T, y: 58 * T },
    { x: 196 * T, y: 90 * T },
    { x: 40 * T, y: 120 * T },
    { x: 204 * T, y: -32 * T },
    { x: -38 * T, y: -8 * T }
  );

  // Clean text-only place labels (no overlaid PNG photos on top of real structures)
  placeLabels.push(
    { x: (CX0 + PT * 4 + 7.5) * T, y: (CY0 + PT * 4 + 7.5) * T, label: 'Plaza E. Zapata', kind: 'lbl' },
    { x: (CX0 + PT * 8 + 7.5) * T, y: (CY0 + PT * 5 + 4.2) * T, label: 'Catedral San Pedro', kind: 'lbl' },
    { x: (CX0 + PT * 2 + 7.5) * T, y: (CY0 + PT * 5 + 4.2) * T, label: 'Estadio E. Portillo', kind: 'lbl' }
  );

  // Identify home & rentable house doors
  const homeShop = shops.find((s) => s.k === 'home')!;
  const homeBuildingId = homeShop.id!;
  const homeSpawn = { x: homeShop.x * T + 8, y: (homeShop.y - 2) * T + 8 };

  const houseDoors = buildings
    .map((b, id) => ({ b, id }))
    .filter(
      ({ b, id }) =>
        !b.mil &&
        !b.pol &&
        id !== homeBuildingId &&
        id !== ranchHouse.id &&
        !shops.some((q) => q.id === id) &&
        !(b.x >= FARM_PLOT.x && b.x < FARM_PLOT.x + FARM_PLOT.w && b.y >= FARM_PLOT.y && b.y < FARM_PLOT.y + FARM_PLOT.h)
    );

  // Hardware store inside an existing city house
  const hwHouse = houseDoors.find((q) => inCity(q.b.x, q.b.y));
  if (hwHouse) {
    const hi = houseDoors.indexOf(hwHouse);
    if (hi >= 0) houseDoors.splice(hi, 1);
    shops.push({
      k: 'ferreteria',
      n: 'Ferretería El Constructor',
      x: hwHouse.b.doorX,
      y: hwHouse.b.doorY,
      bx: hwHouse.b.x,
      by: hwHouse.b.y,
      id: hwHouse.id,
    });
  }

  // Gas stations — strictly OFF roads, each with its own paved concrete forecourt & driveway
  const gasStations: GasStation[] = [
    { name: 'Gasolinera Los Cachorros', x: 56 * T, y: 112 * T },
    { name: 'Gasolinera El Camino', x: 45 * T, y: 76 * T },
    { name: 'Gasolinera Los Cachorros Centro', x: (CX0 + PT * 5 + 7) * T, y: (CY0 + PT * 3 + 7) * T },
    { name: 'Gasolinera Periférico Este', x: 205 * T, y: 112 * T },
    { name: 'Combustible Aeródromo', x: 168.5 * T, y: 133 * T },
  ];
  const gasPads: Array<[number, number, number, number, number?, number?]> = [
    [52, 108, 60, 115, 55, 116],     // Los Cachorros -> south to Carretera 16 (y=117)
    [41, 73, 49, 79, 44, 79],        // El Camino -> south to dirt road (y=80)
    [122, 64, 128, 70, 124, 63],     // Centro (inside block 5,3!) -> north to Mina (y=60..63)
    [200, 108, 210, 115, 204, 116],  // Periférico Este -> south to Carretera 16 (y=117)
    [165, 130, 172, 136, 164, 133],  // Aeródromo -> west to taxiway (x=160..164)
  ];
  for (const [x1, y1, x2, y2, dx, dy] of gasPads) {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (tt(x, y) !== 3 && tt(x, y) !== 17) setT(x, y, 5);
      }
    }
    if (dx != null && dy != null) {
      setT(dx, dy, 3);
      setT(dx + 1, dy, 3);
    }
  }
  for (const g of gasStations) {
    shops.push({ k: 'gas', n: g.name, x: Math.floor(g.x / T), y: Math.floor(g.y / T) });
  }

  // Garages
  const mkGarage = (b: Building, own: number): Garage => {
    const side = hash2(b.x, b.y, 31) < 0.5 ? 0 : 1;
    const gx = b.x + (side ? 3 : 0);
    return { b, gx, side, x: (gx + 1) * T, y: (b.y + b.h) * T + 8, own };
  };
  const homeGarage = mkGarage(buildings[homeBuildingId], 1);
  const garages: Garage[] = [];
  for (const q of houseDoors) {
    if (q.b.doorX - q.b.x !== 2 || q.b.w !== 5 || !inCity(q.b.x, q.b.y)) continue;
    if (hash2(q.b.x, q.b.y, 33) < 0.45) garages.push(mkGarage(q.b, 0));
  }

  // Build offscreen terrain & roof canvases
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = WW;
  baseCanvas.height = WH;
  const bc = baseCanvas.getContext('2d')!;

  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = WW;
  roofCanvas.height = WH;
  const rc = roofCanvas.getContext('2d')!;

  const drawTileArt = (c: CanvasRenderingContext2D, wx: number, wy: number, t: number, x: number, y: number) => {
    const h = hash2(x, y);
    const speckled = (a: string, b: string) => {
      drawRect(c, wx, wy, 16, 16, a);
      for (let i = 0; i < 5; i++) {
        drawRect(c, wx + ((hash2(x, y, i) * 15) | 0), wy + ((hash2(x, y, i + 9) * 15) | 0), 1, 1, b);
      }
    };
    switch (t) {
      case 0:
      case 14: {
        const nearWater =
          tt(x - 1, y) === 6 || tt(x + 1, y) === 6 || tt(x, y - 1) === 6 || tt(x, y + 1) === 6;
        speckled(nearWater ? '#698a47' : '#5d7f3e', nearWater ? '#899f62' : '#769a4f');
        if (t === 14) {
          drawRect(c, wx + 2, wy + 3, 5, 3, '#7b7162');
          drawRect(c, wx + 9, wy + 9, 4, 4, '#9a8e79');
          drawRect(c, wx + 4, wy + 11, 3, 2, '#5a5247');
        } else if (nearWater && h < 0.42) {
          // Riverbank reeds / cattails (tules)
          drawRect(c, wx + 3, wy + 5, 1, 7, '#3f6f2b');
          drawRect(c, wx + 6, wy + 3, 1, 8, '#4a7f31');
          drawRect(c, wx + 10, wy + 6, 1, 6, '#3b6627');
          drawRect(c, wx + 6, wy + 2, 2, 3, '#704422');
        } else if (h < 0.08) {
          drawRect(c, wx + 3, wy + 6, 10, 7, '#3b6829');
          drawRect(c, wx + 5, wy + 4, 6, 4, '#4f8536');
        } else if (h < 0.22) {
          const fc = ['#ffd400', '#ff6a9a', '#f7f7f7', '#b46aff'][(h * 100 | 0) % 4];
          drawRect(c, wx + 2 + ((hash2(x, y, 5) * 11) | 0), wy + 2 + ((hash2(x, y, 6) * 11) | 0), 2, 2, fc);
        }
        break;
      }
      case 1:
        speckled('#3c592a', '#2c4420');
        if (h < 0.1) {
          // Fallen Sierra pine log
          drawRect(c, wx + 2, wy + 10, 11, 3, '#5d3c20');
          drawRect(c, wx + 3, wy + 10, 9, 1, '#7a512c');
        } else if (h < 0.22) {
          // Forest fern cluster
          drawRect(c, wx + 5, wy + 6, 6, 4, '#2d5c2b');
          drawRect(c, wx + 6, wy + 5, 4, 2, '#417d38');
        }
        break;
      case 2: {
        speckled('#3c592a', '#2c4420');
        // Contact shadow
        c.fillStyle = 'rgba(0,0,0,0.28)';
        c.fillRect(wx + 4, wy + 12, 10, 3);
        const sz = h < 0.33 ? 0 : h < 0.66 ? 1 : 2;
        drawRect(c, wx + 7, wy + 10, 2, 5, '#5b3a1e');
        const layers =
          sz === 0
            ? [[3, 9, 10], [4, 5, 8]]
            : sz === 1
            ? [[3, 9, 10], [4, 5, 8], [5, 1, 6]]
            : [[2, 10, 12], [3, 6, 10], [5, 2, 6], [6, 0, 4]];
        layers.forEach((q, idx) => {
          drawRect(c, wx + q[0], wy + q[1], q[2], 4, idx % 2 ? '#2e6b38' : '#1d4926');
          drawRect(c, wx + q[0], wy + q[1], q[2], 1, idx % 2 ? '#3e8649' : '#2b6136');
        });
        break;
      }
      case 3: {
        drawRect(c, wx, wy, 16, 16, '#363840');
        drawRect(c, wx + ((h * 14) | 0), wy + ((hash2(y, x) * 14) | 0), 2, 1, '#484a54');
        const precinctRoad = x >= 72 && x <= 84 && y >= 118 && y <= 142;
        const horiz = tt(x - 1, y) === 3 || tt(x + 1, y) === 3;
        const vert = tt(x, y - 1) === 3 || tt(x, y + 1) === 3;
        if (!precinctRoad && inCity(x, y)) {
          const rx = (x - CX0) % PT;
          const ry = (y - CY0) % PT;
          const hr = ry < RW;
          const vr = rx < RW;
          if (hr && !vr) {
            if (ry === 1) drawRect(c, wx, wy + 15, 16, 1, '#e0b84c');
            if (ry === 2) drawRect(c, wx, wy, 16, 1, '#e0b84c');
            if ((ry === 0 || ry === 2) && x % 2) drawRect(c, wx + 2, wy + 15, 10, 1, 'rgba(232,232,224,0.55)');
            if (rx === RW || rx === PT - 1) {
              for (let k = 0; k < 4; k++) drawRect(c, wx + 2, wy + 1 + k * 4, 12, 2, '#e6e6de');
            }
          } else if (vr && !hr) {
            if (rx === 1) drawRect(c, wx + 15, wy, 1, 16, '#e0b84c');
            if (rx === 2) drawRect(c, wx, wy, 1, 16, '#e0b84c');
            if ((rx === 0 || rx === 2) && y % 2) drawRect(c, wx + 15, wy + 2, 1, 10, 'rgba(232,232,224,0.55)');
            if (ry === RW || ry === PT - 1) {
              for (let k = 0; k < 4; k++) drawRect(c, wx + 1 + k * 4, wy + 2, 2, 12, '#e6e6de');
            }
          }
        } else if (!precinctRoad) {
          if (horiz && !vert && ((x % 4) + 4) % 4 < 2) drawRect(c, wx, wy + 7, 16, 2, '#e0b84c');
          if (vert && !horiz && ((y % 4) + 4) % 4 < 2) drawRect(c, wx + 7, wy, 2, 16, '#e0b84c');
        }
        // Subtle road curbs
        if (!precinctRoad) {
          if (tt(x, y - 1) !== 3) drawRect(c, wx, wy, 16, 1, '#7c7d78');
          if (tt(x, y + 1) !== 3) drawRect(c, wx, wy + 15, 16, 1, '#7c7d78');
          if (tt(x - 1, y) !== 3) drawRect(c, wx, wy, 1, 16, '#7c7d78');
          if (tt(x + 1, y) !== 3) drawRect(c, wx + 15, wy, 1, 16, '#7c7d78');
        }
        break;
      }
      case 4:
        drawRect(c, wx, wy, 16, 16, '#c7ab82');
        drawRect(c, wx, wy, 16, 2, '#e2cba4');
        drawRect(c, wx, wy + 12, 16, 4, '#8c7450');
        // Occasional warm window on south walls
        if (tt(x, y + 1) !== 4 && tt(x, y + 1) !== 12 && h > 0.55) {
          drawRect(c, wx + 5, wy + 4, 6, 5, '#2b3f52');
          drawRect(c, wx + 6, wy + 5, 4, 3, '#5882a6');
        }
        break;
      case 5:
        drawRect(c, wx, wy, 16, 16, '#9c9c96');
        drawRect(c, wx, wy, 16, 1, '#b6b6ae');
        drawRect(c, wx, wy + 15, 16, 1, '#777772');
        drawRect(c, wx + 7, wy, 1, 16, 'rgba(0,0,0,0.08)');
        break;
      case 6: {
        const edge =
          tt(x - 1, y) !== 6 || tt(x + 1, y) !== 6 || tt(x, y - 1) !== 6 || tt(x, y + 1) !== 6;
        const isSpillway = x >= 41 && x <= 42 && y >= 125 && y <= 143;
        drawRect(c, wx, wy, 16, 16, isSpillway ? '#3a86b8' : edge ? '#3074ab' : '#245e91');
        drawRect(c, wx + 2, wy + 4 + ((h * 6) | 0), 5, 1, isSpillway ? '#d8f3ff' : '#5ca0d6');
        drawRect(c, wx + 9, wy + 10, 4, 1, isSpillway ? '#f0f9ff' : '#7cbbe8');
        if (edge && h < 0.35) {
          drawRect(c, wx + 3, wy + 11, 3, 2, 'rgba(186, 230, 253, 0.35)');
        }
        break;
      }
      case 7:
        drawRect(c, wx, wy, 16, 16, '#625a51');
        drawRect(c, wx + 2, wy + 2, 11, 7, '#877d70');
        drawRect(c, wx + 4, wy + 3, 6, 3, '#9e9384');
        drawRect(c, wx + 1, wy + 11, 14, 4, '#4b453e');
        break;
      case 8:
        speckled('#889b41', '#9db24d');
        break;
      case 9:
        drawRect(c, wx, wy, 16, 16, '#6f5133');
        drawRect(c, wx + 2, wy + 1, 12, 14, '#51341a');
        drawRect(c, wx + 11, wy + 7, 2, 2, '#f0c453');
        break;
      case 10:
        drawRect(c, wx, wy, 16, 16, '#7a6246');
        drawRect(c, wx + 2, wy + 2, 12, 12, '#a9783c');
        drawRect(c, wx + 2, wy + 2, 12, 2, '#c89756');
        drawRect(c, wx + 2, wy + 7, 12, 1, '#6f481c');
        break;
      case 11:
        drawRect(c, wx, wy, 16, 16, '#c2a878');
        drawRect(c, wx, wy + 12, 16, 4, '#927b55');
        break;
      case 12:
        drawRect(c, wx, wy, 16, 16, '#876d50');
        drawRect(c, wx, wy + 7, 16, 1, 'rgba(0,0,0,0.12)');
        drawRect(c, wx, wy + 15, 16, 1, 'rgba(0,0,0,0.12)');
        break;
      case 13:
        speckled('#8e7045', '#a58556');
        break;
      case 15:
        drawRect(c, wx, wy, 16, 16, '#5d7f3e');
        drawRect(c, wx, wy + 5, 16, 3, '#7b4d23');
        drawRect(c, wx, wy + 10, 16, 2, '#623a18');
        drawRect(c, wx + 2, wy + 2, 3, 13, '#8f5a2a');
        drawRect(c, wx + 11, wy + 2, 3, 13, '#8f5a2a');
        break;
      case 16:
        // Wooden/concrete bridge deck with guardrails
        drawRect(c, wx, wy, 16, 16, '#87694a');
        for (let i = 0; i < 4; i++) {
          drawRect(c, wx + i * 4, wy, 1, 16, '#5c452d');
        }
        drawRect(c, wx, wy, 16, 2, tt(x, y - 1) === 6 ? '#c8bca6' : '#9c8364');
        drawRect(c, wx, wy + 14, 16, 2, tt(x, y + 1) === 6 ? '#c8bca6' : '#9c8364');
        break;
      case 17:
        // Airport tarmac / runway asphalt
        drawRect(c, wx, wy, 16, 16, '#3e444e');
        drawRect(c, wx + ((h * 13) | 0), wy + ((hash2(y, x) * 13) | 0), 2, 1, '#525a66');
        if (y === 144 && x >= 156 && x <= 230 && x % 2 === 0) {
          drawRect(c, wx + 2, wy + 7, 12, 2, '#f0f2f4');
        }
        if ((y === 140 || y === 148) && x >= 154 && x <= 232) {
          drawRect(c, wx, y === 140 ? wy + 1 : wy + 14, 16, 1, '#e8c448');
        }
        if ((x === 155 || x === 231) && y >= 141 && y <= 147) {
          drawRect(c, wx + 2, wy + 3, 12, 10, '#f0f2f4');
        }
        break;
      default:
        drawRect(c, wx, wy, 16, 16, '#5d7f3e');
    }
  };

  // Paint all terrain tiles
  for (let y = -DY; y < TH - DY; y++) {
    for (let x = -DX; x < TW - DX; x++) {
      const t = tt(x, y);
      drawTileArt(bc, (x + DX) * T, (y + DY) * T, t, x, y);
    }
  }

  // Crisp street markings: centerlines, zebra crosswalks & stop lines on baseCanvas
  bc.save();
  bc.translate(DX * T, DY * T);
  const rwPx = RW * T;
  for (let i = 0; i <= NCX; i++) {
    const roadX = (CX0 + i * PT) * T;
    for (let j = 0; j < NCY; j++) {
      const segY0 = (CY0 + j * PT + RW) * T + 10;
      const segY1 = (CY0 + (j + 1) * PT) * T - 10;
      // Double yellow dashed centerline (vertical road)
      bc.fillStyle = '#e5b842';
      for (let yy = segY0; yy < segY1 - 6; yy += 18) {
        bc.fillRect(roadX + rwPx / 2 - 2, yy, 1.3, 10);
        bc.fillRect(roadX + rwPx / 2 + 0.8, yy, 1.3, 10);
      }
    }
  }
  for (let j = 0; j <= NCY; j++) {
    const roadY = (CY0 + j * PT) * T;
    for (let i = 0; i < NCX; i++) {
      const segX0 = (CX0 + i * PT + RW) * T + 10;
      const segX1 = (CX0 + (i + 1) * PT) * T - 10;
      // Double yellow dashed centerline (horizontal road)
      bc.fillStyle = '#e5b842';
      for (let xx = segX0; xx < segX1 - 6; xx += 18) {
        bc.fillRect(xx, roadY + rwPx / 2 - 2, 10, 1.3);
        bc.fillRect(xx, roadY + rwPx / 2 + 0.8, 10, 1.3);
      }
    }
  }
  // Crosswalks & white stop lines at all city intersections
  bc.fillStyle = 'rgba(242, 244, 247, 0.78)';
  for (let i = 0; i <= NCX; i++) {
    for (let j = 0; j <= NCY; j++) {
      const ix = (CX0 + i * PT) * T;
      const iy = (CY0 + j * PT) * T;
      // Zebra bars (north & south)
      for (let s = 5; s < rwPx - 5; s += 7) {
        bc.fillRect(ix + s, iy - 6, 4, 6);
        bc.fillRect(ix + s, iy + rwPx, 4, 6);
        bc.fillRect(ix - 6, iy + s, 6, 4);
        bc.fillRect(ix + rwPx, iy + s, 6, 4);
      }
      // Stop lines
      bc.fillRect(ix + rwPx / 2 + 1, iy + rwPx + 8, rwPx / 2 - 3, 2);
      bc.fillRect(ix + 2, iy - 10, rwPx / 2 - 3, 2);
      bc.fillRect(ix - 10, iy + rwPx / 2 + 1, 2, rwPx / 2 - 3);
      bc.fillRect(ix + rwPx + 8, iy + 2, 2, rwPx / 2 - 3);
    }
  }

  // Stadium pitch & plaza fountain on baseCanvas
  for (const q of placeLabels) {
    if (q.kind === 'est') {
      drawRect(bc, q.x - 40, q.y - 40, 80, 80, '#3a8838');
      drawRect(bc, q.x - 38, q.y - 38, 76, 1, '#e8e8e0');
      drawRect(bc, q.x - 38, q.y + 37, 76, 1, '#e8e8e0');
      drawRect(bc, q.x - 38, q.y - 38, 1, 76, '#e8e8e0');
      drawRect(bc, q.x + 37, q.y - 38, 1, 76, '#e8e8e0');
      drawRect(bc, q.x, q.y - 38, 1, 76, '#e8e8e0');
      bc.beginPath();
      bc.arc(q.x, q.y, 10, 0, Math.PI * 2);
      bc.strokeStyle = '#e8e8e0';
      bc.stroke();
    } else if (q.kind === 'park') {
      // Ornate Plaza E. Zapata / Parque Los Álamos paved stone square, kiosk & benches
      drawRect(bc, q.x - 42, q.y - 42, 84, 84, '#6a8e4c');
      drawRect(bc, q.x - 30, q.y - 30, 60, 60, '#b9b4a6');
      drawRect(bc, q.x - 42, q.y - 6, 84, 12, '#c8c3b5');
      drawRect(bc, q.x - 6, q.y - 42, 12, 84, '#c8c3b5');
      drawRect(bc, q.x - 10, q.y - 10, 20, 20, '#6e7680');
      drawRect(bc, q.x - 8, q.y - 8, 16, 16, '#4890c2');
      drawRect(bc, q.x - 4, q.y - 4, 8, 8, '#95d0f5');
      // Corner benches
      drawRect(bc, q.x - 24, q.y - 14, 8, 3, '#7a4f2b');
      drawRect(bc, q.x + 16, q.y - 14, 8, 3, '#7a4f2b');
      drawRect(bc, q.x - 24, q.y + 11, 8, 3, '#7a4f2b');
      drawRect(bc, q.x + 16, q.y + 11, 8, 3, '#7a4f2b');
    }
  }
  // Car dealership banner
  shops.filter((s) => s.k === 'car').forEach((s) => {
    drawRect(bc, (s.x - 2) * T, (s.y - 2) * T, 5 * T, T + 4, '#243a69');
    drawRect(bc, (s.x - 2) * T, (s.y - 2) * T + T + 3, 5 * T, 2, '#f5b841');
    bc.fillStyle = '#fff';
    bc.font = 'bold 8px sans-serif';
    bc.textAlign = 'center';
    bc.fillText('AGENCIA', (s.x + 0.5) * T, (s.y - 2) * T + 12);
  });
  // Gas station forecourt curbs, canopy awnings & fuel pump islands
  for (const g of gasStations) {
    bc.strokeStyle = '#f5b841';
    bc.lineWidth = 1.5;
    bc.strokeRect(g.x - 32, g.y - 24, 64, 48);
    drawRect(bc, g.x - 24, g.y - 14, 48, 20, '#b92b27');
    drawRect(bc, g.x - 24, g.y + 3, 48, 3, '#f5b841');
    drawRect(bc, g.x - 14, g.y + 8, 6, 7, '#e5e7eb');
    drawRect(bc, g.x + 8, g.y + 8, 6, 7, '#e5e7eb');
    drawRect(bc, g.x - 13, g.y + 9, 4, 2.5, '#1e40af');
    drawRect(bc, g.x + 9, g.y + 9, 4, 2.5, '#1e40af');
    bc.fillStyle = '#ffffff';
    bc.font = 'bold 6px sans-serif';
    bc.textAlign = 'center';
    bc.textBaseline = 'middle';
    bc.fillText('PEMEX · GAS', g.x, g.y - 5);
  }
  // Police HQ compound gate stripe, patrol parking bays & POLICÍA stencil
  drawRect(bc, 74 * T, 121 * T, 6 * T, 3, '#f5b841');
  bc.strokeStyle = '#60a5fa';
  bc.lineWidth = 1.5;
  bc.strokeRect(64 * T + 2, 121 * T + 2, 22 * T - 4, 31 * T - 4);
  bc.strokeStyle = '#ffffff';
  bc.lineWidth = 1.2;
  for (let bay = 0; bay < 3; bay++) {
    const bxBay = (74 + bay * 3.1) * T;
    bc.strokeRect(bxBay + 4, 141 * T, 2.4 * T, 5 * T);
  }
  bc.fillStyle = '#60a5fa';
  bc.font = 'bold 9px sans-serif';
  bc.textAlign = 'center';
  bc.textBaseline = 'middle';
  bc.fillText('POLICÍA', 77 * T, 139.2 * T);
  bc.fillStyle = '#f5d442';
  bc.font = 'bold 6.5px sans-serif';
  bc.fillText('COMANDANCIA MUNICIPAL', 77 * T, 122.4 * T);
  // Military helipad H
  drawRect(bc, 98 * T, 141 * T, 5 * T, 5 * T, '#474c52');
  bc.strokeStyle = '#f5d442';
  bc.lineWidth = 2;
  bc.beginPath();
  bc.arc(100.5 * T, 143.5 * T, 28, 0, Math.PI * 2);
  bc.stroke();
  bc.fillStyle = '#f5d442';
  bc.font = 'bold 24px sans-serif';
  bc.textAlign = 'center';
  bc.textBaseline = 'middle';
  bc.fillText('H', 100.5 * T, 143.5 * T);
  // Jail cell bars on baseCanvas
  bc.strokeStyle = '#1b222a';
  bc.lineWidth = 2;
  for (let gx = 68; gx <= 71; gx++) {
    bc.beginPath();
    bc.moveTo(gx * T + 8, 144 * T + 2);
    bc.lineTo(gx * T + 8, 147 * T - 2);
    bc.stroke();
  }
  for (let gx = 115; gx <= 119; gx++) {
    bc.beginPath();
    bc.moveTo(gx * T + 8, 142 * T + 2);
    bc.lineTo(gx * T + 8, 145 * T - 2);
    bc.stroke();
  }
  bc.restore();

  // Paint detailed 2.5D roofs: shadows, south window facades, pitched ridges, awnings, Hospital/Catedral/Police emblems
  const shopByBuildingId = new Map<number, ShopEntry>();
  for (const s of shops) {
    if (s.id != null) shopByBuildingId.set(s.id, s);
  }
  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi];
    const shop = shopByBuildingId.get(bi);
    const rx = (b.x + DX) * T;
    const ry = (b.y + DY) * T;
    const rw = b.w * T;
    const rh = b.h * T;

    // Grounded south-east drop shadow
    rc.fillStyle = 'rgba(0,0,0,0.34)';
    rc.fillRect(rx + 7, ry + 8, rw, rh);

    // Tall 2.5D south facade with warm window strips
    drawRect(rc, rx, ry + rh - 7, rw, 7, '#75624a');
    drawRect(rc, rx, ry + rh - 8, rw, 1, '#cbb694');
    for (let wx = rx + 6; wx < rx + rw - 10; wx += 12) {
      drawRect(rc, wx, ry + rh - 5, 6, 3, '#1e3246');
      drawRect(rc, wx + 1, ry + rh - 4, 2, 1.5, '#6da6e6');
    }

    // Main roof slab
    drawRect(rc, rx, ry, rw, rh - 7, b.c);
    // Crisp parapet rim & inner bevel
    rc.strokeStyle = 'rgba(255,255,255,0.28)';
    rc.lineWidth = 1.6;
    rc.strokeRect(rx + 1, ry + 1, rw - 2, rh - 9);
    rc.strokeStyle = 'rgba(0,0,0,0.28)';
    rc.lineWidth = 1.2;
    rc.strokeRect(rx + 3.5, ry + 3.5, rw - 7, rh - 14);
    // Right-side shadow lip
    rc.fillStyle = 'rgba(0,0,0,0.22)';
    rc.fillRect(rx + rw - 3, ry, 3, rh - 7);

    // Special architectural landmarks drawn directly on the real structure
    if (shop?.k === 'igl') {
      // Catedral San Pedro: stone nave, twin bell towers & central dome with golden cross
      drawRect(rc, rx + 4, ry + 4, rw - 8, rh - 14, '#dcd2bf');
      drawRect(rc, rx + rw * 0.25, ry + 2, rw * 0.5, rh - 10, '#e8e0cf');
      // Twin bell towers on south facade
      for (const tx of [rx + 6, rx + rw - 20]) {
        drawRect(rc, tx, ry + rh - 24, 14, 14, '#cfc3ab');
        rc.strokeStyle = '#9a8c73';
        rc.lineWidth = 1.2;
        rc.strokeRect(tx, ry + rh - 24, 14, 14);
        drawRect(rc, tx + 5, ry + rh - 19, 4, 4, '#f5c84b');
      }
      // Central dome
      rc.fillStyle = '#c4935a';
      rc.beginPath();
      rc.arc(rx + rw / 2, ry + (rh - 7) / 2 - 2, Math.min(rw, rh) * 0.24, 0, Math.PI * 2);
      rc.fill();
      rc.strokeStyle = '#8b6233';
      rc.lineWidth = 1.4;
      rc.stroke();
      // Golden cross
      drawRect(rc, rx + rw / 2 - 1, ry + (rh - 7) / 2 - 8, 2, 12, '#f5d442');
      drawRect(rc, rx + rw / 2 - 5, ry + (rh - 7) / 2 - 4, 10, 2, '#f5d442');
      continue;
    }

    if (shop?.k === 'hosp') {
      // Hospital General: crisp white deck & bold red cross emblem
      drawRect(rc, rx + 4, ry + 4, rw - 8, rh - 14, '#eef2f5');
      const cxH = rx + rw / 2;
      const cyH = ry + (rh - 7) / 2;
      drawRect(rc, cxH - 4, cyH - 12, 8, 24, '#d62828');
      drawRect(rc, cxH - 12, cyH - 4, 24, 8, '#d62828');
      rc.strokeStyle = '#cbd5e1';
      rc.lineWidth = 1.2;
      rc.strokeRect(rx + 6, ry + 6, rw - 12, rh - 18);
      continue;
    }

    if (b.pol) {
      drawRect(rc, rx + 4, ry + 4, rw - 8, 5, '#1e40af');
      drawRect(rc, rx + 4, ry + 9, rw - 8, 2, '#f5b841');
    } else if (b.mil) {
      drawRect(rc, rx + 4, ry + 4, rw - 8, 4, '#3f5232');
    } else if (shop) {
      // Commercial storefront awning along south side
      const awnCol = shop.col || '#b92b27';
      drawRect(rc, rx + 4, ry + rh - 11, rw - 8, 5, awnCol);
      drawRect(rc, rx + 4, ry + rh - 7, rw - 8, 1.5, 'rgba(255,255,255,0.55)');
    } else {
      // Residential pitched terracotta/mountain ridge lighting
      rc.fillStyle = 'rgba(255,255,255,0.12)';
      rc.fillRect(rx + 3, ry + 3, rw - 6, (rh - 12) / 2);
      rc.fillStyle = 'rgba(0,0,0,0.14)';
      rc.fillRect(rx + 3, ry + 3 + (rh - 12) / 2, rw - 6, 1.5);
    }

    // Rooftop HVAC unit
    drawRect(rc, rx + 7, ry + 7, 10, 7, 'rgba(0,0,0,0.28)');
    drawRect(rc, rx + 8, ry + 8, 8, 5, '#b6c0c8');
    // Rooftop Tinaco water tank
    if (hash2(b.x, b.y, 17) > 0.36) {
      rc.fillStyle = '#1b1f26';
      rc.beginPath();
      rc.arc(rx + rw - 11, ry + 11, 4.5, 0, Math.PI * 2);
      rc.fill();
      rc.fillStyle = '#38414f';
      rc.beginPath();
      rc.arc(rx + rw - 11.8, ry + 10.2, 2.2, 0, Math.PI * 2);
      rc.fill();
    }
    // Solar panels on larger roofs
    if (b.w >= 6 && hash2(b.x, b.y, 29) > 0.42) {
      drawRect(rc, rx + 10, ry + rh - 24, 14, 9, '#19355c');
      rc.strokeStyle = '#6da6e6';
      rc.lineWidth = 0.7;
      rc.strokeRect(rx + 10, ry + rh - 24, 14, 9);
    }
  }

  // Paint shop/facility labels on roofs
  rc.font = 'bold 7px sans-serif';
  rc.textAlign = 'center';
  rc.textBaseline = 'middle';
  for (const s of shops) {
    if (s.bx != null && s.by != null && s.id != null) {
      const b = buildings[s.id];
      const cx = (s.bx + DX + b.w / 2) * T;
      const cy = (s.by + DY + b.h / 2) * T;
      rc.fillStyle = 'rgba(0,0,0,0.55)';
      rc.fillText(s.n, cx + 1, cy + 1);
      rc.fillStyle = '#ffffff';
      rc.fillText(s.n, cx, cy);
    }
  }
  for (const f of [...milFacilities, ...polFacilities]) {
    const cx = (f.x + DX + f.w / 2) * T;
    const cy = (f.y + DY + f.h / 2) * T;
    rc.fillStyle = 'rgba(0,0,0,0.55)';
    rc.fillText(f.name, cx + 1, cy + 1);
    rc.fillStyle = '#ffffff';
    rc.fillText(f.name, cx, cy);
  }

  // Cached minimap canvas (1px per tile)
  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = TW;
  minimapCanvas.height = TH;
  const mc = minimapCanvas.getContext('2d')!;

  const world: WorldData = {
    tiles,
    tileHp,
    bid,
    buildings,
    shops,
    placeLabels,
    streetLabels,
    milFacilities,
    polFacilities,
    garages,
    homeGarage,
    houseDoors,
    gasStations,
    lamps,
    trafficLights,
    homeBuildingId,
    ranchBuildingId: ranchHouse.id,
    homeSpawn,
    baseCanvas,
    roofCanvas,
    minimapCanvas,
    minimapDirty: true,
    ti,
    tt,
    setT,
    redrawTile(tx: number, ty: number) {
      const wx = (tx + DX) * T;
      const wy = (ty + DY) * T;
      drawTileArt(bc, wx, wy, tt(tx, ty), tx, ty);
      const i = ti(tx, ty);
      if (i >= 0) {
        mc.fillStyle = MINIMAP_COLORS[tiles[i]] || '#5f7f3c';
        mc.fillRect(tx + DX, ty + DY, 1, 1);
      }
    },
    refreshMinimap() {
      for (let y = 0; y < TH; y++) {
        for (let x = 0; x < TW; x++) {
          mc.fillStyle = MINIMAP_COLORS[tiles[y * TW + x]] || '#5f7f3c';
          mc.fillRect(x, y, 1, 1);
        }
      }
      world.minimapDirty = false;
    },
    streetNameAt(wx: number, wy: number) {
      const tx = wx / T;
      const ty = wy / T;
      if (!inCity(tx, ty)) {
        if (tx >= 190 && tx <= 246 && ty <= -28) return 'Presón de Golondrinas';
        if (tx >= 28 && tx <= 74 && ty <= -30) return 'Tres Ojitos';
        if (tx <= -12 && ty >= -44 && ty <= 14) return 'Nahuerachi';
        if (tx <= -28) return 'Cañón del Río Huápoca';
        if (ty >= 168 && ty <= 194) return 'Río Sirupa';
        if (tx >= 150 && tx <= 238 && ty >= 125 && ty <= 162) return 'Aeródromo Sierra Madre';
        if (tx >= 190 && tx <= 242 && ty >= 32 && ty <= 116) return 'Zona Industrial Este';
        if (tx >= -12 && tx <= 44 && ty >= 114 && ty <= 156) return 'Presa Peñitas';
        if (ty >= 120 && tx >= 90 && tx <= 135) return 'Cuartel Militar';
        if (ty >= 120 && tx >= 64 && tx <= 86) return 'Comandancia Municipal';
        if (ty >= 115 && ty <= 120) return 'Carretera 16';
        if (ty < -15 && tx >= 70 && tx <= 118) return 'Rancho Los Pinos';
        if (tx >= 124 && ty >= 4 && ty <= 28) return 'Parcela de Cultivo';
        if (tx < 60 && ty >= 34 && ty <= 48) return 'Camino al Aserradero';
        if (tx < 60 && ty >= 76 && ty <= 92) return 'Camino a Laguna El 3';
        if (tx < 63) return 'Sierra de Madera';
        return 'Afueras de Madera';
      }
      const rx = (((tx - CX0) % PT) + PT) % PT;
      const ry = (((ty - CY0) % PT) + PT) % PT;
      const ci = Math.max(0, Math.min(VN.length - 1, Math.floor((tx - CX0) / PT)));
      const ri = Math.max(0, Math.min(HN.length - 1, Math.floor((ty - CY0) / PT)));
      if (rx < RW && ry < RW) return `${VN[ci]} y ${HN[ri]}`;
      if (rx < RW) return VN[ci];
      if (ry < RW) return HN[ri];
      return `Entre ${VN[ci]} y ${HN[ri]}`;
    },
    zoneNameAt(wx: number, wy: number) {
      const tx = wx / T;
      const ty = wy / T;
      if (inCity(tx, ty)) return 'Centro · Ciudad Madera';
      if (tx >= 190 && tx <= 246 && ty <= -28) return 'Presón de Golondrinas';
      if (tx >= 28 && tx <= 74 && ty <= -30) return 'Tres Ojitos';
      if (tx <= -12 && ty >= -44 && ty <= 14) return 'Nahuerachi';
      if (tx <= -28) return 'Río Huápoca';
      if (ty >= 168 && ty <= 194) return 'Río Sirupa';
      if (tx >= 150 && tx <= 238 && ty >= 125 && ty <= 162) return 'Aeródromo Sierra Madre';
      if (tx >= 190 && tx <= 242 && ty >= 32 && ty <= 116) return 'Zona Industrial';
      if (tx >= -12 && tx <= 44 && ty >= 114 && ty <= 156) return 'Presa Peñitas';
      if (tx >= 90 && tx <= 132 && ty >= 121 && ty <= 151) return 'Zona Militar';
      if (tx >= 64 && tx <= 86 && ty >= 121 && ty <= 149) return 'Sector Policial';
      if (ty < -12 && tx >= 72 && tx <= 116) return 'Rancho Los Pinos';
      if (tx < 63) return 'Sierra Tarahumara';
      return 'Valle de Madera';
    },
  };

  world.refreshMinimap();
  return world;
}
