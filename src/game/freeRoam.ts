import { VehicleKind } from './types';

export type FreeRoamMissionType =
  | 'race'
  | 'taxi'
  | 'delivery'
  | 'combat'
  | 'treasure'
  | 'tour';

export interface FreeRoamCheckpoint {
  tx: number;
  ty: number;
  label: string;
}

export interface FreeRoamMissionDef {
  id: string;
  title: string;
  desc: string;
  type: FreeRoamMissionType;
  category: 'Carreras' | 'Trabajos' | 'Acción' | 'Exploración';
  reward: number;
  checkpointBonus: number;
  /** Seconds; omit for chill / untimed activities */
  timerSec?: number;
  /** Color for beacons & badges */
  color: string;
  /** Tile where player starts (teleports there when starting if teleportStart is true) */
  startTile: { tx: number; ty: number };
  teleportStart: boolean;
  /** Optional vehicle spawned right beside the player at start */
  spawnVehicle?: VehicleKind;
  /** Number of armed enemies to spawn at combat target */
  enemyCount?: number;
  enemyLabel?: string;
  checkpoints: FreeRoamCheckpoint[];
}

export const FREE_ROAM_MISSIONS: FreeRoamMissionDef[] = [
  {
    id: 'fr_race_centro',
    title: 'Circuito Urbano Centro',
    desc: 'Corre a toda velocidad por 4 puntos clave del centro de Ciudad Madera antes de que expire el tiempo.',
    type: 'race',
    category: 'Carreras',
    reward: 650,
    checkpointBonus: 45,
    timerSec: 115,
    color: '#f5b841',
    startTile: { tx: 76, ty: 108 },
    teleportStart: true,
    spawnVehicle: 'sport',
    checkpoints: [
      { tx: 96, ty: 108, label: 'Av. Juárez' },
      { tx: 104, ty: 128, label: 'Glorieta Cuartel' },
      { tx: 74, ty: 130, label: 'Comandancia' },
      { tx: 76, ty: 108, label: 'Meta Centro' },
    ],
  },
  {
    id: 'fr_race_aerodromo',
    title: 'Sprint Aeródromo Sierra',
    desc: 'Recorre las pistas y calles de acceso del Aeródromo Sierra Madre contra reloj en deportivo.',
    type: 'race',
    category: 'Carreras',
    reward: 750,
    checkpointBonus: 55,
    timerSec: 95,
    color: '#48c6ff',
    startTile: { tx: 162, ty: 146 },
    teleportStart: true,
    spawnVehicle: 'sport',
    checkpoints: [
      { tx: 186, ty: 144, label: 'Pista Principal' },
      { tx: 222, ty: 144, label: 'Cabecera Este' },
      { tx: 196, ty: 128, label: 'Hangar Norte' },
      { tx: 162, ty: 146, label: 'Torre de Control' },
    ],
  },
  {
    id: 'fr_race_presa',
    title: 'Rally Presa Peñitas',
    desc: 'Ruta todoterreno rodeando la Presa Peñitas y sus caminos rurales. Usa la pickup con cuidado.',
    type: 'race',
    category: 'Carreras',
    reward: 820,
    checkpointBonus: 60,
    timerSec: 135,
    color: '#38d36e',
    startTile: { tx: 54, ty: 118 },
    teleportStart: true,
    spawnVehicle: 'pickup',
    checkpoints: [
      { tx: 42, ty: 130, label: 'Mirador Presa' },
      { tx: 46, ty: 148, label: 'Cortina Sur' },
      { tx: 74, ty: 162, label: 'Camino Sirupa' },
      { tx: 68, ty: 126, label: 'Entrada Pueblo' },
    ],
  },
  {
    id: 'fr_taxi_express',
    title: 'Taxi Madera Express',
    desc: 'Recoge al pasajero en el centro y llévalo rápido hasta el Aeródromo y de regreso.',
    type: 'taxi',
    category: 'Trabajos',
    reward: 520,
    checkpointBonus: 80,
    timerSec: 130,
    color: '#eab308',
    startTile: { tx: 82, ty: 112 },
    teleportStart: true,
    spawnVehicle: 'taxi',
    checkpoints: [
      { tx: 112, ty: 116, label: 'Recoger pasajero' },
      { tx: 184, ty: 144, label: 'Dejar en Aeródromo' },
      { tx: 102, ty: 104, label: 'Retorno Plaza' },
    ],
  },
  {
    id: 'fr_delivery_sierra',
    title: 'Reparto Sierra Express',
    desc: 'Entrega 3 paquetes urgentes entre la Zona Industrial, el Rancho Los Pinos y la Parcela.',
    type: 'delivery',
    category: 'Trabajos',
    reward: 600,
    checkpointBonus: 70,
    timerSec: 155,
    color: '#fb923c',
    startTile: { tx: 138, ty: 94 },
    teleportStart: true,
    spawnVehicle: 'pickup',
    checkpoints: [
      { tx: 188, ty: 78, label: 'Bodega Industrial' },
      { tx: 128, ty: 68, label: 'Parcela de Cultivo' },
      { tx: 90, ty: 68, label: 'Rancho Los Pinos' },
    ],
  },
  {
    id: 'fr_combat_industrial',
    title: 'Operativo Zona Industrial',
    desc: 'Neutraliza o arresta a la célula armada escondida al este de Ciudad Madera.',
    type: 'combat',
    category: 'Acción',
    reward: 880,
    checkpointBonus: 100,
    timerSec: 180,
    color: '#ff595e',
    startTile: { tx: 150, ty: 84 },
    teleportStart: true,
    enemyCount: 4,
    enemyLabel: 'Integrante armado',
    checkpoints: [
      { tx: 186, ty: 78, label: 'Bodega Oeste' },
    ],
  },
  {
    id: 'fr_combat_sierra',
    title: 'Emboscada en la Sierra',
    desc: 'Asegura el camino norte eliminando a los bandidos que bloquean el paso.',
    type: 'combat',
    category: 'Acción',
    reward: 950,
    checkpointBonus: 110,
    timerSec: 190,
    color: '#ff595e',
    startTile: { tx: 64, ty: 44 },
    teleportStart: true,
    spawnVehicle: 'suv',
    enemyCount: 5,
    enemyLabel: 'Bandido de la sierra',
    checkpoints: [
      { tx: 52, ty: 18, label: 'Cruce del Norte' },
    ],
  },
  {
    id: 'fr_treasure_hunt',
    title: 'Alijos Secretos de Madera',
    desc: 'Sin límite de tiempo: encuentra 4 alijos escondidos repartidos por el pueblo y la sierra.',
    type: 'treasure',
    category: 'Exploración',
    reward: 960,
    checkpointBonus: 120,
    color: '#c084fc',
    startTile: { tx: 84, ty: 118 },
    teleportStart: false,
    checkpoints: [
      { tx: 96, ty: 94, label: 'Alijo del Parque' },
      { tx: 42, ty: 132, label: 'Alijo de la Presa' },
      { tx: 174, ty: 136, label: 'Alijo del Hangar' },
      { tx: 78, ty: 174, label: 'Alijo Río Sirupa' },
    ],
  },
  {
    id: 'fr_tour_sierra',
    title: 'Paseo Panorámico Sierra',
    desc: 'Ruta libre y relajada por los paisajes más bonitos: Tres Ojitos, Presón, Nahuerachi y Huápoca.',
    type: 'tour',
    category: 'Exploración',
    reward: 450,
    checkpointBonus: 50,
    color: '#38bdf8',
    startTile: { tx: 74, ty: 88 },
    teleportStart: false,
    spawnVehicle: 'suv',
    checkpoints: [
      { tx: 52, ty: -46, label: 'Tres Ojitos' },
      { tx: 217, ty: -52, label: 'Presón Golondrinas' },
      { tx: -40, ty: -10, label: 'Nahuerachi' },
      { tx: -44, ty: 40, label: 'Río Huápoca' },
    ],
  },
];

export interface FreeRoamHangout {
  id: string;
  label: string;
  desc: string;
  tx: number;
  ty: number;
  accent: string;
}

export const FREE_ROAM_HANGOUTS: FreeRoamHangout[] = [
  { id: 'aerodromo', label: 'Aeródromo', desc: 'Pistas largas para acelerar', tx: 186, ty: 144, accent: '#48c6ff' },
  { id: 'presa', label: 'Presa Peñitas', desc: 'Vistas al agua y pesca', tx: 39, ty: 134, accent: '#38bdf8' },
  { id: 'rancho', label: 'Rancho Los Pinos', desc: 'Zona rural tranquila', tx: 90, ty: 68, accent: '#38d36e' },
  { id: 'tres_ojitos', label: 'Tres Ojitos', desc: 'Manantiales de la sierra', tx: 52, ty: -46, accent: '#6ee7b7' },
  { id: 'golondrinas', label: 'Golondrinas', desc: 'Presón al noreste', tx: 217, ty: -52, accent: '#38bdf8' },
  { id: 'huapoca', label: 'Río Huápoca', desc: 'Cañón y corrientes', tx: -44, ty: 40, accent: '#f5b841' },
  { id: 'sirupa', label: 'Río Sirupa', desc: 'Río al sur de Madera', tx: 78, ty: 180, accent: '#48c6ff' },
  { id: 'industrial', label: 'Zona Industrial', desc: 'Bodegas y acción', tx: 188, ty: 78, accent: '#fb923c' },
];

export interface FishDef {
  id: string;
  name: string;
  rarity: 'Común' | 'Raro' | 'Épico' | 'Legendario';
  minKg: number;
  maxKg: number;
  reward: number;
  color: string;
}

export const FISH_SPECIES: FishDef[] = [
  { id: 'mojarra', name: 'Mojarra de Sierra', rarity: 'Común', minKg: 0.4, maxKg: 1.4, reward: 35, color: '#94a3b8' },
  { id: 'carpa', name: 'Carpa del Presón', rarity: 'Común', minKg: 1.1, maxKg: 3.5, reward: 55, color: '#d4a373' },
  { id: 'trucha', name: 'Trucha Arcoíris', rarity: 'Raro', minKg: 1.8, maxKg: 4.8, reward: 110, color: '#38bdf8' },
  { id: 'bagre', name: 'Bagre del Sirupa', rarity: 'Raro', minKg: 2.5, maxKg: 7.2, reward: 145, color: '#4ade80' },
  { id: 'lobina', name: 'Lobina Negra', rarity: 'Épico', minKg: 3.2, maxKg: 8.6, reward: 240, color: '#c084fc' },
  { id: 'dorado', name: 'Pez Dorado de Peñitas', rarity: 'Legendario', minKg: 5.0, maxKg: 12.5, reward: 480, color: '#f5b841' },
];

export interface FreeRoamRecords {
  missionsCompleted: number;
  racesWon: number;
  bestRaceSec: number | null;
  fishCaught: number;
  heaviestFishKg: number;
  heaviestFishName: string;
  treasuresFound: number;
  miniGamesWon: number;
  totalEarned: number;
  streak: number;
}

const RECORDS_KEY = 'gtm_freeroam_records_v1';

export const DEFAULT_RECORDS: FreeRoamRecords = {
  missionsCompleted: 0,
  racesWon: 0,
  bestRaceSec: null,
  fishCaught: 0,
  heaviestFishKg: 0,
  heaviestFishName: '—',
  treasuresFound: 0,
  miniGamesWon: 0,
  totalEarned: 0,
  streak: 0,
};

export function loadFreeRoamRecords(): FreeRoamRecords {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<FreeRoamRecords>;
    return {
      missionsCompleted: Number(parsed.missionsCompleted) || 0,
      racesWon: Number(parsed.racesWon) || 0,
      bestRaceSec: typeof parsed.bestRaceSec === 'number' ? parsed.bestRaceSec : null,
      fishCaught: Number(parsed.fishCaught) || 0,
      heaviestFishKg: Number(parsed.heaviestFishKg) || 0,
      heaviestFishName: typeof parsed.heaviestFishName === 'string' ? parsed.heaviestFishName : '—',
      treasuresFound: Number(parsed.treasuresFound) || 0,
      miniGamesWon: Number(parsed.miniGamesWon) || 0,
      totalEarned: Number(parsed.totalEarned) || 0,
      streak: Number(parsed.streak) || 0,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveFreeRoamRecords(rec: FreeRoamRecords): void {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(rec));
  } catch {
    // ignore storage errors
  }
}

export function recordMissionCompletion(
  type: FreeRoamMissionType,
  reward: number,
  elapsedSec?: number,
  checkpointsCount = 1
): FreeRoamRecords {
  const rec = loadFreeRoamRecords();
  rec.missionsCompleted += 1;
  rec.streak += 1;
  rec.totalEarned += reward;
  if (type === 'race') {
    rec.racesWon += 1;
    if (typeof elapsedSec === 'number' && elapsedSec > 0) {
      const rounded = Math.round(elapsedSec * 10) / 10;
      if (rec.bestRaceSec === null || rounded < rec.bestRaceSec) {
        rec.bestRaceSec = rounded;
      }
    }
  }
  if (type === 'treasure') {
    rec.treasuresFound += checkpointsCount;
  }
  saveFreeRoamRecords(rec);
  return rec;
}

export function recordFishCatch(name: string, kg: number, reward: number): FreeRoamRecords {
  const rec = loadFreeRoamRecords();
  rec.fishCaught += 1;
  rec.totalEarned += reward;
  rec.miniGamesWon += 1;
  if (kg > rec.heaviestFishKg) {
    rec.heaviestFishKg = kg;
    rec.heaviestFishName = name;
  }
  saveFreeRoamRecords(rec);
  return rec;
}

export function recordMiniGameWin(reward: number): FreeRoamRecords {
  const rec = loadFreeRoamRecords();
  rec.miniGamesWon += 1;
  rec.totalEarned += reward;
  saveFreeRoamRecords(rec);
  return rec;
}

export function resetFreeRoamRecords(): FreeRoamRecords {
  const fresh = { ...DEFAULT_RECORDS };
  saveFreeRoamRecords(fresh);
  return fresh;
}
