export type GameMode = 'title' | 'playing' | 'dead';

export type WeatherKind = 'despejado' | 'lluvia' | 'sierra';

export type TransmissionMode = 'auto' | 'manual';

export type Faction = 'civil' | 'pol' | 'mil' | 'bandit' | 'sierra' | 'camp' | 'dealer';

export type VehicleKind =
  | 'civil'
  | 'crime'
  | 'mil'
  | 'taxi'
  | 'pickup'
  | 'suv'
  | 'moto'
  | 'truck'
  | 'sport'
  | 'bol'
  | 'pol'
  | 'amb';

export interface WeaponDef {
  id: number;
  n: string;
  d: number;
  rg?: number;
  rt: number;
  m?: number;
  mag?: number;
  sp?: number;
  sc?: number;
  a?: AmmoKey;
  pel?: number;
  g?: number;
  price?: number;
  desc?: string;
}

export type AmmoKey = 'a9' | 'a76' | 'a357' | 'a12' | 'a30';

export interface WeaponMod {
  id: 'mira' | 'silenciador' | 'cargador';
  name: string;
  price: number;
  desc: string;
}

export interface OutfitDef {
  n: string;
  p: number;
  sh: string;
  pp: string;
  ph: string;
}

export interface CarTypeDef {
  c: string;
  mul: number;
  hp: number;
  len: number;
  label: string;
  price: number;
}

export interface ShopEntry {
  k: string;
  n: string;
  x: number;
  y: number;
  bx?: number;
  by?: number;
  id?: number;
  col?: string;
}

export interface Building {
  id: number;
  c: string;
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
  mil?: number;
  milName?: string;
  pol?: number;
  polName?: string;
}

export interface Garage {
  b: Building;
  gx: number;
  side: number;
  x: number;
  y: number;
  own: number;
}

export interface Facility {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  c: string;
  dx: number;
  door: { x: number; y: number };
  buildingId: number;
}

export interface StreetLabel {
  text: string;
  x: number;
  y: number;
  rot: number;
}

export interface PlaceLabel {
  x: number;
  y: number;
  label: string;
  kind: 'lbl' | 'est' | 'park' | 'mon';
  spr?: string;
}

export interface HomeObject {
  x: number;
  y: number;
  k: 'bed' | 'wd' | 'st';
  l: string;
  c: string;
}

export interface Vehicle {
  id: number;
  x: number;
  y: number;
  a: number;
  v: number;
  len: number;
  wid: number;
  c: string;
  kind: VehicleKind;
  mul: number;
  hp: number;
  mx: number;
  fuel: number;
  maxFuel: number;
  odo: number;
  lights: number;
  siren: number;
  horn: number;
  trans: TransmissionMode;
  gear: number; // -1 R, 0 N, 1..5
  rpm: number;
  nitro: number;
  owned?: boolean;
  locked?: boolean;
  driverName?: string;
  driverCol?: string;
  turretAng?: number;
  aiSpeed?: number;
  aiTimer?: number;
  aiDir?: number;
  aiStuck?: number;
  aiGoal?: { x: number; y: number };
  isTraffic?: boolean;
  isService?: boolean;
  brake?: boolean;
  steer?: number;
  damageSmoke?: number;
  label?: string;
}

export interface Enemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  mx: number;
  ang: number;
  faction: Faction;
  rank?: string;
  name?: string;
  col: string;
  shirt: string;
  pants: string;
  hat?: string;
  w: number;
  cd: number;
  dead: number;
  alert: number;
  homeX: number;
  homeY: number;
  patrolX: number;
  patrolY: number;
  patrolT: number;
  cuffed?: boolean;
  detained?: boolean;
  radioFollow?: boolean;
  radioFaction?: 'pol' | 'mil' | 'mafia';
  radioLife?: number;
  isDealer?: boolean;
  dealerStash?: { alcohol: number; hierba: number; polvo: number };
  say?: { t: string; l: number };
  walk: number;
  flash: number;
}

export interface Npc {
  id: number;
  nm: string;
  job: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  workX: number;
  workY: number;
  goalX: number;
  goalY: number;
  path: Array<{ x: number; y: number }>;
  col: string;
  pants: string;
  hat?: string;
  skin: string;
  ang: number;
  walk: number;
  dead: number;
  mood: 'normal' | 'asustado' | 'agradecido' | 'molesto';
  say?: { t: string; l: number };
  sayTimer: number;
  rel: number;
  ev: string[];
  following?: boolean;
  isFormerPlayer?: boolean;
  cuffed?: boolean;
  speed: number;
  stuckT: number;
  pauseT: number;
  targetShop?: string;
}

export interface Fauna {
  id: number;
  kind:
    | 'deer'
    | 'dog'
    | 'cat'
    | 'cow'
    | 'bull'
    | 'bird'
    | 'duck'
    | 'fish'
    | 'rabbit'
    | 'coyote';
  x: number;
  y: number;
  vx: number;
  vy: number;
  ang: number;
  hp: number;
  timer: number;
  homeX: number;
  homeY: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  d: number;
  from: 'player' | 'enemy' | 'pol' | 'mil';
  col: string;
  life: number;
  pierce?: number;
}

export interface Grenade {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  t: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  mt: number;
  c: string;
  s: number;
  kind?: 'spark' | 'smoke' | 'blood' | 'casing' | 'leaf' | 'muzzle' | 'ring';
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface Corpse {
  x: number;
  y: number;
  col: string;
  pants: string;
  name?: string;
  loot: Partial<Record<AmmoKey | 'band' | 'med' | 'money' | 'g' | 'meat', number>>;
  ang: number;
  emsClaimed?: boolean;
  emsProgress?: number;
}

export interface WorldItem {
  x: number;
  y: number;
  k: AmmoKey | 'band' | 'med' | 'money' | 'g' | 'meat';
  q: number;
}

export interface SocialPost {
  id: string;
  author: string;
  text: string;
  time: string;
  likes: number;
  liked?: boolean;
  photo?: string;
  x?: number;
  y?: number;
  isNews?: boolean;
}

export interface DetentionCase {
  id: string;
  suspect: string;
  reason: string;
  officer: string;
  day: number;
  hour: number;
  minute: number;
  agency: 'pol' | 'mil';
  status: 'Detenido' | 'En celdas' | 'Liberado';
  fine: number;
}

export interface PropertyLot {
  id: string;
  x: number;
  y: number;
  name: string;
  price: number;
  owned: boolean;
  built: boolean;
  progress: { wood: number; cement: number; steel: number; glass: number };
  furniture: number;
}

export interface CharacterProfile {
  id: string;
  name: string;
  role: 'civil' | 'pol' | 'mil';
  rank: number;
  xp: number;
  money: number;
  x: number;
  y: number;
  pc: string;
  pp: string;
  ph: string;
  skin: string;
  hp: number;
  vest: number;
}

export interface ActiveJob {
  id: string;
  title: string;
  desc: string;
  tx: number;
  ty: number;
  reward: number;
  kind: 'go' | 'deliver' | 'arrest' | 'inspect' | 'clear';
  targetId?: number;
  timer?: number;
  agency?: 'pol' | 'mil';
  missionType?: 'race' | 'taxi' | 'delivery' | 'combat' | 'treasure' | 'tour' | 'pol' | 'mil' | 'story' | 'mafia';
  checkpoints?: { tx: number; ty: number; label: string }[];
  stepIndex?: number;
  checkpointBonus?: number;
  elapsed?: number;
}

export interface Inventory {
  a9: number;
  a76: number;
  a357: number;
  a12: number;
  a30: number;
  g: number;
  band: number;
  med: number;
  meat: number;
  money: number;
  key: number;
  wood: number;
  cement: number;
  steel: number;
  glass: number;
  seeds: number;
}

export interface GameConfig {
  zm: number;
  sfx: number;
  music: number;
  vol: number;
  rv: number;
  bs: number;
  bo: number;
  lay: 'der' | 'izq';
  showTouch: 'auto' | 'si' | 'no';
  weather: WeatherKind;
  autoTime: number;
  keys: Record<string, string>;
}

export interface DevConfig {
  god: boolean;
  infAmmo: boolean;
  noWanted: boolean;
  speedMul: number;
  showCoords: boolean;
  unlockedStage: number;
}

export interface ToastMsg {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'bad';
}

export interface HudSnapshot {
  mode: GameMode;
  hasSave: boolean;
  hp: number;
  maxHp: number;
  vest: number;
  maxVest: number;
  bleeding: boolean;
  armHp: number;
  legHp: number;
  stamina: number;
  inCover: boolean;
  crouching: boolean;
  swimming: boolean;
  aiming: boolean;
  sniperMode: boolean;
  money: number;
  wanted: number;
  day: number;
  hour: number;
  minute: number;
  street: string;
  zone: string;
  weaponId: number;
  weaponName: string;
  weaponIsMelee: boolean;
  weaponIsGrenade: boolean;
  ammoInMag: number;
  magCap: number;
  reserveAmmo: number;
  reloading: boolean;
  radioName: string;
  radioPlaying: boolean;
  role: 'civil' | 'pol' | 'mil';
  onDuty: boolean;
  rankName: string;
  inHome: boolean;
  veh: null | {
    name: string;
    speedKmh: number;
    fuel: number;
    maxFuel: number;
    hp: number;
    maxHp: number;
    gear: number;
    trans: TransmissionMode;
    rpm: number;
    lights: boolean;
    siren: boolean;
    nitro: number;
    isEmergency: boolean;
    isTurret: boolean;
    odo: number;
  };
  prompt: string | null;
  job: null | {
    title: string;
    desc: string;
    distM: number;
    reward: number;
    timer?: number;
    step?: string;
    missionType?: string;
  };
  waypoint: null | { x: number; y: number; distM: number };
  arrestTarget: null | {
    name: string;
    distM: number;
    cuffed: boolean;
    detained: boolean;
    isDealer?: boolean;
  };
  arrestProgress?: number; // 0..1 when police/military are arresting the player
  arrestAgency?: 'pol' | 'mil';
  mafiaRank?: string;
  substancesTotal?: number;
  weather: WeatherKind;
  playerX: number;
  playerY: number;
  playerAng: number;
  playerName: string;
  coords?: string;
  lockTargetName?: string | null;
  toasts: ToastMsg[];
  unreadSocial: number;
}

export interface PanelOption {
  label: string;
  sublabel?: string;
  price?: number;
  badge?: string;
  disabled?: boolean;
  variant?: 'default' | 'primary' | 'danger' | 'accent';
  previewKey?: string;
  onClick: () => void;
}

export interface PanelState {
  id:
    | 'shop'
    | 'armory'
    | 'wardrobe'
    | 'garage'
    | 'ranch'
    | 'farm'
    | 'yonke'
    | 'casino'
    | 'disco'
    | 'hospital'
    | 'phone'
    | 'inventory'
    | 'police'
    | 'military'
    | 'cases'
    | 'characters'
    | 'properties'
    | 'settings'
    | 'radio'
    | 'confirm'
    | 'door'
    | 'stash'
    | 'mafia'
    | 'generic';
  title: string;
  subtitle?: string;
  description?: string;
  options: PanelOption[];
  meta?: Record<string, unknown>;
}
