export type SubstanceKey = 'alcohol' | 'hierba' | 'polvo';

export interface SubstanceDef {
  id: SubstanceKey;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  baseBuy: number;
  baseSell: number;
  heat: number; // wanted heat risk per public sale
  desc: string;
}

export const SUBSTANCES: Record<SubstanceKey, SubstanceDef> = {
  alcohol: {
    id: 'alcohol',
    name: 'Alcohol clandestino',
    shortName: 'Alcohol',
    icon: '🍺',
    color: '#f59e0b',
    baseBuy: 45,
    baseSell: 95,
    heat: 1,
    desc: 'Botellas caseras de la sierra. Riesgo bajo, venta rápida.',
  },
  hierba: {
    id: 'hierba',
    name: 'Sustancia hierbosa',
    shortName: 'Hierba',
    icon: '🌿',
    color: '#22c55e',
    baseBuy: 95,
    baseSell: 205,
    heat: 2,
    desc: 'Mercancía verde de buen margen. Riesgo medio con patrullas.',
  },
  polvo: {
    id: 'polvo',
    name: 'Polvo blanco',
    shortName: 'Polvo',
    icon: '❄️',
    color: '#e2e8f0',
    baseBuy: 220,
    baseSell: 470,
    heat: 3,
    desc: 'Producto de alto valor del sindicato. Máximo riesgo y ganancia.',
  },
};

export const SUBSTANCE_LIST: SubstanceDef[] = [
  SUBSTANCES.alcohol,
  SUBSTANCES.hierba,
  SUBSTANCES.polvo,
];

export interface SubstanceStash {
  alcohol: number;
  hierba: number;
  polvo: number;
}

export const EMPTY_STASH = (): SubstanceStash => ({
  alcohol: 0,
  hierba: 0,
  polvo: 0,
});

export function totalStashUnits(s: SubstanceStash): number {
  return Math.max(0, s.alcohol) + Math.max(0, s.hierba) + Math.max(0, s.polvo);
}

export interface MafiaRankDef {
  level: number;
  name: string;
  minRep: number;
  sellBonus: number; // multiplier bonus, e.g. 0.1 = +10%
}

export const MAFIA_RANKS: MafiaRankDef[] = [
  { level: 0, name: 'Novato', minRep: 0, sellBonus: 0 },
  { level: 1, name: 'Mandadero', minRep: 100, sellBonus: 0.08 },
  { level: 2, name: 'Operador', minRep: 280, sellBonus: 0.16 },
  { level: 3, name: 'Teniente', minRep: 560, sellBonus: 0.24 },
  { level: 4, name: 'Jefe de Plaza', minRep: 950, sellBonus: 0.32 },
  { level: 5, name: 'Don de la Sierra', minRep: 1500, sellBonus: 0.42 },
];

export function getMafiaRank(rep: number): MafiaRankDef {
  let current = MAFIA_RANKS[0];
  for (const r of MAFIA_RANKS) {
    if (rep >= r.minRep) current = r;
  }
  return current;
}

export interface MafiaPlazaDef {
  id: string;
  name: string;
  tx: number;
  ty: number;
  claimCost: number;
  tribute: number;
  minRep: number;
  desc: string;
}

export const MAFIA_PLAZAS: MafiaPlazaDef[] = [
  {
    id: 'centro',
    name: 'Plaza del Centro',
    tx: 84,
    ty: 82,
    claimCost: 650,
    tribute: 180,
    minRep: 0,
    desc: 'Callejones cercanos al zócalo y comercios.',
  },
  {
    id: 'aserradero',
    name: 'Plaza Aserradero',
    tx: 52,
    ty: 84,
    claimCost: 1100,
    tribute: 260,
    minRep: 120,
    desc: 'Zona de bodegas, yonke y ruta de camiones.',
  },
  {
    id: 'golondrinas',
    name: 'Corredor Golondrinas',
    tx: 205,
    ty: -32,
    claimCost: 1650,
    tribute: 350,
    minRep: 280,
    desc: 'Paso norte junto al Presón de Golondrinas.',
  },
  {
    id: 'sierra',
    name: 'Sierra Alta / Peñitas',
    tx: 34,
    ty: 48,
    claimCost: 2300,
    tribute: 480,
    minRep: 500,
    desc: 'Bastión clandestino escondido entre los pinos.',
  },
];

export interface MafiaState {
  rep: number;
  substances: SubstanceStash;
  controlledPlazas: string[];
  totalSales: number;
  totalEarnings: number;
  totalDealersArrested: number;
  lastTributeDay: number;
}

export const DEFAULT_MAFIA_STATE = (): MafiaState => ({
  rep: 0,
  substances: { alcohol: 2, hierba: 1, polvo: 0 },
  controlledPlazas: [],
  totalSales: 0,
  totalEarnings: 0,
  totalDealersArrested: 0,
  lastTributeDay: 0,
});

export interface MarketPrice {
  buy: number;
  sell: number;
  trend: 'alza' | 'baja' | 'estable';
}

/** Deterministic daily fluctuating buy/sell prices inside Ciudad Madera */
export function getMafiaMarketPrices(day: number, rep: number): Record<SubstanceKey, MarketPrice> {
  const rankBonus = 1 + getMafiaRank(rep).sellBonus;
  const calc = (def: SubstanceDef, seed: number): MarketPrice => {
    const wave = Math.sin(day * 1.37 + seed * 2.13);
    const mult = 1 + wave * 0.18;
    const trend: MarketPrice['trend'] = wave > 0.25 ? 'alza' : wave < -0.25 ? 'baja' : 'estable';
    return {
      buy: Math.max(20, Math.round(def.baseBuy * (1 - wave * 0.08))),
      sell: Math.max(40, Math.round(def.baseSell * mult * rankBonus)),
      trend,
    };
  };
  return {
    alcohol: calc(SUBSTANCES.alcohol, 1),
    hierba: calc(SUBSTANCES.hierba, 2),
    polvo: calc(SUBSTANCES.polvo, 3),
  };
}

export const DEALER_NAMES: string[] = [
  'El Flaco',
  'El Güero',
  'Don Chema',
  'El Chino',
  'La Sombra',
  'El Rolo',
  'El Buitre',
  'El Tatu',
  'El Pelón',
  'El Pato',
  'El Zorro',
  'El Cholo',
];

export const DEALER_SPAWN_POINTS: Array<{ tx: number; ty: number; label: string }> = [
  { tx: 60, ty: 86, label: 'Callejón del Mercado' },
  { tx: 88, ty: 74, label: 'Esquina del Centro' },
  { tx: 50, ty: 88, label: 'Patio del Yonke' },
  { tx: 102, ty: 88, label: 'Detrás del Casino' },
  { tx: 76, ty: 98, label: 'Avenida Sur' },
  { tx: 118, ty: 66, label: 'Zona de Bodegas' },
  { tx: 38, ty: 62, label: 'Brecha de la Sierra' },
  { tx: 146, ty: 92, label: 'Salida Oriente' },
  { tx: 196, ty: -24, label: 'Mirador Golondrinas' },
  { tx: 64, ty: 56, label: 'Barrio del Norte' },
];
