import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CX0,
  CY0,
  DX,
  DY,
  PT,
  RADIO_CALLS,
  RW,
  SOL_TILES,
  T,
  TH,
  TW,
  WEAPONS,
  WH,
  WW,
} from './data';
import { FreeRoamMissionDef, recordMissionCompletion } from './freeRoam';
import { BuildingInterior, buildBuildingInterior, getTrafficLightPhase } from './interiors';
import { STORY_PROTAGONISTS, StoryChapter, StoryProtagonistId } from './story';
import { Faction, WeatherKind } from './types';
import { hash2, WorldData } from './worldGen';

export type TimePreset3D = 'amanecer' | 'dia' | 'atardecer' | 'noche';
export type CameraPreset3D = 'chase' | 'wide' | 'aerial' | 'first' | 'free';

export interface InitVehicle3D {
  id: number;
  kind: string;
  x: number;
  y: number;
  a: number;
  c: string;
  len: number;
  wid: number;
  label: string;
  isTraffic?: boolean;
}

export interface InitNpc3D {
  id: number;
  name?: string;
  x: number;
  y: number;
  col: string;
  pants: string;
  skin: string;
  hat?: string;
  ang: number;
}

export interface InitEnemy3D {
  id: number;
  name: string;
  faction: Faction;
  x: number;
  y: number;
  shirt: string;
  pants: string;
  hat?: string;
  hp: number;
  maxHp: number;
  cuffed?: boolean;
  ally?: boolean;
}

export interface Hud3DSnapshot {
  zone: string;
  street: string;
  inVehicle: boolean;
  vehicleLabel: string;
  speedKmh: number;
  nearbyVehicle: string | null;
  lightsOn: boolean;
  sirenOn: boolean;
  timePreset: TimePreset3D;
  cameraPreset: CameraPreset3D;
  worldX: number;
  worldY: number;
  headingDeg: number;
  hp: number;
  maxHp: number;
  vest: number;
  money: number;
  wanted: number;
  arrests: number;
  ammo: number;
  maxAmmo: number;
  backupCooldown: number;
  arrestTarget: { name: string; distM: number; cuffed: boolean } | null;
  lockedTarget: { name: string; hp: number; maxHp: number; isNpc: boolean; isAlly: boolean } | null;
  nearbyDoor: { name: string; isExit: boolean; remainingLoot: number } | null;
  nearbyLoot: { label: string; valueText: string } | null;
  insideHouse: { name: string; looted: number; totalLoot: number } | null;
  corpsesWaiting: number;
  emsActive: number;
  toast: string | null;
  alliesCount: number;
  hostilesCount: number;
  aiming: boolean;
  role: 'civil' | 'pol' | 'mil';
  onDuty: boolean;
  weaponId: number;
  weaponName: string;
  weaponIsMelee: boolean;
  weaponIsGrenade: boolean;
  grenades: number;
  reloading: boolean;
  vehicleHp: number;
  vehicleFuel: number;
  vehicleGear: string;
  vehicleTrans: 'auto' | 'manual';
  activeEvent: string | null;
  nearbyHQ: 'pol' | 'mil' | null;
  hqMenuOpen: 'pol' | 'mil' | null;
  milGateOpen: boolean;
  activeMission: {
    title: string;
    desc: string;
    distM: number;
    kind: 'pol' | 'mil' | 'story' | 'freeroam';
    remainingHostiles?: number;
    step?: string;
    timer?: number;
    reward?: number;
  } | null;
  storyActive: boolean;
  storyProtagonistId: StoryProtagonistId | null;
  storyAvailableSwitchIds: StoryProtagonistId[];
  weather: WeatherKind;
  swimming: boolean;
  waypoint: { label: string; distM: number } | null;
}

const SCALE = 0.25; // 1 game px = 0.25m => 1 tile (16px) = 4m
const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _col = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

const TIME_SETTINGS: Record<
  TimePreset3D,
  {
    sky: number;
    fog: number;
    fogNear: number;
    fogFar: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    lampGlow: number;
    exposure: number;
    dayMin: number;
  }
> = {
  amanecer: {
    sky: 0xe6a682,
    fog: 0xdfb299,
    fogNear: 140,
    fogFar: 640,
    sunColor: 0xffc799,
    sunIntensity: 2.0,
    sunPos: [260, 75, 110],
    hemiSky: 0xffd1b0,
    hemiGround: 0x5c463c,
    hemiIntensity: 0.72,
    rimColor: 0x8ea4d6,
    rimIntensity: 0.4,
    lampGlow: 0.45,
    exposure: 1.08,
    dayMin: 6 * 60 + 40,
  },
  dia: {
    sky: 0x7cb8e8,
    fog: 0x9ac6e6,
    fogNear: 190,
    fogFar: 740,
    sunColor: 0xfff5e0,
    sunIntensity: 2.75,
    sunPos: [180, 290, 150],
    hemiSky: 0xbadcff,
    hemiGround: 0x625a44,
    hemiIntensity: 0.92,
    rimColor: 0xbfdfff,
    rimIntensity: 0.42,
    lampGlow: 0.0,
    exposure: 1.08,
    dayMin: 12 * 60,
  },
  atardecer: {
    sky: 0xd96b52,
    fog: 0xc9745d,
    fogNear: 135,
    fogFar: 610,
    sunColor: 0xff9b54,
    sunIntensity: 2.4,
    sunPos: [-280, 62, 130],
    hemiSky: 0xf08c6f,
    hemiGround: 0x3b2c3d,
    hemiIntensity: 0.76,
    rimColor: 0x9d7ec9,
    rimIntensity: 0.55,
    lampGlow: 0.85,
    exposure: 1.12,
    dayMin: 18 * 60 + 25,
  },
  noche: {
    sky: 0x0c1426,
    fog: 0x101a30,
    fogNear: 95,
    fogFar: 460,
    sunColor: 0x89a9e0,
    sunIntensity: 0.72,
    sunPos: [-120, 200, -140],
    hemiSky: 0x263a64,
    hemiGround: 0x151822,
    hemiIntensity: 0.52,
    rimColor: 0x3b5c9e,
    rimIntensity: 0.45,
    lampGlow: 1.35,
    exposure: 1.25,
    dayMin: 22 * 60 + 30,
  },
};

export const LANDMARKS_3D = [
  { id: 'plaza', label: 'Plaza Centro', tx: CX0 + PT * 4 + 6, ty: CY0 + PT * 4 + 6 },
  { id: 'golondrinas', label: 'Golondrinas', tx: 202, ty: -32 },
  { id: 'ojitos', label: 'Tres Ojitos', tx: 52, ty: -34 },
  { id: 'nahuerachi', label: 'Nahuerachi', tx: -39, ty: -9 },
  { id: 'penitas', label: 'Presa Peñitas', tx: 40, ty: 134 },
  { id: 'huapoca', label: 'Río Huápoca', tx: -44, ty: 41 },
  { id: 'sirupa', label: 'Río Sirupa', tx: 78, ty: 179 },
  { id: 'aero', label: 'Aeródromo', tx: 176, ty: 144 },
  { id: 'policia', label: 'Comandancia Policía', tx: 77, ty: 119 },
  { id: 'militar', label: 'Cuartel Militar', tx: 109, ty: 152 },
] as const;

interface VehicleActor {
  id: number;
  kind: string;
  label: string;
  x: number; // 3D X
  z: number; // 3D Z
  yaw: number; // radians, forward = (+cos(yaw), +sin(yaw)), rotation.y = -yaw
  speed: number;
  steer: number;
  len: number;
  wid: number;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheels: THREE.Group[];
  steeringWheel?: THREE.Group;
  cockpitEyeLocal: THREE.Vector3;
  headlightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  beamGroup?: THREE.Group;
  lightsOn: boolean;
  sirenOn: boolean;
  maxSpeed: number;
  hp: number;
  maxHp: number;
  fuel: number;
  maxFuel: number;
  dead: boolean;
  smokeCd: number;
  isTraffic: boolean;
  hasDriver: boolean;
  driverGroup?: THREE.Group;
  playerDriverGroup?: THREE.Group;
  dashMesh?: THREE.Mesh;
  dashStaticMat?: THREE.MeshStandardMaterial;
  trafficDir: number;
  trafficAxis: 'x' | 'z';
  mass: number;
  suspPitch: number;
  suspRoll: number;
  spinVel: number;
  prevSpeed: number;
  fireCd: number;
}

type NpcBehaviorState =
  | 'walk'
  | 'chat'
  | 'phone'
  | 'rest'
  | 'flee'
  | 'film'
  | 'fight'
  | 'cower'
  | 'watch';

interface NpcActor {
  name: string;
  hp: number;
  maxHp: number;
  dead: boolean;
  fleeTimer: number;
  state: NpcBehaviorState;
  stateTimer: number;
  temperament: 'calm' | 'brave' | 'timid';
  mood: 'neutral' | 'angry' | 'scared' | 'social';
  fightCd: number;
  targetNpc: NpcActor | null;
  targetPlayer: boolean;
  alertTimer: number;
  knockX: number;
  knockZ: number;
  hitFlash: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  walk: number;
  turnT: number;
  group: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  phoneMesh?: THREE.Mesh;
}

interface FaunaActor3D {
  kind: 'deer' | 'cow' | 'horse' | 'dog' | 'bird' | 'duck' | 'fish' | 'rabbit' | 'coyote';
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  speed: number;
  walk: number;
  timer: number;
  fleeing: boolean;
  group: THREE.Group;
  legs: THREE.Mesh[];
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
}

interface EnemyActor3D {
  id: number;
  name: string;
  faction: Faction;
  ally: boolean;
  cuffed: boolean;
  dead: boolean;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  yaw: number;
  walk: number;
  fireCd: number;
  group: THREE.Group;
  marker: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
}

interface Tracer3D {
  mesh: THREE.Mesh;
  life: number;
}

interface ImpactParticle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
  baseScale: number;
  kind: 'spark' | 'smoke' | 'blood' | 'splash' | 'leaf' | 'ember';
}

interface Corpse3D {
  name: string;
  x: number;
  z: number;
  group: THREE.Group;
  stretcher?: THREE.Mesh;
  claimed: boolean;
  progress: number;
}

interface EmsUnit3D {
  veh: VehicleActor;
  target: Corpse3D;
  meds: THREE.Group[];
  state: 'toScene' | 'loading' | 'return';
  toastSent: boolean;
}

interface HouseLootItem3D {
  id: string;
  label: string;
  kind: 'money' | 'jewelry' | 'laptop' | 'safe' | 'med' | 'ammo';
  value: number;
  x: number;
  z: number;
  y: number;
  floor: 0 | 1;
  taken: boolean;
  mesh: THREE.Group;
}

interface InteriorCollider3D {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  floor: 0 | 1;
}

interface PropCollider3D {
  x: number;
  z: number;
  r: number;
}

interface BoxCollider3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Casing3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  life: number;
}

interface Grenade3D {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
}

interface Shockwave3D {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface TrafficLightRig3D {
  col: number;
  row: number;
  x: number;
  z: number;
  nsRed: THREE.MeshStandardMaterial;
  nsYel: THREE.MeshStandardMaterial;
  nsGrn: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewYel: THREE.MeshStandardMaterial;
  ewGrn: THREE.MeshStandardMaterial;
}

interface EnterableHouse3D {
  id: number;
  name: string;
  category: 'home' | 'shop' | 'work' | 'gov';
  cx: number;
  cz: number;
  bw: number;
  bd: number;
  floorY: number;
  doorX: number;
  doorZ: number;
  exitX: number;
  exitZ: number;
  hasSecondFloor: boolean;
  upperH: number;
  stairMinX: number;
  stairMaxX: number;
  stairZTop: number;
  stairZBot: number;
  shellGroup: THREE.Group;
  interiorGroup: THREE.Group;
  fpsEnclosureGroup: THREE.Group;
  loot: HouseLootItem3D[];
  colliders: InteriorCollider3D[];
  residentOffset?: { x: number; z: number; yaw: number; shirt: string };
  residentAlert?: boolean;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFacadeTexture(variant: 'colonial' | 'commercial' | 'industrial' = 'colonial'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (variant === 'commercial') {
    ctx.fillStyle = '#c9d1d9';
    ctx.fillRect(0, 0, 128, 128);
    // Lower storefront glass band
    const sg = ctx.createLinearGradient(0, 86, 0, 124);
    sg.addColorStop(0, '#365a78');
    sg.addColorStop(1, '#162433');
    ctx.fillStyle = sg;
    ctx.fillRect(6, 84, 116, 40);
    ctx.fillStyle = '#9aa5b1';
    ctx.fillRect(0, 78, 128, 8);
    ctx.fillRect(0, 0, 128, 10);
    // Upper office windows
    for (let col = 0; col < 4; col++) {
      const wx = 8 + col * 30;
      for (const wy of [18, 48]) {
        ctx.fillStyle = '#25394d';
        ctx.fillRect(wx, wy, 22, 20);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(wx + 2, wy + 2, 7, 5);
        ctx.fillStyle = '#dce3ea';
        ctx.fillRect(wx + 10, wy, 2, 20);
      }
    }
    // Storefront vertical mullions
    ctx.fillStyle = '#7e8994';
    for (let i = 1; i < 4; i++) ctx.fillRect(i * 32 - 2, 84, 4, 40);
  } else if (variant === 'industrial') {
    ctx.fillStyle = '#9ea6ad';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, 0, 3, 128);
    }
    ctx.fillStyle = '#5c656e';
    ctx.fillRect(0, 104, 128, 24);
    ctx.fillStyle = '#c5ccd3';
    ctx.fillRect(0, 0, 128, 8);
    // High clerestory windows
    for (let col = 0; col < 3; col++) {
      ctx.fillStyle = '#2d3f4f';
      ctx.fillRect(14 + col * 38, 20, 26, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(16 + col * 38, 22, 10, 4);
    }
    // Metal roll-up bay door
    ctx.fillStyle = '#6c7680';
    ctx.fillRect(42, 68, 44, 58);
    ctx.fillStyle = '#485058';
    for (let y = 74; y < 124; y += 7) ctx.fillRect(44, y, 40, 2);
  } else {
    ctx.fillStyle = '#dfd0b4';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(60,40,20,0.06)';
      ctx.fillRect((i * 37) % 128, (i * 73) % 128, 3, 2);
    }
    ctx.fillStyle = '#8d7658';
    ctx.fillRect(0, 108, 128, 20);
    ctx.fillStyle = '#f2e8d4';
    ctx.fillRect(0, 0, 128, 9);
    ctx.fillStyle = '#c2a781';
    ctx.fillRect(0, 62, 128, 4);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const wx = 14 + col * 38;
        const wy = 20 + row * 44;
        ctx.fillStyle = '#5a4636';
        ctx.fillRect(wx - 2, wy - 2, 26, 26);
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + 22);
        wg.addColorStop(0, '#3e698d');
        wg.addColorStop(1, '#182736');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, 22, 22);
        ctx.fillStyle = 'rgba(255,232,184,0.28)';
        ctx.fillRect(wx + 2, wy + 2, 8, 6);
        ctx.fillStyle = '#efe2c6';
        ctx.fillRect(wx + 10, wy, 2, 22);
        ctx.fillRect(wx, wy + 11, 22, 2);
        // Sill ledge
        ctx.fillStyle = '#f2e8d4';
        ctx.fillRect(wx - 4, wy + 22, 30, 4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createFacadeEmissiveTexture(variant: 'colonial' | 'commercial' | 'industrial' = 'colonial'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 128);

  if (variant === 'commercial') {
    // Storefront warmly lit at night
    const sg = ctx.createLinearGradient(0, 84, 0, 124);
    sg.addColorStop(0, '#ffe6b0');
    sg.addColorStop(1, '#c98842');
    ctx.fillStyle = sg;
    ctx.fillRect(8, 86, 112, 36);
    ctx.fillStyle = '#000000';
    for (let i = 1; i < 4; i++) ctx.fillRect(i * 32 - 2, 84, 4, 40);
    // Select office windows lit at night
    for (let col = 0; col < 4; col++) {
      const wx = 8 + col * 30;
      for (const wy of [18, 48]) {
        if ((col * 7 + wy) % 3 !== 0) {
          ctx.fillStyle = (col + wy) % 2 === 0 ? '#ffd78a' : '#b8e0ff';
          ctx.fillRect(wx + 2, wy + 2, 18, 16);
          ctx.fillStyle = '#000000';
          ctx.fillRect(wx + 10, wy, 2, 20);
        }
      }
    }
  } else if (variant === 'industrial') {
    for (let col = 0; col < 3; col++) {
      if (col !== 1) {
        ctx.fillStyle = '#ffcb73';
        ctx.fillRect(16 + col * 38, 22, 22, 10);
      }
    }
  } else {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        if ((row * 3 + col) % 2 === 0 || (row === 1 && col === 1)) {
          const wx = 14 + col * 38;
          const wy = 20 + row * 44;
          ctx.fillStyle = row === 1 ? '#ffc970' : '#ffdfa0';
          ctx.fillRect(wx + 1, wy + 1, 20, 20);
          ctx.fillStyle = '#000000';
          ctx.fillRect(wx + 10, wy, 2, 22);
          ctx.fillRect(wx, wy + 11, 22, 2);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createInteriorFloorTexture(category: 'home' | 'shop' | 'work' | 'gov'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (category === 'home') {
    // Warm herringbone-feel oak hardwood planks
    ctx.fillStyle = '#8b6540';
    ctx.fillRect(0, 0, 128, 128);
    const tones = ['#7d5837', '#8f6944', '#9a734c', '#745032'];
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      const shift = (row % 2) * 32;
      for (let col = -1; col < 3; col++) {
        ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
        ctx.fillRect(col * 64 + shift, y, 63, 15);
        ctx.fillStyle = 'rgba(40,22,10,0.22)';
        ctx.fillRect(col * 64 + shift, y + 6, 62, 1);
      }
      ctx.fillStyle = '#4e3520';
      ctx.fillRect(0, y + 15, 128, 1);
    }
  } else if (category === 'shop') {
    // Crisp ceramic checkerboard tile
    for (let r = 0; r < 8; r++) {
      for (let col = 0; col < 8; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? '#e3e8ee' : '#b7c2ce';
        ctx.fillRect(col * 16, r * 16, 16, 16);
        ctx.strokeStyle = 'rgba(70,80,92,0.18)';
        ctx.strokeRect(col * 16 + 0.5, r * 16 + 0.5, 15, 15);
      }
    }
  } else if (category === 'work') {
    // Workshop oil-speckled brushed concrete slab
    ctx.fillStyle = '#5c636b';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(20,24,28,0.12)';
      ctx.fillRect((i * 41) % 128, (i * 67) % 128, 3, 3);
    }
    ctx.strokeStyle = '#3f454c';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeRect(65, 1, 62, 62);
    ctx.strokeRect(1, 65, 62, 62);
    ctx.strokeRect(65, 65, 62, 62);
    ctx.fillStyle = 'rgba(25,28,32,0.22)';
    ctx.beginPath();
    ctx.ellipse(42, 86, 14, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Polished marble tiles for gov/bank/hotel/casino
    ctx.fillStyle = '#c8c1b4';
    ctx.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? '#d8d2c6' : '#a99f90';
        ctx.fillRect(col * 32, r * 32, 31, 31);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.moveTo(col * 32 + 4, r * 32 + 8);
        ctx.lineTo(col * 32 + 26, r * 32 + 22);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createDashboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, 256, 96);

  // Left tachometer dial
  const drawDial = (cx: number, cy: number, r: number, accent: string, needleAng: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#151c24';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 5, Math.PI * 0.78, Math.PI * 2.22);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAng) * (r - 6), cy + Math.sin(needleAng) * (r - 6));
    ctx.strokeStyle = '#ff595e';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
  };

  drawDial(48, 48, 32, '#48c6ff', -2.1);
  drawDial(136, 48, 34, '#38d36e', -1.85);

  // Center digital gear & fuel telemetry bar
  ctx.fillStyle = '#13202c';
  ctx.fillRect(84, 24, 16, 48);
  ctx.fillStyle = '#f5b841';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('D', 92, 46);
  ctx.fillStyle = '#38d36e';
  ctx.fillRect(87, 56, 10, 8);

  // Right infotainment / GPS display
  ctx.fillStyle = '#102436';
  ctx.fillRect(182, 16, 64, 64);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2;
  ctx.strokeRect(182, 16, 64, 64);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(190, 26, 48, 6);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(190, 40, 32, 4);
  ctx.fillStyle = '#f5b841';
  ctx.fillRect(190, 50, 40, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CiudadMadera3D {
  private container: HTMLElement;
  private world: WorldData;
  private onHud: (s: Hud3DSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private rim: THREE.DirectionalLight;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private neonMatPink: THREE.MeshStandardMaterial;
  private neonMatCyan: THREE.MeshStandardMaterial;
  private waterMesh: THREE.Mesh;
  private propMesh: THREE.Mesh | null = null;
  private shadowTex: THREE.CanvasTexture;
  private facadeTex: THREE.CanvasTexture;
  private facadeCommTex: THREE.CanvasTexture;
  private facadeIndTex: THREE.CanvasTexture;
  private facadeEmissiveTex: THREE.CanvasTexture;
  private facadeCommEmissiveTex: THREE.CanvasTexture;
  private facadeIndEmissiveTex: THREE.CanvasTexture;
  private wallColonialMat!: THREE.MeshStandardMaterial;
  private wallCommMat!: THREE.MeshStandardMaterial;
  private wallIndMat!: THREE.MeshStandardMaterial;
  private interiorFloorTexs: Record<'home' | 'shop' | 'work' | 'gov', THREE.CanvasTexture>;
  private interiorLight: THREE.PointLight;
  private interiorResident: THREE.Group | null = null;
  private interiorResidentParts: {
    legL: THREE.Mesh;
    legR: THREE.Mesh;
    armL: THREE.Mesh;
    armR: THREE.Mesh;
  } | null = null;
  private interiorResidentShirtMat: THREE.MeshStandardMaterial | null = null;
  private skidCd = 0;
  private exhaustCd = 0;
  private crashSoundCd = 0;
  private dashTex: THREE.CanvasTexture;
  private activeDashCanvas: HTMLCanvasElement;
  private activeDashCtx: CanvasRenderingContext2D;
  private activeDashTex: THREE.CanvasTexture;
  private activeDashMat: THREE.MeshStandardMaterial;
  private dashUpdateAccum = 0;
  private terrainTex: THREE.CanvasTexture;

  private vehicles: VehicleActor[] = [];
  private npcs: NpcActor[] = [];
  private fauna: FaunaActor3D[] = [];
  private enemies: EnemyActor3D[] = [];
  private tracers: Tracer3D[] = [];
  private particles: ImpactParticle3D[] = [];
  private casings: Casing3D[] = [];
  private thrownGrenades: Grenade3D[] = [];
  private shockwaves: Shockwave3D[] = [];
  private corpses: Corpse3D[] = [];
  private emsUnits: EmsUnit3D[] = [];
  private enterables: EnterableHouse3D[] = [];
  private propColliders: PropCollider3D[] = [];
  private boxColliders: BoxCollider3D[] = [];
  private propGrid = new Map<number, PropCollider3D[]>();
  private boxGrid = new Map<number, BoxCollider3D[]>();
  private waterDepthGrid = new Float32Array(TW * TH);
  private flatMaskGrid = new Float32Array(TW * TH);
  private polGateBar: THREE.Object3D | null = null;
  private milGateBar: THREE.Object3D | null = null;
  private milEastGateBar: THREE.Object3D | null = null;
  private milGateOpen = false;
  private hqMenuOpen: 'pol' | 'mil' | null = null;
  private polPadRing: THREE.Mesh | null = null;
  private milPadRing: THREE.Mesh | null = null;
  private milPadRingEast: THREE.Mesh | null = null;
  private flagMesh: THREE.Mesh | null = null;
  private hitStunTimer = 0;
  private hitKnockX = 0;
  private hitKnockZ = 0;
  private playerHitCd = 0;
  private waterSplashCd = 0;
  private npcBrawlCd = 16;
  private grillSmokeCd = 0;
  private firepitPos: { x: number; y: number; z: number } | null = null;
  private grillPos: { x: number; y: number; z: number } | null = null;
  private hangoutSpots: Array<{ x: number; z: number; r: number; name: string }> = [];
  private ambientMotes: Array<{
    mesh: THREE.Mesh;
    ox: number;
    oy: number;
    oz: number;
    phase: number;
    speed: number;
  }> = [];
  private ambientMoteGroup: THREE.Group | null = null;
  private eventTimer = 18;
  private activeEventText: string | null = null;
  private activeEventTimer = 0;
  private activeMission: {
    id: string;
    title: string;
    desc: string;
    kind: 'pol' | 'mil' | 'story' | 'freeroam';
    objKind: 'go' | 'inspect' | 'clear';
    tx: number;
    tz: number;
    reward: number;
    targetActors: EnemyActor3D[];
    beacon: THREE.Group;
    chapter?: StoryChapter;
    missionType?: FreeRoamMissionDef['type'];
    checkpoints?: FreeRoamMissionDef['checkpoints'];
    stepIndex?: number;
    checkpointBonus?: number;
    timer?: number;
    elapsed?: number;
    beaconColor?: number;
  } | null = null;
  private storyMode = false;
  private storyProtagonistId: StoryProtagonistId | null = null;
  private storyAvailableSwitchIds: StoryProtagonistId[] = [];
  private onStoryCompleteCb?: (chapter: StoryChapter) => void;
  private fuelWarnCd = 0;
  private refuelToastCd = 0;
  private trafficLights3D: TrafficLightRig3D[] = [];
  private streetPointLights: THREE.PointLight[] = [];
  private activeHouse: EnterableHouse3D | null = null;
  private activeVeh: VehicleActor | null = null;

  // Player state in 3D space (game px = 3D * 4)
  private playerGroup: THREE.Group;
  private playerParts: {
    legL: THREE.Mesh;
    legR: THREE.Mesh;
    armL: THREE.Mesh;
    armR: THREE.Mesh;
    weaponAnchor?: THREE.Group;
  };
  private muzzleMesh: THREE.Mesh | null = null;
  private muzzleLight: THREE.PointLight;
  private fpsRig: THREE.Group;
  private fpsWeaponHolder: THREE.Group;
  private fpsMuzzleMesh: THREE.Mesh;
  private fpsSleeveMat: THREE.MeshStandardMaterial | null = null;
  private fpsHandMat: THREE.MeshStandardMaterial | null = null;
  private playerSkinColor = '#d9ab86';
  private playerShirtColor = '#3b82f6';
  private playerCivShirt = '#3b82f6';
  private playerCivPants = '#1f2937';
  private playerCivHat = '';
  private muzzleTimer = 0;
  private px = 0;
  private pz = 0;
  private py = 0;
  private vy = 0;
  private pYaw = 0;
  private pWalk = 0;

  // Synced gameplay state & 11-weapon arsenal (parity with 2D)
  private hp = 100;
  private maxHp = 100;
  private vest = 25;
  private money = 1500;
  private wanted = 0;
  private arrests = 0;
  private weatherMode: WeatherKind = 'despejado';
  private isSwimming = false;
  private rainLines: THREE.LineSegments | null = null;
  private waterfallSheets: THREE.Mesh[] = [];
  private playerRole: 'civil' | 'pol' | 'mil' = 'civil';
  private playerOnDuty = false;
  private weaponId = 2;
  private ownedWeapons: number[] = [0, 1, 2];
  private weaponMags: Record<number, number> = {};
  private grenades = 2;
  private ammo = 15;
  private maxAmmo = 15;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private meleeSwingTimer = 0;
  private recoilKick = 0;
  private recoilPitch = 0;
  private adsBlend = 0;
  private camShake = 0;
  private backupCooldown = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private nextActorId = 9000;
  private ixTurned = new Map<number, string>();

  // Camera rig (ultra-free 360° orbit + zoom + 1st-person + detachable fly mode + ADS shoulder aim)
  private camYaw = Math.PI * 0.5;
  private camPitch = 0.28;
  private camDist = 14;
  private camLookTarget = new THREE.Vector3();
  private camPosCurrent = new THREE.Vector3();
  private freeCamPos = new THREE.Vector3();
  private lastManualCamTs = 0;
  private cameraPreset: CameraPreset3D = 'chase';
  private timePreset: TimePreset3D = 'atardecer';
  private aimToggle = false;
  private aimHold = false;
  private currentFov = 58;

  // Input state (desktop + Xbox mobile touch + Gamepad)
  private keys = new Set<string>();
  private dragging = false;
  private pointerDownButton = 0;
  private dragMoved = 0;
  private pointerDownTime = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchLookX = 0;
  private touchLookY = 0;
  private touchSprint = false;
  private touchBrake = false;
  private touchFire = false;
  private touchJump = false;
  private pedalGas = false;
  private pedalBrake = false;
  private vehTrans: 'auto' | 'manual' = 'auto';
  private vehGear = 0;
  private gpMoveX = 0;
  private gpMoveY = 0;
  private gpLookX = 0;
  private gpLookY = 0;
  private gpFire = false;
  private gpJump = false;
  private gpBrake = false;
  private gpSprint = false;
  private gpPrevBtns: boolean[] = [];
  private lastSnapshot: Hud3DSnapshot | null = null;
  private hornCooldown = 0;
  private audioCtx: AudioContext | null = null;
  private swimHopCooldown = 0;
  private onOpenPhoneCb?: () => void;
  private onOpenMapCb?: () => void;
  private onWaypointClearedCb?: () => void;
  private waypoint3D: { x: number; z: number; label: string } | null = null;
  private waypointBeaconGroup: THREE.Group | null = null;

  // Loop
  private frameId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private disposed = false;
  private contextLost = false;

  // Shared GPU resources (prevents mobile WebGL OOM crashes in 1st-person view)
  private sharedUnitBox = new THREE.BoxGeometry(1, 1, 1);
  private sharedSparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private sharedPuffGeo = new THREE.DodecahedronGeometry(0.26, 0);
  private sharedDropGeo = new THREE.SphereGeometry(0.11, 5, 5);
  private sharedVehicleGlassMat = new THREE.MeshStandardMaterial({
    color: 0x99c9e8,
    roughness: 0.1,
    metalness: 0.24,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private stdMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private basicMatCache = new Map<number, THREE.MeshBasicMaterial>();

  // Bound handlers
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onPointerCancelBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    world: WorldData,
    init: {
      playerX: number;
      playerY: number;
      playerAng: number;
      pc: string;
      pp: string;
      ph: string;
      skin: string;
      dayTimeMin: number;
      weather?: WeatherKind;
      hp?: number;
      maxHp?: number;
      vest?: number;
      money?: number;
      wanted?: number;
      role?: 'civil' | 'pol' | 'mil';
      onDuty?: boolean;
      weaponId?: number;
      ownedWeapons?: number[];
      mags?: Record<number, number>;
      grenades?: number;
      ammo?: number;
      maxAmmo?: number;
      vehicles: InitVehicle3D[];
      npcs: InitNpc3D[];
      enemies?: InitEnemy3D[];
      story?: {
        chapter: StoryChapter;
        protagonistId: StoryProtagonistId;
        onComplete: (chapter: StoryChapter) => void;
      };
    },
    onHud: (s: Hud3DSnapshot) => void
  ) {
    this.container = container;
    this.world = world;
    this.onHud = onHud;

    // Software WebGL guard from renderer string (never UA)
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isMobileViewport = window.innerWidth < 900 || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !isMobileViewport,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.25 : 1.75)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Scene & camera (tight near=0.12 prevents clipping 1st-person weapon viewmodel)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.12, 860);
    this.scene.add(this.camera);

    // Studio environment reflection (mandatory RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Pick initial time preset matching game clock
    const hr = init.dayTimeMin / 60;
    if (hr >= 5.5 && hr < 8.5) this.timePreset = 'amanecer';
    else if (hr >= 8.5 && hr < 17) this.timePreset = 'dia';
    else if (hr >= 17 && hr < 20) this.timePreset = 'atardecer';
    else this.timePreset = 'noche';

    // Warm/Cool 3-point lighting rig
    this.hemi = new THREE.HemisphereLight(0xbadcff, 0x625a44, 0.9);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff5e0, 2.5);
    this.sun.position.set(180, 290, 150);
    this.sun.castShadow = !this.isSoftwareGl;
    const shadowSize = isMobileViewport ? 1024 : 1536;
    this.sun.shadow.mapSize.width = shadowSize;
    this.sun.shadow.mapSize.height = shadowSize;
    const sd = 88;
    this.sun.shadow.camera.left = -sd;
    this.sun.shadow.camera.right = sd;
    this.sun.shadow.camera.top = sd;
    this.sun.shadow.camera.bottom = -sd;
    this.sun.shadow.camera.near = 15;
    this.sun.shadow.camera.far = 560;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.rim = new THREE.DirectionalLight(0x9d7ec9, 0.45);
    this.rim.position.set(-150, 90, -160);
    this.scene.add(this.rim);

    // Procedural textures (SRGBColorSpace + max anisotropy)
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.shadowTex = createContactShadowTexture();
    this.facadeTex = createFacadeTexture('colonial');
    this.facadeTex.anisotropy = maxAniso;
    this.facadeCommTex = createFacadeTexture('commercial');
    this.facadeCommTex.anisotropy = maxAniso;
    this.facadeIndTex = createFacadeTexture('industrial');
    this.facadeIndTex.anisotropy = maxAniso;
    this.facadeEmissiveTex = createFacadeEmissiveTexture('colonial');
    this.facadeEmissiveTex.anisotropy = maxAniso;
    this.facadeCommEmissiveTex = createFacadeEmissiveTexture('commercial');
    this.facadeCommEmissiveTex.anisotropy = maxAniso;
    this.facadeIndEmissiveTex = createFacadeEmissiveTexture('industrial');
    this.facadeIndEmissiveTex.anisotropy = maxAniso;
    this.interiorFloorTexs = {
      home: createInteriorFloorTexture('home'),
      shop: createInteriorFloorTexture('shop'),
      work: createInteriorFloorTexture('work'),
      gov: createInteriorFloorTexture('gov'),
    };
    this.interiorFloorTexs.home.anisotropy = maxAniso;
    this.interiorFloorTexs.shop.anisotropy = maxAniso;
    this.interiorFloorTexs.work.anisotropy = maxAniso;
    this.interiorFloorTexs.gov.anisotropy = maxAniso;

    // Warm pooled interior overhead light (activated inside enterable buildings)
    this.interiorLight = new THREE.PointLight(0xffe1a8, 0, 26, 1.4);
    this.scene.add(this.interiorLight);

    // Reusable resident / shopkeeper NPC placed inside entered buildings
    const resBuild = this.buildCharacterMesh('#e07a5f', '#2d3748', '#d9ab86', '', false);
    this.interiorResident = resBuild.group;
    this.interiorResidentParts = resBuild.parts;
    this.interiorResident.visible = false;
    this.interiorResident.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (Math.abs(obj.position.y - 1.35) < 0.2 && obj.geometry instanceof THREE.BoxGeometry) {
          this.interiorResidentShirtMat = obj.material;
        }
      }
    });
    this.scene.add(this.interiorResident);

    this.dashTex = createDashboardTexture();
    this.dashTex.anisotropy = maxAniso;

    // Single reusable live dashboard canvas swapped onto the player's currently driven vehicle
    this.activeDashCanvas = document.createElement('canvas');
    this.activeDashCanvas.width = 256;
    this.activeDashCanvas.height = 96;
    this.activeDashCtx = this.activeDashCanvas.getContext('2d')!;
    this.activeDashTex = new THREE.CanvasTexture(this.activeDashCanvas);
    this.activeDashTex.colorSpace = THREE.SRGBColorSpace;
    this.activeDashTex.anisotropy = maxAniso;
    this.activeDashMat = new THREE.MeshStandardMaterial({
      map: this.activeDashTex,
      emissiveMap: this.activeDashTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      roughness: 0.3,
    });
    this.drawLiveDashboard(0, 100, 'N', 0.12, false, false, false);

    this.terrainTex = new THREE.CanvasTexture(world.baseCanvas);
    this.terrainTex.colorSpace = THREE.SRGBColorSpace;
    this.terrainTex.anisotropy = maxAniso;
    this.terrainTex.minFilter = THREE.LinearMipmapLinearFilter;

    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3cc,
      emissive: 0xffb84d,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    this.neonMatPink = new THREE.MeshStandardMaterial({
      color: 0xff62a8,
      emissive: 0xff2f8a,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    this.neonMatCyan = new THREE.MeshStandardMaterial({
      color: 0x4ee6ff,
      emissive: 0x16bfff,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });

    // Apply initial lighting mood
    this.applyTimePresetImmediate(this.timePreset);

    // Build smooth terrain height masks before constructing world geometry
    this.computeTerrainMasks();

    // Build terrain, mountains, water, buildings, landmarks, trees, lamps, traffic signals, street details & HQ beacons
    this.waterMesh = this.buildTerrainAndWater();
    this.buildSierraHorizon();
    this.buildBuildingsAndLandmarks();
    this.buildInstancedFoliage();
    this.buildInstancedLamps();
    this.buildTrafficLights3D();
    this.buildStreetDetails3D();
    this.buildHqStations3D();
    this.buildHangoutSpots3D();
    this.buildExtraHouses3D();
    this.buildExtraShops3D();
    this.buildAmbientMotes3D();
    this.rebuildSpatialGrids();

    // Pooled warm streetlamp PointLights that follow nearby avenues at dusk/night
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffb85c, 0, 42, 1.5);
      this.scene.add(pl);
      this.streetPointLights.push(pl);
    }

    // Sync gameplay stats & 11-weapon arsenal from 2D snapshot
    this.weatherMode = init.weather || 'despejado';
    this.buildWeatherRain3D();
    this.hp = init.hp ?? 100;
    this.maxHp = init.maxHp ?? 100;
    this.vest = init.vest ?? 25;
    this.money = init.money ?? 1500;
    this.wanted = init.wanted ?? 0;
    this.playerRole = init.role ?? 'civil';
    this.playerOnDuty = Boolean(init.onDuty);
    this.playerSkinColor = init.skin || '#d9ab86';
    this.playerShirtColor = init.pc || '#3b82f6';
    this.playerCivShirt = init.pc || '#3b82f6';
    this.playerCivPants = init.pp || '#1f2937';
    this.playerCivHat = init.ph || '';
    this.ownedWeapons =
      init.ownedWeapons && init.ownedWeapons.length > 0
        ? Array.from(new Set(init.ownedWeapons)).sort((a, b) => a - b)
        : [0, 1, 2];
    this.weaponId =
      typeof init.weaponId === 'number' && this.ownedWeapons.includes(init.weaponId)
        ? init.weaponId
        : this.ownedWeapons[this.ownedWeapons.length - 1] ?? 2;
    this.weaponMags = { ...(init.mags || {}) };
    for (const wd of WEAPONS) {
      if (wd.mag && typeof this.weaponMags[wd.id] !== 'number') {
        this.weaponMags[wd.id] = wd.mag;
      }
    }
    this.grenades = typeof init.grenades === 'number' ? init.grenades : 2;
    const activeW = WEAPONS[this.weaponId] || WEAPONS[2];
    this.maxAmmo = activeW.mag || 0;
    this.ammo = activeW.g
      ? this.grenades
      : activeW.m
        ? 0
        : (this.weaponMags[this.weaponId] ?? init.ammo ?? this.maxAmmo);

    // Dynamic muzzle flash light
    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 14, 1.6);
    this.scene.add(this.muzzleLight);

    // Build player character
    this.px = init.playerX * SCALE;
    this.pz = init.playerY * SCALE;
    this.pYaw = init.playerAng;
    this.camYaw = init.playerAng;
    const initUniform: 'civil' | 'pol' | 'mil' =
      this.playerOnDuty && (this.playerRole === 'pol' || this.playerRole === 'mil')
        ? this.playerRole
        : 'civil';
    const initShirt =
      initUniform === 'pol' ? '#1e3a8a' : initUniform === 'mil' ? '#4a5a3a' : this.playerCivShirt;
    const initPants =
      initUniform === 'pol' ? '#0f172a' : initUniform === 'mil' ? '#333f28' : this.playerCivPants;
    const initHat =
      initUniform === 'pol' ? '#172554' : initUniform === 'mil' ? '#364528' : this.playerCivHat;
    const builtPlayer = this.buildCharacterMesh(initShirt, initPants, this.playerSkinColor, initHat, true, initUniform);
    this.playerGroup = builtPlayer.group;
    this.playerParts = builtPlayer.parts;
    this.playerGroup.position.set(this.px, 0, this.pz);
    this.scene.add(this.playerGroup);

    // Build First-Person Viewmodel Rig attached directly to camera
    this.fpsRig = new THREE.Group();
    this.fpsWeaponHolder = new THREE.Group();
    this.fpsMuzzleMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.92 })
    );
    this.fpsMuzzleMesh.visible = false;
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initShirt),
      roughness: 0.78,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initUniform === 'civil' ? this.playerSkinColor : '#1f2937'),
      roughness: 0.65,
    });
    this.fpsSleeveMat = sleeveMat;
    this.fpsHandMat = skinMat;
    const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.34), sleeveMat);
    rForearm.position.set(0.06, -0.07, 0.14);
    rForearm.rotation.set(0.14, 0.12, 0);
    const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.11), skinMat);
    rHand.position.set(0.02, -0.03, -0.02);
    const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.32), sleeveMat);
    lForearm.position.set(-0.18, -0.11, 0.1);
    lForearm.rotation.set(0.18, -0.45, 0);
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.1), skinMat);
    lHand.position.set(-0.07, -0.06, -0.04);
    this.fpsRig.add(rForearm, rHand, lForearm, lHand, this.fpsWeaponHolder, this.fpsMuzzleMesh);
    this.fpsRig.position.set(0.24, -0.23, -0.48);
    this.fpsRig.visible = false;
    this.camera.add(this.fpsRig);
    this.refreshEquippedWeaponMeshes();

    // Build vehicles honoring real isTraffic flag from 2D engine
    for (let i = 0; i < init.vehicles.length; i++) {
      const iv = init.vehicles[i];
      const veh = this.buildVehicleActor(iv, Boolean(iv.isTraffic));
      this.vehicles.push(veh);
      this.scene.add(veh.group);
    }

    // Build NPCs (plus extra street/plaza citizens for a livelier city)
    for (const n of init.npcs) {
      const actor = this.buildNpcActor(n);
      this.npcs.push(actor);
      this.scene.add(actor.group);
    }
    const extraShirts = ['#e05a47', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#f1f5f9', '#334155'];
    const extraPants = ['#1f2937', '#374151', '#1e3a5f', '#4b3b2b', '#27272a'];
    const extraSkins = ['#e5bc9c', '#d9ab86', '#c68f65', '#b07b53'];
    const extraHats = ['', '', '', 'gorra', 'sombrero'];
    const targetNpcs = this.isSoftwareGl ? 34 : 56;
    let extraTries = 0;
    while (this.npcs.length < targetNpcs && extraTries < 210) {
      extraTries++;
      // Place ~40% of extra citizens around hangout spots for lively gathering places
      let wx = 0;
      let wy = 0;
      if (this.hangoutSpots.length > 0 && extraTries % 5 < 2) {
        const spot = this.hangoutSpots[extraTries % this.hangoutSpots.length];
        const a = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * (spot.r * 0.85);
        wx = (spot.x + Math.cos(a) * r) / SCALE;
        wy = (spot.z + Math.sin(a) * r) / SCALE;
      } else {
        const angle = Math.random() * Math.PI * 2;
        const dist = 2 + Math.random() * 19;
        const tx = Math.floor(CX0 + PT * 4.5 + Math.cos(angle) * dist);
        const ty = Math.floor(CY0 + PT * 3.5 + Math.sin(angle) * dist * 0.8);
        if (this.world.tt(tx, ty) === 6 || SOL_TILES.has(this.world.tt(tx, ty))) continue;
        wx = (tx + 0.5) * T;
        wy = (ty + 0.5) * T;
      }
      if (this.isSolidAt3D(wx * SCALE, wy * SCALE, 0.85, true, true)) continue;
      const actor = this.buildNpcActor({
        id: this.nextActorId++,
        name: [
          'María', 'Don José', 'Sofía', 'Luis', 'Carmen', 'Miguel', 'Lucía', 'Pedro',
          'Elena', 'Raúl', 'Valentina', 'Mateo', 'Camila', 'Diego', 'Fernanda', 'Jorge',
        ][(Math.random() * 16) | 0],
        x: wx,
        y: wy,
        ang: Math.random() * Math.PI * 2,
        col: extraShirts[(Math.random() * extraShirts.length) | 0],
        pants: extraPants[(Math.random() * extraPants.length) | 0],
        skin: extraSkins[(Math.random() * extraSkins.length) | 0],
        hat: extraHats[(Math.random() * extraHats.length) | 0],
      });
      if (this.hangoutSpots.length > 0 && extraTries % 5 < 2) {
        actor.state = Math.random() < 0.55 ? 'chat' : Math.random() < 0.5 ? 'phone' : 'rest';
        actor.mood = 'social';
        actor.stateTimer = 5 + Math.random() * 7;
      }
      this.npcs.push(actor);
      this.scene.add(actor.group);
    }

    // Build animated wildlife fauna (deer, cows, stray dogs, soaring birds)
    this.buildFauna3D();

    // Build suspects/enemies/allies (from 2D snapshot + guaranteed local patrol suspects)
    if (init.enemies && init.enemies.length > 0) {
      for (const en of init.enemies) {
        this.spawnEnemyActor3D(en);
      }
    }
    // Always guarantee stationed Police & Military guards placed cleanly inside open gates & yards
    const hasPolGuards = this.enemies.some((e) => !e.dead && e.faction === 'pol');
    if (!hasPolGuards) {
      const polPosts: Array<[number, number, string]> = [
        [73.2, 123.8, 'Oficial Guardia'],
        [80.2, 123.8, 'Oficial Acceso'],
        [81.8, 136.5, 'Patrullero Patio'],
      ];
      for (const [tx, ty, name] of polPosts) {
        this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name,
          faction: 'pol',
          x: tx * T,
          y: ty * T,
          shirt: '#1e3a8a',
          pants: '#0f172a',
          hat: '#172554',
          hp: 110,
          maxHp: 110,
          cuffed: false,
          ally: false,
        });
      }
    }
    const hasMilGuards = this.enemies.some((e) => !e.dead && e.faction === 'mil');
    if (!hasMilGuards) {
      const milPosts: Array<[number, number, string]> = [
        [105.8, 147.8, 'Centinela Sur'],
        [113.2, 147.8, 'Guardia Portón'],
        [128.2, 143.6, 'Centinela Este'],
        [109.5, 132.8, 'Cabo de Guardia'],
      ];
      for (const [tx, ty, name] of milPosts) {
        this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name,
          faction: 'mil',
          x: tx * T,
          y: ty * T,
          shirt: '#4a5a3a',
          pants: '#333f28',
          hat: '#364528',
          hp: 140,
          maxHp: 140,
          cuffed: false,
          ally: false,
        });
      }
    }
    if (this.enemies.filter((e) => !e.ally && e.faction === 'bandit').length < 4) {
      const spawnTiles: Array<[number, number, string]> = [
        [CX0 + PT * 4 + 9, CY0 + PT * 3 + 9, 'Sospechoso Centro'],
        [CX0 + PT * 2 + 8, CY0 + PT * 4 + 7, 'Prófugo Oeste'],
        [78, 114, 'Rondín Carretera 16'],
        [CX0 + PT * 6 + 6, CY0 + PT * 5 + 7, 'Banda Sierra'],
      ];
      for (const [tx, ty, name] of spawnTiles) {
        this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name,
          faction: 'bandit',
          x: tx * T,
          y: ty * T,
          shirt: '#8a1c1c',
          pants: '#222831',
          hat: '#1f1f1f',
          hp: 65,
          maxHp: 65,
          cuffed: false,
          ally: false,
        });
      }
    }

    // Initialize camera behind player
    this.camLookTarget.set(this.px, 2.0, this.pz);
    this.camPosCurrent.set(
      this.px - Math.cos(this.camYaw) * this.camDist,
      6.5,
      this.pz - Math.sin(this.camYaw) * this.camDist
    );
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookTarget);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listeners
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.keys.delete(e.code);
    this.onPointerDownBound = (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0 || e.button === 2) {
        this.dragging = true;
        this.pointerDownButton = e.button;
        this.dragMoved = 0;
        this.pointerDownTime = performance.now();
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        if (e.button === 2 && !this.activeVeh && this.cameraPreset !== 'free') {
          this.aimHold = true;
          this.pushHud();
        }
      }
    };
    this.onPointerMoveBound = (e) => {
      if (e.pointerType === 'touch' || !this.dragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.dragMoved += Math.hypot(dx, dy);
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      const sens = this.isAiming() ? 0.65 : 1;
      this.camYaw += dx * 0.006 * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0048 * sens, -0.22, 1.46);
      this.lastManualCamTs = performance.now();
    };
    this.onPointerUpBound = (e) => {
      if (e.pointerType === 'touch') return;
      // Short left click fires immediately on desktop; right click holds ADS aim
      if (
        this.pointerDownButton === 0 &&
        this.cameraPreset !== 'free' &&
        this.dragging &&
        this.dragMoved < 8 &&
        performance.now() - this.pointerDownTime < 280
      ) {
        this.shoot();
      }
      if (this.pointerDownButton === 2 && this.aimHold) {
        this.aimHold = false;
        this.pushHud();
      }
      this.dragging = false;
    };
    this.onPointerCancelBound = () => {
      this.dragging = false;
      if (this.aimHold) {
        this.aimHold = false;
        this.pushHud();
      }
    };
    this.onWheelBound = (e) => {
      this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.022, 3.8, 115);
      this.lastManualCamTs = performance.now();
    };

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.lastTs = performance.now();
      this.tick();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerCancelBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    dom.addEventListener('contextmenu', this.preventCtx);
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (init.story) {
      this.initStorySession3D(init.story.chapter, init.story.protagonistId, init.story.onComplete);
    }

    this.lastTs = performance.now();
    this.pushHud();
    this.tick();
  }

  private getStdMat(color: string | number, roughness = 0.75, metalness = 0.1): THREE.MeshStandardMaterial {
    const key = `${color}|${roughness.toFixed(2)}|${metalness.toFixed(2)}`;
    let m = this.stdMatCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness,
        metalness,
      });
      this.stdMatCache.set(key, m);
    }
    return m;
  }

  private preventCtx = (e: Event) => e.preventDefault();

  public setTimePreset(preset: TimePreset3D) {
    this.timePreset = preset;
    this.pushHud();
  }

  public setWeather(w: WeatherKind) {
    this.weatherMode = w;
    if (this.rainLines) this.rainLines.visible = w === 'lluvia';
    const label = w === 'lluvia' ? 'Lluvia en la Sierra' : w === 'sierra' ? 'Neblina Sierra' : 'Cielo Despejado';
    this.showToast(`Clima: ${label}`);
    this.pushHud();
  }

  public cycleWeather() {
    const order: WeatherKind[] = ['despejado', 'lluvia', 'sierra'];
    const next = order[(order.indexOf(this.weatherMode) + 1) % order.length];
    this.setWeather(next);
  }

  private buildWeatherRain3D() {
    const count = this.isSoftwareGl ? 220 : 480;
    const positions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 64;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 64;
      positions[i * 6 + 0] = rx;
      positions[i * 6 + 1] = ry;
      positions[i * 6 + 2] = rz;
      positions[i * 6 + 3] = rx - 0.14;
      positions[i * 6 + 4] = ry - 1.35;
      positions[i * 6 + 5] = rz + 0.08;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe7ff,
      transparent: true,
      opacity: 0.44,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.visible = this.weatherMode === 'lluvia';
    this.scene.add(lines);
    this.rainLines = lines;
  }

  public setCameraPreset(preset: CameraPreset3D) {
    this.cameraPreset = preset;
    const nextFar = preset === 'first' ? 540 : 860;
    if (this.camera.far !== nextFar) {
      this.camera.far = nextFar;
      this.camera.updateProjectionMatrix();
    }
    if (preset === 'chase') {
      this.camDist = 14;
      this.camPitch = 0.28;
    } else if (preset === 'wide') {
      this.camDist = 28;
      this.camPitch = 0.44;
    } else if (preset === 'aerial') {
      this.camDist = 72;
      this.camPitch = 1.05;
    } else if (preset === 'first') {
      this.camDist = 0.2;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.75, 0.75);
      this.showToast('Cámara en 1ra persona');
    } else {
      this.freeCamPos.copy(this.camPosCurrent);
      this.showToast('Cámara libre: Arrastra para mirar · WASD volar · Espacio/Q altura');
    }
    this.playerGroup.visible = preset !== 'first' && !this.activeVeh;
    this.fpsRig.visible = preset === 'first' && !this.activeVeh;
    if (this.activeHouse) {
      this.activeHouse.fpsEnclosureGroup.visible = preset === 'first';
      if (preset === 'first') {
        this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.35, 0.35);
      } else if (preset === 'chase' || preset === 'wide') {
        this.camDist = Math.max(13, Math.min(22, Math.max(this.activeHouse.bw, this.activeHouse.bd) * (this.activeHouse.hasSecondFloor ? 1.32 : 1.15)));
        this.camPitch = this.activeHouse.hasSecondFloor ? 0.56 : 0.78;
      }
    }
    if (this.activeVeh?.playerDriverGroup) {
      this.activeVeh.playerDriverGroup.visible = preset !== 'first';
    }
    this.lastManualCamTs = performance.now();
    this.pushHud();
  }

  public zoomCamera(delta: number) {
    this.camDist = THREE.MathUtils.clamp(this.camDist + delta, 3.8, 115);
    this.lastManualCamTs = performance.now();
  }

  public setOverlayCallbacks(cbs: {
    onOpenPhone?: () => void;
    onOpenMap?: () => void;
    onWaypointCleared?: () => void;
  }) {
    this.onOpenPhoneCb = cbs.onOpenPhone;
    this.onOpenMapCb = cbs.onOpenMap;
    this.onWaypointClearedCb = cbs.onWaypointCleared;
  }

  public setWaypoint(wx: number, wy: number, label = 'GPS') {
    const x = wx * SCALE;
    const z = wy * SCALE;
    this.waypoint3D = { x, z, label };
    if (!this.waypointBeaconGroup) {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.2, 24),
        new THREE.MeshBasicMaterial({ color: 0x48c6ff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.55, 68, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x48c6ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 34;
      grp.add(ring, beam);
      this.scene.add(grp);
      this.waypointBeaconGroup = grp;
    }
    const gy = this.getTerrainHeight(x, z);
    this.waypointBeaconGroup.position.set(x, Math.max(-0.3, gy), z);
    this.waypointBeaconGroup.visible = true;
    this.pushHud();
  }

  public clearWaypoint() {
    this.waypoint3D = null;
    if (this.waypointBeaconGroup) {
      this.waypointBeaconGroup.visible = false;
    }
    this.pushHud();
  }

  public drawRadar(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.save();
    ctx.fillStyle = '#18241d';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    const zoom = 2.05;
    const wx = this.px / SCALE;
    const wy = this.pz / SCALE;
    const ptx = wx / T + DX;
    const pty = wy / T + DY;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.drawImage(
      this.world.minimapCanvas,
      -ptx * zoom,
      -pty * zoom,
      TW * zoom,
      TH * zoom
    );

    const toRX = (gx: number) => (gx / T + DX - ptx) * zoom;
    const toRY = (gy: number) => (gy / T + DY - pty) * zoom;

    // Shops & key landmarks
    for (const sh of this.world.shops) {
      const rx = toRX(sh.x * T);
      const ry = toRY(sh.y * T);
      if (Math.abs(rx) > w / 2 + 6 || Math.abs(ry) > h / 2 + 6) continue;
      ctx.fillStyle =
        sh.k === 'home' ? '#38d36e' :
        sh.k === 'arm' ? '#ff595e' :
        sh.k === 'hosp' ? '#58a6ff' :
        sh.k === 'gas' ? '#ff9f1c' :
        sh.k === 'rancho' || sh.k === 'parcela' ? '#9be564' : '#f5b841';
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    }

    // Nearby 3D vehicles
    for (const v of this.vehicles) {
      if (v === this.activeVeh) continue;
      const rx = toRX(v.x / SCALE);
      const ry = toRY(v.z / SCALE);
      if (Math.abs(rx) > w / 2 || Math.abs(ry) > h / 2) continue;
      ctx.fillStyle = v.kind === 'pol' || v.kind === 'mil' || v.kind === 'amb' || v.sirenRedMat ? '#60a5fa' : '#cbd5e1';
      ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
    }

    // Live 3D police, military & hostiles
    for (const e of this.enemies) {
      if (e.dead || e.cuffed) continue;
      const rx = toRX(e.x / SCALE);
      const ry = toRY(e.z / SCALE);
      if (Math.abs(rx) > w / 2 || Math.abs(ry) > h / 2) continue;
      ctx.fillStyle =
        e.faction === 'pol' ? '#3d8bfd' :
        e.faction === 'mil' ? '#70b35e' : '#ff4d4d';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active mission / GPS beacon clamped to radar rim
    const beacons: { x: number; y: number; col: string }[] = [];
    if (this.activeMission) {
      beacons.push({
        x: this.activeMission.tx / SCALE,
        y: this.activeMission.tz / SCALE,
        col: '#f5b841',
      });
    }
    if (this.waypoint3D) {
      beacons.push({
        x: this.waypoint3D.x / SCALE,
        y: this.waypoint3D.z / SCALE,
        col: '#48c6ff',
      });
    }
    const maxR = Math.min(w, h) * 0.43;
    for (const b of beacons) {
      let rx = toRX(b.x);
      let ry = toRY(b.y);
      const dist = Math.hypot(rx, ry);
      if (dist > maxR) {
        rx = (rx / dist) * maxR;
        ry = (ry / dist) * maxR;
      }
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Player heading arrow
    const ang = this.activeVeh ? this.activeVeh.yaw : this.pYaw;
    ctx.rotate(ang);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.8, 0);
    ctx.lineTo(-3.6, -3.6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-3.6, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0b1014';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  public teleportToTile(tx: number, ty: number) {
    if (this.activeHouse) this.exitCurrentHouse();
    const targetX = tx * T * SCALE;
    const targetZ = ty * T * SCALE;
    const groundY = this.getTerrainHeight(targetX, targetZ);
    if (this.activeVeh) {
      this.activeVeh.x = targetX;
      this.activeVeh.z = targetZ;
      this.activeVeh.speed = 0;
      this.activeVeh.group.position.set(targetX, groundY, targetZ);
    }
    this.px = targetX;
    this.pz = targetZ;
    this.py = 0;
    this.vy = 0;
    this.playerGroup.position.set(targetX, groundY, targetZ);
    this.pushHud();
  }

  // Mobile Xbox Twin-Stick touch API
  public setTouchMove(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }
  public setTouchLook(x: number, y: number) {
    this.touchLookX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchLookY = THREE.MathUtils.clamp(y, -1, 1);
  }
  public setTouchSteer(x: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
  }
  public setTouchThrottle(y: number) {
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }
  public setTouchSprint(on: boolean) {
    this.touchSprint = on;
  }
  public setTouchBrake(on: boolean) {
    this.touchBrake = on;
  }
  public setTouchFire(on: boolean) {
    this.touchFire = on;
    if (on) this.shoot();
  }
  public setTouchJump(on: boolean) {
    this.touchJump = on;
  }
  public setPedalGas(on: boolean) {
    this.pedalGas = on;
  }
  public setPedalBrake(on: boolean) {
    this.pedalBrake = on;
  }
  public toggleTransmission() {
    this.vehTrans = this.vehTrans === 'auto' ? 'manual' : 'auto';
    if (this.vehTrans === 'manual' && this.activeVeh) {
      const lbl = this.computeVehicleGear(this.activeVeh.speed, 'auto');
      this.vehGear = lbl === 'R' ? -1 : lbl === 'N' ? 0 : Number(lbl) || 1;
    }
    this.showToast(
      this.vehTrans === 'auto' ? 'Transmisión: Automática' : 'Transmisión: Manual'
    );
    this.pushHud();
  }
  public shiftGear(dir: number) {
    this.vehTrans = 'manual';
    this.vehGear = THREE.MathUtils.clamp(this.vehGear + dir, -1, 5);
    const label = this.vehGear === -1 ? 'R' : this.vehGear === 0 ? 'N' : String(this.vehGear);
    this.showToast(`Cambio: ${label}`);
    this.pushHud();
  }
  public setGear(gear: number) {
    this.vehTrans = 'manual';
    this.vehGear = THREE.MathUtils.clamp(Math.round(gear), -1, 5);
    const label = this.vehGear === -1 ? 'R' : this.vehGear === 0 ? 'N' : String(this.vehGear);
    this.showToast(`Cambio: ${label}`);
    this.pushHud();
  }
  public triggerXboxX() {
    if (this.activeVeh) {
      this.toggleLights();
      return;
    }
    const h = this.lastSnapshot;
    if (h && (h.nearbyLoot || h.nearbyDoor || h.nearbyHQ || h.arrestTarget)) {
      this.interactOrArrest();
    } else {
      this.reload();
    }
  }
  public isSecurityForcePlayer(): boolean {
    return this.playerRole === 'pol' || this.playerRole === 'mil' || this.playerOnDuty;
  }

  private isFriendlySecurityUnit(e: { faction: Faction; ally?: boolean }): boolean {
    if (e.ally) return true;
    return this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil');
  }

  public isAiming(): boolean {
    return (this.aimToggle || this.aimHold) && !this.activeVeh && this.cameraPreset !== 'free';
  }

  public setAiming(on: boolean) {
    this.aimToggle = on && !this.activeVeh;
    this.pushHud();
  }

  public toggleAiming() {
    if (this.activeVeh) {
      this.showToast('Baja del vehículo para apuntar');
      return;
    }
    this.aimToggle = !this.aimToggle;
    this.showToast(this.aimToggle ? 'Mira táctica activada' : 'Mira táctica desactivada');
    this.pushHud();
  }

  public cycleWeapon(dir: number) {
    if (this.ownedWeapons.length === 0) return;
    const idx = Math.max(0, this.ownedWeapons.indexOf(this.weaponId));
    const nextIdx = (idx + dir + this.ownedWeapons.length) % this.ownedWeapons.length;
    this.equipWeapon(this.ownedWeapons[nextIdx]);
  }

  public equipWeapon(id: number) {
    if (!this.ownedWeapons.includes(id)) return;
    this.weaponId = id;
    this.reloadTimer = 0;
    const w = WEAPONS[id] || WEAPONS[2];
    this.maxAmmo = w.mag || 0;
    this.ammo = w.g ? this.grenades : w.m ? 0 : (this.weaponMags[id] ?? this.maxAmmo);
    this.refreshEquippedWeaponMeshes();
    this.showToast(`Arma: ${w.n}`);
    this.pushHud();
  }

  private buildWeaponMesh3D(id: number, fpsScale = 1): { group: THREE.Group; muzzleOffset: THREE.Vector3 } {
    const grp = new THREE.Group();
    const gunMetal = this.getStdMat(0x20262e, 0.26, 0.82);
    const steelDark = this.getStdMat(0x14181f, 0.34, 0.72);
    const chrome = this.getStdMat(0xd4dce6, 0.18, 0.92);
    const wood = this.getStdMat(0x7a4824, 0.68, 0.06);
    const darkGrip = this.getStdMat(0x11151a, 0.88, 0.05);
    const olive = this.getStdMat(0x4b5d3b, 0.66, 0.18);
    const lensMat = this.getStdMat(0x38bdf8, 0.08, 0.85);
    const railMat = this.getStdMat(0x2c3440, 0.38, 0.65);
    let muzzleOffset = new THREE.Vector3(0.42, 0.04, 0);

    if (id === 0) {
      // Tactical taped knuckles
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.14), darkGrip);
      const tape = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.03, 0.145), wood);
      tape.position.y = 0.015;
      grp.add(wrap, tape);
      muzzleOffset.set(0.2, 0, 0);
    } else if (id === 1) {
      // Navaja táctica con guarda y filo pulido
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.046, 0.046), darkGrip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.075, 0.055), chrome);
      guard.position.set(0.085, 0, 0);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.042, 0.012), chrome);
      blade.position.set(0.23, 0.01, 0);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.012, 0.016), steelDark);
      spine.position.set(0.22, 0.028, 0);
      grp.add(handle, guard, blade, spine);
      muzzleOffset.set(0.38, 0.01, 0);
    } else if (id === 3) {
      // AK-47 7.62 detailed (wood furniture, gas tube, curved mag, muzzle brake, iron sights)
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.095, 0.056), wood);
      stock.position.set(-0.26, -0.025, 0);
      stock.rotation.z = -0.06;
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.058), steelDark);
      butt.position.set(-0.39, -0.03, 0);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.045), darkGrip);
      grip.position.set(-0.08, -0.09, 0);
      grip.rotation.z = 0.28;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.088, 0.068), gunMetal);
      const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.06), steelDark);
      dustCover.position.set(-0.02, 0.052, 0);
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.015), chrome);
      bolt.position.set(0.08, 0.022, 0.036);
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.068, 0.064), wood);
      handguard.position.set(0.24, 0.008, 0);
      const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), steelDark);
      gasTube.rotation.z = Math.PI / 2;
      gasTube.position.set(0.28, 0.056, 0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.38, 8), gunMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.49, 0.024, 0);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.055, 8), steelDark);
      muzzle.rotation.z = Math.PI / 2;
      muzzle.position.set(0.68, 0.024, 0);
      const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.022), steelDark);
      frontSight.position.set(0.62, 0.062, 0);
      const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.13, 0.048), steelDark);
      mag1.position.set(0.11, -0.09, 0);
      mag1.rotation.z = 0.2;
      const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.12, 0.046), steelDark);
      mag2.position.set(0.15, -0.19, 0);
      mag2.rotation.z = 0.42;
      grp.add(stock, butt, grip, body, dustCover, bolt, handguard, gasTube, barrel, muzzle, frontSight, mag1, mag2);
      muzzleOffset.set(0.72, 0.028, 0);
    } else if (id === 4) {
      // Colt Python .357 Revolver
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.15, 0.048), wood);
      grip.position.set(-0.085, -0.082, 0);
      grip.rotation.z = 0.24;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.082, 0.054), chrome);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.09, 12), gunMetal);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.set(0.02, 0.012, 0);
      const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.02), steelDark);
      hammer.position.set(-0.085, 0.048, 0);
      hammer.rotation.z = 0.4;
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.048, 0.038), chrome);
      barrel.position.set(0.21, 0.026, 0);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.014, 0.042), steelDark);
      rib.position.set(0.21, 0.052, 0);
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.025, 0.016), steelDark);
      sight.position.set(0.32, 0.064, 0);
      grp.add(grip, frame, cyl, hammer, barrel, rib, sight);
      muzzleOffset.set(0.37, 0.03, 0);
    } else if (id === 5) {
      // Granada de fragmentación M67
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), olive);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.089, 0.01, 6, 14), this.getStdMat(0xfacc15, 0.5));
      band.rotation.x = Math.PI / 2;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.065, 8), gunMetal);
      cap.position.y = 0.09;
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.022), steelDark);
      lever.position.set(0.075, 0.04, 0);
      lever.rotation.z = -0.35;
      grp.add(body, band, cap, lever);
      muzzleOffset.set(0.15, 0.05, 0);
    } else if (id === 6) {
      // Bate de béisbol con cinta en empuñadura
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.022, 0.82, 10), wood);
      bat.rotation.z = -Math.PI * 0.36;
      bat.position.set(0.24, 0.16, 0);
      const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.025, 0.24, 8), darkGrip);
      gripWrap.rotation.z = -Math.PI * 0.36;
      gripWrap.position.set(0.04, 0.06, 0);
      grp.add(bat, gripWrap);
      muzzleOffset.set(0.56, 0.3, 0);
    } else if (id === 7) {
      // Machete táctico de sierra
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.052, 0.048), darkGrip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.085, 0.058), steelDark);
      guard.position.set(0.085, 0, 0);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.086, 0.014), chrome);
      blade.position.set(0.35, 0.015, 0);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.01), steelDark);
      edge.position.set(0.34, 0.05, 0);
      grp.add(handle, guard, blade, edge);
      muzzleOffset.set(0.66, 0.02, 0);
    } else if (id === 8) {
      // Subfusil UZI / Tactical SMG con silenciador y mira punto rojo
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.065), gunMetal);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.036), railMat);
      rail.position.set(0.02, 0.058, 0);
      const rds = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.042, 0.042), steelDark);
      rds.position.set(0.0, 0.082, 0);
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.028), lensMat);
      dot.position.set(0.026, 0.084, 0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), steelDark);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.22, 0.02, 0);
      const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10), darkGrip);
      suppressor.rotation.z = Math.PI / 2;
      suppressor.position.set(0.34, 0.02, 0);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.25, 0.044), darkGrip);
      mag.position.set(-0.02, -0.145, 0);
      const wireStock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.025), railMat);
      wireStock.position.set(-0.22, 0.02, 0);
      grp.add(body, rail, rds, dot, barrel, suppressor, mag, wireStock);
      muzzleOffset.set(0.42, 0.02, 0);
    } else if (id === 9) {
      // Escopeta corredera táctica (cal. 12)
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.1, 0.06), wood);
      stock.position.set(-0.23, -0.025, 0);
      stock.rotation.z = -0.06;
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.092, 0.072), gunMetal);
      const ejection = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.014), chrome);
      ejection.position.set(0.05, 0.022, 0.038);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.52, 10), gunMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.36, 0.032, 0);
      const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8), steelDark);
      magTube.rotation.z = Math.PI / 2;
      magTube.position.set(0.32, -0.008, 0);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.066, 0.07), wood);
      pump.position.set(0.28, -0.022, 0);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), chrome);
      bead.position.set(0.6, 0.062, 0);
      grp.add(stock, receiver, ejection, barrel, magTube, pump, bead);
      muzzleOffset.set(0.64, 0.032, 0);
    } else if (id === 10) {
      // Rifle francotirador de caza con mira telescópica y bípode
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.098, 0.058), wood);
      stock.position.set(-0.22, -0.022, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.082, 0.066), gunMetal);
      body.position.set(0.05, 0.01, 0);
      const boltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.065), chrome);
      boltHandle.position.set(-0.02, 0.018, 0.04);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.64, 10), gunMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.49, 0.03, 0);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.075, 8), steelDark);
      muzzle.rotation.z = Math.PI / 2;
      muzzle.position.set(0.81, 0.03, 0);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.3, 12), darkGrip);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(0.08, 0.095, 0);
      const mountF = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.032), railMat);
      mountF.position.set(0.16, 0.06, 0);
      const mountB = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.032), railMat);
      mountB.position.set(0.0, 0.06, 0);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 10), lensMat);
      lens.rotation.y = -Math.PI / 2;
      lens.position.set(-0.072, 0.095, 0);
      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), steelDark);
      bipodL.position.set(0.38, -0.08, -0.04);
      bipodL.rotation.x = 0.28;
      const bipodR = bipodL.clone();
      bipodR.position.z = 0.04;
      bipodR.rotation.x = -0.28;
      grp.add(stock, body, boltHandle, barrel, muzzle, scope, mountF, mountB, lens, bipodL, bipodR);
      muzzleOffset.set(0.86, 0.03, 0);
    } else {
      // Glock 9mm Táctica con corredera, riel y mira de tritio
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.145, 0.048), darkGrip);
      grip.position.set(-0.055, -0.072, 0);
      grip.rotation.z = 0.18;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.05), darkGrip);
      frame.position.set(0.04, -0.015, 0);
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.056, 0.054), gunMetal);
      slide.position.set(0.05, 0.026, 0);
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.012), chrome);
      port.position.set(0.06, 0.032, 0.028);
      const fSight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.014), lensMat);
      fSight.position.set(0.155, 0.06, 0);
      const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.032), steelDark);
      rSight.position.set(-0.055, 0.06, 0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), steelDark);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.19, 0.028, 0);
      grp.add(grip, frame, slide, port, fSight, rSight, barrel);
      muzzleOffset.set(0.22, 0.03, 0);
    }
    grp.scale.setScalar(fpsScale);
    return { group: grp, muzzleOffset: muzzleOffset.multiplyScalar(fpsScale) };
  }

  private disposeGroupChildren(grp: THREE.Group) {
    while (grp.children.length > 0) {
      const ch = grp.children[0];
      grp.remove(ch);
      ch.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
  }

  private refreshEquippedWeaponMeshes() {
    // 1. 3rd-person weapon mesh attached to right hand anchor
    const anchor = this.playerParts?.weaponAnchor;
    if (anchor) {
      if (this.muzzleMesh && this.muzzleMesh.parent === anchor) {
        anchor.remove(this.muzzleMesh);
      }
      this.disposeGroupChildren(anchor);
      const tp = this.buildWeaponMesh3D(this.weaponId, 1.35);
      anchor.add(tp.group);
      if (this.muzzleMesh) {
        this.muzzleMesh.position.copy(tp.muzzleOffset);
        anchor.add(this.muzzleMesh);
      }
    }
    // 2. 1st-person viewmodel weapon mesh rotated to point forward (-Z in camera space)
    if (this.fpsWeaponHolder) {
      this.disposeGroupChildren(this.fpsWeaponHolder);
      const fp = this.buildWeaponMesh3D(this.weaponId, 0.88);
      fp.group.rotation.y = Math.PI / 2;
      this.fpsWeaponHolder.add(fp.group);
      this.fpsMuzzleMesh.position.set(0, fp.muzzleOffset.y, -fp.muzzleOffset.x);
    }
  }

  public orbitCamera(dx: number, dy: number) {
    const isSniperAds = this.isAiming() && this.weaponId === 10;
    const sens = isSniperAds ? 0.35 : this.isAiming() ? 0.65 : 1;
    this.camYaw += dx * 0.0068 * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0052 * sens, -0.82, 1.46);
    this.lastManualCamTs = performance.now();
  }

  public toggleVehicle() {
    if (this.activeVeh) {
      const prev = this.activeVeh;
      this.pedalGas = false;
      this.pedalBrake = false;
      // Restore static dashboard texture and hide player driver mesh
      if (prev.dashMesh && prev.dashStaticMat) prev.dashMesh.material = prev.dashStaticMat;
      if (prev.playerDriverGroup) prev.playerDriverGroup.visible = false;

      // Exit vehicle to left side (checking safe non-blocked exit, allowing water so player can swim!)
      const side = Math.cos(prev.yaw - Math.PI / 2);
      const sideZ = Math.sin(prev.yaw - Math.PI / 2);
      let ex = prev.x + side * 3.2;
      let ez = prev.z + sideZ * 3.2;
      if (this.isSolidAt3D(ex, ez, 0.72, true, true, true)) {
        ex = prev.x - side * 3.2;
        ez = prev.z - sideZ * 3.2;
      }
      if (this.isSolidAt3D(ex, ez, 0.72, true, true, true)) {
        ex = prev.x;
        ez = prev.z;
      }
      this.px = ex;
      this.pz = ez;
      this.pYaw = prev.yaw;
      this.activeVeh = null;
      this.playerGroup.visible = this.cameraPreset !== 'first';
      this.fpsRig.visible = this.cameraPreset === 'first';
      const exitTile = this.world.tt(Math.floor(this.px / (T * SCALE)), Math.floor(this.pz / (T * SCALE)));
      const exitGy = this.getTerrainHeight(this.px, this.pz);
      this.isSwimming = exitTile === 6;
      this.py = this.isSwimming ? Math.max(0, -1.48 - exitGy) : 0;
      this.playerGroup.position.set(this.px, exitGy + this.py, this.pz);
      this.pushHud();
      return;
    }
    const near = this.findNearestVehicle(7.5);
    if (near && !near.dead) {
      // Eject real NPC driver onto the street when carjacking a driven vehicle
      if (near.hasDriver) {
        near.hasDriver = false;
        if (near.driverGroup) near.driverGroup.visible = false;
        const sideX = Math.cos(near.yaw - Math.PI / 2);
        const sideZ = Math.sin(near.yaw - Math.PI / 2);
        const ejX = near.x + sideX * 3.0;
        const ejZ = near.z + sideZ * 3.0;
        if (!this.isSolidAt3D(ejX, ejZ, 0.65, true, true) && this.npcs.length < 62) {
          const isSec = near.kind === 'pol' || near.kind === 'mil';
          const ejected = this.buildNpcActor({
            id: this.nextActorId++,
            name: isSec ? 'Oficial' : near.kind === 'amb' ? 'Paramédico' : 'Conductor',
            x: ejX / SCALE,
            y: ejZ / SCALE,
            ang: near.yaw - Math.PI / 2,
            col: near.kind === 'pol' ? '#1e3a8a' : near.kind === 'amb' ? '#e11d48' : near.kind === 'taxi' ? '#eab308' : '#475569',
            pants: '#1e293b',
            skin: '#d9ab86',
            hat: isSec ? 'gorra' : '',
          });
          ejected.state = 'flee';
          ejected.fleeTimer = 9;
          ejected.stateTimer = 9;
          this.npcs.push(ejected);
          this.scene.add(ejected.group);
        }
        if (near.kind === 'pol' || near.kind === 'mil') {
          if (!this.isSecurityForcePlayer()) this.wanted = Math.min(5, this.wanted + 1);
          this.showToast('¡Vehículo oficial tomado!');
        } else {
          this.showToast('¡Conductor bajado del vehículo!');
        }
      }

      this.activeVeh = near;
      near.isTraffic = false;
      this.aimToggle = false;
      this.aimHold = false;
      this.playerGroup.visible = false;
      this.fpsRig.visible = false;
      if (near.playerDriverGroup) near.playerDriverGroup.visible = this.cameraPreset !== 'first';
      if (near.dashMesh) near.dashMesh.material = this.activeDashMat;
      this.drawLiveDashboard(
        Math.abs(near.speed) * 3.6,
        (near.fuel / near.maxFuel) * 100,
        'N',
        0.14,
        near.lightsOn,
        near.sirenOn,
        near.fuel <= 0.5
      );
      this.camYaw = near.yaw;
      if (this.cameraPreset === 'first') this.camPitch = 0.04;
      this.pushHud();
    }
  }

  public toggleLights() {
    if (!this.activeVeh) return;
    this.activeVeh.lightsOn = !this.activeVeh.lightsOn;
    this.pushHud();
  }

  public toggleSiren() {
    if (!this.activeVeh) return;
    if (this.activeVeh.kind === 'pol' || this.activeVeh.kind === 'amb') {
      this.activeVeh.sirenOn = !this.activeVeh.sirenOn;
      this.pushHud();
    }
  }

  public getPlayerSyncData() {
    return {
      wx: this.px / SCALE,
      wy: this.pz / SCALE,
      ang: this.activeVeh ? this.activeVeh.yaw : this.pYaw,
      dayTimeMin: TIME_SETTINGS[this.timePreset].dayMin,
      stats: {
        hp: Math.round(this.hp),
        vest: Math.round(this.vest),
        money: Math.round(this.money),
        wanted: this.wanted,
        arrests: this.arrests,
        weaponId: this.weaponId,
        ownedWeapons: [...this.ownedWeapons],
        mags: { ...this.weaponMags },
        grenades: this.grenades,
        weather: this.weatherMode,
        role: this.playerRole,
        onDuty: this.playerOnDuty,
      },
    };
  }

  private showToast(msg: string) {
    this.toastText = msg;
    this.toastTimer = 3.2;
    this.pushHud();
  }

  private spawnEnemyActor3D(en: InitEnemy3D) {
    const uniformKind: 'civil' | 'pol' | 'mil' =
      en.faction === 'pol' ? 'pol' : en.faction === 'mil' ? 'mil' : 'civil';
    const built = this.buildCharacterMesh(en.shirt, en.pants, '#d9ab86', en.hat || '', false, uniformKind);
    const isFriendly = Boolean(en.ally) || (this.isSecurityForcePlayer() && (en.faction === 'pol' || en.faction === 'mil'));
    const markerGeo = new THREE.OctahedronGeometry(0.45, 0);
    const markerMat = new THREE.MeshStandardMaterial({
      color: en.cuffed ? 0x48c6ff : isFriendly ? (en.faction === 'mil' ? 0x56c25b : 0x3b82f6) : 0xff4d4f,
      emissive: en.cuffed ? 0x1e6091 : isFriendly ? (en.faction === 'mil' ? 0x1b4d20 : 0x1d4ed8) : 0x8f1d1d,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.y = 4.2;
    built.group.add(marker);
    const sx = en.x * SCALE;
    const sz = en.y * SCALE;
    built.group.position.set(sx, 0, sz);
    this.scene.add(built.group);
    const actor: EnemyActor3D = {
      id: en.id,
      name: en.name,
      faction: en.faction,
      ally: Boolean(en.ally),
      cuffed: Boolean(en.cuffed),
      dead: false,
      hp: en.hp,
      maxHp: en.maxHp,
      x: sx,
      z: sz,
      yaw: Math.random() * Math.PI * 2,
      walk: 0,
      fireCd: 1.2 + Math.random() * 1.5,
      group: built.group,
      marker,
      legL: built.parts.legL,
      legR: built.parts.legR,
      armL: built.parts.armL,
      armR: built.parts.armR,
    };
    this.enemies.push(actor);
    return actor;
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, colorHex: number) {
    const start = new THREE.Vector3(x1, y1, z1);
    const end = new THREE.Vector3(x2, y2, z2);
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    const geo = new THREE.BoxGeometry(dist, 0.14, 0.14);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    mesh.rotateY(Math.PI / 2);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.09 });
  }

  private spawnImpactBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 6,
    kind: ImpactParticle3D['kind'] = 'spark'
  ) {
    if (this.particles.length > 140) return;
    const isSmoke = kind === 'smoke';
    const isBlood = kind === 'blood';
    const isSplash = kind === 'splash';
    const isEmber = kind === 'ember';
    let mat = this.basicMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: isSmoke || isSplash || isEmber,
        opacity: isSmoke ? 0.55 : isSplash ? 0.8 : 0.95,
      });
      this.basicMatCache.set(colorHex, mat);
    }
    const geo = isSmoke
      ? this.sharedPuffGeo
      : isBlood || isSplash
        ? this.sharedDropGeo
        : this.sharedSparkGeo;
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) break;
      const m = new THREE.Mesh(geo, mat);
      const baseScale = isSmoke
        ? 0.75 + Math.random() * 0.65
        : isBlood
          ? 0.8 + Math.random() * 0.6
          : isSplash
            ? 0.75 + Math.random() * 0.75
            : isEmber
              ? 0.45 + Math.random() * 0.35
              : 0.7 + Math.random() * 0.65;
      m.scale.setScalar(baseScale);
      m.position.set(
        x + (isSmoke ? (Math.random() - 0.5) * 0.35 : 0),
        y,
        z + (isSmoke ? (Math.random() - 0.5) * 0.35 : 0)
      );
      this.scene.add(m);
      const life = isSmoke
        ? 0.85 + Math.random() * 0.55
        : isEmber
          ? 0.75 + Math.random() * 0.45
          : isSplash
            ? 0.42 + Math.random() * 0.25
            : 0.32 + Math.random() * 0.25;
      this.particles.push({
        mesh: m,
        vx: isSmoke
          ? (Math.random() - 0.5) * 2.2
          : isEmber
            ? (Math.random() - 0.5) * 1.4
            : isSplash
              ? (Math.random() - 0.5) * 5.8
              : (Math.random() - 0.5) * 9.5,
        vy: isSmoke
          ? 1.4 + Math.random() * 2.1
          : isEmber
            ? 1.8 + Math.random() * 2.0
            : isSplash
              ? 2.8 + Math.random() * 4.2
              : isBlood
                ? 2.0 + Math.random() * 4.2
                : 2.2 + Math.random() * 6.5,
        vz: isSmoke
          ? (Math.random() - 0.5) * 2.2
          : isEmber
            ? (Math.random() - 0.5) * 1.4
            : isSplash
              ? (Math.random() - 0.5) * 5.8
              : (Math.random() - 0.5) * 9.5,
        life,
        maxLife: life,
        gravity: isSmoke ? -1.4 : isEmber ? -0.9 : isBlood ? 22 : isSplash ? 17 : 19,
        grow: isSmoke ? 1.85 : isSplash ? 0.35 : -0.75,
        baseScale,
        kind,
      });
    }
  }

  private spawnSmokePuff(x: number, y: number, z: number, colorHex = 0x9ca3af, count = 2) {
    this.spawnImpactBurst(x, y, z, colorHex, count, 'smoke');
  }

  private spawnWaterSplash(x: number, y: number, z: number, count = 4) {
    this.spawnImpactBurst(x, y, z, 0xbae6fd, count, 'splash');
  }

  private reactWitnesses3D(
    x: number,
    z: number,
    radius: number,
    danger: 'shot' | 'explosion' | 'fight' | 'crash'
  ) {
    for (const n of this.npcs) {
      if (n.dead) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d > radius) continue;
      const awayYaw = Math.atan2(n.z - z, n.x - x);
      const faceYaw = Math.atan2(z - n.z, x - n.x);
      if (danger === 'explosion') {
        n.mood = 'scared';
        n.yaw = awayYaw;
        n.targetNpc = null;
        n.targetPlayer = false;
        n.fleeTimer = 6.5 + Math.random() * 4;
        n.state = n.temperament === 'timid' && d < radius * 0.65 ? 'cower' : 'flee';
        n.stateTimer = 4.5 + Math.random() * 3;
      } else if (danger === 'shot') {
        n.mood = 'scared';
        if (n.temperament === 'timid' && d < 16) {
          n.state = 'cower';
          n.stateTimer = 3.6 + Math.random() * 2.5;
          n.alertTimer = 5;
          n.yaw = faceYaw;
        } else if (n.temperament === 'brave' && d < 10) {
          n.state = 'watch';
          n.stateTimer = 3.5;
          n.yaw = faceYaw;
        } else {
          n.fleeTimer = 5 + Math.random() * 3.5;
          n.yaw = awayYaw;
        }
      } else if (danger === 'crash') {
        if (n.state !== 'flee' && n.state !== 'fight') {
          n.yaw = faceYaw;
          if (Math.random() < 0.62) {
            n.state = Math.random() < 0.55 ? 'film' : 'watch';
            n.stateTimer = 5 + Math.random() * 4;
            n.mood = 'social';
          } else {
            n.fleeTimer = 3.5;
            n.yaw = awayYaw;
          }
        }
      } else if (danger === 'fight') {
        if (n.state !== 'fight' && n.state !== 'flee' && d > 2.2) {
          n.yaw = faceYaw;
          if (n.temperament === 'timid' && Math.random() < 0.45) {
            n.state = 'cower';
            n.stateTimer = 3.2;
          } else {
            n.state = Math.random() < 0.62 ? 'film' : 'watch';
            n.stateTimer = 6 + Math.random() * 4;
          }
        }
      }
    }
  }

  private playGunshot() {
    try {
      if (!this.audioCtx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (!this.audioCtx) return;
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.11);
      const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
    } catch {
      // ignore audio error
    }
  }

  private getAimTarget():
    | { kind: 'enemy'; actor: EnemyActor3D; dist: number }
    | { kind: 'npc'; actor: NpcActor; dist: number }
    | null {
    const fx = Math.cos(this.camYaw);
    const fz = Math.sin(this.camYaw);
    const ads = this.isAiming();
    const maxEnemyD = ads ? 68 : 54;
    const minDot = ads ? 0.56 : 0.68;
    let bestScore = Infinity;
    let best:
      | { kind: 'enemy'; actor: EnemyActor3D; dist: number }
      | { kind: 'npc'; actor: NpcActor; dist: number }
      | null = null;

    for (const e of this.enemies) {
      if (e.dead || this.isFriendlySecurityUnit(e)) continue;
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (d > maxEnemyD || d < 0.4) continue;
      const dot = (dx / d) * fx + (dz / d) * fz;
      if (dot < minDot && !(d < 10 && dot > 0.25)) continue;
      const score = (1 - dot) * 45 + d * 0.45;
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'enemy', actor: e, dist: d };
      }
    }

    for (const n of this.npcs) {
      if (n.dead) continue;
      const dx = n.x - this.px;
      const dz = n.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (d > 44 || d < 0.4) continue;
      const dot = (dx / d) * fx + (dz / d) * fz;
      if (dot < 0.72 && !(d < 9 && dot > 0.3)) continue;
      // Slightly prefer hostile targets when lined up equally
      const score = (1 - dot) * 48 + d * 0.55 + 4;
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'npc', actor: n, dist: d };
      }
    }

    return best;
  }

  private spawnCasing() {
    const geo = new THREE.CylinderGeometry(0.035, 0.035, 0.12, 6);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.85, roughness: 0.25 });
    const mesh = new THREE.Mesh(geo, mat);
    const rightX = -Math.sin(this.pYaw);
    const rightZ = Math.cos(this.pYaw);
    const gy = this.activeHouse ? this.activeHouse.floorY + 0.22 : this.getTerrainHeight(this.px, this.pz);
    mesh.position.set(this.px + rightX * 0.45, gy + this.py + 1.95, this.pz + rightZ * 0.45);
    this.scene.add(mesh);
    this.casings.push({
      mesh,
      vx: rightX * (2.6 + Math.random() * 1.8) + (Math.random() - 0.5) * 0.8,
      vy: 2.8 + Math.random() * 1.6,
      vz: rightZ * (2.6 + Math.random() * 1.8) + (Math.random() - 0.5) * 0.8,
      rx: (Math.random() - 0.5) * 22,
      rz: (Math.random() - 0.5) * 22,
      life: 1.8,
    });
  }

  private damageVehicle3D(v: VehicleActor, amount: number, hitX: number, hitZ: number) {
    if (v.dead) return;
    v.hp = Math.max(0, v.hp - amount);
    this.spawnImpactBurst(hitX, this.getTerrainHeight(hitX, hitZ) + 1.1, hitZ, 0xffd166, 4);
    if (v.hp <= 0) {
      v.dead = true;
      v.speed = 0;
      v.sirenOn = false;
      v.lightsOn = false;
      this.explodeAt3D(v.x, this.getTerrainHeight(v.x, v.z) + 0.8, v.z, 10.5, 115, v);
      // Charred hull tint
      v.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
          obj.material.color.multiplyScalar(0.25);
          obj.material.emissive.setHex(0x2a0900);
        }
      });
      if (this.activeVeh === v) {
        this.toggleVehicle();
      }
      this.showToast(`${v.label} explotó`);
    }
  }

  private explodeAt3D(
    x: number,
    y: number,
    z: number,
    radius: number,
    maxDamage: number,
    ignoreVeh?: VehicleActor
  ) {
    // 1. Expanding fiery shockwave sphere
    const swGeo = new THREE.SphereGeometry(1, 14, 12);
    const swMat = new THREE.MeshBasicMaterial({
      color: 0xff8c2a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const swMesh = new THREE.Mesh(swGeo, swMat);
    swMesh.position.set(x, y, z);
    this.scene.add(swMesh);
    this.shockwaves.push({ mesh: swMesh, life: 0.42, maxLife: 0.42, maxScale: radius * 0.95 });

    // 2. Fiery shrapnel, rising embers & billowing smoke burst
    this.spawnImpactBurst(x, y + 0.4, z, 0xff5a1f, 12, 'ember');
    this.spawnImpactBurst(x, y + 0.6, z, 0xffd166, 10, 'spark');
    this.spawnSmokePuff(x, y + 0.9, z, 0x2a2d32, 9);
    this.playExplosionSound();
    this.reactWitnesses3D(x, z, radius * 3.8, 'explosion');

    const pDist = Math.hypot(this.px - x, this.pz - z);
    if (pDist < radius * 2.5) {
      this.camShake = Math.max(this.camShake, Math.min(1.1, (1 - pDist / (radius * 2.5)) * 1.1));
    }

    // 3. Damage enemies (strictly respecting police/military friendly immunity)
    for (const e of this.enemies) {
      if (e.dead || this.isFriendlySecurityUnit(e)) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < radius) {
        const ratio = 1 - d / radius;
        const dmg = maxDamage * ratio;
        e.hp -= dmg;
        if (d > 0.1) {
          const push = ratio * 3.2;
          const kx = e.x + ((e.x - x) / d) * push;
          const kz = e.z + ((e.z - z) / d) * push;
          if (!this.isSolidAt3D(kx, kz, 0.55, false)) {
            e.x = kx;
            e.z = kz;
          }
        }
        if (e.hp <= 0) {
          e.dead = true;
          e.marker.visible = false;
          this.money += 180;
          const gy = this.getTerrainHeight(e.x, e.z);
          e.group.rotation.z = Math.PI / 2;
          e.group.position.set(e.x, gy + 0.35, e.z);
          const corpse: Corpse3D = { name: e.name, x: e.x, z: e.z, group: e.group, claimed: false, progress: 0 };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
        }
      }
    }

    // 4. Damage NPCs
    for (const n of this.npcs) {
      if (n.dead) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < radius) {
        const ratio = 1 - d / radius;
        n.hp -= maxDamage * ratio;
        n.fleeTimer = 8;
        n.yaw = Math.atan2(n.z - z, n.x - x);
        if (n.hp <= 0) {
          n.dead = true;
          if (!this.isSecurityForcePlayer()) {
            this.wanted = Math.min(5, Math.max(1, this.wanted + 1));
          }
          const gy = this.getTerrainHeight(n.x, n.z);
          n.group.rotation.z = Math.PI / 2;
          n.group.position.set(n.x, gy + 0.35, n.z);
          const corpse: Corpse3D = { name: n.name, x: n.x, z: n.z, group: n.group, claimed: false, progress: 0 };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
        }
      }
    }

    // 5. Chain damage to nearby vehicles
    for (const v of this.vehicles) {
      if (v === ignoreVeh || v.dead) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < radius + 1.5) {
        this.damageVehicle3D(v, maxDamage * 0.75 * (1 - d / (radius + 2)), v.x, v.z);
      }
    }

    // 6. Player blast damage
    if (pDist < radius * 0.85) {
      const dmg = Math.round(maxDamage * 0.55 * (1 - pDist / (radius * 0.9)));
      if (this.vest > 0) this.vest = Math.max(0, this.vest - dmg);
      else this.hp = Math.max(10, this.hp - dmg);
    }
    this.pushHud();
  }

  private playExplosionSound() {
    try {
      if (!this.audioCtx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (!this.audioCtx) return;
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.42);
      const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(75, now + 0.42);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
    } catch {
      // ignore audio error
    }
  }

  private throwGrenade() {
    if (this.grenades <= 0) {
      this.showToast('Sin granadas');
      return;
    }
    const w = WEAPONS[5];
    this.fireCooldown = w.rt;
    this.grenades -= 1;
    this.ammo = this.grenades;
    this.meleeSwingTimer = 0.28;
    if (!this.activeVeh) {
      this.pYaw = this.camYaw;
      this.playerGroup.rotation.y = -this.pYaw;
    }

    const gMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x4b5d3b, roughness: 0.55, metalness: 0.3 })
    );
    const fx = Math.cos(this.camYaw);
    const fz = Math.sin(this.camYaw);
    const gy = this.activeHouse ? this.activeHouse.floorY + 0.22 : this.getTerrainHeight(this.px, this.pz);
    const sx = this.px + fx * 0.9;
    const sy = gy + this.py + 2.0;
    const sz = this.pz + fz * 0.9;
    gMesh.position.set(sx, sy, sz);
    this.scene.add(gMesh);

    const throwSpeed = this.isAiming() ? 22 : 16.5;
    const upBoost = THREE.MathUtils.clamp(-Math.sin(this.camPitch) * 10 + 7.2, 2.5, 13);
    this.thrownGrenades.push({
      mesh: gMesh,
      x: sx,
      y: sy,
      z: sz,
      vx: fx * throwSpeed,
      vy: upBoost,
      vz: fz * throwSpeed,
      fuse: 1.75,
    });
    this.showToast(`Granada lanzada (${this.grenades} rest.)`);
    this.pushHud();
  }

  private performMeleeAttack() {
    const w = WEAPONS[this.weaponId] || WEAPONS[0];
    this.fireCooldown = w.rt;
    this.meleeSwingTimer = 0.3;
    this.recoilKick = 0.35;
    if (!this.activeVeh) {
      this.pYaw = this.camYaw;
      this.playerGroup.rotation.y = -this.pYaw;
    }
    const fx = Math.cos(this.camYaw);
    const fz = Math.sin(this.camYaw);
    const range = (w.rg || 22) * SCALE * 0.85;
    const dmg = (w.d || 12) * 2.1;

    let hitSomething = false;
    for (const e of this.enemies) {
      if (e.dead || this.isFriendlySecurityUnit(e)) continue;
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (d <= range && (d < 1.2 || (dx / d) * fx + (dz / d) * fz > 0.28)) {
        hitSomething = true;
        e.hp -= dmg;
        if (d > 0.1) {
          const kx = e.x + (dx / d) * 1.1;
          const kz = e.z + (dz / d) * 1.1;
          if (!this.isSolidAt3D(kx, kz, 0.55, false)) {
            e.x = kx;
            e.z = kz;
          }
        }
        this.spawnImpactBurst(e.x, this.getTerrainHeight(e.x, e.z) + 1.5, e.z, 0xdc2626, 6);
        if (e.hp <= 0) {
          e.dead = true;
          e.marker.visible = false;
          this.money += 180;
          const gy = this.getTerrainHeight(e.x, e.z);
          e.group.rotation.z = Math.PI / 2;
          e.group.position.set(e.x, gy + 0.35, e.z);
          const corpse: Corpse3D = { name: e.name, x: e.x, z: e.z, group: e.group, claimed: false, progress: 0 };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
          this.showToast(`Neutralizado (${w.n}): ${e.name} (+$180)`);
        } else {
          this.showToast(`Golpe a ${e.name} (${Math.max(0, Math.round(e.hp))} HP)`);
        }
        break;
      }
    }

    if (!hitSomething) {
      for (const n of this.npcs) {
        if (n.dead) continue;
        const dx = n.x - this.px;
        const dz = n.z - this.pz;
        const d = Math.hypot(dx, dz);
        if (d <= range && (d < 1.2 || (dx / d) * fx + (dz / d) * fz > 0.28)) {
          hitSomething = true;
          n.hp -= dmg;
          n.yaw = Math.atan2(dz, dx);
          n.knockX = (dx / Math.max(0.2, d)) * 6.5;
          n.knockZ = (dz / Math.max(0.2, d)) * 6.5;
          n.hitFlash = 0.25;
          this.spawnImpactBurst(n.x, this.getTerrainHeight(n.x, n.z) + 1.5, n.z, 0xdc2626, 7, 'blood');
          this.reactWitnesses3D(n.x, n.z, 18, 'fight');
          if (n.hp > 0) {
            if (n.temperament === 'brave') {
              n.state = 'fight';
              n.targetPlayer = true;
              n.targetNpc = null;
              n.mood = 'angry';
              n.stateTimer = 14;
              n.fleeTimer = 0;
              this.showToast(`¡${n.name} se defiende!`);
            } else {
              n.fleeTimer = 7;
              n.mood = 'scared';
            }
          }
          if (n.hp <= 0) {
            n.dead = true;
            if (!this.isSecurityForcePlayer()) {
              this.wanted = Math.min(5, Math.max(1, this.wanted + 1));
            }
            const gy = this.getTerrainHeight(n.x, n.z);
            n.group.rotation.z = Math.PI / 2;
            n.group.position.set(n.x, gy + 0.35, n.z);
            const corpse: Corpse3D = { name: n.name, x: n.x, z: n.z, group: n.group, claimed: false, progress: 0 };
            this.corpses.push(corpse);
            this.dispatchAmbulance3D(corpse);
            this.showToast(`Heriste a ${n.name} · Ambulancia en camino`);
          }
          break;
        }
      }
    }
    this.pushHud();
  }

  public shoot() {
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return;
    const w = WEAPONS[this.weaponId] || WEAPONS[2];
    if (w.g) {
      this.throwGrenade();
      return;
    }
    if (w.m) {
      this.performMeleeAttack();
      return;
    }
    if (this.ammo <= 0) {
      this.reload();
      return;
    }
    this.fireCooldown = w.rt || 0.18;
    this.ammo -= 1;
    this.weaponMags[this.weaponId] = this.ammo;
    this.muzzleTimer = 0.065;
    this.recoilKick = w.id === 9 || w.id === 10 ? 1.0 : w.id === 4 ? 0.85 : 0.45;
    if (this.cameraPreset === 'first') {
      this.recoilPitch += w.id === 9 || w.id === 10 ? 0.055 : w.id === 4 ? 0.04 : 0.018;
    }
    if (this.muzzleMesh && this.cameraPreset !== 'first') this.muzzleMesh.visible = true;
    if (this.fpsMuzzleMesh && this.cameraPreset === 'first') this.fpsMuzzleMesh.visible = true;
    this.muzzleLight.intensity = 6.5;
    this.playGunshot();
    this.spawnCasing();
    this.reactWitnesses3D(this.px, this.pz, 34, 'shot');

    const target = this.getAimTarget();
    const ads = this.isAiming();
    const camFx = Math.cos(this.camYaw);
    const camFz = Math.sin(this.camYaw);
    if (!this.activeVeh) {
      this.pYaw =
        target && (w.pel || 1) === 1
          ? Math.atan2(target.actor.z - this.pz, target.actor.x - this.px)
          : this.camYaw;
      this.playerGroup.rotation.y = -this.pYaw;
    }

    const gy = this.activeHouse ? this.activeHouse.floorY + 0.22 : this.getTerrainHeight(this.px, this.pz);
    const startX = this.px + Math.cos(this.pYaw) * 0.85;
    const startY = gy + this.py + (this.cameraPreset === 'first' ? 2.25 : 1.85);
    const startZ = this.pz + Math.sin(this.pYaw) * 0.85;
    const pellets = w.pel || 1;
    const spreadBase = (w.sc || 0.06) * (ads ? 0.35 : 1);
    const range = w.id === 10 ? 115 : w.id === 9 ? 34 : 58;
    const dmgPerPellet = (w.d || 15) * (ads ? 1.85 : 1.5);

    for (let p = 0; p < pellets; p++) {
      let shotYaw =
        pellets === 1 && target
          ? Math.atan2(target.actor.z - this.pz, target.actor.x - this.px)
          : this.camYaw;
      if (pellets > 1 || !target) {
        shotYaw += (Math.random() - 0.5) * spreadBase * (pellets > 1 ? 1.8 : 0.7);
      }
      const dirX = Math.cos(shotYaw);
      const dirZ = Math.sin(shotYaw);
      const idealEndX =
        pellets === 1 && target ? target.actor.x : this.px + dirX * range;
      const idealEndZ =
        pellets === 1 && target ? target.actor.z : this.pz + dirZ * range;

      // Raymarch solid building, prop, and vehicle occlusion
      const blockedPt = this.raymarchWall3D(startX, startZ, idealEndX, idealEndZ, this.activeVeh ?? undefined);
      if (blockedPt) {
        this.spawnTracer(startX, startY, startZ, blockedPt.x, startY - 0.15, blockedPt.z, 0xffe066);
        if (blockedPt.hitVehicle) {
          this.damageVehicle3D(blockedPt.hitVehicle, dmgPerPellet * 0.9, blockedPt.x, blockedPt.z);
        } else {
          this.spawnImpactBurst(blockedPt.x, this.getTerrainHeight(blockedPt.x, blockedPt.z) + 1.5, blockedPt.z, 0xd4c4a8, 5);
        }
        continue;
      }

      // Check pellet hit against target (or closest hostile along spread ray)
      let hitTarget = pellets === 1 ? target : null;
      if (!hitTarget && pellets > 1) {
        let bestP = range;
        for (const e of this.enemies) {
          if (e.dead || this.isFriendlySecurityUnit(e)) continue;
          const dx = e.x - this.px;
          const dz = e.z - this.pz;
          const d = Math.hypot(dx, dz);
          if (d < bestP && d > 0.4 && (dx / d) * dirX + (dz / d) * dirZ > 0.92) {
            bestP = d;
            hitTarget = { kind: 'enemy', actor: e, dist: d };
          }
        }
      }

      const endX = hitTarget ? hitTarget.actor.x : idealEndX;
      const endZ = hitTarget ? hitTarget.actor.z : idealEndZ;
      this.spawnTracer(startX, startY, startZ, endX, startY - 0.15, endZ, 0xffe066);

      if (hitTarget?.kind === 'enemy') {
        const e = hitTarget.actor;
        if (this.isFriendlySecurityUnit(e)) continue;
        e.hp -= dmgPerPellet;
        const kx = e.x + dirX * 0.55;
        const kz = e.z + dirZ * 0.55;
        if (!this.isSolidAt3D(kx, kz, 0.55, false)) {
          e.x = kx;
          e.z = kz;
        }
        this.spawnImpactBurst(e.x, this.getTerrainHeight(e.x, e.z) + 1.65, e.z, 0xdc2626, 7, 'blood');
        if (e.hp <= 0) {
          e.dead = true;
          e.marker.visible = false;
          this.money += 180;
          const egy = this.getTerrainHeight(e.x, e.z);
          e.group.rotation.z = Math.PI / 2;
          e.group.position.set(e.x, egy + 0.35, e.z);
          const corpse: Corpse3D = {
            name: e.name,
            x: e.x,
            z: e.z,
            group: e.group,
            claimed: false,
            progress: 0,
          };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
          this.showToast(`Neutralizado: ${e.name} (+$180) · EMS en camino`);
        } else if (p === 0) {
          this.showToast(`Impacto en ${e.name} (${Math.max(0, Math.round(e.hp))} HP)`);
        }
      } else if (hitTarget?.kind === 'npc') {
        const n = hitTarget.actor;
        n.hp -= dmgPerPellet;
        n.yaw = Math.atan2(n.z - this.pz, n.x - this.px);
        n.knockX = dirX * 5.2;
        n.knockZ = dirZ * 5.2;
        n.hitFlash = 0.25;
        if (n.hp > 0) {
          if (n.temperament === 'brave' && Math.hypot(n.x - this.px, n.z - this.pz) < 16) {
            n.state = 'fight';
            n.targetPlayer = true;
            n.targetNpc = null;
            n.mood = 'angry';
            n.stateTimer = 14;
            n.fleeTimer = 0;
          } else {
            n.fleeTimer = 7.5;
            n.mood = 'scared';
          }
        }
        this.spawnImpactBurst(n.x, this.getTerrainHeight(n.x, n.z) + 1.6, n.z, 0xdc2626, 7, 'blood');
        if (n.hp <= 0) {
          n.dead = true;
          this.money += 35;
          if (!this.isSecurityForcePlayer()) {
            this.wanted = Math.min(5, Math.max(1, this.wanted + 1));
          }
          const ngy = this.getTerrainHeight(n.x, n.z);
          n.group.rotation.z = Math.PI / 2;
          n.group.position.set(n.x, ngy + 0.35, n.z);
          const corpse: Corpse3D = {
            name: n.name,
            x: n.x,
            z: n.z,
            group: n.group,
            claimed: false,
            progress: 0,
          };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
          this.showToast(
            this.isSecurityForcePlayer()
              ? `Heriste a ${n.name} · Ambulancia en camino`
              : `Heriste a ${n.name} · Ambulancia y policía en camino`
          );
          if (
            !this.isSecurityForcePlayer() &&
            this.enemies.filter((e) => !e.dead && !e.ally && e.faction === 'pol').length < 2
          ) {
            const spawnAng = this.camYaw + Math.PI * 0.7;
            this.spawnEnemyActor3D({
              id: this.nextActorId++,
              name: 'Patrulla Madera',
              faction: 'pol',
              x: (this.px + Math.cos(spawnAng) * 28) / SCALE,
              y: (this.pz + Math.sin(spawnAng) * 28) / SCALE,
              shirt: '#1f4e8c',
              pants: '#0f172a',
              hat: '#172554',
              hp: 90,
              maxHp: 90,
              cuffed: false,
              ally: false,
            });
          }
        } else if (p === 0) {
          if (!this.isSecurityForcePlayer()) {
            this.wanted = Math.min(5, Math.max(1, this.wanted));
          }
          this.showToast(`Impacto en ${n.name} (${Math.max(0, Math.round(n.hp))} HP)`);
        }
      } else {
        this.spawnImpactBurst(endX, this.getTerrainHeight(endX, endZ) + 1.2, endZ, 0xffd166, 3);
      }
    }
    this.pushHud();
  }

  public reload() {
    const w = WEAPONS[this.weaponId] || WEAPONS[2];
    if (!w.mag || this.reloadTimer > 0) return;
    if (this.ammo >= this.maxAmmo) {
      this.showToast('Cargador ya lleno');
      return;
    }
    this.reloadTimer = 0.95;
    this.showToast('Recargando...');
    this.pushHud();
  }

  public quickHeal() {
    if (this.hp >= this.maxHp) {
      this.showToast('Salud al máximo');
      return;
    }
    if (this.money < 60) {
      this.showToast('Necesitas $60 para botiquín');
      return;
    }
    this.money -= 60;
    this.hp = Math.min(this.maxHp, this.hp + 45);
    this.vest = Math.min(100, this.vest + 20);
    this.showToast('Botiquín usado (+45 HP · +20 Chaleco)');
  }

  public interactOrArrest() {
    // 1. Inside a house -> loot nearest item OR exit at door
    if (this.activeHouse) {
      const h = this.activeHouse;
      const pFloor: 0 | 1 = this.py >= h.upperH * 0.48 ? 1 : 0;
      let bestLoot: HouseLootItem3D | null = null;
      let bestLD = 4.6;
      for (const it of h.loot) {
        if (it.taken) continue;
        if (it.floor !== pFloor) continue;
        const d = Math.hypot(it.x - this.px, it.z - this.pz);
        if (d < bestLD) {
          bestLD = d;
          bestLoot = it;
        }
      }
      if (bestLoot) {
        this.collectHouseLoot(h, bestLoot);
        return;
      }
      if (pFloor === 0 && Math.hypot(h.exitX - this.px, h.exitZ - this.pz) < 4.5) {
        this.exitCurrentHouse();
        return;
      }
    }

    // 2. Near Comandancia Municipal or Cuartel Militar -> open HQ interactive panel
    const hq = this.getNearbyHQ();
    if (hq && !this.activeHouse) {
      this.hqMenuOpen = hq;
      this.pushHud();
      return;
    }

    // 3. Outside near an enterable building door -> enter house
    if (!this.activeVeh && !this.activeHouse) {
      const door = this.findNearestDoor(6.8);
      if (door) {
        this.enterHouse(door);
        return;
      }
    }

    // 4. Fallback: arrest nearest suspect
    this.arrestNearest();
  }

  private getNearbyHQ(): 'pol' | 'mil' | null {
    const polX = 76.7 * T * SCALE;
    const polZ = 123.5 * T * SCALE;
    if (Math.hypot(this.px - polX, this.pz - polZ) < 22) return 'pol';
    // Military HQ South Gate entrance, East Gate entrance & interior Comandancia courtyard
    const milSouthX = 109.5 * T * SCALE;
    const milSouthZ = 148.0 * T * SCALE;
    if (Math.hypot(this.px - milSouthX, this.pz - milSouthZ) < 18) return 'mil';
    const milEastX = 129.0 * T * SCALE;
    const milEastZ = 145.6 * T * SCALE;
    if (Math.hypot(this.px - milEastX, this.pz - milEastZ) < 14) return 'mil';
    const milYardX = 107.5 * T * SCALE;
    const milYardZ = 131.5 * T * SCALE;
    if (Math.hypot(this.px - milYardX, this.pz - milYardZ) < 15) return 'mil';
    return null;
  }

  public openHqMenu(hq: 'pol' | 'mil' | null) {
    this.hqMenuOpen = hq;
    this.pushHud();
  }

  private applyPlayerUniform() {
    const uniformKind: 'civil' | 'pol' | 'mil' =
      this.playerOnDuty && (this.playerRole === 'pol' || this.playerRole === 'mil')
        ? this.playerRole
        : 'civil';
    const shirt =
      uniformKind === 'pol' ? '#1e3a8a' : uniformKind === 'mil' ? '#4a5a3a' : this.playerCivShirt;
    const pants =
      uniformKind === 'pol' ? '#0f172a' : uniformKind === 'mil' ? '#333f28' : this.playerCivPants;
    const hat =
      uniformKind === 'pol' ? '#172554' : uniformKind === 'mil' ? '#364528' : this.playerCivHat;
    this.playerShirtColor = shirt;

    // Rebuild 3rd-person player character mesh with visible tactical uniform, badge, vest & cap/helmet
    const oldPos = this.playerGroup.position.clone();
    const oldRotY = this.playerGroup.rotation.y;
    const oldVis = this.playerGroup.visible;
    this.scene.remove(this.playerGroup);
    this.playerGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    const rebuilt = this.buildCharacterMesh(shirt, pants, this.playerSkinColor, hat, true, uniformKind);
    this.playerGroup = rebuilt.group;
    this.playerParts = rebuilt.parts;
    this.playerGroup.position.copy(oldPos);
    this.playerGroup.rotation.y = oldRotY;
    this.playerGroup.visible = oldVis;
    this.scene.add(this.playerGroup);
    this.refreshEquippedWeaponMeshes();

    // Update 1st-person sleeves & gloves immediately
    if (this.fpsSleeveMat) {
      this.fpsSleeveMat.color.set(shirt);
    }
    if (this.fpsHandMat) {
      this.fpsHandMat.color.set(uniformKind === 'civil' ? this.playerSkinColor : '#1f2937');
    }

    // Refresh police/military overhead marker colors (blue/green when allied, red if hostile)
    for (const e of this.enemies) {
      if (e.dead || e.cuffed || (e.faction !== 'pol' && e.faction !== 'mil')) continue;
      const friendly = this.isFriendlySecurityUnit(e) || this.wanted === 0;
      const mat = e.marker.material as THREE.MeshStandardMaterial;
      mat.color.setHex(friendly ? (e.faction === 'mil' ? 0x56c25b : 0x3b82f6) : 0xff4d4f);
      mat.emissive.setHex(friendly ? (e.faction === 'mil' ? 0x1b4d20 : 0x1d4ed8) : 0x8f1d1d);
    }
  }

  public setHqDuty(hq: 'pol' | 'mil') {
    const same = this.playerRole === hq;
    this.playerRole = hq;
    this.playerOnDuty = same ? !this.playerOnDuty : true;
    if (this.playerOnDuty) {
      this.wanted = 0;
      this.showToast(
        hq === 'pol'
          ? 'En servicio · Uniforme de Policía Municipal puesto'
          : 'En servicio · Uniforme del Ejército puesto'
      );
    } else {
      this.playerRole = 'civil';
      this.showToast('Saliste de servicio · Ropa civil restaurada');
    }
    this.applyPlayerUniform();
    this.pushHud();
  }

  public spawnHqVehicle(hq: 'pol' | 'mil') {
    // Spawn cleanly in open patrol/courtyard lots (never inside garage/HQ buildings!)
    const sx = hq === 'pol' ? 77.0 * T : 109.5 * T;
    const sy = hq === 'pol' ? 140.5 * T : 144.2 * T;
    const spawnAng = hq === 'pol' ? -Math.PI / 2 : Math.PI / 2;
    if (hq === 'mil') this.milGateOpen = true;
    const iv: InitVehicle3D = {
      id: this.nextActorId++,
      kind: hq === 'pol' ? 'pol' : 'mil',
      label: hq === 'pol' ? 'Patrulla Municipal' : 'Humvee Táctico',
      x: sx,
      y: sy,
      a: spawnAng,
      c: hq === 'pol' ? '#1e3a8a' : '#3f4f32',
      len: hq === 'pol' ? 28 : 31,
      wid: hq === 'pol' ? 13 : 15,
      isTraffic: false,
    };
    const veh = this.buildVehicleActor(iv, false);
    this.vehicles.push(veh);
    this.scene.add(veh.group);
    if (this.activeVeh) this.toggleVehicle();
    this.activeVeh = veh;
    veh.hasDriver = false;
    if (veh.driverGroup) veh.driverGroup.visible = false;
    if (veh.playerDriverGroup) veh.playerDriverGroup.visible = this.cameraPreset !== 'first';
    if (veh.dashMesh) veh.dashMesh.material = this.activeDashMat;
    this.playerGroup.visible = false;
    this.fpsRig.visible = false;
    this.px = veh.x;
    this.pz = veh.z;
    this.pYaw = veh.yaw;
    this.camYaw = veh.yaw;
    this.hqMenuOpen = null;
    this.showToast(
      hq === 'pol' ? 'Patrulla Municipal asignada en el patio' : 'Humvee Táctico listo · Portón sur abierto'
    );
    this.pushHud();
  }

  public openHqArmory(hq: 'pol' | 'mil') {
    this.hp = this.maxHp;
    this.vest = 100;
    const toAdd = hq === 'pol' ? [2, 8, 9] : [2, 3, 5, 9, 10];
    for (const id of toAdd) {
      if (!this.ownedWeapons.includes(id)) this.ownedWeapons.push(id);
      const wd = WEAPONS[id];
      if (wd?.mag) this.weaponMags[id] = wd.mag;
    }
    this.ownedWeapons.sort((a, b) => a - b);
    this.grenades = Math.max(this.grenades, hq === 'mil' ? 6 : 3);
    const activeW = WEAPONS[this.weaponId] || WEAPONS[2];
    if (activeW.mag) this.ammo = activeW.mag;
    this.showToast(
      hq === 'pol'
        ? 'Armería Policial: vida, chaleco y armas recargadas'
        : 'Armería Militar: AK-47, Escopeta, Rifle, granadas y chaleco'
    );
    this.pushHud();
  }

  public toggleMilGate() {
    this.milGateOpen = !this.milGateOpen;
    this.showToast(this.milGateOpen ? 'Retén militar abierto' : 'Retén militar cerrado');
    this.pushHud();
  }

  public payFineClearWanted() {
    if (this.wanted <= 0) {
      this.showToast('No tienes estrellas de búsqueda');
      return;
    }
    const cost = this.wanted * 250;
    if (this.money < cost) {
      this.showToast(`Necesitas $${cost} para pagar la fianza`);
      return;
    }
    this.money -= cost;
    this.wanted = 0;
    this.showToast(`Fianza pagada (-$${cost}) · Expediente limpio`);
    this.pushHud();
  }

  private createMissionBeacon3D(tx: number, tz: number, colorHex: number): THREE.Group {
    const grp = new THREE.Group();
    const gy = this.getTerrainHeight(tx, tz);
    grp.position.set(tx, gy, tz);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 17;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.16, 8, 28),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.35;
    const halo = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    halo.position.y = 3.2;
    grp.add(beam, ring, halo);
    this.scene.add(grp);
    return grp;
  }

  private clearActiveMission3D() {
    if (!this.activeMission) return;
    this.scene.remove(this.activeMission.beacon);
    this.activeMission.beacon.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
    this.activeMission = null;
  }

  public dispatchHqMission(hq: 'pol' | 'mil') {
    if (this.playerRole !== hq || !this.playerOnDuty) {
      this.showToast('Entra de servicio primero para recibir misiones por radio');
      return;
    }
    this.clearActiveMission3D();
    const list = RADIO_CALLS[hq];
    const def = list[(Math.random() * list.length) | 0];
    const baseTx =
      hq === 'mil'
        ? (28 + Math.random() * 28) * T * SCALE
        : (CX0 + 6 + Math.random() * (PT * 10 - 12)) * T * SCALE;
    const baseTz =
      hq === 'mil'
        ? (34 + Math.random() * 54) * T * SCALE
        : (CY0 + 6 + Math.random() * (PT * 7 - 12)) * T * SCALE;
    const spot = this.findClearSpotNear(baseTx, baseTz, 2.2, 2.2, 12) || { x: baseTx, z: baseTz };
    const targetActors: EnemyActor3D[] = [];
    if (def.kind === 'arrest' || def.kind === 'clear') {
      const count = def.kind === 'clear' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const sx = spot.x + Math.cos(ang) * 4.5;
        const sz = spot.z + Math.sin(ang) * 4.5;
        const e = this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name: hq === 'mil' ? 'Insurgente' : 'Sospechoso armado',
          faction: 'bandit',
          x: sx / SCALE,
          y: sz / SCALE,
          shirt: '#dc2626',
          pants: '#1f2937',
          hat: 'gorra',
          hp: 85,
          maxHp: 85,
          ally: false,
        });
        targetActors.push(e);
      }
    }
    const beacon = this.createMissionBeacon3D(spot.x, spot.z, hq === 'pol' ? 0x48c6ff : 0x8fd16c);
    this.activeMission = {
      id: `hq_${Date.now()}`,
      title: def.name,
      desc: def.desc,
      kind: hq,
      objKind: def.kind === 'clear' || def.kind === 'arrest' ? 'clear' : 'inspect',
      tx: spot.x,
      tz: spot.z,
      reward: hq === 'mil' ? 420 : 300,
      targetActors,
      beacon,
    };
    this.hqMenuOpen = null;
    this.showToast(`Radio ${hq === 'pol' ? 'Policía' : 'Militar'}: ${def.name}`);
    this.pushHud();
  }

  private initStorySession3D(
    chapter: StoryChapter,
    protagonistId: StoryProtagonistId,
    onComplete: (ch: StoryChapter) => void
  ) {
    this.storyMode = true;
    this.storyProtagonistId = protagonistId;
    this.storyAvailableSwitchIds = [...chapter.availableSwitchIds];
    this.onStoryCompleteCb = onComplete;

    const pDef = STORY_PROTAGONISTS[protagonistId];
    this.playerRole = 'civil';
    this.playerOnDuty = false;
    this.wanted = 0;
    this.hp = 100;
    this.vest = 45;
    this.playerCivShirt = pDef.shirt;
    this.playerCivPants = pDef.pants;
    this.playerCivHat = pDef.hat;
    this.playerSkinColor = pDef.skin;
    this.applyPlayerUniform();

    if (!this.ownedWeapons.includes(chapter.weaponId)) {
      this.ownedWeapons.push(chapter.weaponId);
      this.ownedWeapons.sort((a, b) => a - b);
    }
    this.equipWeapon(chapter.weaponId);

    const sx = (chapter.startTile.tx + 0.5) * T * SCALE;
    const sz = (chapter.startTile.ty + 0.5) * T * SCALE;
    const clearStart = this.findClearSpotNear(sx, sz, 1.8, 1.8, 10) || { x: sx, z: sz };
    this.px = clearStart.x;
    this.pz = clearStart.z;
    this.py = 0;
    this.playerGroup.position.set(this.px, this.getTerrainHeight(this.px, this.pz), this.pz);

    // Apply story time of day preset smoothly
    const hr = chapter.timeOfDayMin / 60;
    const tp: TimePreset3D =
      hr < 8 ? 'amanecer' : hr < 17 ? 'dia' : hr < 20 ? 'atardecer' : 'noche';
    this.setTimePreset(tp);

    if (chapter.startVehicle) {
      const vs = this.findClearSpotNear(this.px + 4.5, this.pz + 2.5, 2.2, 3.8, 12) || {
        x: this.px + 4.5,
        z: this.pz + 2.5,
      };
      const vLen = chapter.startVehicle === 'pickup' ? 26 : 23;
      const iv: InitVehicle3D = {
        id: 9700 + Math.floor(Math.random() * 200),
        kind: chapter.startVehicle,
        x: vs.x / SCALE,
        y: vs.z / SCALE,
        a: 0,
        c: pDef.color,
        len: vLen,
        wid: 14,
        label: `${pDef.alias} · Vehículo`,
        isTraffic: false,
      };
      const veh = this.buildVehicleActor(iv, false);
      this.vehicles.push(veh);
      this.scene.add(veh.group);
    }

    const txRaw = (chapter.objective.targetTx + 0.5) * T * SCALE;
    const tzRaw = (chapter.objective.targetTy + 0.5) * T * SCALE;
    const tSpot = this.findClearSpotNear(txRaw, tzRaw, 2.2, 2.2, 12) || { x: txRaw, z: tzRaw };
    const targetActors: EnemyActor3D[] = [];
    if (chapter.objective.kind === 'clear') {
      const count = chapter.objective.enemyCount ?? 2;
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const ex = tSpot.x + Math.cos(ang) * 4.5;
        const ez = tSpot.z + Math.sin(ang) * 4.5;
        const e = this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name: chapter.objective.enemyLabel || 'Vigía',
          faction: 'bandit',
          x: ex / SCALE,
          y: ez / SCALE,
          shirt: '#7f1d1d',
          pants: '#1f2937',
          hat: 'gorra',
          hp: 55,
          maxHp: 55,
          ally: false,
        });
        targetActors.push(e);
      }
    }
    this.clearActiveMission3D();
    const beacon = this.createMissionBeacon3D(tSpot.x, tSpot.z, 0xf5b841);
    this.activeMission = {
      id: chapter.id,
      title: `Cap. ${chapter.number}: ${chapter.objective.title}`,
      desc: chapter.objective.desc,
      kind: 'story',
      objKind: chapter.objective.kind === 'clear' ? 'clear' : 'go',
      tx: tSpot.x,
      tz: tSpot.z,
      reward: 0,
      targetActors,
      beacon,
      chapter,
    };
    this.showToast(`Modo Historia · ${pDef.name}`);
  }

  public switchStoryProtagonist(id: StoryProtagonistId) {
    if (!this.storyMode) return;
    this.storyProtagonistId = id;
    const pDef = STORY_PROTAGONISTS[id];
    this.playerCivShirt = pDef.shirt;
    this.playerCivPants = pDef.pants;
    this.playerCivHat = pDef.hat;
    this.playerSkinColor = pDef.skin;
    this.applyPlayerUniform();
    if (!this.ownedWeapons.includes(pDef.defaultWeaponId)) {
      this.ownedWeapons.push(pDef.defaultWeaponId);
      this.ownedWeapons.sort((a, b) => a - b);
    }
    this.equipWeapon(pDef.defaultWeaponId);
    this.showToast(`Protagonista activo: ${pDef.name}`);
    this.pushHud();
  }

  public startFreeRoamMission(def: FreeRoamMissionDef) {
    if (this.activeHouse) this.exitCurrentHouse();
    this.clearActiveMission3D();

    if (def.teleportStart) {
      if (this.activeVeh) this.toggleVehicle();
      const sx = (def.startTile.tx + 0.5) * T * SCALE;
      const sz = (def.startTile.ty + 0.5) * T * SCALE;
      const clearStart = this.findClearSpotNear(sx, sz, 2.2, 2.2, 12) || { x: sx, z: sz };
      this.px = clearStart.x;
      this.pz = clearStart.z;
      this.py = 0;
      this.vy = 0;
      this.playerGroup.position.set(this.px, this.getTerrainHeight(this.px, this.pz), this.pz);
    }

    if (def.spawnVehicle) {
      const vs = this.findClearSpotNear(this.px + 5.0, this.pz + 2.5, 2.4, 4.0, 14) || {
        x: this.px + 5.0,
        z: this.pz + 2.5,
      };
      const vLen = def.spawnVehicle === 'pickup' || def.spawnVehicle === 'suv' ? 26 : 23;
      const iv: InitVehicle3D = {
        id: 9200 + Math.floor(Math.random() * 450),
        kind: def.spawnVehicle,
        x: vs.x / SCALE,
        y: vs.z / SCALE,
        a: 0,
        c: def.color,
        len: vLen,
        wid: 14,
        label: def.spawnVehicle === 'sport' ? 'Deportivo GT' : def.spawnVehicle === 'taxi' ? 'Taxi Madera' : def.spawnVehicle === 'suv' ? 'SUV Sierra' : 'Pickup 4x4',
        isTraffic: false,
      };
      const veh = this.buildVehicleActor(iv, false);
      this.vehicles.push(veh);
      this.scene.add(veh.group);
    }

    const first = def.checkpoints[0];
    const txRaw = (first.tx + 0.5) * T * SCALE;
    const tzRaw = (first.ty + 0.5) * T * SCALE;
    const spot = this.findClearSpotNear(txRaw, tzRaw, 2.2, 2.2, 12) || { x: txRaw, z: tzRaw };
    const targetActors: EnemyActor3D[] = [];
    if (def.type === 'combat') {
      const count = def.enemyCount ?? 3;
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const e = this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name: def.enemyLabel || 'Integrante armado',
          faction: 'bandit',
          x: (spot.x + Math.cos(ang) * 5.2) / SCALE,
          y: (spot.z + Math.sin(ang) * 5.2) / SCALE,
          shirt: '#991b1b',
          pants: '#1f2937',
          hat: 'gorra',
          hp: 75,
          maxHp: 75,
          ally: false,
        });
        targetActors.push(e);
      }
    }

    const beaconColor = parseInt(def.color.replace('#', ''), 16) || 0xf5b841;
    const beacon = this.createMissionBeacon3D(spot.x, spot.z, beaconColor);
    this.activeMission = {
      id: `fr_${def.id}_${Date.now()}`,
      title: def.title,
      desc: def.checkpoints.length > 1 ? `Siguiente: ${first.label}` : def.desc,
      kind: 'freeroam',
      objKind: def.type === 'combat' ? 'clear' : 'go',
      tx: spot.x,
      tz: spot.z,
      reward: def.reward,
      targetActors,
      beacon,
      missionType: def.type,
      checkpoints: def.checkpoints,
      stepIndex: 0,
      checkpointBonus: def.checkpointBonus,
      timer: def.timerSec,
      elapsed: 0,
      beaconColor,
    };
    this.showToast(`¡En marcha! ${def.title}`);
    this.pushHud();
  }

  public cancelActiveMission() {
    if (!this.activeMission) return;
    this.clearActiveMission3D();
    this.showToast('Actividad cancelada');
    this.pushHud();
  }

  public grantFreeRoamReward(amount: number, reason: string) {
    if (amount >= 0) {
      this.money += amount;
      this.showToast(`${reason} (+$${amount})`);
    } else {
      const spend = Math.min(this.money, Math.abs(amount));
      this.money -= spend;
      this.showToast(`${reason} (-$${spend})`);
    }
    this.pushHud();
  }

  private updateActiveMission3D(dt: number) {
    const m = this.activeMission;
    if (!m) return;
    m.elapsed = (m.elapsed ?? 0) + dt;
    if (typeof m.timer === 'number') {
      m.timer -= dt;
      if (m.timer <= 0) {
        this.clearActiveMission3D();
        this.showToast('Se agotó el tiempo de la misión');
        this.pushHud();
        return;
      }
    }
    const halo = m.beacon.children[2];
    if (halo) {
      halo.rotation.y += dt * 2.4;
      halo.position.y = 3.2 + Math.sin(this.elapsed * 3.0) * 0.35;
    }
    const d = Math.hypot(this.px - m.tx, this.pz - m.tz);
    let completed = false;
    if (m.objKind === 'go' || m.objKind === 'inspect') {
      const hitDist = m.missionType === 'race' || m.missionType === 'tour' || m.missionType === 'taxi' || m.missionType === 'delivery' ? 12 : 8.5;
      if (d < hitDist) {
        if (m.checkpoints && m.checkpoints.length > 1) {
          const nextIdx = (m.stepIndex ?? 0) + 1;
          if (nextIdx < m.checkpoints.length) {
            m.stepIndex = nextIdx;
            const cp = m.checkpoints[nextIdx];
            const txRaw = (cp.tx + 0.5) * T * SCALE;
            const tzRaw = (cp.ty + 0.5) * T * SCALE;
            const nextSpot = this.findClearSpotNear(txRaw, tzRaw, 2.2, 2.2, 12) || { x: txRaw, z: tzRaw };
            m.tx = nextSpot.x;
            m.tz = nextSpot.z;
            m.desc = `Siguiente: ${cp.label}`;
            m.beacon.position.set(m.tx, this.getTerrainHeight(m.tx, m.tz), m.tz);
            if (m.checkpointBonus && m.checkpointBonus > 0) {
              this.money += m.checkpointBonus;
            }
            this.showToast(`Punto ${nextIdx}/${m.checkpoints.length}: ${cp.label}`);
            this.pushHud();
            return;
          }
        }
        completed = true;
      }
    } else if (m.objKind === 'clear') {
      const remaining = m.targetActors.filter((a) => !a.dead && !a.cuffed).length;
      if (remaining === 0) completed = true;
    }
    if (!completed) return;

    const chapter = m.chapter;
    const kind = m.kind;
    const reward = m.reward;
    const title = m.title;
    const mType = m.missionType;
    const elapsed = m.elapsed;
    const cpCount = m.checkpoints?.length ?? 1;
    this.clearActiveMission3D();
    if (kind === 'story' && chapter) {
      this.showToast(`Capítulo completado: ${chapter.title}`);
      this.pushHud();
      this.onStoryCompleteCb?.(chapter);
    } else {
      this.money += reward;
      if (kind === 'freeroam' && mType) {
        recordMissionCompletion(mType, reward, elapsed, cpCount);
      }
      this.showToast(`¡Completado! ${title} (+$${reward})`);
      this.pushHud();
    }
  }

  public exitCurrentHouse() {
    const h = this.activeHouse;
    if (!h) return;
    h.shellGroup.visible = true;
    h.interiorGroup.visible = false;
    h.fpsEnclosureGroup.visible = false;
    this.interiorLight.intensity = 0;
    if (this.interiorResident) this.interiorResident.visible = false;
    this.px = h.doorX;
    this.pz = h.doorZ + 2.6;
    this.py = 0;
    this.vy = 0;
    const gy = this.getTerrainHeight(this.px, this.pz);
    this.playerGroup.position.set(this.px, gy, this.pz);
    this.activeHouse = null;
    this.camDist = 14;
    this.camPitch = 0.28;
    this.playDoorSound(false);
    this.showToast(`Saliste de ${h.name}`);
    this.pushHud();
  }

  private enterHouse(h: EnterableHouse3D) {
    if (this.activeVeh) this.toggleVehicle();
    this.activeHouse = h;
    h.shellGroup.visible = false;
    h.interiorGroup.visible = true;
    h.fpsEnclosureGroup.visible = this.cameraPreset === 'first';
    this.px = h.exitX;
    this.pz = h.exitZ - 0.9;
    this.py = 0;
    this.vy = 0;
    this.pYaw = -Math.PI / 2;
    this.camYaw = -Math.PI / 2;
    this.playerGroup.position.set(this.px, h.floorY + 0.22, this.pz);
    this.playerGroup.rotation.y = -this.pYaw;
    // Illuminate both ground floor & upper mezzanine warmly
    this.interiorLight.position.set(h.cx, h.floorY + (h.hasSecondFloor ? 6.2 : 3.8), h.cz + (h.hasSecondFloor ? 0.5 : 0));
    this.interiorLight.color.setHex(
      h.category === 'shop' ? 0xf0f7ff : h.category === 'work' ? 0xffdfb0 : 0xffdf9e
    );
    this.interiorLight.intensity = h.hasSecondFloor ? 34 : 24;
    // Place resident / shopkeeper NPC inside on a guaranteed clear spot
    if (this.interiorResident && h.residentOffset) {
      this.interiorResident.visible = true;
      let rx = h.cx + h.residentOffset.x;
      let rz = h.cz + h.residentOffset.z;
      if (this.isBlockedInsideHouse(h, rx, rz, 0.55, 0)) {
        rx = h.cx + h.bw * 0.16;
        rz = h.cz + h.bd * 0.12;
      }
      this.interiorResident.position.set(rx, h.floorY + 0.22, rz);
      this.interiorResident.rotation.y = h.residentOffset.yaw;
      if (this.interiorResidentShirtMat) {
        this.interiorResidentShirtMat.color.set(h.residentOffset.shirt);
      }
    }
    // Keep natural eye-level in 1st-person; frame both floors cleanly in 3rd-person cutaway!
    if (this.cameraPreset === 'first') {
      this.camDist = 0.2;
      this.camPitch = 0.04;
    } else {
      this.camDist = Math.max(13, Math.min(22, Math.max(h.bw, h.bd) * (h.hasSecondFloor ? 1.32 : 1.15)));
      this.camPitch = h.hasSecondFloor ? 0.56 : 0.78;
    }
    this.playDoorSound(true);
    const rem = h.loot.filter((l) => !l.taken).length;
    this.showToast(
      h.hasSecondFloor
        ? `Entraste a ${h.name} (2 pisos) · ${rem} objeto(s) para robar`
        : `Entraste a ${h.name} · ${rem} objeto(s) para robar`
    );
    this.pushHud();
  }

  private collectHouseLoot(h: EnterableHouse3D, item: HouseLootItem3D) {
    item.taken = true;
    item.mesh.visible = false;
    this.playLootChime();
    h.residentAlert = true;
    if (item.kind === 'med') {
      this.hp = Math.min(this.maxHp, this.hp + 50);
      this.vest = Math.min(100, this.vest + 25);
      this.showToast(`Robaste ${item.label} (+50 HP · +25 Chaleco)`);
    } else if (item.kind === 'ammo') {
      this.ammo = this.maxAmmo;
      this.showToast(`Robaste ${item.label} (Cargador lleno)`);
    } else {
      this.money += item.value;
      this.wanted = Math.min(5, Math.max(1, this.wanted + (item.kind === 'safe' ? 1 : 0)));
      this.showToast(`Robaste ${item.label} (+$${item.value})`);
    }
    if (h.category === 'shop' || h.category === 'gov' || item.kind === 'safe') {
      if (this.wanted === 0) this.wanted = 1;
    }
    this.pushHud();
  }

  private findNearestDoor(maxDist: number): EnterableHouse3D | null {
    let best: EnterableHouse3D | null = null;
    let bestD = maxDist;
    for (const h of this.enterables) {
      const d = Math.hypot(h.doorX - this.px, h.doorZ - this.pz);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  private dispatchAmbulance3D(corpse: Corpse3D) {
    if (corpse.claimed || this.emsUnits.length >= 3) return;
    corpse.claimed = true;
    const ang = Math.random() * Math.PI * 2;
    const sx = corpse.x + Math.cos(ang) * 44;
    const sz = corpse.z + Math.sin(ang) * 44;
    const amb = this.buildVehicleActor(
      {
        id: this.nextActorId++,
        kind: 'amb',
        x: sx / SCALE,
        y: sz / SCALE,
        a: ang + Math.PI,
        c: '#f8fafc',
        len: 30,
        wid: 14,
        label: 'Ambulancia EMS',
        isTraffic: false,
      },
      false
    );
    amb.sirenOn = true;
    amb.lightsOn = true;
    this.scene.add(amb.group);

    // 2 paramedic meshes riding inside until parked on scene
    const meds: THREE.Group[] = [];
    for (let i = 0; i < 2; i++) {
      const p = this.buildCharacterMesh('#f1f5f9', '#1e3a8a', '#d9ab86', '#dc2626', false);
      p.group.visible = false;
      this.scene.add(p.group);
      meds.push(p.group);
    }

    this.emsUnits.push({
      veh: amb,
      target: corpse,
      meds,
      state: 'toScene',
      toastSent: false,
    });
    this.showToast('Central Médica: Ambulancia EMS despachada');
  }

  private updateEmsUnits3D(dt: number) {
    const hospX = 109 * T * SCALE;
    const hospZ = 60 * T * SCALE;
    for (let i = this.emsUnits.length - 1; i >= 0; i--) {
      const u = this.emsUnits[i];
      const v = u.veh;
      if (v.sirenRedMat && v.sirenBlueMat) {
        const flash = Math.floor(this.elapsed * 9) % 2 === 0;
        v.sirenRedMat.emissiveIntensity = flash ? 3.2 : 0.2;
        v.sirenBlueMat.emissiveIntensity = !flash ? 3.2 : 0.2;
      }

      if (u.state === 'toScene') {
        const dx = u.target.x - v.x;
        const dz = u.target.z - v.z;
        const d = Math.hypot(dx, dz);
        if (d < 8.5) {
          v.speed = 0;
          u.state = 'loading';
          u.target.progress = 0.01;
          // Create white medical stretcher next to the body
          const stretcher = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 0.22, 1.15),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
          );
          const gy = this.getTerrainHeight(u.target.x, u.target.z);
          stretcher.position.set(u.target.x, gy + 0.16, u.target.z);
          this.scene.add(stretcher);
          u.target.stretcher = stretcher;
          // Show paramedics attending body
          u.meds.forEach((m, idx) => {
            const mx = u.target.x + (idx === 0 ? -1.4 : 1.4);
            const mz = u.target.z + 1.3;
            m.visible = true;
            m.position.set(mx, this.getTerrainHeight(mx, mz), mz);
            m.rotation.y = Math.PI * 0.5;
          });
          if (!u.toastSent) {
            u.toastSent = true;
            this.showToast(`Paramédicos recogiendo a ${u.target.name}`);
          }
        } else {
          const baseAng = Math.atan2(dz, dx);
          v.yaw = baseAng;
          v.speed = 19;
          const step = v.speed * dt;
          let moved = false;
          for (const off of [0, 0.45, -0.45, 0.95, -0.95, 1.4, -1.4]) {
            const ang = baseAng + off;
            const tx = v.x + Math.cos(ang) * step;
            const tz = v.z + Math.sin(ang) * step;
            if (!this.isVehicleBlocked3D(tx, tz, ang, v.len, v.wid, false)) {
              v.x = tx;
              v.z = tz;
              v.yaw = ang;
              moved = true;
              break;
            }
          }
          if (!moved) {
            v.x += (dx / d) * step * 0.35;
            v.z += (dz / d) * step * 0.35;
          }
        }
      } else if (u.state === 'loading') {
        v.speed = 0;
        u.target.progress += dt / 4.4;
        if (u.target.progress >= 1) {
          // Load corpse onto ambulance & remove from street cleanly
          u.target.group.visible = false;
          if (u.target.stretcher) {
            this.scene.remove(u.target.stretcher);
            u.target.stretcher.geometry.dispose();
            (u.target.stretcher.material as THREE.Material).dispose();
          }
          u.meds.forEach((m) => (m.visible = false));
          const ci = this.corpses.indexOf(u.target);
          if (ci >= 0) this.corpses.splice(ci, 1);
          u.state = 'return';
          this.showToast('EMS: Cuerpo trasladado al Hospital General');
        }
      } else {
        const dx = hospX - v.x;
        const dz = hospZ - v.z;
        const d = Math.hypot(dx, dz);
        if (d < 12) {
          this.scene.remove(v.group);
          u.meds.forEach((m) => this.scene.remove(m));
          this.emsUnits.splice(i, 1);
          continue;
        }
        const baseAng = Math.atan2(dz, dx);
        v.yaw = baseAng;
        v.speed = 21;
        const step = v.speed * dt;
        let moved = false;
        for (const off of [0, 0.45, -0.45, 0.95, -0.95, 1.4, -1.4]) {
          const ang = baseAng + off;
          const tx = v.x + Math.cos(ang) * step;
          const tz = v.z + Math.sin(ang) * step;
          if (!this.isVehicleBlocked3D(tx, tz, ang, v.len, v.wid, false)) {
            v.x = tx;
            v.z = tz;
            v.yaw = ang;
            moved = true;
            break;
          }
        }
        if (!moved) {
          v.x += (dx / d) * step * 0.35;
          v.z += (dz / d) * step * 0.35;
        }
      }

      v.group.position.set(v.x, this.getTerrainHeight(v.x, v.z), v.z);
      v.group.rotation.y = -v.yaw;
      for (const w of v.wheels) w.rotation.z -= (v.speed * dt) / 0.5;
    }
  }

  public arrestNearest() {
    let best: EnemyActor3D | null = null;
    let bestD = 12;
    for (const e of this.enemies) {
      if (e.dead || this.isFriendlySecurityUnit(e)) continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) {
      this.showToast('No hay sospechosos cerca para arrestar');
      return;
    }
    if (!best.cuffed) {
      best.cuffed = true;
      (best.marker.material as THREE.MeshStandardMaterial).color.setHex(0x48c6ff);
      (best.marker.material as THREE.MeshStandardMaterial).emissive.setHex(0x1e6091);
      this.showToast(`Esposado: ${best.name} · Pulsa [E] para remitir`);
    } else {
      best.dead = true;
      best.group.visible = false;
      this.arrests += 1;
      this.money += 350;
      this.showToast(`Detenido remitido: ${best.name} (+$350)`);
    }
    this.pushHud();
  }

  public callBackup(kind: 'pol' | 'mil') {
    if (this.backupCooldown > 0) {
      this.showToast(`Espera ${Math.ceil(this.backupCooldown)}s para más refuerzos`);
      return;
    }
    this.backupCooldown = 14;
    const count = kind === 'pol' ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const ang = this.pYaw + Math.PI + (i - 1) * 0.9;
      const sx = this.px + Math.cos(ang) * 7.5;
      const sz = this.pz + Math.sin(ang) * 7.5;
      this.spawnEnemyActor3D({
        id: this.nextActorId++,
        name: kind === 'pol' ? `Agente ${i + 1}` : `Soldado ${i + 1}`,
        faction: kind,
        x: sx / SCALE,
        y: sz / SCALE,
        shirt: kind === 'pol' ? '#1f4e8c' : '#4a5a3a',
        pants: kind === 'pol' ? '#0f172a' : '#2f3d23',
        hat: kind === 'pol' ? '#172554' : '#364528',
        hp: 100,
        maxHp: 100,
        cuffed: false,
        ally: true,
      });
    }
    this.showToast(
      kind === 'pol'
        ? 'Central: 2 agentes de apoyo en tu posición'
        : 'Base Militar: 3 soldados de refuerzo desplegados'
    );
  }

  public playHorn() {
    if (this.hornCooldown > 0) return;
    this.hornCooldown = 0.45;
    try {
      if (!this.audioCtx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (!this.audioCtx) return;
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const now = this.audioCtx.currentTime;
      const g = this.audioCtx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      g.connect(this.audioCtx.destination);
      for (const f of [392, 493.88]) {
        const osc = this.audioCtx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + 0.32);
      }
    } catch {
      // ignore audio failure
    }
  }

  private ensureAudioCtx(): AudioContext | null {
    try {
      if (!this.audioCtx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (!this.audioCtx) return null;
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private playLootChime() {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      g.connect(ctx.destination);
      const notes = [880, 1174.66, 1567.98];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        osc.connect(g);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.16);
      });
    } catch {
      // ignore
    }
  }

  private playDoorSound(entering: boolean) {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(entering ? 160 : 125, now);
      osc.frequency.exponentialRampToValueAtTime(entering ? 82 : 68, now + 0.18);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {
      // ignore
    }
  }

  private playCrashSound(intensity = 0.7) {
    if (this.crashSoundCd > 0) return;
    this.crashSoundCd = 0.22;
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const vol = Math.min(0.18, 0.06 + intensity * 0.12);
      // Low metallic body thump
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'sawtooth';
      thump.frequency.setValueAtTime(115, now);
      thump.frequency.exponentialRampToValueAtTime(34, now + 0.26);
      tg.gain.setValueAtTime(vol, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      thump.connect(tg);
      tg.connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.28);
      // Crunch noise burst
      const len = Math.floor(ctx.sampleRate * 0.16);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.65, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(900, now);
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
    } catch {
      // ignore
    }
  }

  private playHitThud() {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.23);
    } catch {
      // ignore
    }
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.code === 'KeyF') this.toggleVehicle();
    else if (e.code === 'KeyL') this.toggleLights();
    else if (e.code === 'KeyJ') this.toggleSiren();
    else if (e.code === 'KeyH') this.playHorn();
    else if (e.code === 'KeyE') this.interactOrArrest();
    else if (e.code === 'KeyG') this.shoot();
    else if (e.code === 'KeyR') this.reload();
    else if (e.code === 'KeyZ') this.cycleWeapon(-1);
    else if (e.code === 'KeyX') this.cycleWeapon(1);
    else if (e.code === 'KeyQ') {
      if (this.cameraPreset !== 'free') this.quickHeal();
    } else if (e.code === 'KeyK') this.callBackup('pol');
    else if (e.code === 'KeyB') this.callBackup('mil');
    else if (e.code === 'KeyP') this.onOpenPhoneCb?.();
    else if (e.code === 'KeyM') {
      if (this.onOpenMapCb) this.onOpenMapCb();
      else this.callBackup('mil');
    } else if (e.code === 'KeyC') {
      this.setCameraPreset(this.cameraPreset === 'free' ? 'chase' : 'free');
    } else if (e.code === 'KeyT' && this.activeVeh) {
      this.toggleTransmission();
    } else if (e.code === 'BracketRight' && this.activeVeh) {
      this.shiftGear(1);
    } else if (e.code === 'BracketLeft' && this.activeVeh) {
      this.shiftGear(-1);
    } else if (e.code === 'KeyV') {
      const order: CameraPreset3D[] = ['chase', 'wide', 'aerial', 'first', 'free'];
      const next = order[(order.indexOf(this.cameraPreset) + 1) % order.length];
      this.setCameraPreset(next);
    } else if (e.code.startsWith('Digit')) {
      const digit = Number(e.code.replace('Digit', ''));
      const slotId = digit === 0 ? 10 : digit - 1;
      if (this.ownedWeapons.includes(slotId)) this.equipWeapon(slotId);
    }
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private applyTimePresetImmediate(preset: TimePreset3D) {
    const t = TIME_SETTINGS[preset];
    this.scene.background = new THREE.Color(t.sky);
    this.scene.fog = new THREE.Fog(t.fog, t.fogNear, t.fogFar);
    this.sun.color.setHex(t.sunColor);
    this.sun.intensity = t.sunIntensity;
    this.sun.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);
    this.hemi.color.setHex(t.hemiSky);
    this.hemi.groundColor.setHex(t.hemiGround);
    this.hemi.intensity = t.hemiIntensity;
    this.rim.color.setHex(t.rimColor);
    this.rim.intensity = t.rimIntensity;
    this.lampBulbMat.emissiveIntensity = t.lampGlow;
    this.renderer.toneMappingExposure = t.exposure;
  }

  // Precompute smooth riverbed depth & generous flat masks so water banks never spike and hills NEVER clip roads, HQs, airport or buildings
  private computeTerrainMasks() {
    this.waterDepthGrid.fill(0);
    this.flatMaskGrid.fill(0);
    const markFlatRect = (tx0: number, ty0: number, tx1: number, ty1: number) => {
      const gx0 = Math.max(0, Math.floor(tx0 + DX));
      const gx1 = Math.min(TW - 1, Math.ceil(tx1 + DX));
      const gy0 = Math.max(0, Math.floor(ty0 + DY));
      const gy1 = Math.min(TH - 1, Math.ceil(ty1 + DY));
      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const i = gy * TW + gx;
          if (this.waterDepthGrid[i] < 0.1) this.flatMaskGrid[i] = 1.0;
        }
      }
    };
    for (let gy = 0; gy < TH; gy++) {
      for (let gx = 0; gx < TW; gx++) {
        const tx = gx - DX;
        const ty = gy - DY;
        const t = this.world.tt(tx, ty);
        const idx = gy * TW + gx;
        if (t === 6) {
          this.waterDepthGrid[idx] = 1.0;
          this.flatMaskGrid[idx] = 1.0;
        } else if (t === 1 || t === 3 || t === 4 || t === 5 || (t >= 8 && t <= 17)) {
          this.flatMaskGrid[idx] = 1.0;
        }
      }
    }
    // Explicitly flatten major compounds, yards, access roads, urban core & airport apron
    markFlatRect(CX0 - 6, CY0 - 6, CX0 + PT * 12 + 8, CY0 + PT * 9 + 10); // Full city core
    markFlatRect(56, 112, 91, 158);    // Comandancia Municipal + Carretera 16 buffer
    markFlatRect(85, 114, 142, 162);   // Cuartel Militar + south & east access roads + yard
    markFlatRect(145, 116, 244, 168);  // Aeródromo Sierra Madre + tarmac + taxiway
    markFlatRect(184, 28, 244, 120);   // Zona Industrial

    // 4 relaxation passes: smooth riverbanks & gently feather flat zone rims WITHOUT decaying flat cores
    const tmpW = new Float32Array(TW * TH);
    const tmpF = new Float32Array(TW * TH);
    for (let pass = 0; pass < 4; pass++) {
      for (let gy = 1; gy < TH - 1; gy++) {
        for (let gx = 1; gx < TW - 1; gx++) {
          const i = gy * TW + gx;
          const nw =
            this.waterDepthGrid[i] * 0.4 +
            (this.waterDepthGrid[i - 1] +
              this.waterDepthGrid[i + 1] +
              this.waterDepthGrid[i - TW] +
              this.waterDepthGrid[i + TW]) *
              0.15;
          tmpW[i] = this.world.tt(gx - DX, gy - DY) === 6 ? Math.max(0.92, nw) : nw;

          const nf =
            this.flatMaskGrid[i] * 0.36 +
            (this.flatMaskGrid[i - 1] +
              this.flatMaskGrid[i + 1] +
              this.flatMaskGrid[i - TW] +
              this.flatMaskGrid[i + TW]) *
              0.16;
          tmpF[i] = Math.max(this.flatMaskGrid[i], nf);
        }
      }
      this.waterDepthGrid.set(tmpW);
      this.flatMaskGrid.set(tmpF);
    }
  }

  private sampleGridBilinear(grid: Float32Array, tx: number, ty: number): number {
    const gx = tx + DX - 0.5;
    const gy = ty + DY - 0.5;
    const x0 = Math.max(0, Math.min(TW - 2, Math.floor(gx)));
    const y0 = Math.max(0, Math.min(TH - 2, Math.floor(gy)));
    const fx = Math.max(0, Math.min(1, gx - x0));
    const fy = Math.max(0, Math.min(1, gy - y0));
    const i00 = y0 * TW + x0;
    const a = grid[i00] + (grid[i00 + 1] - grid[i00]) * fx;
    const b = grid[i00 + TW] + (grid[i00 + TW + 1] - grid[i00 + TW]) * fx;
    return a + (b - a) * fy;
  }

  // Smooth bilinear topographic elevation relief for Ciudad Madera valley, carved riverbeds, creeks & Sierra mountains
  private getTerrainHeight(x: number, z: number): number {
    const tx = x / (T * SCALE);
    const ty = z / (T * SCALE);
    const tile = this.world.tt(Math.floor(tx), Math.floor(ty));
    if (tile === 16) return 0.42;

    const wDepth = this.sampleGridBilinear(this.waterDepthGrid, tx, ty);
    const fMask = this.sampleGridBilinear(this.flatMaskGrid, tx, ty);
    // Keep urban core, roads, Police HQ, Military HQ & Aeródromo strictly flat at y = 0
    if (fMask >= 0.92 && tile !== 6 && tile !== 7 && wDepth < 0.03) return 0;

    const reliefWeight = Math.max(tile === 7 ? 0.85 : 0, 1 - fMask);

    const coreX = CX0 + PT * 6;
    const coreY = CY0 + PT * 4.5;
    const nx = (tx - coreX) / (PT * 7.8);
    const ny = (ty - coreY) / (PT * 6.4);
    const radial = Math.max(0, Math.hypot(nx, ny) - 0.92);
    const rolling =
      Math.sin(x * 0.011) * Math.cos(z * 0.013) * 1.15 +
      Math.sin(x * 0.023 + z * 0.019) * 0.52;

    const gauss = (cxT: number, cyT: number, rxT: number, ryT: number, h: number) => {
      const dx = (tx - cxT) / rxT;
      const dy = (ty - cyT) / ryT;
      const d2 = dx * dx + dy * dy;
      return d2 > 4.5 ? 0 : h * Math.exp(-d2 * 1.1);
    };
    // Cerro de la Cruz sculpted peak with level lookout summit pad
    const cerroDist = Math.hypot((tx - 80) / 11, (ty - 15.5) / 7.2);
    const cerroCruz = cerroDist > 2.2 ? 0 : Math.min(18.5, 20.5 * Math.exp(-cerroDist * cerroDist * 1.35));

    // Sculpted Sierra Madre ridges & gently sunken green valleys (Tres Ojitos, Golondrinas, Huápoca basin)
    const valleyDip =
      gauss(52, -44, 22, 16, 4.2) +
      gauss(190, -20, 26, 20, 3.8) +
      gauss(120, 168, 32, 16, 2.5);

    const cerros =
      gauss(CX0 - 24, CY0 - 20, 26, 22, 46) +
      gauss(10, 56, 20, 26, 34) +
      gauss(6, 108, 18, 22, 28) +
      gauss(CX0 + PT * 12 + 24, CY0 - 12, 24, 24, 40) +
      gauss(234, -22, 18, 22, 35) +
      gauss(CX0 + PT * 3, CY0 + PT * 10 + 30, 28, 18, 30) +
      gauss(CX0 + PT * 13 + 18, CY0 + PT * 9 + 20, 28, 24, 52);

    const inTownMask = THREE.MathUtils.smoothstep(Math.hypot(nx, ny), 0.9, 1.44);
    const hillH =
      (Math.max(
        0,
        Math.min(30, radial * radial * 14.5) +
          rolling * Math.min(1, 0.25 + radial * 1.0) +
          cerros * inTownMask -
          valleyDip
      ) +
        cerroCruz) *
      reliefWeight;

    // Carve smooth river, creek & dam bed downward by up to -1.95m
    const carved = hillH - wDepth * 1.95;
    if (tile === 6) return Math.min(-0.95, carved);
    return carved;
  }

  private buildTerrainAndWater(): THREE.Mesh {
    const planeW = WW * SCALE;
    const planeH = WH * SCALE;
    const centerX = (TW / 2 - DX) * T * SCALE;
    const centerZ = (TH / 2 - DY) * T * SCALE;

    // Vast outer ground skirt so the outdoor terrain never floats in void
    const skirtGeo = new THREE.PlaneGeometry(3400, 3400);
    skirtGeo.rotateX(-Math.PI / 2);
    const skirtMat = this.getStdMat(0x3a4d2c, 0.96, 0);
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.set(centerX, -2.15, centerZ);
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    // Subdivided displaced Ciudad Madera terrain mesh with smooth elevation & valley/mountain/shore shading
    const segs = this.isSoftwareGl ? 116 : 168;
    const geo = new THREE.PlaneGeometry(planeW, planeH, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cTemp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + centerX;
      const wz = pos.getZ(i) + centerZ;
      const h = this.getTerrainHeight(wx, wz);
      pos.setY(i, h);
      if (h < -0.55) {
        // Riverbed stone/silt
        cTemp.setRGB(0.52, 0.60, 0.56);
      } else if (h < 0.08) {
        // Damp sandy/pebble shoreline
        cTemp.setRGB(0.86, 0.82, 0.70);
      } else if (h < 7.5) {
        // Lush valley meadow & urban level ground
        cTemp.setRGB(1.0, 1.0, 1.0);
      } else if (h < 18) {
        const t = (h - 7.5) / 10.5;
        cTemp.setRGB(1.0 - t * 0.14, 0.98 - t * 0.12, 0.92 - t * 0.22);
      } else if (h < 28) {
        // Rocky Sierra slopes & Cerro de la Cruz cliffs
        const t = (h - 18) / 10;
        cTemp.setRGB(0.86 - t * 0.14, 0.82 - t * 0.16, 0.72 - t * 0.1);
      } else {
        // High granite mountain crests
        const t = Math.min(1, (h - 28) / 22);
        cTemp.setRGB(0.72 - t * 0.12, 0.69 - t * 0.12, 0.64 - t * 0.08);
      }
      colors[i * 3] = cTemp.r;
      colors[i * 3 + 1] = cTemp.g;
      colors[i * 3 + 2] = cTemp.b;
    }
    pos.needsUpdate = true;
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this.terrainTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.position.set(centerX, 0, centerZ);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Instanced Sierra boulders ONLY on genuine hillsides & riverbanks (never on flat city/HQ ground!)
    const boulderPositions: Array<[number, number, number]> = [];
    for (let i = 0; i < (this.isSoftwareGl ? 75 : 140); i++) {
      const rx = (hash2(i, 3, 19) - 0.5) * planeW * 0.92;
      const rz = (hash2(i, 7, 29) - 0.5) * planeH * 0.92;
      const wx = centerX + rx;
      const wz = centerZ + rz;
      const tx = wx / (T * SCALE);
      const ty = wz / (T * SCALE);
      const fMask = this.sampleGridBilinear(this.flatMaskGrid, tx, ty);
      if (fMask > 0.35) continue;
      const h = this.getTerrainHeight(wx, wz);
      const wDepth = this.sampleGridBilinear(this.waterDepthGrid, tx, ty);
      const tile = this.world.tt(Math.floor(tx), Math.floor(ty));
      const isHill = h > 6.5 && wDepth < 0.04;
      if (isHill && tile !== 3 && tile !== 5 && tile !== 6 && tile !== 15 && tile !== 16 && tile !== 17 && !SOL_TILES.has(tile)) {
        boulderPositions.push([wx, wz, 0.58 + hash2(i, 11, 31) * 1.1]);
      }
    }
    if (boulderPositions.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(1.05, 0);
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.96, metalness: 0.02 });
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, boulderPositions.length);
      rocks.receiveShadow = true;
      rocks.castShadow = !this.isSoftwareGl;
      boulderPositions.forEach(([x, z, s], i) => {
        const gy = this.getTerrainHeight(x, z);
        this.propColliders.push({ x, z, r: 0.92 * s });
        // Embed rock deeper into the slope so it never floats like a ball
        _v3.set(x, gy + 0.16 * s, z);
        _quat.setFromEuler(new THREE.Euler(hash2(x, z, 1) * 0.5, hash2(x, z, 2) * Math.PI, hash2(x, z, 3) * 0.35));
        _scale.set(s * 1.35, s * 0.65, s * 1.05);
        _mat4.compose(_v3, _quat, _scale);
        rocks.setMatrixAt(i, _mat4);
        const shade = hash2(x, z, 9);
        _col.setRGB(0.32 + shade * 0.12, 0.30 + shade * 0.10, 0.26 + shade * 0.08);
        rocks.setColorAt(i, _col);
      });
      rocks.instanceMatrix.needsUpdate = true;
      if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
      rocks.computeBoundingSphere();
      this.scene.add(rocks);
    }

    // Translucent river/lake water sitting cleanly inside carved basins (expanded slightly for seamless shore contact!)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1c6fa3,
      emissive: 0x0b2c42,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.34,
      transparent: true,
      opacity: 0.78,
    });
    const waterCoords: Array<[number, number]> = [];
    for (let ty = -DY; ty < TH - DY; ty++) {
      for (let tx = -DX; tx < TW - DX; tx++) {
        if (this.world.tt(tx, ty) === 6) waterCoords.push([tx, ty]);
      }
    }
    const tileWaterGeo = new THREE.PlaneGeometry(T * SCALE + 1.4, T * SCALE + 1.4);
    tileWaterGeo.rotateX(-Math.PI / 2);
    const waterInst = new THREE.InstancedMesh(tileWaterGeo, waterMat, Math.max(1, waterCoords.length));
    waterCoords.forEach(([tx, ty], i) => {
      _mat4.makeTranslation((tx + 0.5) * T * SCALE, -0.34, (ty + 0.5) * T * SCALE);
      waterInst.setMatrixAt(i, _mat4);
    });
    waterInst.instanceMatrix.needsUpdate = true;
    waterInst.computeBoundingSphere();
    this.scene.add(waterInst);

    // Realistic raised asphalt/concrete bridges (`tile === 16`) with side concrete curbs & steel guardrails!
    const bridgeCoords: Array<[number, number]> = [];
    for (let ty = -DY; ty < TH - DY; ty++) {
      for (let tx = -DX; tx < TW - DX; tx++) {
        if (this.world.tt(tx, ty) === 16) bridgeCoords.push([tx, ty]);
      }
    }
    if (bridgeCoords.length > 0) {
      const bridgeGeo = new THREE.BoxGeometry(T * SCALE + 0.2, 0.55, T * SCALE + 0.2);
      const bridgeMat = this.getStdMat(0x4b5563, 0.88, 0.08);
      const railMat = this.getStdMat(0xcbd5e1, 0.42, 0.55);
      const railGeoEW = new THREE.BoxGeometry(T * SCALE + 0.2, 0.72, 0.26);
      const railGeoNS = new THREE.BoxGeometry(0.26, 0.72, T * SCALE + 0.2);
      const bridgeInst = new THREE.InstancedMesh(bridgeGeo, bridgeMat, bridgeCoords.length);
      bridgeInst.receiveShadow = true;
      bridgeInst.castShadow = !this.isSoftwareGl;

      const railMatrices: THREE.Matrix4[] = [];
      const railMatricesNS: THREE.Matrix4[] = [];
      bridgeCoords.forEach(([tx, ty], i) => {
        const bx = (tx + 0.5) * T * SCALE;
        const bz = (ty + 0.5) * T * SCALE;
        _mat4.makeTranslation(bx, 0.14, bz);
        bridgeInst.setMatrixAt(i, _mat4);
        const half = T * SCALE * 0.5 - 0.15;
        if (this.world.tt(tx, ty - 1) === 6) railMatrices.push(new THREE.Matrix4().makeTranslation(bx, 0.76, bz - half));
        if (this.world.tt(tx, ty + 1) === 6) railMatrices.push(new THREE.Matrix4().makeTranslation(bx, 0.76, bz + half));
        if (this.world.tt(tx - 1, ty) === 6) railMatricesNS.push(new THREE.Matrix4().makeTranslation(bx - half, 0.76, bz));
        if (this.world.tt(tx + 1, ty) === 6) railMatricesNS.push(new THREE.Matrix4().makeTranslation(bx + half, 0.76, bz));
      });
      bridgeInst.instanceMatrix.needsUpdate = true;
      bridgeInst.computeBoundingSphere();
      this.scene.add(bridgeInst);
      if (railMatrices.length > 0) {
        const inst = new THREE.InstancedMesh(railGeoEW, railMat, railMatrices.length);
        railMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        this.scene.add(inst);
      }
      if (railMatricesNS.length > 0) {
        const inst = new THREE.InstancedMesh(railGeoNS, railMat, railMatricesNS.length);
        railMatricesNS.forEach((m, i) => inst.setMatrixAt(i, m));
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        this.scene.add(inst);
      }
    }

    return waterInst;
  }

  private buildSierraHorizon() {
    const centerX = (TW / 2 - DX) * T * SCALE;
    const centerZ = (TH / 2 - DY) * T * SCALE;
    const peakGeo = new THREE.ConeGeometry(1, 1, 7);
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x5d6754,
      roughness: 0.94,
      flatShading: true,
    });
    const count = 44;
    const inst = new THREE.InstancedMesh(peakGeo, peakMat, count);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + hash2(i, 3) * 0.12;
      const dist = 690 + hash2(i, 7) * 260;
      const px = centerX + Math.cos(ang) * dist;
      const pz = centerZ + Math.sin(ang) * dist;
      const h = 75 + hash2(i, 11) * 140;
      const r = 110 + hash2(i, 17) * 120;
      _v3.set(px, h * 0.45, pz);
      _quat.setFromAxisAngle(_up, hash2(i, 19) * Math.PI);
      _scale.set(r, h, r * (0.75 + hash2(i, 23) * 0.5));
      _mat4.compose(_v3, _quat, _scale);
      inst.setMatrixAt(i, _mat4);
      const west = Math.cos(ang) < 0;
      _col.setHex(west ? 0x45583c : 0x6b6b59).offsetHSL(0, 0, (hash2(i, 29) - 0.5) * 0.08);
      inst.setColorAt(i, _col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    this.scene.add(inst);
  }

  private buildBuildingsAndLandmarks() {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const roofTrimGeo = new THREE.BoxGeometry(1, 1, 1);
    const acMat = new THREE.MeshStandardMaterial({ color: 0xbac4cc, roughness: 0.55, metalness: 0.35 });
    const tinacoMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.42, metalness: 0.15 });
    const solarMat = new THREE.MeshStandardMaterial({ color: 0x1d3f6b, roughness: 0.2, metalness: 0.72 });
    const wallColonialMat = new THREE.MeshStandardMaterial({
      map: this.facadeTex,
      emissive: new THREE.Color(0xffdfa0),
      emissiveMap: this.facadeEmissiveTex,
      emissiveIntensity: 0,
      roughness: 0.84,
      metalness: 0.04,
    });
    const wallCommMat = new THREE.MeshStandardMaterial({
      map: this.facadeCommTex,
      emissive: new THREE.Color(0xffe6ba),
      emissiveMap: this.facadeCommEmissiveTex,
      emissiveIntensity: 0,
      roughness: 0.58,
      metalness: 0.22,
    });
    const wallIndMat = new THREE.MeshStandardMaterial({
      map: this.facadeIndTex,
      emissive: new THREE.Color(0xffc970),
      emissiveMap: this.facadeIndEmissiveTex,
      emissiveIntensity: 0,
      roughness: 0.76,
      metalness: 0.18,
    });
    this.wallColonialMat = wallColonialMat;
    this.wallCommMat = wallCommMat;
    this.wallIndMat = wallIndMat;
    const wallHospMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.5,
      metalness: 0.06,
    });
    const tinacoGeo = new THREE.CylinderGeometry(0.65, 0.72, 1.35, 10);

    const tinacoMatrices: THREE.Matrix4[] = [];
    const acMatrices: THREE.Matrix4[] = [];
    const solarMatrices: THREE.Matrix4[] = [];

    for (const b of this.world.buildings) {
      const shop = this.world.shops.find((s) => s.id === b.id);
      const bw = b.w * T * SCALE;
      const bd = b.h * T * SCALE;
      const cx = (b.x + b.w / 2) * T * SCALE;
      const cz = (b.y + b.h / 2) * T * SCALE;

      // Varied authentic town building heights
      let bh = 5.6 + hash2(b.x, b.y, 7) * 3.0;
      if (shop?.k === 'casino' || shop?.k === 'disco' || shop?.k === 'hotel') bh = 12.2;
      else if (shop?.k === 'hosp') bh = 13.0;
      else if (shop?.k === 'super' || shop?.k === 'tienda') bh = 8.6;
      else if (shop?.k === 'igl') bh = 10.5;
      else if (b.milName === 'Torre Control') bh = 20.0;
      else if (b.milName === 'Hangar') bh = 10.0;
      else if (b.mil || b.pol) bh = 8.0;

      const group = new THREE.Group();
      const cy = this.getTerrainHeight(cx, cz);
      group.position.set(cx, cy, cz);
      this.boxColliders.push({
        minX: cx - bw / 2 - 0.12,
        maxX: cx + bw / 2 + 0.12,
        minZ: cz - bd / 2 - 0.12,
        maxZ: cz + bd / 2 + 0.12,
      });

      // Wrap exterior solid shell so we can seamlessly hide it and look INSIDE when entered!
      const shellGroup = new THREE.Group();
      group.add(shellGroup);

      // 1. Primary facade walls picked by architecture class
      const isCommercial =
        shop?.k === 'super' ||
        shop?.k === 'tienda' ||
        shop?.k === 'hotel' ||
        shop?.k === 'casino' ||
        shop?.k === 'disco' ||
        shop?.k === 'banco';
      const isIndustrial = Boolean(b.mil) || b.milName === 'Hangar' || shop?.k === 'taller' || shop?.k === 'armeria';
      const wallMat = shop?.k === 'hosp' ? wallHospMat : isCommercial ? wallCommMat : isIndustrial ? wallIndMat : wallColonialMat;
      const wall = new THREE.Mesh(unitBox, wallMat);
      wall.scale.set(bw, bh, bd);
      wall.position.y = bh / 2;
      wall.castShadow = !this.isSoftwareGl;
      wall.receiveShadow = true;
      shellGroup.add(wall);

      // Real deep stone foundation plinth kept STRICTLY below interior floor (top = -0.05)
      const plinth = new THREE.Mesh(unitBox, this.getStdMat(0x4b4a46, 0.92, 0));
      plinth.scale.set(bw + 0.4, 5.2, bd + 0.4);
      plinth.position.y = -2.65;
      group.add(plinth);

      // Real 3D Front Doorway attached to shellGroup so nothing floats when inside!
      const doorFrame = new THREE.Mesh(unitBox, this.getStdMat(0x3b2f26, 0.78, 0.05));
      doorFrame.scale.set(2.15, 2.85, 0.24);
      doorFrame.position.set(0, 1.45, bd / 2 + 0.1);
      const doorLeaf = new THREE.Mesh(
        unitBox,
        this.getStdMat(isCommercial ? 0x1e3a5f : isIndustrial ? 0x475569 : 0x7c4a2d, 0.55, 0.1)
      );
      doorLeaf.scale.set(1.78, 2.6, 0.18);
      doorLeaf.position.set(0, 1.38, bd / 2 + 0.18);
      const doorKnob = new THREE.Mesh(unitBox, this.getStdMat(0xf5c542, 0.25, 0.85));
      doorKnob.scale.set(0.18, 0.18, 0.18);
      doorKnob.position.set(0.62, 1.32, bd / 2 + 0.31);
      const porchStep = new THREE.Mesh(unitBox, this.getStdMat(0x9ca3af, 0.9, 0));
      porchStep.scale.set(2.9, 0.26, 1.35);
      porchStep.position.set(0, 0.13, bd / 2 + 0.62);
      shellGroup.add(doorFrame, doorLeaf, doorKnob);
      group.add(porchStep);

      // Real 3D Framed Exterior Windows flanking the front door
      const winFrameMat = this.getStdMat(0xe5e0d4, 0.75, 0.05);
      const winGlassMat = this.getStdMat(0x264866, 0.18, 0.65);
      if (bw >= 7) {
        for (const side of [-1, 1]) {
          const wx = side * (bw * 0.3);
          const wf = new THREE.Mesh(unitBox, winFrameMat);
          wf.scale.set(1.85, 1.55, 0.18);
          wf.position.set(wx, 2.2, bd / 2 + 0.08);
          const wg = new THREE.Mesh(unitBox, winGlassMat);
          wg.scale.set(1.52, 1.24, 0.14);
          wg.position.set(wx, 2.2, bd / 2 + 0.15);
          shellGroup.add(wf, wg);
        }
      }

      // 2. Parapet roof slab + raised perimeter lip
      const roofColor = shop?.k === 'hosp' ? 0xe2e8f0 : b.pol ? 0x1f4e8c : b.mil ? 0x4b593c : b.c;
      const roof = new THREE.Mesh(roofTrimGeo, this.getStdMat(roofColor, 0.7, 0.1));
      roof.scale.set(bw + 0.55, 0.85, bd + 0.55);
      roof.position.y = bh + 0.4;
      roof.castShadow = !this.isSoftwareGl;
      roof.receiveShadow = true;
      shellGroup.add(roof);

      // Inner recessed roof deck
      const deck = new THREE.Mesh(unitBox, this.getStdMat(0x52575e, 0.9, 0));
      deck.scale.set(Math.max(0.5, bw - 0.9), 0.2, Math.max(0.5, bd - 0.9));
      deck.position.y = bh + 0.86;
      shellGroup.add(deck);

      // Create seamless furnished enterable interior using shared 2D/3D layout!
      if (this.enterables.length < 95 && bw >= 6.2 && bd >= 6.2 && shop?.k !== 'igl') {
        const shared = buildBuildingInterior(b, shop);
        if (shared) {
          const interior = this.buildHouseInterior(bw, bd, shared, cx, cz, cy);
          interior.group.visible = false;
          group.add(interior.group);
          const resShirts = ['#e07a5f', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0f766e'];
          this.enterables.push({
            id: b.id,
            name: shared.name,
            category: shared.category,
            cx,
            cz,
            bw,
            bd,
            floorY: cy,
            doorX: cx,
            doorZ: cz + bd / 2 + 1.6,
            exitX: cx,
            exitZ: cz + bd / 2 - 1.15,
            hasSecondFloor: interior.hasSecondFloor,
            upperH: interior.upperH,
            stairMinX: interior.stairMinX,
            stairMaxX: interior.stairMaxX,
            stairZTop: interior.stairZTop,
            stairZBot: interior.stairZBot,
            shellGroup,
            interiorGroup: interior.group,
            fpsEnclosureGroup: interior.fpsEnclosureGroup,
            loot: interior.loot,
            colliders: interior.colliders,
            residentOffset: {
              x: shared.category === 'shop' ? 0.5 : bw * 0.22,
              z: shared.category === 'shop' ? bd * 0.08 : bd * 0.06,
              yaw: 0,
              shirt:
                shared.category === 'gov'
                  ? b.pol
                    ? '#1f4e8c'
                    : '#4a5a3a'
                  : resShirts[Math.abs(b.id) % resShirts.length],
            },
            residentAlert: false,
          });
        }
      }

      // 3. Storefront awning / signage for shops (inside shellGroup so they hide cleanly indoors!)
      if (shop) {
        const awningMat =
          shop.k === 'casino'
            ? this.neonMatPink
            : shop.k === 'disco'
            ? this.neonMatCyan
            : this.getStdMat(shop.col || '#d49a3a', 0.48, 0.15);
        const awning = new THREE.Mesh(unitBox, awningMat);
        awning.scale.set(bw * 0.82, 0.48, 1.55);
        awning.position.set(0, 3.4, bd / 2 + 0.72);
        shellGroup.add(awning);

        if (shop.k === 'casino' || shop.k === 'disco') {
          const band = new THREE.Mesh(unitBox, shop.k === 'casino' ? this.neonMatPink : this.neonMatCyan);
          band.scale.set(bw + 0.7, 0.42, bd + 0.7);
          band.position.y = bh + 0.95;
          shellGroup.add(band);
        }
      }

      // 4. Real Hospital General red cross rooftop emblem & canopy
      if (shop?.k === 'hosp') {
        const crossRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
        const ch = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.42, 0.35, 2.2), crossRed);
        ch.position.y = bh + 1.05;
        const cv = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, bd * 0.42), crossRed);
        cv.position.y = bh + 1.05;
        const signCrossH = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.75, 0.3), crossRed);
        signCrossH.position.set(0, bh - 2.2, bd / 2 + 0.25);
        const signCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.8, 0.3), crossRed);
        signCrossV.position.set(0, bh - 2.2, bd / 2 + 0.25);
        shellGroup.add(ch, cv, signCrossH, signCrossV);
      }

      // 5. Real Catedral San Pedro (stone nave, central dome, twin bell towers, golden cross)
      if (shop?.k === 'igl') {
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dac2, roughness: 0.74 });
        const domeMat = new THREE.MeshStandardMaterial({ color: 0x9b643b, roughness: 0.55, metalness: 0.12 });
        const crossMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.92, roughness: 0.18 });
        // Central dome
        const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(bw, bd) * 0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
        dome.position.set(0, bh + 0.9, -bd * 0.08);
        dome.castShadow = !this.isSoftwareGl;
        group.add(dome);
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 2.2, 8), stoneMat);
        lantern.position.set(0, bh + Math.min(bw, bd) * 0.28 + 1.4, -bd * 0.08);
        group.add(lantern);
        // Twin bell towers
        const towerGeo = new THREE.BoxGeometry(3.4, 11.5, 3.4);
        for (const side of [-1, 1]) {
          const tw = new THREE.Mesh(towerGeo, stoneMat);
          tw.position.set(side * (bw * 0.34), bh + 5.75, bd * 0.28);
          tw.castShadow = !this.isSoftwareGl;
          group.add(tw);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.0, 8), domeMat);
          cap.position.set(side * (bw * 0.34), bh + 13.5, bd * 0.28);
          group.add(cap);
          const tCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.9, 0.28), crossMat);
          tCrossV.position.set(side * (bw * 0.34), bh + 16.2, bd * 0.28);
          const tCrossH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.28), crossMat);
          tCrossH.position.set(side * (bw * 0.34), bh + 16.5, bd * 0.28);
          group.add(tCrossV, tCrossH);
        }
        // Central gold facade cross
        const cv = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45), crossMat);
        cv.position.set(0, bh + 4.4, bd * 0.28);
        const ch = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 0.45), crossMat);
        ch.position.set(0, bh + 5.1, bd * 0.28);
        group.add(cv, ch);
      }

      // 6. Police HQ gold trim band (inside shellGroup so it hides indoors!)
      if (b.pol) {
        const trim = new THREE.Mesh(
          unitBox,
          new THREE.MeshStandardMaterial({ color: 0xf5b841, roughness: 0.35, metalness: 0.3 })
        );
        trim.scale.set(bw + 0.65, 0.35, bd + 0.65);
        trim.position.y = bh - 0.1;
        shellGroup.add(trim);
      }

      this.scene.add(group);

      // Rooftop Tinaco, AC & Solar panels
      if (shop?.k !== 'igl' && shop?.k !== 'hosp') {
        if (hash2(b.x, b.y, 17) > 0.28) {
          tinacoMatrices.push(new THREE.Matrix4().makeTranslation(cx + bw * 0.22, cy + bh + 1.55, cz - bd * 0.2));
        }
        if (b.w >= 5) {
          acMatrices.push(
            new THREE.Matrix4().compose(
              new THREE.Vector3(cx - bw * 0.22, cy + bh + 1.3, cz + bd * 0.15),
              new THREE.Quaternion(),
              new THREE.Vector3(2.2, 0.95, 1.8)
            )
          );
        }
        if (hash2(b.x, b.y, 41) > 0.62 && b.w >= 4 && b.h >= 4) {
          solarMatrices.push(
            new THREE.Matrix4().compose(
              new THREE.Vector3(cx, cy + bh + 1.15, cz),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0, 0)),
              new THREE.Vector3(Math.min(4.2, bw * 0.45), 0.14, Math.min(2.6, bd * 0.35))
            )
          );
        }
      }
    }

    if (tinacoMatrices.length > 0) {
      const tinInst = new THREE.InstancedMesh(tinacoGeo, tinacoMat, tinacoMatrices.length);
      tinacoMatrices.forEach((m, i) => tinInst.setMatrixAt(i, m));
      tinInst.instanceMatrix.needsUpdate = true;
      tinInst.computeBoundingSphere();
      this.scene.add(tinInst);
    }
    if (acMatrices.length > 0) {
      const acInst = new THREE.InstancedMesh(unitBox, acMat, acMatrices.length);
      acMatrices.forEach((m, i) => acInst.setMatrixAt(i, m));
      acInst.instanceMatrix.needsUpdate = true;
      acInst.computeBoundingSphere();
      this.scene.add(acInst);
    }
    if (solarMatrices.length > 0) {
      const solInst = new THREE.InstancedMesh(unitBox, solarMat, solarMatrices.length);
      solarMatrices.forEach((m, i) => solInst.setMatrixAt(i, m));
      solInst.instanceMatrix.needsUpdate = true;
      solInst.computeBoundingSphere();
      this.scene.add(solInst);
    }

    // Real octagonal stone & copper kiosk at Plaza E. Zapata (no overlaid pineapple!)
    this.buildPlazaKiosk((CX0 + PT * 4 + 6) * T * SCALE, (CY0 + PT * 4 + 6) * T * SCALE);

    // Police HQ enclosed perimeter walls (matching worldGen.ts x=64..85, y=121..151, open north gate at x=74..79)
    const wallH = 3.1;
    const polWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
    const polCapMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
    const polBaseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const addWall = (x1: number, z1: number, x2: number, z2: number) => {
      const wx1 = x1 * T * SCALE;
      const wz1 = z1 * T * SCALE;
      const wx2 = x2 * T * SCALE;
      const wz2 = z2 * T * SCALE;
      const len = Math.hypot(wx2 - wx1, wz2 - wz1);
      const midX = (wx1 + wx2) / 2;
      const midZ = (wz1 + wz2) / 2;
      const baseY = this.getTerrainHeight(midX, midZ);
      const rotY = -Math.atan2(wz2 - wz1, wx2 - wx1);

      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.7, len), wallH, 0.78), polWallMat);
      m.position.set(midX, baseY + wallH / 2, midZ);
      m.rotation.y = rotY;
      m.castShadow = !this.isSoftwareGl;
      m.receiveShadow = true;

      const cap = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.85, len + 0.12), 0.34, 0.98), polCapMat);
      cap.position.set(midX, baseY + wallH + 0.16, midZ);
      cap.rotation.y = rotY;

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.85, len + 0.1), 0.75, 1.0), polBaseMat);
      plinth.position.set(midX, baseY + 0.32, midZ);
      plinth.rotation.y = rotY;

      this.scene.add(m, cap, plinth);
      this.boxColliders.push({
        minX: Math.min(wx1, wx2) - 0.5,
        maxX: Math.max(wx1, wx2) + 0.5,
        minZ: Math.min(wz1, wz2) - 0.5,
        maxZ: Math.max(wz1, wz2) + 0.5,
      });
    };
    addWall(64.5, 121.5, 73.4, 121.5);
    addWall(80.2, 121.5, 85.5, 121.5);
    addWall(64.5, 151.5, 85.5, 151.5);
    addWall(64.5, 121.5, 64.5, 151.5);
    addWall(85.5, 121.5, 85.5, 151.5);

    // Police HQ corner concrete pillars with glowing blue beacon lamps
    const polBeaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const [cx, cz] of [[64.5, 121.5], [85.5, 121.5], [64.5, 151.5], [85.5, 151.5]]) {
      const px = cx * T * SCALE;
      const pz = cz * T * SCALE;
      const py = this.getTerrainHeight(px, pz);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.1, 1.35), polCapMat);
      pillar.position.set(px, py + 2.05, pz);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.6), polBeaconMat);
      lamp.position.set(px, py + 4.28, pz);
      this.scene.add(pillar, lamp);
    }

    // Gas Station Canopies + Fuel Pump Islands (now strictly off-road!)
    for (const g of this.world.gasStations) {
      const grp = new THREE.Group();
      const gx = g.x * SCALE;
      const gz = g.y * SCALE;
      grp.position.set(gx, this.getTerrainHeight(gx, gz), gz);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(11, 0.65, 6.2),
        new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.45, metalness: 0.2 })
      );
      canopy.position.y = 4.6;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(11.3, 0.28, 6.5),
        new THREE.MeshStandardMaterial({ color: 0xf5b841, emissive: 0x5c3e08, roughness: 0.35 })
      );
      trim.position.y = 4.25;
      grp.add(canopy, trim);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.5, metalness: 0.4 });
      for (const [px, pz] of [[-4.4, -2.2], [4.4, -2.2], [-4.4, 2.2], [4.4, 2.2]]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.6, 8), pillarMat);
        p.position.set(px, 2.3, pz);
        grp.add(p);
        this.propColliders.push({ x: gx + px, z: gz + pz, r: 0.45 });
      }
      // Two detailed fuel pump islands + solid colliders
      const pumpMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 });
      const pumpTopMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.35 });
      for (const ix of [-2.4, 2.4]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.8), pumpMat);
        base.position.set(ix, 0.75, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.38, 0.86), pumpTopMat);
        cap.position.set(ix, 1.65, 0);
        grp.add(base, cap);
        this.propColliders.push({ x: gx + ix, z: gz, r: 0.9 });
      }
      this.scene.add(grp);
    }

    // Delimited Police HQ (Comandancia Municipal) patrol gate arch, guard booth & barrier at x=73.4..80.2, y=121.4
    const polGate = new THREE.Group();
    const gateZ = 121.4 * T * SCALE;
    const pillarGeo = new THREE.BoxGeometry(1.15, 5.6, 1.15);
    const blueWallMat = new THREE.MeshStandardMaterial({ color: 0x1f4e8c, roughness: 0.52 });
    const polGateBaseY = this.getTerrainHeight(76.8 * T * SCALE, gateZ);
    const leftP = new THREE.Mesh(pillarGeo, blueWallMat);
    leftP.position.set(73.4 * T * SCALE, polGateBaseY + 2.8, gateZ);
    const rightP = new THREE.Mesh(pillarGeo, blueWallMat);
    rightP.position.set(80.2 * T * SCALE, polGateBaseY + 2.8, gateZ);
    this.propColliders.push(
      { x: 73.4 * T * SCALE, z: gateZ, r: 0.72 },
      { x: 80.2 * T * SCALE, z: gateZ, r: 0.72 }
    );
    const archSpan = (80.2 - 73.4) * T * SCALE + 1.2;
    const archBeam = new THREE.Mesh(
      new THREE.BoxGeometry(archSpan, 1.25, 1.25),
      new THREE.MeshStandardMaterial({ color: 0x0f2744, roughness: 0.4 })
    );
    archBeam.position.set(76.8 * T * SCALE, polGateBaseY + 5.75, gateZ);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(archSpan, 0.3, 1.32),
      new THREE.MeshStandardMaterial({ color: 0xf5b841, emissive: 0x5c3e08, roughness: 0.3 })
    );
    stripe.position.set(76.8 * T * SCALE, polGateBaseY + 5.12, gateZ);
    const topLightL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.5), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    topLightL.position.set(74.8 * T * SCALE, polGateBaseY + 6.5, gateZ);
    const topLightR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.5), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    topLightR.position.set(78.8 * T * SCALE, polGateBaseY + 6.5, gateZ);
    // Police guard booth (caseta) flanking left inside gate
    const boothX = 71.9 * T * SCALE;
    const boothZ = 122.4 * T * SCALE;
    const boothBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 2.6), this.getStdMat(0xe2e8f0, 0.65));
    boothBody.position.set(boothX, polGateBaseY + 1.4, boothZ);
    const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.95, 2.72), this.getStdMat(0x0ea5e9, 0.25, 0.4));
    boothGlass.position.set(boothX, polGateBaseY + 1.9, boothZ);
    const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 3.2), blueWallMat);
    boothRoof.position.set(boothX, polGateBaseY + 2.96, boothZ);
    this.boxColliders.push({
      minX: boothX - 1.45,
      maxX: boothX + 1.45,
      minZ: boothZ - 1.45,
      maxZ: boothZ + 1.45,
    });
    // Animated Police patrol barrier arm hinged at left pillar
    const polBarPivot = new THREE.Group();
    polBarPivot.position.set(73.8 * T * SCALE, polGateBaseY + 1.35, gateZ);
    const polArmLen = (80.0 - 73.8) * T * SCALE - 0.6;
    const polArm = new THREE.Mesh(new THREE.BoxGeometry(polArmLen, 0.22, 0.22), this.getStdMat(0xf8fafc, 0.45));
    polArm.position.set(polArmLen * 0.5, 0, 0);
    const polArmTip = new THREE.Mesh(new THREE.BoxGeometry(polArmLen * 0.35, 0.24, 0.24), this.getStdMat(0xef4444, 0.45));
    polArmTip.position.set(polArmLen * 0.72, 0, 0);
    polBarPivot.add(polArm, polArmTip);
    this.polGateBar = polBarPivot;
    polGate.add(leftP, rightP, archBeam, stripe, topLightL, topLightR, boothBody, boothGlass, boothRoof, polBarPivot);
    this.scene.add(polGate);

    // Parked Cessna-style plane at Aeródromo Sierra Madre
    this.buildParkedPlane(186 * T * SCALE, 136 * T * SCALE);
    this.propColliders.push({ x: 186 * T * SCALE, z: 136 * T * SCALE, r: 4.8 });

    // Concrete Gravity Dam + Spillway Waterfalls + Control House at Presa Peñitas (driveable roadway stays clear!)
    const concreteMat = this.getStdMat(0x8d959e, 0.88, 0.06);
    const darkConcreteMat = this.getStdMat(0x5b6470, 0.9, 0.08);
    const steelGateMat = this.getStdMat(0x334155, 0.45, 0.65);
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.76,
      roughness: 0.25,
    });
    const waterfallMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.74,
      roughness: 0.18,
      side: THREE.DoubleSide,
    });

    const damCenterZ = 135 * T * SCALE;
    const damLen = 35 * T * SCALE;
    // Submerged & sloped concrete retaining wall just east of the driveable deck
    const damWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.35, damLen), concreteMat);
    damWall.position.set(40.55 * T * SCALE, -0.78, damCenterZ);
    damWall.receiveShadow = true;
    this.scene.add(damWall);
    const damApron = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, damLen), darkConcreteMat);
    damApron.position.set(41.8 * T * SCALE, -1.65, damCenterZ);
    damApron.receiveShadow = true;
    this.scene.add(damApron);

    // 3 Active Spillway Chutes (y = 126, 134, 142) with sluice piers, gates, animated cascading waterfalls & whitewater
    for (const cy of [126, 134, 142]) {
      const cz = (cy + 0.5) * T * SCALE;
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.6, 0.85), concreteMat);
        pier.position.set(40.55 * T * SCALE, 0.1, cz + side * 4.4);
        this.scene.add(pier);
        this.boxColliders.push({
          minX: 40.55 * T * SCALE - 1.25,
          maxX: 40.55 * T * SCALE + 1.25,
          minZ: cz + side * 4.4 - 0.45,
          maxZ: cz + side * 4.4 + 0.45,
        });
      }
      const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 8.2), steelGateMat);
      gateFrame.position.set(40.85 * T * SCALE, -0.15, cz);
      this.scene.add(gateFrame);

      const chute = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.38, 8.0), darkConcreteMat);
      chute.position.set(41.85 * T * SCALE, -0.95, cz);
      chute.rotation.z = -0.34;
      this.scene.add(chute);

      const wf = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.0), waterfallMat);
      wf.position.set(42.05 * T * SCALE, -0.78, cz);
      wf.rotation.order = 'YXZ';
      wf.rotation.y = Math.PI / 2;
      wf.rotation.x = -1.16;
      this.scene.add(wf);
      this.waterfallSheets.push(wf);

      const foam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 8.6), foamMat);
      foam.position.set(43.2 * T * SCALE, -0.32, cz);
      this.scene.add(foam);
    }

    // Control House ("Caseta Presa Peñitas") west of north spillway entrance (leaves Carretera 16 entry wide open!)
    const casetaX = 37.8 * T * SCALE;
    const casetaZ = 120.2 * T * SCALE;
    const caseta = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 4.2), concreteMat);
    caseta.position.set(casetaX, 1.4, casetaZ);
    const casetaRoof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, 4.6), darkConcreteMat);
    casetaRoof.position.set(casetaX, 2.95, casetaZ);
    const beaconLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.5 })
    );
    beaconLight.position.set(casetaX, 3.35, casetaZ);
    this.scene.add(caseta, casetaRoof, beaconLight);
    this.boxColliders.push({
      minX: casetaX - 2.1,
      maxX: casetaX + 2.1,
      minZ: casetaZ - 2.1,
      maxZ: casetaZ + 2.1,
    });

    // Presón de Golondrinas Concrete Weir Dam & Outflow Waterfall (x = 212..222, z = -35.5)
    const golWeirX = 217 * T * SCALE;
    const golWeirZ = -34.5 * T * SCALE;
    const golWall = new THREE.Mesh(new THREE.BoxGeometry(40, 2.1, 1.8), concreteMat);
    golWall.position.set(golWeirX, -0.82, golWeirZ);
    this.scene.add(golWall);
    const golWf = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), waterfallMat);
    golWf.position.set(golWeirX, -0.74, golWeirZ + 1.35);
    golWf.rotation.x = -0.35;
    this.scene.add(golWf);
    this.waterfallSheets.push(golWf);
    const golFoam = new THREE.Mesh(new THREE.BoxGeometry(15, 0.2, 4.2), foamMat);
    golFoam.position.set(golWeirX, -0.32, golWeirZ + 2.6);
    this.scene.add(golFoam);

    // Cerro de la Cruz Mirador & Monumental Cross (tx = 80, ty = 15.5)
    const cruzX = 80 * T * SCALE;
    const cruzZ = 15.5 * T * SCALE;
    const cruzY = this.getTerrainHeight(cruzX, cruzZ);
    const stonePlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.6, 1.2, 12), this.getStdMat(0x8c857b, 0.92));
    stonePlinth.position.set(cruzX, cruzY + 0.35, cruzZ);
    stonePlinth.receiveShadow = true;
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 2.2), concreteMat);
    pedestal.position.set(cruzX, cruzY + 1.4, cruzZ);
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfde68a,
      emissiveIntensity: 0.22,
      roughness: 0.35,
    });
    const crossPost = new THREE.Mesh(new THREE.BoxGeometry(0.65, 9.2, 0.65), crossMat);
    crossPost.position.set(cruzX, cruzY + 6.4, cruzZ);
    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.65, 0.65), crossMat);
    crossArm.position.set(cruzX, cruzY + 8.6, cruzZ);
    this.scene.add(stonePlinth, pedestal, crossPost, crossArm);
    this.propColliders.push({ x: cruzX, z: cruzZ, r: 1.35 });
  }

  private buildHouseInterior(
    bw: number,
    bd: number,
    shared: BuildingInterior,
    cx: number,
    cz: number,
    floorY: number
  ): {
    group: THREE.Group;
    fpsEnclosureGroup: THREE.Group;
    loot: HouseLootItem3D[];
    colliders: InteriorCollider3D[];
    hasSecondFloor: boolean;
    upperH: number;
    stairMinX: number;
    stairMaxX: number;
    stairZTop: number;
    stairZBot: number;
  } {
    const group = new THREE.Group();
    const fpsEnclosureGroup = new THREE.Group();
    fpsEnclosureGroup.visible = false;
    group.add(fpsEnclosureGroup);
    const hasSecondFloor = bw >= 7.0 && bd >= 7.0;
    const upperH = 3.25;
    // Extra airy headroom so 1st-person ceiling feels spacious on BOTH floors!
    const wallH = hasSecondFloor ? upperH + 3.65 : 3.85;
    const t = 0.26;
    const iw = bw - 0.48;
    const id = bd - 0.48;
    const unitBox = this.sharedUnitBox;

    // Staircase & mezzanine geometry (back-half balcony so BOTH floors are visible cleanly!)
    const stairW = Math.min(1.55, Math.max(1.2, iw * 0.19));
    const stairMinX = -iw / 2 + 0.18;
    const stairMaxX = stairMinX + stairW;
    const stairZTop = -id * 0.04;
    const stairZBot = Math.min(id * 0.36, id / 2 - 1.2);
    const mezD = stairZTop - -id / 2;
    const mezZ = -id / 2 + mezD * 0.5;

    // 1. Procedural ground floor matching category (hardwood, checkerboard tile, concrete, marble)
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.interiorFloorTexs[shared.category],
      roughness: shared.category === 'gov' ? 0.28 : shared.category === 'shop' ? 0.36 : 0.72,
      metalness: shared.category === 'gov' ? 0.12 : 0.04,
    });
    const floor = new THREE.Mesh(unitBox, floorMat);
    floor.scale.set(iw, 0.22, id);
    floor.position.y = 0.11;
    floor.receiveShadow = true;
    group.add(floor);

    // Threshold exit doormat right at the doorway
    const matTrim = new THREE.Mesh(unitBox, this.getStdMat(0x2a5a44, 0.9, 0));
    matTrim.scale.set(2.0, 0.04, 1.05);
    matTrim.position.set(0, 0.23, id / 2 - 0.72);
    const matGlow = new THREE.Mesh(
      unitBox,
      new THREE.MeshStandardMaterial({
        color: 0x38d36e,
        emissive: 0x1e8f48,
        emissiveIntensity: 0.65,
        roughness: 0.6,
      })
    );
    matGlow.scale.set(1.72, 0.048, 0.18);
    matGlow.position.set(0, 0.24, id / 2 - 0.28);
    group.add(matTrim, matGlow);

    // 2. Cutaway interior walls (double-height when 2 floors!) + baseboards + upper trim
    const innerWallMat = this.getStdMat(shared.wallColor, 0.85, 0.03);
    const baseTrimMat = this.getStdMat(
      shared.category === 'home' ? 0x4b3220 : shared.category === 'work' ? 0x333a42 : 0x5c6670,
      0.7,
      0.08
    );
    const backWall = new THREE.Mesh(unitBox, innerWallMat);
    backWall.scale.set(iw, wallH, t);
    backWall.position.set(0, wallH / 2, -id / 2);
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(unitBox, innerWallMat);
    leftWall.scale.set(t, wallH, id);
    leftWall.position.set(-iw / 2, wallH / 2, 0);
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(unitBox, innerWallMat);
    rightWall.scale.set(t, wallH, id);
    rightWall.position.set(iw / 2, wallH / 2, 0);
    rightWall.receiveShadow = true;
    const sideLen = Math.max(0.4, (iw - 2.4) / 2);
    const fl = new THREE.Mesh(unitBox, innerWallMat);
    fl.scale.set(sideLen, 1.45, t);
    fl.position.set(-iw / 2 + sideLen / 2, 0.725, id / 2);
    const fr = new THREE.Mesh(unitBox, innerWallMat);
    fr.scale.set(sideLen, 1.45, t);
    fr.position.set(iw / 2 - sideLen / 2, 0.725, id / 2);
    group.add(backWall, leftWall, rightWall, fl, fr);

    // Ground baseboards along back, left, right walls
    const bbBack = new THREE.Mesh(unitBox, baseTrimMat);
    bbBack.scale.set(iw, 0.2, 0.08);
    bbBack.position.set(0, 0.3, -id / 2 + 0.14);
    const bbLeft = new THREE.Mesh(unitBox, baseTrimMat);
    bbLeft.scale.set(0.08, 0.2, id);
    bbLeft.position.set(-iw / 2 + 0.14, 0.3, 0);
    const bbRight = new THREE.Mesh(unitBox, baseTrimMat);
    bbRight.scale.set(0.08, 0.2, id);
    bbRight.position.set(iw / 2 - 0.14, 0.3, 0);
    const crBack = new THREE.Mesh(unitBox, baseTrimMat);
    crBack.scale.set(iw + 0.08, 0.16, 0.36);
    crBack.position.set(0, wallH, -id / 2);
    group.add(bbBack, bbLeft, bbRight, crBack);

    // Framed wall art on ground floor back wall
    const artFrame = new THREE.Mesh(unitBox, this.getStdMat(0x2d241d, 0.55, 0.2));
    artFrame.scale.set(Math.min(2.1, iw * 0.28), 1.1, 0.09);
    artFrame.position.set(iw * 0.14, 1.95, -id / 2 + 0.16);
    const artCanvas = new THREE.Mesh(
      unitBox,
      this.getStdMat(
        shared.category === 'home' ? 0xc86d46 : shared.category === 'shop' ? 0x2563eb : shared.category === 'gov' ? 0x1e3a5f : 0xd97706,
        0.65,
        0.05
      )
    );
    artCanvas.scale.set(Math.min(1.86, iw * 0.24), 0.88, 0.06);
    artCanvas.position.set(iw * 0.14, 1.95, -id / 2 + 0.19);
    group.add(artFrame, artCanvas);

    // Frosted glowing interior window on right wall (ground floor)
    const winFrameMat = this.getStdMat(0xe5e0d4, 0.65, 0.05);
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0xdff2ff,
      emissive: 0x6ea8d6,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.2,
    });
    const winFrame = new THREE.Mesh(unitBox, winFrameMat);
    winFrame.scale.set(0.12, 1.35, Math.min(2.1, id * 0.26));
    winFrame.position.set(iw / 2 - 0.14, 1.9, id * 0.12);
    const winGlass = new THREE.Mesh(unitBox, winGlassMat);
    winGlass.scale.set(0.1, 1.12, Math.min(1.82, id * 0.22));
    winGlass.position.set(iw / 2 - 0.17, 1.9, id * 0.12);
    group.add(winFrame, winGlass);

    // Overhead hanging lamp fixture centered over room
    const lampY = hasSecondFloor ? wallH - 0.12 : wallH;
    const lampCord = new THREE.Mesh(unitBox, this.getStdMat(0x22252a, 0.8, 0.2));
    lampCord.scale.set(0.05, 0.7, 0.05);
    lampCord.position.set(0.4, lampY + 0.25, hasSecondFloor ? 0.3 : 0);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.58, 0.24, 10),
      this.getStdMat(0x2c323b, 0.45, 0.6)
    );
    lampShade.position.set(0.4, lampY - 0.08, hasSecondFloor ? 0.3 : 0);
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfff5d6,
        emissive: 0xffcf70,
        emissiveIntensity: 1.45,
        roughness: 0.2,
      })
    );
    lampBulb.position.set(0.4, lampY - 0.22, hasSecondFloor ? 0.3 : 0);
    group.add(lampCord, lampShade, lampBulb);

    // 3. Multi-part composite furniture helpers
    const colliders: InteriorCollider3D[] = [];
    const darkWoodMat = this.getStdMat(0x4b3220, 0.68, 0.08);
    const warmWoodMat = this.getStdMat(0x8c5d37, 0.62, 0.06);
    const whiteMat = this.getStdMat(0xf1f5f9, 0.72, 0.04);
    const metalMat = this.getStdMat(0x475569, 0.32, 0.78);
    const chromeMat = this.getStdMat(0xb8c2cc, 0.2, 0.88);
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.3,
    });
    const brassMat = this.getStdMat(0xf5c542, 0.22, 0.88);
    const glassRailMat = new THREE.MeshStandardMaterial({
      color: 0xcbe9ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      metalness: 0.15,
    });

    const addPart = (
      parent: THREE.Object3D,
      mat: THREE.Material,
      sx: number,
      sy: number,
      sz: number,
      px: number,
      py: number,
      pz: number,
      cast = false
    ) => {
      const m = new THREE.Mesh(unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(px, py, pz);
      if (cast && !this.isSoftwareGl) m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // Place ground-floor furniture from shared layout, ensuring the stair climb zone stays 100% clear!
    for (const f of shared.furniture) {
      let fx = f.ox * SCALE;
      const fz = f.oy * SCALE;
      const fw = Math.max(0.35, f.w * SCALE);
      const fd = Math.max(0.35, f.h * SCALE);

      if (hasSecondFloor && f.solid && fz + fd * 0.5 > stairZTop - 0.5 && fz - fd * 0.5 < stairZBot + 0.6) {
        if (fx - fw * 0.5 < stairMaxX + 0.55) {
          // Gently slide furniture to the right of the staircase so entrance is never blocked
          const shiftedX = stairMaxX + 0.65 + fw * 0.5;
          if (shiftedX + fw * 0.5 < iw / 2 - 0.35) {
            fx = shiftedX;
          } else {
            continue;
          }
        }
      }

      const fGrp = new THREE.Group();
      fGrp.position.set(fx, 0.22, fz);
      const colMat = this.getStdMat(f.color, 0.72, 0.06);

      if (f.kind === 'rug') {
        addPart(fGrp, this.getStdMat(0xd9c2a3, 0.92, 0), fw, 0.035, fd, 0, 0.02, 0);
        addPart(fGrp, colMat, fw * 0.86, 0.045, fd * 0.82, 0, 0.026, 0);
      } else if (f.kind === 'bed') {
        addPart(fGrp, darkWoodMat, fw + 0.12, 0.28, fd + 0.12, 0, 0.18, 0, true);
        addPart(fGrp, darkWoodMat, fw + 0.14, 0.98, 0.14, 0, 0.56, -fd * 0.48, true);
        addPart(fGrp, whiteMat, fw * 0.94, 0.28, fd * 0.92, 0, 0.42, 0.02, true);
        addPart(fGrp, colMat, fw * 0.96, 0.22, fd * 0.58, 0, 0.49, fd * 0.18, true);
        for (const s of [-1, 1]) {
          addPart(fGrp, whiteMat, fw * 0.36, 0.16, fd * 0.22, s * fw * 0.23, 0.6, -fd * 0.28);
        }
      } else if (f.kind === 'blanket') {
        addPart(fGrp, colMat, fw, 0.12, fd, 0, 0.56, 0);
      } else if (f.kind === 'sofa') {
        addPart(fGrp, darkWoodMat, fw, 0.18, fd, 0, 0.12, 0);
        addPart(fGrp, colMat, fw, 0.34, fd * 0.88, 0, 0.34, fd * 0.05, true);
        addPart(fGrp, colMat, fw, 0.62, fd * 0.26, 0, 0.68, -fd * 0.36, true);
        for (const s of [-1, 1]) {
          addPart(fGrp, colMat, 0.2, 0.5, fd * 0.9, s * (fw * 0.5 - 0.1), 0.5, 0.02, true);
        }
        const cw = (fw - 0.48) / 3;
        for (let i = -1; i <= 1; i++) {
          addPart(fGrp, this.getStdMat(f.color, 0.86, 0.02), cw * 0.94, 0.14, fd * 0.58, i * cw, 0.54, fd * 0.1);
        }
      } else if (f.kind === 'tvStand') {
        addPart(fGrp, darkWoodMat, fw, 0.62, fd, 0, 0.34, 0, true);
        addPart(fGrp, this.getStdMat(0x2a1f16, 0.55, 0.12), fw + 0.08, 0.08, fd + 0.08, 0, 0.68, 0);
        for (const s of [-1, 1]) {
          addPart(fGrp, chromeMat, 0.24, 0.05, 0.06, s * fw * 0.24, 0.38, fd * 0.52);
        }
      } else if (f.kind === 'tv') {
        addPart(fGrp, metalMat, fw * 0.38, 0.08, fd * 0.9, 0, 0.75, 0);
        addPart(fGrp, metalMat, 0.12, 0.28, 0.08, 0, 0.88, -0.02);
        addPart(fGrp, this.getStdMat(0x11161d, 0.3, 0.6), Math.max(1.15, fw * 1.1), 0.72, 0.1, 0, 1.32, 0, true);
        addPart(fGrp, screenMat, Math.max(1.02, fw * 1.0), 0.6, 0.05, 0, 1.32, 0.045);
      } else if (f.kind === 'table' || f.kind === 'desk') {
        const th = f.kind === 'desk' ? 0.82 : 0.76;
        addPart(fGrp, colMat, fw, 0.1, fd, 0, th, 0, true);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            addPart(fGrp, darkWoodMat, 0.1, th, 0.1, sx * (fw * 0.43), th * 0.5, sz * (fd * 0.42));
          }
        }
        if (f.kind === 'desk') {
          addPart(fGrp, metalMat, 0.55, 0.36, 0.06, 0, th + 0.32, -fd * 0.22);
          addPart(fGrp, screenMat, 0.48, 0.29, 0.03, 0, th + 0.32, -fd * 0.185);
          addPart(fGrp, metalMat, 0.42, 0.04, 0.16, 0, th + 0.07, fd * 0.12);
        }
      } else if (f.kind === 'chair') {
        addPart(fGrp, colMat, fw * 0.9, 0.1, fd * 0.9, 0, 0.46, 0, true);
        addPart(fGrp, colMat, fw * 0.9, 0.48, 0.09, 0, 0.72, -fd * 0.4);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            addPart(fGrp, darkWoodMat, 0.07, 0.46, 0.07, sx * (fw * 0.38), 0.23, sz * (fd * 0.38));
          }
        }
      } else if (f.kind === 'counter') {
        addPart(fGrp, colMat, fw, 0.98, fd, 0, 0.49, 0, true);
        addPart(fGrp, whiteMat, fw + 0.1, 0.1, fd + 0.12, 0, 1.02, 0);
        addPart(fGrp, this.getStdMat(0x28323e, 0.4, 0.5), fw * 0.9, 0.14, 0.08, 0, 0.12, fd * 0.5);
      } else if (f.kind === 'register') {
        addPart(fGrp, metalMat, Math.max(0.45, fw), 0.28, Math.max(0.42, fd), 0, 1.2, 0, true);
        addPart(fGrp, screenMat, Math.max(0.32, fw * 0.72), 0.22, 0.06, 0, 1.44, -fd * 0.22);
      } else if (f.kind === 'shelf' || f.kind === 'stock') {
        addPart(fGrp, metalMat, fw, 1.9, fd * 0.85, 0, 0.95, 0, true);
        const goodsColors = [0xdc2626, 0x2563eb, 0xf59e0b, 0x16a34a, 0xe2e8f0];
        for (let tier = 0; tier < 3; tier++) {
          const ty = 0.48 + tier * 0.54;
          addPart(fGrp, this.getStdMat(0x64748b, 0.4, 0.7), fw + 0.04, 0.06, fd + 0.06, 0, ty - 0.16, 0);
          for (let g = 0; g < 3; g++) {
            const gx = (g - 1) * (fw * 0.28);
            const gMat = this.getStdMat(goodsColors[(tier * 2 + g) % goodsColors.length], 0.55, 0.08);
            addPart(fGrp, gMat, Math.max(0.18, fw * 0.22), 0.26, fd * 0.78, gx, ty + 0.02, 0.05);
          }
        }
      } else if (f.kind === 'safe') {
        addPart(fGrp, metalMat, fw, 1.25, fd, 0, 0.62, 0, true);
        addPart(fGrp, this.getStdMat(0x1f2937, 0.3, 0.85), fw * 0.84, 1.05, 0.08, 0, 0.62, fd * 0.5);
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), brassMat);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(0.08, 0.68, fd * 0.56);
        fGrp.add(dial);
        addPart(fGrp, chromeMat, 0.06, 0.28, 0.08, -fw * 0.26, 0.65, fd * 0.56);
      } else if (f.kind === 'plant') {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(Math.max(0.24, fw * 0.4), Math.max(0.18, fw * 0.3), 0.48, 9),
          this.getStdMat(0xa85532, 0.82, 0)
        );
        pot.position.y = 0.24;
        const foliage = new THREE.Mesh(
          new THREE.DodecahedronGeometry(Math.max(0.32, fw * 0.52), 0),
          this.getStdMat(0x2f7d45, 0.8, 0)
        );
        foliage.position.y = 0.78;
        const foliageTop = new THREE.Mesh(
          new THREE.DodecahedronGeometry(Math.max(0.22, fw * 0.34), 0),
          this.getStdMat(0x3f9d57, 0.76, 0)
        );
        foliageTop.position.set(0.12, 1.08, -0.05);
        fGrp.add(pot, foliage, foliageTop);
      } else if (f.kind === 'crate') {
        addPart(fGrp, colMat, fw, Math.max(0.75, f.heightM), fd, 0, Math.max(0.38, f.heightM * 0.5), 0, true);
        addPart(fGrp, darkWoodMat, fw + 0.05, 0.1, fd + 0.05, 0, Math.max(0.7, f.heightM - 0.06), 0);
        addPart(fGrp, darkWoodMat, fw + 0.05, 0.1, fd + 0.05, 0, 0.08, 0);
      } else if (f.kind === 'bench') {
        addPart(fGrp, colMat, fw, 0.12, fd, 0, 0.52, 0, true);
        addPart(fGrp, metalMat, 0.1, 0.52, fd * 0.86, -fw * 0.42, 0.26, 0);
        addPart(fGrp, metalMat, 0.1, 0.52, fd * 0.86, fw * 0.42, 0.26, 0);
      } else {
        addPart(fGrp, colMat, fw, f.heightM, fd, 0, f.baseY, 0, true);
      }

      group.add(fGrp);

      if (f.solid) {
        colliders.push({
          cx: cx + fx,
          cz: cz + fz,
          hw: fw * 0.5,
          hd: fd * 0.5,
          floor: 0,
        });
      }
    }

    // 4. REAL WALKABLE SECOND FLOOR MEZZANINE + WOODEN STAIRCASE + BALCONY + FURNISHINGS!
    const loot: HouseLootItem3D[] = [];
    const buildLootMesh = (
      kind: HouseLootItem3D['kind'],
      lx: number,
      lz: number,
      baseFloorY: number,
      hoverH: number,
      floorIdx: 0 | 1
    ) => {
      const itemGroup = new THREE.Group();
      const ringColor =
        kind === 'money' || kind === 'safe'
          ? 0x38d36e
          : kind === 'jewelry'
          ? 0xf5c542
          : kind === 'laptop'
          ? 0x48c6ff
          : kind === 'med'
          ? 0xff595e
          : 0xf97316;
      if (kind === 'money') {
        const billMat = new THREE.MeshStandardMaterial({ color: 0x2ea043, emissive: 0x175a26, emissiveIntensity: 0.45, roughness: 0.55 });
        addPart(itemGroup, billMat, 0.58, 0.16, 0.34, 0, 0, 0);
        addPart(itemGroup, billMat, 0.54, 0.14, 0.32, 0.04, 0.14, -0.02);
        addPart(itemGroup, brassMat, 0.12, 0.29, 0.36, 0.02, 0.07, 0);
      } else if (kind === 'jewelry') {
        addPart(itemGroup, this.getStdMat(0x581c2c, 0.78, 0.05), 0.44, 0.18, 0.38, 0, -0.04, 0);
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.2, 0),
          new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xf5b841, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.9 })
        );
        gem.position.y = 0.22;
        itemGroup.add(gem);
      } else if (kind === 'laptop') {
        addPart(itemGroup, metalMat, 0.56, 0.05, 0.38, 0, 0, 0);
        const lid = new THREE.Mesh(unitBox, metalMat);
        lid.scale.set(0.56, 0.38, 0.04);
        lid.position.set(0, 0.18, -0.17);
        lid.rotation.x = -0.22;
        const scr = new THREE.Mesh(unitBox, screenMat);
        scr.scale.set(0.48, 0.3, 0.03);
        scr.position.set(0, 0.18, -0.155);
        scr.rotation.x = -0.22;
        itemGroup.add(lid, scr);
      } else if (kind === 'safe') {
        addPart(itemGroup, metalMat, 0.52, 0.44, 0.42, 0, 0, 0);
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10),
          new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0x8f6b12, emissiveIntensity: 0.65, metalness: 0.9, roughness: 0.2 })
        );
        dial.rotation.x = Math.PI / 2;
        dial.position.set(0, 0.02, 0.24);
        itemGroup.add(dial);
      } else if (kind === 'med') {
        addPart(itemGroup, whiteMat, 0.5, 0.34, 0.24, 0, 0, 0);
        const redM = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.5, roughness: 0.4 });
        addPart(itemGroup, redM, 0.24, 0.08, 0.27, 0, 0, 0);
        addPart(itemGroup, redM, 0.08, 0.22, 0.27, 0, 0, 0);
      } else {
        addPart(itemGroup, this.getStdMat(0x4b593c, 0.65, 0.25), 0.58, 0.32, 0.32, 0, 0, 0);
        addPart(itemGroup, brassMat, 0.52, 0.06, 0.34, 0, 0.12, 0);
      }
      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.52, 20),
        new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.set(lx, baseFloorY + 0.05, lz);
      group.add(floorRing);

      itemGroup.position.set(lx, baseFloorY + hoverH, lz);
      group.add(itemGroup);
      return {
        x: cx + lx,
        z: cz + lz,
        y: floorY + baseFloorY + hoverH,
        floor: floorIdx,
        mesh: itemGroup,
      };
    };

    if (hasSecondFloor) {
      const upY = 0.22 + upperH;
      // Mezzanine floor slab with wood trim fascia
      const mezSlab = new THREE.Mesh(unitBox, floorMat);
      mezSlab.scale.set(iw, 0.24, mezD);
      mezSlab.position.set(0, upY - 0.12, mezZ);
      mezSlab.receiveShadow = true;
      mezSlab.castShadow = !this.isSoftwareGl;
      group.add(mezSlab);
      addPart(group, darkWoodMat, iw, 0.28, 0.14, 0, upY - 0.12, stairZTop);

      // Upper baseboards
      addPart(group, baseTrimMat, iw, 0.18, 0.08, 0, upY + 0.09, -id / 2 + 0.14);
      addPart(group, baseTrimMat, 0.08, 0.18, mezD, -iw / 2 + 0.14, upY + 0.09, mezZ);
      addPart(group, baseTrimMat, 0.08, 0.18, mezD, iw / 2 - 0.14, upY + 0.09, mezZ);

      // Wooden support column under front-right corner of mezzanine
      addPart(group, darkWoodMat, 0.26, upperH, 0.26, iw / 2 - 0.26, 0.22 + upperH * 0.5, stairZTop + 0.1, true);
      if (iw > 10) {
        addPart(group, darkWoodMat, 0.22, upperH, 0.22, stairMaxX + 0.14, 0.22 + upperH * 0.5, stairZTop + 0.1, true);
      }

      // Balcony glass & wood guardrail across front of 2nd floor (leaving stair top open!)
      const railLen = Math.max(0.6, iw / 2 - stairMaxX - 0.12);
      const railCx = stairMaxX + railLen * 0.5;
      addPart(group, darkWoodMat, railLen, 0.1, 0.14, railCx, upY + 0.96, stairZTop - 0.06);
      addPart(group, glassRailMat, railLen - 0.1, 0.78, 0.06, railCx, upY + 0.52, stairZTop - 0.06);
      for (let p = 0; p <= 2; p++) {
        const px = stairMaxX + (railLen * p) / 2;
        addPart(group, darkWoodMat, 0.12, 1.0, 0.14, px, upY + 0.5, stairZTop - 0.06);
      }
      // Solid floor-1 collider along balcony guardrail so player never falls off!
      colliders.push({
        cx: cx + railCx,
        cz: cz + stairZTop - 0.06,
        hw: railLen * 0.5,
        hd: 0.24,
        floor: 1,
      });

      // 10 real wooden staircase steps + diagonal stringer + handrail along left wall
      const steps = 10;
      const run = stairZBot - stairZTop;
      const stepD = run / steps;
      const stepH = upperH / steps;
      const stairMidX = (stairMinX + stairMaxX) * 0.5;
      for (let i = 0; i < steps; i++) {
        const sy = 0.22 + stepH * (i + 0.5);
        const sz = stairZBot - stepD * (i + 0.5);
        addPart(group, warmWoodMat, stairW, stepH * 0.96, stepD + 0.06, stairMidX, sy, sz, true);
        addPart(group, darkWoodMat, stairW + 0.04, 0.05, stepD + 0.08, stairMidX, sy + stepH * 0.48, sz);
      }
      // Angled inner wooden handrail & balusters
      const railAng = Math.atan2(upperH, run);
      const railDiag = Math.hypot(run, upperH);
      const handRail = new THREE.Mesh(unitBox, darkWoodMat);
      handRail.scale.set(0.09, 0.09, railDiag + 0.2);
      handRail.position.set(stairMaxX - 0.05, 0.22 + upperH * 0.5 + 0.88, (stairZBot + stairZTop) * 0.5);
      handRail.rotation.x = railAng;
      group.add(handRail);
      // Small directional glowing arrow strip on bottom step so player spots stairs instantly!
      const stepGlow = new THREE.Mesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0xc28a12, emissiveIntensity: 0.75, roughness: 0.4 })
      );
      stepGlow.scale.set(stairW * 0.75, 0.04, 0.14);
      stepGlow.position.set(stairMidX, 0.26, stairZBot + 0.12);
      group.add(stepGlow);

      // Upstairs window on right wall + framed painting on upper back wall
      const uWinF = new THREE.Mesh(unitBox, winFrameMat);
      uWinF.scale.set(0.12, 1.3, Math.min(1.9, mezD * 0.55));
      uWinF.position.set(iw / 2 - 0.14, upY + 1.65, mezZ);
      const uWinG = new THREE.Mesh(unitBox, winGlassMat);
      uWinG.scale.set(0.1, 1.08, Math.min(1.62, mezD * 0.48));
      uWinG.position.set(iw / 2 - 0.17, upY + 1.65, mezZ);
      group.add(uWinF, uWinG);

      const uArtF = new THREE.Mesh(unitBox, darkWoodMat);
      uArtF.scale.set(Math.min(2.2, iw * 0.26), 1.05, 0.09);
      uArtF.position.set(iw * 0.08, upY + 1.85, -id / 2 + 0.16);
      const uArtC = new THREE.Mesh(
        unitBox,
        this.getStdMat(shared.category === 'home' ? 0x3b82f6 : 0xf59e0b, 0.6, 0.06)
      );
      uArtC.scale.set(Math.min(1.96, iw * 0.22), 0.84, 0.06);
      uArtC.position.set(iw * 0.08, upY + 1.85, -id / 2 + 0.19);
      group.add(uArtF, uArtC);

      // Rich Upstairs Furnishings by category
      const upRightX = iw * 0.22;
      const upBackZ = -id / 2 + Math.max(1.2, mezD * 0.42);
      const upGrp = new THREE.Group();
      upGrp.position.set(0, upY, 0);
      group.add(upGrp);

      if (shared.category === 'home') {
        // Master Bedroom Loft: rug + king bed + nightstand with glowing lamp + wardrobe
        addPart(upGrp, this.getStdMat(0x7c2d3a, 0.9, 0), Math.min(3.4, iw * 0.44), 0.04, Math.min(2.2, mezD * 0.62), upRightX - 0.3, 0.02, upBackZ + 0.2);
        const bw2 = Math.min(2.1, iw * 0.28);
        const bd2 = Math.min(2.1, mezD * 0.56);
        addPart(upGrp, darkWoodMat, bw2 + 0.12, 0.28, bd2 + 0.12, upRightX, 0.16, upBackZ, true);
        addPart(upGrp, darkWoodMat, bw2 + 0.14, 0.95, 0.14, upRightX, 0.56, upBackZ - bd2 * 0.48, true);
        addPart(upGrp, whiteMat, bw2 * 0.94, 0.26, bd2 * 0.92, upRightX, 0.4, upBackZ, true);
        addPart(upGrp, this.getStdMat(0x2563eb, 0.82, 0), bw2 * 0.96, 0.2, bd2 * 0.58, upRightX, 0.48, upBackZ + bd2 * 0.16);
        addPart(upGrp, whiteMat, bw2 * 0.36, 0.14, 0.4, upRightX - bw2 * 0.22, 0.58, upBackZ - bd2 * 0.28);
        addPart(upGrp, whiteMat, bw2 * 0.36, 0.14, 0.4, upRightX + bw2 * 0.22, 0.58, upBackZ - bd2 * 0.28);
        colliders.push({ cx: cx + upRightX, cz: cz + upBackZ, hw: bw2 * 0.52, hd: bd2 * 0.52, floor: 1 });

        // Glowing bedside lamp + nightstand
        const nsX = Math.max(stairMaxX + 0.65, upRightX - bw2 * 0.72);
        addPart(upGrp, darkWoodMat, 0.58, 0.56, 0.52, nsX, 0.28, upBackZ - bd2 * 0.22);
        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.22, 0.24, 10),
          new THREE.MeshStandardMaterial({ color: 0xfff3cc, emissive: 0xffc662, emissiveIntensity: 1.35, roughness: 0.3 })
        );
        shade.position.set(nsX, 0.76, upBackZ - bd2 * 0.22);
        upGrp.add(shade);

        // Bonus upstairs loot (jewelry / cash)
        const upLootX = stairMaxX + 1.05;
        const upLootZ = -id / 2 + 1.15;
        const upKind = Math.abs(Math.round(cx)) % 2 === 0 ? 'jewelry' : 'money';
        const placed = buildLootMesh(upKind, upLootX, upLootZ, upY, 0.85, 1);
        loot.push({
          id: `up_${cx.toFixed(0)}`,
          label: upKind === 'jewelry' ? 'Alhajas (Piso 2)' : 'Caja chica (Piso 2)',
          kind: upKind,
          value: upKind === 'jewelry' ? 680 : 520,
          taken: false,
          ...placed,
        });
      } else if (shared.category === 'shop' || shared.category === 'gov') {
        // Manager Office Mezzanine: desk + monitor + safe + bonus laptop/safe loot
        const dkW = Math.min(2.3, iw * 0.3);
        addPart(upGrp, darkWoodMat, dkW, 0.1, 1.05, upRightX, 0.82, upBackZ, true);
        addPart(upGrp, darkWoodMat, 0.1, 0.82, 0.9, upRightX - dkW * 0.44, 0.41, upBackZ);
        addPart(upGrp, darkWoodMat, 0.1, 0.82, 0.9, upRightX + dkW * 0.44, 0.41, upBackZ);
        addPart(upGrp, metalMat, 0.68, 0.4, 0.06, upRightX, 1.18, upBackZ - 0.22);
        addPart(upGrp, screenMat, 0.6, 0.32, 0.03, upRightX, 1.18, upBackZ - 0.18);
        colliders.push({ cx: cx + upRightX, cz: cz + upBackZ, hw: dkW * 0.5, hd: 0.54, floor: 1 });

        const safeX = stairMaxX + 0.95;
        const safeZ = -id / 2 + 0.95;
        const placed = buildLootMesh(shared.category === 'gov' ? 'safe' : 'laptop', safeX, safeZ, upY, 0.6, 1);
        loot.push({
          id: `up_${cx.toFixed(0)}`,
          label: shared.category === 'gov' ? 'Caja fuerte (Piso 2)' : 'Laptop Oficina (Piso 2)',
          kind: shared.category === 'gov' ? 'safe' : 'laptop',
          value: shared.category === 'gov' ? 1250 : 750,
          taken: false,
          ...placed,
        });
      } else {
        // Workshop Loft: crates + break bench + bonus ammo/medkit
        addPart(upGrp, warmWoodMat, 1.25, 0.95, 1.05, upRightX, 0.48, upBackZ, true);
        addPart(upGrp, darkWoodMat, 1.15, 0.72, 0.95, upRightX + 0.9, 0.36, upBackZ + 0.1, true);
        colliders.push({ cx: cx + upRightX + 0.3, cz: cz + upBackZ, hw: 1.2, hd: 0.6, floor: 1 });

        const placed = buildLootMesh('ammo', stairMaxX + 1.05, -id / 2 + 1.05, upY, 0.55, 1);
        loot.push({
          id: `up_${cx.toFixed(0)}`,
          label: 'Munición (Piso 2)',
          kind: 'ammo',
          value: 0,
          taken: false,
          ...placed,
        });
      }
    }

    // 5. Ground-floor collectible loot synced with shared layout
    for (const sp of shared.loot) {
      let lx = sp.ox * SCALE;
      const lz = sp.oy * SCALE;
      if (hasSecondFloor && lx < stairMaxX + 0.55 && lz > stairZTop - 0.3 && lz < stairZBot + 0.4) {
        lx = Math.min(iw / 2 - 1.1, stairMaxX + 0.9);
      }
      const placed = buildLootMesh(sp.kind, lx, lz, 0.22, Math.max(0.42, sp.heightM - 0.22), 0);
      loot.push({
        id: sp.id,
        label: sp.label,
        kind: sp.kind,
        value: sp.value,
        taken: false,
        ...placed,
      });
    }

    // 6. Full 1st-person enclosure (ceiling, ceiling beams, recessed lights, full front wall, closed door & front windows)
    // Shown ONLY in 1st-person so houses feel 100% enclosed and real; hidden in 3rd-person cutaway!
    const ceilMat = this.getStdMat(shared.category === 'work' ? 0x6b7280 : 0xf4f0e8, 0.9, 0.02);
    const ceiling = new THREE.Mesh(unitBox, ceilMat);
    ceiling.scale.set(iw + 0.32, 0.24, id + 0.32);
    ceiling.position.set(0, wallH + 0.1, 0);
    ceiling.receiveShadow = true;
    fpsEnclosureGroup.add(ceiling);

    // Decorative wood/steel beams across the ceiling for architectural depth
    const beamMat = this.getStdMat(shared.category === 'work' ? 0x374151 : 0x5c3e26, 0.72, 0.12);
    for (const bz of [-id * 0.28, 0, id * 0.28]) {
      addPart(fpsEnclosureGroup, beamMat, iw, 0.2, 0.28, 0, wallH - 0.08, bz);
    }

    // Crown molding along side & front walls at ceiling line
    addPart(fpsEnclosureGroup, baseTrimMat, 0.12, 0.16, id, -iw / 2 + 0.14, wallH - 0.08, 0);
    addPart(fpsEnclosureGroup, baseTrimMat, 0.12, 0.16, id, iw / 2 - 0.14, wallH - 0.08, 0);
    addPart(fpsEnclosureGroup, baseTrimMat, iw, 0.16, 0.16, 0, wallH - 0.08, id / 2 - 0.08);

    // Recessed warm LED ceiling light panels illuminating both front & rear zones
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: shared.category === 'shop' ? 0xdbeafe : 0xffd580,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });
    for (const lz of [-id * 0.26, id * 0.24]) {
      addPart(fpsEnclosureGroup, metalMat, Math.min(1.6, iw * 0.22), 0.06, 0.65, -iw * 0.22, wallH - 0.04, lz);
      addPart(fpsEnclosureGroup, ledMat, Math.min(1.38, iw * 0.19), 0.07, 0.48, -iw * 0.22, wallH - 0.05, lz);
      addPart(fpsEnclosureGroup, metalMat, Math.min(1.6, iw * 0.22), 0.06, 0.65, iw * 0.22, wallH - 0.04, lz);
      addPart(fpsEnclosureGroup, ledMat, Math.min(1.38, iw * 0.19), 0.07, 0.48, iw * 0.22, wallH - 0.05, lz);
    }

    // Complete front wall panels above cutaway height (1.45 -> wallH)
    const upperFrontH = Math.max(0.5, wallH - 1.45);
    const frontUpperL = new THREE.Mesh(unitBox, innerWallMat);
    frontUpperL.scale.set(sideLen, upperFrontH, t);
    frontUpperL.position.set(-iw / 2 + sideLen / 2, 1.45 + upperFrontH * 0.5, id / 2);
    const frontUpperR = new THREE.Mesh(unitBox, innerWallMat);
    frontUpperR.scale.set(sideLen, upperFrontH, t);
    frontUpperR.position.set(iw / 2 - sideLen / 2, 1.45 + upperFrontH * 0.5, id / 2);
    fpsEnclosureGroup.add(frontUpperL, frontUpperR);

    // Front doorway header/lintel spanning door opening (2.68 -> wallH)
    const lintelH = Math.max(0.4, wallH - 2.68);
    const lintel = new THREE.Mesh(unitBox, innerWallMat);
    lintel.scale.set(2.48, lintelH, t);
    lintel.position.set(0, 2.68 + lintelH * 0.5, id / 2);
    fpsEnclosureGroup.add(lintel);

    // Real closed interior front door behind the player with trim frame, panels, brass knob & exit sign
    addPart(fpsEnclosureGroup, darkWoodMat, 2.32, 2.74, 0.18, 0, 1.42, id / 2 - 0.11);
    const inDoorLeaf = this.getStdMat(shared.category === 'shop' ? 0x1e3a5f : shared.category === 'work' ? 0x475569 : 0x6b3f23, 0.55, 0.12);
    addPart(fpsEnclosureGroup, inDoorLeaf, 1.98, 2.52, 0.14, 0, 1.38, id / 2 - 0.17);
    addPart(fpsEnclosureGroup, darkWoodMat, 0.72, 0.85, 0.05, -0.45, 1.85, id / 2 - 0.25);
    addPart(fpsEnclosureGroup, darkWoodMat, 0.72, 0.85, 0.05, 0.45, 1.85, id / 2 - 0.25);
    addPart(fpsEnclosureGroup, darkWoodMat, 0.72, 0.72, 0.05, -0.45, 0.82, id / 2 - 0.25);
    addPart(fpsEnclosureGroup, darkWoodMat, 0.72, 0.72, 0.05, 0.45, 0.82, id / 2 - 0.25);
    addPart(fpsEnclosureGroup, brassMat, 0.12, 0.12, 0.14, 0.72, 1.28, id / 2 - 0.28);
    // Small glowing green exit transom bar above interior door
    addPart(
      fpsEnclosureGroup,
      new THREE.MeshStandardMaterial({ color: 0x38d36e, emissive: 0x22c55e, emissiveIntensity: 0.9, roughness: 0.35 }),
      0.95,
      0.2,
      0.1,
      0,
      2.92,
      id / 2 - 0.19
    );

    // Interior baseboard along front wall
    addPart(fpsEnclosureGroup, baseTrimMat, sideLen, 0.2, 0.08, -iw / 2 + sideLen / 2, 0.3, id / 2 - 0.14);
    addPart(fpsEnclosureGroup, baseTrimMat, sideLen, 0.2, 0.08, iw / 2 - sideLen / 2, 0.3, id / 2 - 0.14);

    // Flanking interior front windows with mullions & frosted daylight glass
    if (sideLen >= 2.2) {
      for (const s of [-1, 1]) {
        const wx = s * (iw / 2 - sideLen * 0.5);
        addPart(fpsEnclosureGroup, winFrameMat, Math.min(1.85, sideLen * 0.65), 1.45, 0.12, wx, 2.05, id / 2 - 0.14);
        addPart(fpsEnclosureGroup, winGlassMat, Math.min(1.58, sideLen * 0.54), 1.2, 0.08, wx, 2.05, id / 2 - 0.17);
        addPart(fpsEnclosureGroup, winFrameMat, 0.07, 1.22, 0.11, wx, 2.05, id / 2 - 0.18);
      }
    }

    return { group, fpsEnclosureGroup, loot, colliders, hasSecondFloor, upperH, stairMinX, stairMaxX, stairZTop, stairZBot };
  }

  private buildPlazaKiosk(x: number, z: number) {
    this.propColliders.push({ x, z, r: 4.1 });
    const grp = new THREE.Group();
    grp.position.set(x, this.getTerrainHeight(x, z), z);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.84 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b6e5c, roughness: 0.48, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.22, metalness: 0.88 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 1.35, 8), stoneMat);
    base.position.y = 0.68;
    base.receiveShadow = true;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 3.65, 0.22, 8), stoneMat);
    deck.position.y = 1.42;
    grp.add(base, deck);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.8, 8), railMat);
      col.position.set(Math.cos(a) * 3.1, 3.4, Math.sin(a) * 3.1);
      grp.add(col);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.5, 8), roofMat);
    roof.position.y = 6.3;
    roof.castShadow = !this.isSoftwareGl;
    const spire = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
    spire.position.y = 7.75;
    grp.add(roof, spire);
    this.scene.add(grp);
  }

  private buildParkedPlane(x: number, z: number) {
    const grp = new THREE.Group();
    grp.position.set(x, 1.5, z);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.35 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc03030, roughness: 0.32, metalness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.7 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 9.5, 10), whiteMat);
    fuselage.rotation.z = Math.PI / 2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.25, 1.75), redMat);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 13.5), whiteMat);
    wing.position.set(0.8, 0.9, 0);
    const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.9), redMat);
    wingTipL.position.set(0.8, 0.9, 6.4);
    const wingTipR = wingTipL.clone();
    wingTipR.position.z = -6.4;
    const tailH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 4.4), whiteMat);
    tailH.position.set(-4.1, 0.2, 0);
    const tailV = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.18), redMat);
    tailV.position.set(-4.2, 1.2, 0);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 1.4), darkMat);
    windshield.position.set(2.2, 0.45, 0);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.22), darkMat);
    prop.position.set(4.9, 0, 0);
    this.propMesh = prop;
    const gearMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.9 });
    for (const [gx, gz] of [[0.6, 1.3], [0.6, -1.3], [3.6, 0]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10), gearMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(gx, -1.1, gz);
      grp.add(wheel);
    }
    grp.add(fuselage, stripe, wing, wingTipL, wingTipR, tailH, tailV, windshield, prop);
    this.scene.add(grp);
  }

  private buildInstancedFoliage() {
    const positions: Array<[number, number, number]> = [];
    // Sample every other tile to keep draw cost super crisp while looking dense!
    for (let ty = -DY + 3; ty < TH - DY - 3; ty += 2) {
      for (let tx = -DX + 3; tx < TW - DX - 3; tx += 2) {
        if (this.world.tt(tx, ty) === 2) {
          positions.push([(tx + 0.5) * T * SCALE, (ty + 0.5) * T * SCALE, 0.85 + hash2(tx, ty, 3) * 0.45]);
        }
      }
    }
    // Cap to 1400 crisp pines distributed evenly
    const stride = Math.max(1, Math.floor(positions.length / 1300));
    const sampled = positions.filter((_, i) => i % stride === 0);
    if (sampled.length === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.92 });
    const cone1Geo = new THREE.ConeGeometry(2.3, 4.6, 7);
    const cone2Geo = new THREE.ConeGeometry(1.7, 3.8, 7);
    const cone3Geo = new THREE.ConeGeometry(1.08, 2.7, 7);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, sampled.length);
    const cones1 = new THREE.InstancedMesh(cone1Geo, leafMat, sampled.length);
    const cones2 = new THREE.InstancedMesh(cone2Geo, leafMat, sampled.length);
    const cones3 = new THREE.InstancedMesh(cone3Geo, leafMat, sampled.length);

    sampled.forEach(([x, z, s], i) => {
      const gy = this.getTerrainHeight(x, z);
      this.propColliders.push({ x, z, r: 0.55 * s });
      _v3.set(x, gy + 1.6 * s, z);
      _quat.identity();
      _scale.setScalar(s);
      _mat4.compose(_v3, _quat, _scale);
      trunks.setMatrixAt(i, _mat4);

      _v3.set(x, gy + 4.3 * s, z);
      _quat.setFromAxisAngle(_up, hash2(x, z, 8) * Math.PI);
      _mat4.compose(_v3, _quat, _scale);
      cones1.setMatrixAt(i, _mat4);

      _v3.set(x, gy + 6.7 * s, z);
      _mat4.compose(_v3, _quat, _scale);
      cones2.setMatrixAt(i, _mat4);

      _v3.set(x, gy + 8.6 * s, z);
      _mat4.compose(_v3, _quat, _scale);
      cones3.setMatrixAt(i, _mat4);

      const tint = hash2(x, z, 12);
      _col.setHex(tint < 0.33 ? 0x1e522a : tint < 0.66 ? 0x266332 : 0x2f6e36);
      cones1.setColorAt(i, _col);
      _col.offsetHSL(0, 0, 0.05);
      cones2.setColorAt(i, _col);
      _col.offsetHSL(0, 0, 0.04);
      cones3.setColorAt(i, _col);
    });

    for (const m of [trunks, cones1, cones2, cones3]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      this.scene.add(m);
    }

    // Valley Oaks (Encinos) & Riverbank Willows (Sauces) + River Reeds (Tules) + Shrubs/Flowers/Agaves
    const oakCoords: Array<[number, number, number, boolean]> = [];
    const reedCoords: Array<[number, number, number]> = [];
    const shrubCoords: Array<[number, number, number]> = [];
    const flowerCoords: Array<[number, number, number]> = [];
    const agaveCoords: Array<[number, number, number]> = [];
    const strideFlora = this.isSoftwareGl ? 5 : 3;
    for (let ty = -DY + 4; ty < TH - DY - 4; ty += strideFlora) {
      for (let tx = -DX + 4; tx < TW - DX - 4; tx += strideFlora) {
        const tile = this.world.tt(tx, ty);
        const wx = (tx + 0.2 + hash2(tx, ty, 52) * 0.6) * T * SCALE;
        const wz = (ty + 0.2 + hash2(tx, ty, 53) * 0.6) * T * SCALE;
        const fMask = this.sampleGridBilinear(this.flatMaskGrid, tx, ty);
        const wDepth = this.sampleGridBilinear(this.waterDepthGrid, tx, ty);
        if (tile !== 3 && tile !== 5 && tile !== 13 && tile !== 16 && tile !== 6 && wDepth > 0.14 && wDepth < 0.56 && reedCoords.length < 360) {
          reedCoords.push([wx, wz, 0.8 + hash2(tx, ty, 57) * 0.7]);
        }
        if (tile !== 0 && tile !== 2 && tile !== 4 && tile !== 14) continue;
        const h = hash2(tx, ty, 51);
        if (tile === 0 && fMask < 0.45 && wDepth < 0.04 && h > 0.84 && oakCoords.length < 220) {
          oakCoords.push([wx, wz, 0.85 + hash2(tx, ty, 58) * 0.45, false]);
        } else if (h < 0.22 && shrubCoords.length < 520) {
          shrubCoords.push([wx, wz, 0.75 + hash2(tx, ty, 54) * 0.8]);
        } else if (h < 0.36 && flowerCoords.length < 480) {
          flowerCoords.push([wx, wz, 0.6 + hash2(tx, ty, 55) * 0.55]);
        } else if (h < 0.43 && this.getTerrainHeight(wx, wz) > 1.8 && agaveCoords.length < 240) {
          agaveCoords.push([wx, wz, 0.7 + hash2(tx, ty, 56) * 0.65]);
        }
      }
    }

    if (oakCoords.length > 0) {
      const oakTrunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.6, 6);
      const oakCrownGeo = new THREE.DodecahedronGeometry(2.1, 1);
      const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakCoords.length);
      const oakCrowns = new THREE.InstancedMesh(oakCrownGeo, leafMat, oakCoords.length);
      oakCoords.forEach(([x, z, s, isWillow], i) => {
        const gy = this.getTerrainHeight(x, z);
        this.propColliders.push({ x, z, r: 0.5 * s });
        _v3.set(x, gy + 1.3 * s, z);
        _quat.identity();
        _scale.setScalar(s);
        _mat4.compose(_v3, _quat, _scale);
        oakTrunks.setMatrixAt(i, _mat4);

        _v3.set(x, gy + (isWillow ? 3.1 : 3.5) * s, z);
        _quat.setFromAxisAngle(_up, hash2(x, z, 71) * Math.PI);
        _scale.set(s * (isWillow ? 1.35 : 1.15), s * (isWillow ? 0.95 : 0.82), s * (isWillow ? 1.35 : 1.15));
        _mat4.compose(_v3, _quat, _scale);
        oakCrowns.setMatrixAt(i, _mat4);
        _col.setHex(isWillow ? 0x4d7c3f : i % 2 === 0 ? 0x3b6e2f : 0x527932);
        oakCrowns.setColorAt(i, _col);
      });
      for (const m of [oakTrunks, oakCrowns]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.computeBoundingSphere();
        this.scene.add(m);
      }
    }

    if (reedCoords.length > 0) {
      const reedGeo = new THREE.CylinderGeometry(0.05, 0.09, 1.45, 5);
      const reedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCoords.length);
      reedCoords.forEach(([x, z, s], i) => {
        const gy = this.getTerrainHeight(x, z);
        _v3.set(x, gy + 0.55 * s, z);
        _quat.setFromEuler(new THREE.Euler((hash2(x, z, 73) - 0.5) * 0.25, hash2(x, z, 74) * Math.PI, (hash2(x, z, 75) - 0.5) * 0.25));
        _scale.set(s, s, s);
        _mat4.compose(_v3, _quat, _scale);
        reeds.setMatrixAt(i, _mat4);
        _col.setHex(i % 3 === 0 ? 0x4d7c0f : i % 3 === 1 ? 0x65a30d : 0x84a93c);
        reeds.setColorAt(i, _col);
      });
      reeds.instanceMatrix.needsUpdate = true;
      if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true;
      reeds.computeBoundingSphere();
      this.scene.add(reeds);
    }

    if (shrubCoords.length > 0) {
      const bushGeo = new THREE.DodecahedronGeometry(0.72, 0);
      const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      const bushes = new THREE.InstancedMesh(bushGeo, bushMat, shrubCoords.length);
      shrubCoords.forEach(([x, z, s], i) => {
        const gy = this.getTerrainHeight(x, z);
        _v3.set(x, gy + 0.35 * s, z);
        _quat.setFromAxisAngle(_up, hash2(x, z, 60) * Math.PI);
        _scale.set(s * 1.25, s * 0.72, s);
        _mat4.compose(_v3, _quat, _scale);
        bushes.setMatrixAt(i, _mat4);
        const t = hash2(x, z, 61);
        _col.setHex(t < 0.4 ? 0x2f5f2e : t < 0.75 ? 0x3b7335 : 0x4b7d39);
        bushes.setColorAt(i, _col);
      });
      bushes.instanceMatrix.needsUpdate = true;
      if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
      bushes.computeBoundingSphere();
      this.scene.add(bushes);
    }

    if (flowerCoords.length > 0) {
      const flGeo = new THREE.SphereGeometry(0.24, 6, 5);
      const flMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
      const flowers = new THREE.InstancedMesh(flGeo, flMat, flowerCoords.length);
      const palette = [0xfacc15, 0xf472b6, 0xffffff, 0xfb923c, 0xa78bfa];
      flowerCoords.forEach(([x, z, s], i) => {
        const gy = this.getTerrainHeight(x, z);
        _v3.set(x, gy + 0.24 * s, z);
        _quat.identity();
        _scale.set(s * 1.4, s * 0.65, s * 1.4);
        _mat4.compose(_v3, _quat, _scale);
        flowers.setMatrixAt(i, _mat4);
        _col.setHex(palette[(i * 7) % palette.length]);
        flowers.setColorAt(i, _col);
      });
      flowers.instanceMatrix.needsUpdate = true;
      if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
      flowers.computeBoundingSphere();
      this.scene.add(flowers);
    }

    if (agaveCoords.length > 0) {
      const agGeo = new THREE.ConeGeometry(0.55, 1.15, 6);
      const agMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
      const agaves = new THREE.InstancedMesh(agGeo, agMat, agaveCoords.length);
      agaveCoords.forEach(([x, z, s], i) => {
        const gy = this.getTerrainHeight(x, z);
        _v3.set(x, gy + 0.55 * s, z);
        _quat.setFromAxisAngle(_up, hash2(x, z, 65) * Math.PI);
        _scale.set(s, s * 0.9, s);
        _mat4.compose(_v3, _quat, _scale);
        agaves.setMatrixAt(i, _mat4);
        _col.setHex(i % 2 === 0 ? 0x3b7a68 : 0x4b8352);
        agaves.setColorAt(i, _col);
      });
      agaves.instanceMatrix.needsUpdate = true;
      if (agaves.instanceColor) agaves.instanceColor.needsUpdate = true;
      agaves.computeBoundingSphere();
      this.scene.add(agaves);
    }
  }

  private buildInstancedLamps() {
    const lamps = this.world.lamps;
    if (lamps.length === 0) return;
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.8, 6);
    const armGeo = new THREE.BoxGeometry(1.7, 0.14, 0.16);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x333c45, roughness: 0.45, metalness: 0.72 });
    const bulbGeo = new THREE.SphereGeometry(0.38, 8, 8);
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lamps.length);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, lamps.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, lamps.length);
    lamps.forEach((l, i) => {
      const lx = l.x * SCALE;
      const lz = l.y * SCALE;
      const gy = this.getTerrainHeight(lx, lz);
      this.propColliders.push({ x: lx, z: lz, r: 0.42 });
      _mat4.makeTranslation(lx, gy + 3.4, lz);
      poles.setMatrixAt(i, _mat4);
      _mat4.makeTranslation(lx + 0.75, gy + 6.75, lz);
      arms.setMatrixAt(i, _mat4);
      _mat4.makeTranslation(lx + 1.5, gy + 6.55, lz);
      bulbs.setMatrixAt(i, _mat4);
    });
    for (const m of [poles, arms, bulbs]) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
    this.scene.add(poles, arms, bulbs);
  }

  private buildTrafficLights3D() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.4, metalness: 0.78 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.3 });
    const halfRoad = (RW * T * SCALE) / 2;
    const postGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6);
    const armGeo = new THREE.BoxGeometry(halfRoad * 1.45, 0.16, 0.16);
    const headGeo = new THREE.BoxGeometry(0.55, 1.55, 0.42);
    const bulbGeo = new THREE.SphereGeometry(0.16, 8, 8);

    for (const tl of this.world.trafficLights) {
      const tx = tl.x * SCALE;
      const tz = tl.y * SCALE;
      const gy = this.getTerrainHeight(tx, tz);
      const grp = new THREE.Group();
      grp.position.set(tx, gy, tz);

      // Two diagonal steel cantilever poles at opposite corners of the intersection
      const c1 = new THREE.Mesh(postGeo, poleMat);
      c1.position.set(-halfRoad - 0.6, 3.1, -halfRoad - 0.6);
      const c2 = new THREE.Mesh(postGeo, poleMat);
      c2.position.set(halfRoad + 0.6, 3.1, halfRoad + 0.6);
      this.propColliders.push(
        { x: tx - halfRoad - 0.6, z: tz - halfRoad - 0.6, r: 0.45 },
        { x: tx + halfRoad + 0.6, z: tz + halfRoad + 0.6, r: 0.45 }
      );

      // Horizontal mast arms carrying the signal heads over the lanes
      const armEW = new THREE.Mesh(armGeo, poleMat);
      armEW.position.set(-halfRoad * 0.25, 6.0, -halfRoad - 0.6);
      const armNS = new THREE.Mesh(armGeo, poleMat);
      armNS.rotation.y = Math.PI / 2;
      armNS.position.set(halfRoad + 0.6, 6.0, halfRoad * 0.25);

      const nsRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.15 });
      const nsYel = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.15 });
      const nsGrn = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.15 });
      const ewRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.15 });
      const ewYel = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.15 });
      const ewGrn = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.15 });

      const buildHead = (px: number, pz: number, rotY: number, rM: THREE.MeshStandardMaterial, yM: THREE.MeshStandardMaterial, gM: THREE.MeshStandardMaterial) => {
        const hg = new THREE.Group();
        hg.position.set(px, 5.45, pz);
        hg.rotation.y = rotY;
        const housing = new THREE.Mesh(headGeo, boxMat);
        const br = new THREE.Mesh(bulbGeo, rM);
        br.position.set(0, 0.45, 0.18);
        const by = new THREE.Mesh(bulbGeo, yM);
        by.position.set(0, 0, 0.18);
        const bg = new THREE.Mesh(bulbGeo, gM);
        bg.position.set(0, -0.45, 0.18);
        hg.add(housing, br, by, bg);
        return hg;
      };

      grp.add(
        c1,
        c2,
        armEW,
        armNS,
        buildHead(0, -halfRoad - 0.6, 0, nsRed, nsYel, nsGrn),
        buildHead(halfRoad + 0.6, 0, -Math.PI / 2, ewRed, ewYel, ewGrn)
      );
      this.scene.add(grp);
      this.trafficLights3D.push({ col: tl.col, row: tl.row, x: tx, z: tz, nsRed, nsYel, nsGrn, ewRed, ewYel, ewGrn });
    }
  }

  private buildStreetDetails3D() {
    // Crisp white zebra crosswalk stripes around every traffic-lit intersection
    const stripeGeo = new THREE.BoxGeometry(0.65, 0.04, 2.2);
    const stripeMat = this.getStdMat(0xe5e7eb, 0.72, 0.04);
    const halfRoad = (RW * T * SCALE) / 2;
    const stripeMatrices: THREE.Matrix4[] = [];
    for (const tl of this.world.trafficLights) {
      const tx = tl.x * SCALE;
      const tz = tl.y * SCALE;
      const gy = this.getTerrainHeight(tx, tz) + 0.05;
      for (const s of [-2, -1, 0, 1, 2]) {
        stripeMatrices.push(new THREE.Matrix4().makeTranslation(tx + s * 1.45, gy, tz + halfRoad + 1.2));
        stripeMatrices.push(new THREE.Matrix4().makeTranslation(tx + s * 1.45, gy, tz - halfRoad - 1.2));
      }
    }
    if (stripeMatrices.length > 0) {
      const inst = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeMatrices.length);
      stripeMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }

    // Sidewalk benches, fire hydrants & trash bins along Plaza Centro & main avenues (instanced!)
    const benchMatrices: THREE.Matrix4[] = [];
    const hydrantMatrices: THREE.Matrix4[] = [];
    const binMatrices: THREE.Matrix4[] = [];
    const lamps = this.world.lamps;
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      const lx = l.x * SCALE;
      const lz = l.y * SCALE;
      const gy = this.getTerrainHeight(lx, lz);
      if (i % 5 === 0) {
        benchMatrices.push(new THREE.Matrix4().makeTranslation(lx - 1.9, gy + 0.42, lz + 0.9));
        this.propColliders.push({ x: lx - 1.9, z: lz + 0.9, r: 0.72 });
      } else if (i % 7 === 0) {
        hydrantMatrices.push(new THREE.Matrix4().makeTranslation(lx + 0.9, gy + 0.48, lz - 0.9));
        this.propColliders.push({ x: lx + 0.9, z: lz - 0.9, r: 0.35 });
      } else if (i % 4 === 0) {
        binMatrices.push(new THREE.Matrix4().makeTranslation(lx - 0.95, gy + 0.52, lz - 0.9));
        this.propColliders.push({ x: lx - 0.95, z: lz - 0.9, r: 0.38 });
      }
    }
    if (benchMatrices.length > 0) {
      const inst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.9, 0.55, 0.65),
        this.getStdMat(0x7c4a26, 0.78),
        benchMatrices.length
      );
      benchMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }
    if (hydrantMatrices.length > 0) {
      const inst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.2, 0.24, 0.95, 8),
        this.getStdMat(0xdc2626, 0.42, 0.3),
        hydrantMatrices.length
      );
      hydrantMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }
    if (binMatrices.length > 0) {
      const inst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.28, 0.24, 1.0, 8),
        this.getStdMat(0x334155, 0.55, 0.45),
        binMatrices.length
      );
      binMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }
  }

  private buildHqStations3D() {
    // 1. Pulsing Police HQ interactive pad (Comandancia Municipal - open north gate x=74..79, y=121)
    const polX = 76.7 * T * SCALE;
    const polZ = 123.5 * T * SCALE;
    const polRing = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.85, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    polRing.rotation.x = -Math.PI / 2;
    polRing.position.set(polX, this.getTerrainHeight(polX, polZ) + 0.14, polZ);
    this.polPadRing = polRing;
    this.scene.add(polRing);

    // 2. Fortified Military HQ Perimeter Walls (matching worldGen.ts x=92..130, y=122..149)
    // Open South Main Gate: x=106.5..112.5, y=149  |  Open East Gate: x=130, y=143.5..147.8
    const milWallH = 3.6;
    const milWallMat = this.getStdMat(0x4b5840, 0.84);
    const milPlinthMat = this.getStdMat(0x57534e, 0.92);
    const milCapMat = this.getStdMat(0x28331e, 0.72);
    const addMilWall = (x1: number, z1: number, x2: number, z2: number) => {
      const wx1 = x1 * T * SCALE;
      const wz1 = z1 * T * SCALE;
      const wx2 = x2 * T * SCALE;
      const wz2 = z2 * T * SCALE;
      const len = Math.hypot(wx2 - wx1, wz2 - wz1);
      const midX = (wx1 + wx2) / 2;
      const midZ = (wz1 + wz2) / 2;
      const by = this.getTerrainHeight(midX, midZ);
      const rotY = -Math.atan2(wz2 - wz1, wx2 - wx1);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.9, len), milWallH, 0.95), milWallMat);
      wall.position.set(midX, by + milWallH / 2, midZ);
      wall.rotation.y = rotY;
      wall.castShadow = !this.isSoftwareGl;
      wall.receiveShadow = true;

      const base = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.0, len + 0.15), 0.95, 1.25), milPlinthMat);
      base.position.set(midX, by + 0.42, midZ);
      base.rotation.y = rotY;

      const cap = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.0, len + 0.15), 0.38, 1.15), milCapMat);
      cap.position.set(midX, by + milWallH + 0.18, midZ);
      cap.rotation.y = rotY;

      this.scene.add(wall, base, cap);
      this.boxColliders.push({
        minX: Math.min(wx1, wx2) - 0.56,
        maxX: Math.max(wx1, wx2) + 0.56,
        minZ: Math.min(wz1, wz2) - 0.56,
        maxZ: Math.max(wz1, wz2) + 0.56,
      });
    };
    addMilWall(92.5, 122.5, 130.5, 122.5);   // North solid wall (centered on tile 15!)
    addMilWall(92.5, 122.5, 92.5, 149.5);    // West solid wall
    addMilWall(92.5, 149.5, 106.5, 149.5);   // South wall (left of main gate)
    addMilWall(112.5, 149.5, 130.5, 149.5);  // South wall (right of main gate)
    addMilWall(130.5, 122.5, 130.5, 143.5);  // East wall (north of east gate)
    addMilWall(130.5, 147.8, 130.5, 149.5);  // East wall (south of east gate)

    // 4 Corner fortified watchtowers
    const towerBeaconMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    for (const [tx, tz] of [[92.5, 122.5], [130.5, 122.5], [92.5, 149.5], [130.5, 149.5]]) {
      const wx = tx * T * SCALE;
      const wz = tz * T * SCALE;
      const wy = this.getTerrainHeight(wx, wz);
      const grp = new THREE.Group();
      grp.position.set(wx, wy, wz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.2, 3.2), milPlinthMat);
      base.position.y = 3.1;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 4.2), milWallMat);
      cab.position.y = 7.3;
      const slit = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.55, 4.32), this.getStdMat(0x0f172a, 0.35));
      slit.position.y = 7.55;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.4, 4.9), milCapMat);
      roof.position.y = 8.6;
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.5), towerBeaconMat);
      beacon.position.y = 8.95;
      grp.add(base, cab, slit, roof, beacon);
      this.scene.add(grp);
    }

    // Main South Gate interactive pad (wide-open passage at x=106.5..112.5, y=149)
    const milX = 109.5 * T * SCALE;
    const milZ = 146.5 * T * SCALE;
    const milRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.2, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    milRing.rotation.x = -Math.PI / 2;
    milRing.position.set(milX, this.getTerrainHeight(milX, milZ) + 0.14, milZ);
    this.milPadRing = milRing;
    this.scene.add(milRing);

    // Secondary East Gate interactive pad (open passage at x=130, y=143.5..147.8)
    const milEX = 127.6 * T * SCALE;
    const milEZ = 145.6 * T * SCALE;
    const milRingE = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.6, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    milRingE.rotation.x = -Math.PI / 2;
    milRingE.position.set(milEX, this.getTerrainHeight(milEX, milEZ) + 0.14, milEZ);
    this.milPadRingEast = milRingE;
    this.scene.add(milRingE);

    // Grand Military South Gate Arch, guardhouse booth, sandbags & hinged barrier arm
    const gateZ = 149.5 * T * SCALE;
    const gateX = 109.5 * T * SCALE;
    const gBaseY = this.getTerrainHeight(gateX, gateZ);
    const postMat = this.getStdMat(0x3f4f32, 0.72, 0.25);
    const spanS = (112.5 - 106.5) * T * SCALE;
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), postMat);
    leftP.position.set(gateX - spanS * 0.5, gBaseY + 3.1, gateZ);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), postMat);
    rightP.position.set(gateX + spanS * 0.5, gBaseY + 3.1, gateZ);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(spanS + 1.8, 1.35, 1.45), milCapMat);
    arch.position.set(gateX, gBaseY + 6.3, gateZ);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(spanS + 1.9, 0.34, 1.52),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x6b3f04, roughness: 0.35 })
    );
    stripe.position.set(gateX, gBaseY + 5.6, gateZ);
    this.scene.add(leftP, rightP, arch, stripe);
    this.propColliders.push(
      { x: gateX - spanS * 0.5, z: gateZ, r: 0.85 },
      { x: gateX + spanS * 0.5, z: gateZ, r: 0.85 }
    );

    // Hinged South Gate striped barrier arm
    const sBarPivot = new THREE.Group();
    sBarPivot.position.set(gateX - spanS * 0.5 + 0.7, gBaseY + 1.45, gateZ);
    const sBarLen = spanS - 1.8;
    const sBar = new THREE.Mesh(new THREE.BoxGeometry(sBarLen, 0.28, 0.28), this.getStdMat(0xf59e0b, 0.45));
    sBar.position.set(sBarLen * 0.5, 0, 0);
    const sStripe = new THREE.Mesh(new THREE.BoxGeometry(sBarLen * 0.32, 0.3, 0.3), this.getStdMat(0x111827, 0.5));
    sStripe.position.set(sBarLen * 0.5, 0, 0);
    sBarPivot.add(sBar, sStripe);
    this.milGateBar = sBarPivot;
    this.scene.add(sBarPivot);

    // Military guardhouse booth (caseta) + sandbag bunkers flanking main entrance
    const casX = 104.2 * T * SCALE;
    const casZ = 147.6 * T * SCALE;
    const casY = this.getTerrainHeight(casX, casZ);
    const casBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 3.2), milWallMat);
    casBody.position.set(casX, casY + 1.5, casZ);
    const casWin = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.9, 3.32), this.getStdMat(0x1e293b, 0.25, 0.45));
    casWin.position.set(casX, casY + 2.05, casZ);
    const casRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.38, 3.9), milCapMat);
    casRoof.position.set(casX, casY + 3.18, casZ);
    this.scene.add(casBody, casWin, casRoof);
    this.boxColliders.push({
      minX: casX - 1.75,
      maxX: casX + 1.75,
      minZ: casZ - 1.75,
      maxZ: casZ + 1.75,
    });
    const bagMat = this.getStdMat(0xb6a17a, 0.94);
    for (const side of [-1, 1]) {
      const bx = gateX + side * (spanS * 0.5 + 3.2);
      const bz = gateZ - 2.6;
      const sand = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.15), bagMat);
      sand.position.set(bx, this.getTerrainHeight(bx, bz) + 0.52, bz);
      this.scene.add(sand);
      this.propColliders.push({ x: bx, z: bz, r: 1.25 });
    }

    // Secondary East Gate Arch & hinged barrier arm (open passage at x=130, y=143.5..147.8)
    const eGateX = 130.5 * T * SCALE;
    const eGateZ = 145.65 * T * SCALE;
    const eSpan = (147.8 - 143.5) * T * SCALE;
    const eBaseY = this.getTerrainHeight(eGateX, eGateZ);
    const epN = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.6, 1.3), postMat);
    epN.position.set(eGateX, eBaseY + 2.8, eGateZ - eSpan * 0.5);
    const epS = new THREE.Mesh(new THREE.BoxGeometry(1.3, 5.6, 1.3), postMat);
    epS.position.set(eGateX, eBaseY + 2.8, eGateZ + eSpan * 0.5);
    const eArch = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, eSpan + 1.5), milCapMat);
    eArch.position.set(eGateX, eBaseY + 5.7, eGateZ);
    const eBarPivot = new THREE.Group();
    eBarPivot.position.set(eGateX, eBaseY + 1.45, eGateZ - eSpan * 0.5 + 0.6);
    eBarPivot.rotation.y = -Math.PI / 2;
    const eBarLen = eSpan - 1.5;
    const eBar = new THREE.Mesh(new THREE.BoxGeometry(eBarLen, 0.26, 0.26), this.getStdMat(0xf59e0b, 0.45));
    eBar.position.set(eBarLen * 0.5, 0, 0);
    eBarPivot.add(eBar);
    this.milEastGateBar = eBarPivot;
    this.scene.add(epN, epS, eArch, eBarPivot);
    this.propColliders.push(
      { x: eGateX, z: eGateZ - eSpan * 0.5, r: 0.8 },
      { x: eGateX, z: eGateZ + eSpan * 0.5, r: 0.8 }
    );

    // Mexican flagpole in central military courtyard (109.5, 141.5)
    const fx = 109.5 * T * SCALE;
    const fz = 141.5 * T * SCALE;
    const fy = this.getTerrainHeight(fx, fz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 12.5, 8), this.getStdMat(0xd1d5db, 0.3, 0.8));
    pole.position.set(fx, fy + 6.25, fz);
    const flagGrp = new THREE.Group();
    flagGrp.position.set(fx, fy + 11.1, fz);
    const fGreen = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.08), this.getStdMat(0x006847, 0.8));
    fGreen.position.x = 0.7;
    const fWhite = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.08), this.getStdMat(0xf8fafc, 0.8));
    fWhite.position.x = 2.1;
    const fRed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.08), this.getStdMat(0xce1126, 0.8));
    fRed.position.x = 3.5;
    const fMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 8), this.getStdMat(0x78350f, 0.7));
    fMesh.rotation.x = Math.PI / 2;
    fMesh.position.set(2.1, 0, 0.04);
    flagGrp.add(fGreen, fWhite, fRed, fMesh);
    this.flagMesh = fWhite;
    this.scene.add(pole, flagGrp);
    this.propColliders.push({ x: fx, z: fz, r: 0.45 });
  }

  private isClearPlot3D(x: number, z: number, halfW: number, halfD: number): boolean {
    const pad = 1.6;
    const tx0 = Math.floor((x - halfW - pad) / (T * SCALE));
    const tx1 = Math.floor((x + halfW + pad) / (T * SCALE));
    const ty0 = Math.floor((z - halfD - pad) / (T * SCALE));
    const ty1 = Math.floor((z + halfD + pad) / (T * SCALE));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (tx <= -DX + 4 || ty <= -DY + 4 || tx >= TW - DX - 4 || ty >= TH - DY - 4) return false;
        const tile = this.world.tt(tx, ty);
        if (tile === 3 || tile === 6 || tile === 16 || SOL_TILES.has(tile)) return false;
        if (this.sampleGridBilinear(this.waterDepthGrid, tx + 0.5, ty + 0.5) > 0.08) return false;
      }
    }
    const minX = x - halfW - pad;
    const maxX = x + halfW + pad;
    const minZ = z - halfD - pad;
    const maxZ = z + halfD + pad;
    for (let i = 0; i < this.boxColliders.length; i++) {
      const b = this.boxColliders[i];
      if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) return false;
    }
    for (let i = 0; i < this.propColliders.length; i++) {
      const p = this.propColliders[i];
      if (p.x + p.r > minX && p.x - p.r < maxX && p.z + p.r > minZ && p.z - p.r < maxZ) return false;
    }
    return true;
  }

  private findClearSpotNear(
    baseX: number,
    baseZ: number,
    halfW: number,
    halfD: number,
    maxRing = 18
  ): { x: number; z: number } | null {
    if (this.isClearPlot3D(baseX, baseZ, halfW, halfD)) return { x: baseX, z: baseZ };
    for (let r = 1; r <= maxRing; r++) {
      const steps = 12;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const cx = baseX + Math.cos(a) * r * T * SCALE * 1.4;
        const cz = baseZ + Math.sin(a) * r * T * SCALE * 1.4;
        if (this.isClearPlot3D(cx, cz, halfW, halfD)) return { x: cx, z: cz };
      }
    }
    return null;
  }

  private addStringLights(parent: THREE.Group, corners: Array<[number, number, number]>, colorHex = 0xffd27d) {
    const bulbMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const postMat = this.getStdMat(0x4b3621, 0.85);
    const wireMat = this.getStdMat(0x1f2937, 0.9);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.8, 6);
    const bulbGeo = new THREE.SphereGeometry(0.12, 6, 6);
    for (const [cx, cy, cz] of corners) {
      const p = new THREE.Mesh(postGeo, postMat);
      p.position.set(cx, cy + 1.9, cz);
      parent.add(p);
    }
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      const wire = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.04), wireMat);
      wire.position.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 + 3.55, (a[2] + b[2]) * 0.5);
      wire.rotation.y = -Math.atan2(dz, dx);
      parent.add(wire);
      const bulbs = Math.max(4, Math.floor(len / 1.8));
      for (let k = 1; k < bulbs; k++) {
        const t = k / bulbs;
        const sag = Math.sin(t * Math.PI) * 0.38;
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(
          a[0] + dx * t,
          a[1] + (b[1] - a[1]) * t + 3.48 - sag,
          a[2] + dz * t
        );
        parent.add(bulb);
      }
    }
  }

  private buildHangoutSpots3D() {
    const plazaX = (CX0 + PT * 4 + 6) * T * SCALE;
    const plazaZ = (CY0 + PT * 4 + 6) * T * SCALE;

    // 1. Terraza Café & Taquería La Plaza (lively food stall, colorful umbrellas, string lights!)
    const cafeSpot = this.findClearSpotNear(plazaX + 20, plazaZ - 14, 7.2, 6.2, 16);
    if (cafeSpot) {
      const gy = this.getTerrainHeight(cafeSpot.x, cafeSpot.z);
      const grp = new THREE.Group();
      grp.position.set(cafeSpot.x, gy, cafeSpot.z);

      const patio = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.28, 11.4), this.getStdMat(0xd6c7b2, 0.85));
      patio.position.y = 0.04;
      patio.receiveShadow = true;
      grp.add(patio);

      // Curb trim around patio
      const curb = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.22, 11.8), this.getStdMat(0x8c7b67, 0.9));
      curb.position.y = -0.02;
      grp.add(curb);

      // Glowing Taquería / Café kiosk stall
      const stallBody = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.18, 2.2), this.getStdMat(0x9a3412, 0.72));
      stallBody.position.set(0, 0.72, -3.9);
      stallBody.castShadow = !this.isSoftwareGl;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.14, 2.55), this.getStdMat(0xe5e7eb, 0.35, 0.35));
      counter.position.set(0, 1.35, -3.9);
      const grill = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.14, 0.9),
        this.getStdMat(0x1f2937, 0.45, 0.65)
      );
      grill.position.set(-1.1, 1.48, -3.8);
      const signMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.52, 0.14), this.getStdMat(0x7c2d12, 0.5));
      signBoard.position.set(0, 3.25, -2.75);
      const neonBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.16), signMat);
      neonBar.position.set(0, 3.25, -2.72);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 3.2), this.getStdMat(0xdc2626, 0.68));
      awning.position.set(0, 2.86, -3.6);
      awning.rotation.x = 0.18;
      const awningStripe = new THREE.Mesh(new THREE.BoxGeometry(5.54, 0.17, 1.05), this.getStdMat(0xf8fafc, 0.68));
      awningStripe.position.set(0, 2.86, -3.6);
      awningStripe.rotation.x = 0.18;
      for (const sx of [-2.2, 2.2]) {
        for (const sz of [-4.85, -2.95]) {
          const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.85, 6), this.getStdMat(0x334155, 0.4, 0.7));
          sp.position.set(sx, 1.42, sz);
          grp.add(sp);
        }
      }
      grp.add(stallBody, counter, grill, signBoard, neonBar, awning, awningStripe);
      this.grillPos = { x: cafeSpot.x - 1.1, y: gy + 1.62, z: cafeSpot.z - 3.8 };
      this.boxColliders.push({
        minX: cafeSpot.x - 2.6,
        maxX: cafeSpot.x + 2.6,
        minZ: cafeSpot.z - 5.1,
        maxZ: cafeSpot.z - 2.7,
      });

      // Colorful patio umbrella tables & chairs
      const umbrellaColors = [0xe11d48, 0x0284c7, 0xf59e0b, 0x16a34a, 0x9333ea];
      const tables: Array<[number, number]> = [
        [-4.1, 0.2], [0, 0.8], [4.1, 0.2], [-3.2, 3.6], [3.2, 3.6],
      ];
      tables.forEach(([tx, tz], idx) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.45, 6), this.getStdMat(0x334155, 0.5, 0.6));
        pole.position.set(tx, 1.25, tz);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 10), this.getStdMat(0xf5efe6, 0.65));
        top.position.set(tx, 0.9, tz);
        const umb = new THREE.Mesh(
          new THREE.ConeGeometry(1.55, 0.62, 8),
          this.getStdMat(umbrellaColors[idx % umbrellaColors.length], 0.72)
        );
        umb.position.set(tx, 2.58, tz);
        umb.castShadow = !this.isSoftwareGl;
        grp.add(pole, top, umb);
        for (let c = 0; c < 3; c++) {
          const ca = (c / 3) * Math.PI * 2 + idx * 0.4;
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), this.getStdMat(0x78350f, 0.8));
          seat.position.set(tx + Math.cos(ca) * 1.15, 0.55, tz + Math.sin(ca) * 1.15);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.52, 5), this.getStdMat(0x1f2937, 0.6));
          leg.position.set(seat.position.x, 0.27, seat.position.z);
          grp.add(seat, leg);
        }
        this.propColliders.push({ x: cafeSpot.x + tx, z: cafeSpot.z + tz, r: 0.78 });
      });

      this.addStringLights(grp, [
        [-6.1, 0, -5.1], [6.1, 0, -5.1], [6.1, 0, 5.1], [-6.1, 0, 5.1],
      ]);
      this.scene.add(grp);
      this.hangoutSpots.push({ x: cafeSpot.x, z: cafeSpot.z + 1.5, r: 6.8, name: 'Terraza & Taquería' });
    }

    // 2. Cancha de Básquetbol / Deportivo Comunitario
    const courtSpot = this.findClearSpotNear(plazaX - 58, plazaZ + 38, 12.2, 8.2, 22);
    if (courtSpot) {
      const gy = this.getTerrainHeight(courtSpot.x, courtSpot.z);
      const grp = new THREE.Group();
      grp.position.set(courtSpot.x, gy, courtSpot.z);

      const asphalt = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.24, 14.4), this.getStdMat(0x334155, 0.88));
      asphalt.position.y = 0.02;
      asphalt.receiveShadow = true;
      const innerCourt = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.26, 12.6), this.getStdMat(0x1d4ed8, 0.78));
      innerCourt.position.y = 0.03;
      innerCourt.receiveShadow = true;
      grp.add(asphalt, innerCourt);

      const lineMat = this.getStdMat(0xf8fafc, 0.65);
      const midLine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 12.5), lineMat);
      midLine.position.y = 0.04;
      const midCircle = new THREE.Mesh(new THREE.RingGeometry(1.65, 1.82, 24), lineMat);
      midCircle.rotation.x = -Math.PI / 2;
      midCircle.position.y = 0.18;
      const topL = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.28, 0.16), lineMat);
      topL.position.set(0, 0.04, -6.25);
      const botL = topL.clone();
      botL.position.z = 6.25;
      grp.add(midLine, midCircle, topL, botL);

      // Twin basketball hoops (poles, glass/white backboards, orange rims)
      for (const side of [-1, 1]) {
        const keyPaint = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.27, 3.6), this.getStdMat(0xdc2626, 0.78));
        keyPaint.position.set(side * 8.4, 0.035, 0);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.9, 8), this.getStdMat(0x1f2937, 0.45, 0.75));
        pole.position.set(side * 10.6, 1.95, 0);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.18), this.getStdMat(0x1f2937, 0.45, 0.75));
        arm.position.set(side * 9.95, 3.45, 0);
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.9), this.getStdMat(0xf8fafc, 0.35));
        board.position.set(side * 9.3, 3.5, 0);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 14), this.getStdMat(0xf97316, 0.35, 0.7));
        rim.rotation.x = Math.PI / 2;
        rim.position.set(side * 8.95, 3.05, 0);
        grp.add(keyPaint, pole, arm, board, rim);
        this.propColliders.push({ x: courtSpot.x + side * 10.6, z: courtSpot.z, r: 0.45 });
      }

      // Wooden spectator bleachers on north side
      for (let tier = 0; tier < 3; tier++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.16, 0.65), this.getStdMat(0x92400e, 0.85));
        plank.position.set(0, 0.45 + tier * 0.48, -7.8 - tier * 0.62);
        grp.add(plank);
      }
      this.boxColliders.push({
        minX: courtSpot.x - 5.9,
        maxX: courtSpot.x + 5.9,
        minZ: courtSpot.z - 9.4,
        maxZ: courtSpot.z - 7.4,
      });

      this.addStringLights(
        grp,
        [[-10.8, 0.6, -6.8], [10.8, 0.6, -6.8], [10.8, 0.6, 6.8], [-10.8, 0.6, 6.8]],
        0xfef9c3
      );
      this.scene.add(grp);
      this.hangoutSpots.push({ x: courtSpot.x, z: courtSpot.z, r: 8.5, name: 'Cancha Deportiva' });
    }

    // 3. Mirador / Parque de Convivencia (picnic tables, glowing stone firepit, string lights)
    const parkSpot = this.findClearSpotNear(plazaX + 54, plazaZ + 32, 7.6, 7.6, 20);
    if (parkSpot) {
      const gy = this.getTerrainHeight(parkSpot.x, parkSpot.z);
      const grp = new THREE.Group();
      grp.position.set(parkSpot.x, gy, parkSpot.z);

      const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.25, 16), this.getStdMat(0xb8a890, 0.92));
      deck.position.y = 0.02;
      deck.receiveShadow = true;
      grp.add(deck);

      // Stone firepit with warm glowing embers
      const pitRing = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 0.56, 12), this.getStdMat(0x57534e, 0.9));
      pitRing.position.y = 0.28;
      const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.14, 10), new THREE.MeshBasicMaterial({ color: 0xff6b2b }));
      embers.position.y = 0.52;
      grp.add(pitRing, embers);
      this.propColliders.push({ x: parkSpot.x, z: parkSpot.z, r: 1.35 });
      this.firepitPos = { x: parkSpot.x, y: gy + 0.65, z: parkSpot.z };

      // 4 benches/picnic tables around the firepit
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2 + 0.35;
        const bx = Math.cos(a) * 4.4;
        const bz = Math.sin(a) * 4.4;
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.75), this.getStdMat(0x7c4a21, 0.85));
        bench.position.set(bx, 0.55, bz);
        bench.rotation.y = -a + Math.PI / 2;
        grp.add(bench);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.52, 0.45), this.getStdMat(0x3f3f46, 0.7));
        leg.position.set(bx, 0.26, bz);
        leg.rotation.y = bench.rotation.y;
        grp.add(leg);
        this.propColliders.push({ x: parkSpot.x + bx, z: parkSpot.z + bz, r: 0.9 });
      }

      this.addStringLights(grp, [
        [-5.2, 0, -5.2], [5.2, 0, -5.2], [5.2, 0, 5.2], [-5.2, 0, 5.2],
      ]);
      this.scene.add(grp);
      this.hangoutSpots.push({ x: parkSpot.x, z: parkSpot.z, r: 6.2, name: 'Mirador del Parque' });
    }
  }

  private buildExtraHouses3D() {
    const palettes = [
      { wall: 0xe6d5b8, roof: 0x9a3412, trim: 0x7c2d12 },
      { wall: 0xf1e7d0, roof: 0x7f1d1d, trim: 0x451a03 },
      { wall: 0xd8c3a5, roof: 0x5b4636, trim: 0x3b2f2f },
      { wall: 0xcbd5c0, roof: 0x6b3e26, trim: 0x365314 },
      { wall: 0xf5d0b5, roof: 0x854d0e, trim: 0x713f12 },
      { wall: 0xdbeafe, roof: 0x475569, trim: 0x1e3a5f },
    ];
    const centerX = (CX0 + PT * 5.2) * T * SCALE;
    const centerZ = (CY0 + PT * 4.2) * T * SCALE;
    const targetHouses = this.isSoftwareGl ? 20 : 34;
    const placed: Array<{ x: number; z: number }> = [];
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0xffc971,
      emissiveIntensity: this.timePreset === 'noche' ? 1.1 : this.timePreset === 'atardecer' ? 0.65 : 0.08,
      roughness: 0.25,
    });
    const stoneMat = this.getStdMat(0x78716c, 0.94);
    const woodMat = this.getStdMat(0x6b4423, 0.86);
    const shrubMat = this.getStdMat(0x3f6212, 0.92);

    // Seed dedicated neighborhood clusters near Military south road, Police outskirts & open valley margins
    const seedSpots: Array<[number, number]> = [
      [140 * T * SCALE, 152 * T * SCALE],
      [144 * T * SCALE, 138 * T * SCALE],
      [139 * T * SCALE, 128 * T * SCALE],
      [54 * T * SCALE, 126 * T * SCALE],
      [52 * T * SCALE, 140 * T * SCALE],
      [96 * T * SCALE, 158 * T * SCALE],
      [112 * T * SCALE, 160 * T * SCALE],
      [126 * T * SCALE, 160 * T * SCALE],
    ];

    let tries = 0;
    while (placed.length < targetHouses && tries < 420) {
      tries++;
      let hx = 0;
      let hz = 0;
      if (tries <= seedSpots.length) {
        [hx, hz] = seedSpots[tries - 1];
      } else {
        const angle = (tries * 2.39996) + (Math.random() - 0.5) * 0.45;
        const dist = 54 + ((tries * 23) % 165);
        hx = centerX + Math.cos(angle) * dist;
        hz = centerZ + Math.sin(angle) * dist * 0.88;
      }
      const w = 6.8 + (tries % 3) * 1.4;
      const d = 5.8 + (tries % 2) * 1.2;
      if (!this.isClearPlot3D(hx, hz, w * 0.55 + 1.0, d * 0.55 + 1.5)) continue;
      if (placed.some((p) => Math.hypot(p.x - hx, p.z - hz) < 13.5)) continue;

      const gy = this.getTerrainHeight(hx, hz);
      if (gy < -0.15 || gy > 16) continue;

      placed.push({ x: hx, z: hz });
      const pal = palettes[placed.length % palettes.length];
      const wallH = 3.8 + (placed.length % 2) * 0.55;
      const grp = new THREE.Group();
      grp.position.set(hx, gy, hz);
      // Face approximately toward town center
      grp.rotation.y = Math.atan2(centerX - hx, centerZ - hz);

      // Deep stone foundation plinth so slopes never show floating corners
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 5.2, d + 0.6), stoneMat);
      plinth.position.y = -2.45;
      plinth.receiveShadow = true;
      grp.add(plinth);

      // Stucco house walls
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), this.getStdMat(pal.wall, 0.85));
      body.position.y = wallH * 0.5 + 0.12;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = true;
      grp.add(body);

      // Pitched gabled roof (2 sloped planes + ridge cap + brick chimney)
      const roofSlope = Math.atan2(1.85, d * 0.56);
      const halfSpan = Math.hypot(d * 0.58, 1.85);
      const roofMat = this.getStdMat(pal.roof, 0.78);
      for (const s of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.24, halfSpan), roofMat);
        panel.position.set(0, wallH + 0.92, s * d * 0.28);
        panel.rotation.x = s * roofSlope;
        panel.castShadow = !this.isSoftwareGl;
        grp.add(panel);
      }
      const gable = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 1.55, d * 0.45), this.getStdMat(pal.wall, 0.88));
      gable.position.y = wallH + 0.68;
      grp.add(gable);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.85, 0.7), this.getStdMat(0x7c2d12, 0.9));
      chimney.position.set(w * 0.28, wallH + 1.85, -d * 0.16);
      grp.add(chimney);

      // Wooden front porch with twin posts & steps
      const porch = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.28, 2.0), woodMat);
      porch.position.set(0, 0.24, d * 0.5 + 0.95);
      const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.16, 2.15), roofMat);
      porchRoof.position.set(0, 2.75, d * 0.5 + 0.95);
      porchRoof.rotation.x = 0.14;
      for (const px of [-w * 0.27, w * 0.27]) {
        const pp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.45, 0.16), woodMat);
        pp.position.set(px, 1.52, d * 0.5 + 1.82);
        grp.add(pp);
      }
      grp.add(porch, porchRoof);

      // Front door & glowing windows
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.15, 0.12), this.getStdMat(pal.trim, 0.72));
      door.position.set(0, 1.24, d * 0.5 + 0.05);
      grp.add(door);
      for (const wx of [-w * 0.28, w * 0.28]) {
        const winF = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 0.12), winMat);
        winF.position.set(wx, 2.15, d * 0.5 + 0.04);
        const winB = winF.clone();
        winB.position.z = -d * 0.5 - 0.04;
        grp.add(winF, winB);
      }

      // Small yard bushes beside porch
      for (const bx of [-w * 0.44, w * 0.44]) {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), shrubMat);
        bush.position.set(bx, 0.55, d * 0.5 + 0.85);
        grp.add(bush);
      }

      this.scene.add(grp);
      // Register solid world-aligned AABB collider covering body + porch
      const rPad = Math.max(w, d) * 0.5 + 0.45;
      this.boxColliders.push({
        minX: hx - rPad,
        maxX: hx + rPad,
        minZ: hz - rPad,
        maxZ: hz + rPad,
      });
    }
  }

  private buildExtraShops3D() {
    const shopDefs: Array<{
      name: string;
      wall: number;
      awning: number;
      stripe: number;
      sign: number;
      kind: 'super' | 'farmacia' | 'tacos' | 'taller' | 'cafe' | 'ferre';
    }> = [
      { name: 'Mini-Super', wall: 0xf8fafc, awning: 0xdc2626, stripe: 0xfacc15, sign: 0xef4444, kind: 'super' },
      { name: 'Farmacia Sierra', wall: 0xf1f5f9, awning: 0x0d9488, stripe: 0xffffff, sign: 0x10b981, kind: 'farmacia' },
      { name: 'Taquería El Rey', wall: 0xfef3c7, awning: 0xea580c, stripe: 0xfef08a, sign: 0xf97316, kind: 'tacos' },
      { name: 'Taller Mecánico', wall: 0x64748b, awning: 0x1d4ed8, stripe: 0xfacc15, sign: 0x3b82f6, kind: 'taller' },
      { name: 'Panadería & Café', wall: 0xf5e6d3, awning: 0x78350f, stripe: 0xfde68a, sign: 0xf59e0b, kind: 'cafe' },
      { name: 'Ferretería Madera', wall: 0xe5e7eb, awning: 0xb91c1c, stripe: 0xd1d5db, sign: 0xdc2626, kind: 'ferre' },
    ];
    const centerX = (CX0 + PT * 5.2) * T * SCALE;
    const centerZ = (CY0 + PT * 4.2) * T * SCALE;
    // Key visible corridors: south of Military HQ, between Military HQ & Aeródromo, near Police HQ, outskirts
    const anchors: Array<[number, number]> = [
      [138 * T * SCALE, 146 * T * SCALE],
      [142 * T * SCALE, 130 * T * SCALE],
      [120 * T * SCALE, 158 * T * SCALE],
      [104 * T * SCALE, 158 * T * SCALE],
      [88 * T * SCALE, 156 * T * SCALE],
      [58 * T * SCALE, 128 * T * SCALE],
      [60 * T * SCALE, 148 * T * SCALE],
      [148 * T * SCALE, 158 * T * SCALE],
      [162 * T * SCALE, 118 * T * SCALE],
      [174 * T * SCALE, 120 * T * SCALE],
      [48 * T * SCALE, 118 * T * SCALE],
      [136 * T * SCALE, 114 * T * SCALE],
      [96 * T * SCALE, 112 * T * SCALE],
      [124 * T * SCALE, 110 * T * SCALE],
    ];
    const targetShops = this.isSoftwareGl ? 9 : 14;
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0xffd27d,
      emissiveIntensity: this.timePreset === 'noche' ? 1.25 : this.timePreset === 'atardecer' ? 0.72 : 0.14,
      roughness: 0.18,
      metalness: 0.2,
    });
    const padMat = this.getStdMat(0x475569, 0.9);
    const acMat = this.getStdMat(0x9ca3af, 0.5, 0.45);
    const placed: Array<{ x: number; z: number }> = [];

    for (let i = 0; i < anchors.length && placed.length < targetShops; i++) {
      const [ax, az] = anchors[i];
      const spot = this.findClearSpotNear(ax, az, 6.2, 5.4, 10);
      if (!spot) continue;
      if (placed.some((p) => Math.hypot(p.x - spot.x, p.z - spot.z) < 18)) continue;
      const gy = this.getTerrainHeight(spot.x, spot.z);
      if (gy < -0.15 || gy > 10) continue;

      placed.push(spot);
      const def = shopDefs[i % shopDefs.length];
      const w = def.kind === 'taller' ? 9.6 : 8.2;
      const d = def.kind === 'taller' ? 7.2 : 6.2;
      const h = def.kind === 'taller' ? 4.8 : 4.2;

      const grp = new THREE.Group();
      grp.position.set(spot.x, gy, spot.z);
      grp.rotation.y = Math.atan2(centerX - spot.x, centerZ - spot.z);

      // Asphalt parking apron out front
      const apron = new THREE.Mesh(new THREE.BoxGeometry(w + 3.2, 0.2, d + 4.8), padMat);
      apron.position.set(0, 0.02, 1.4);
      apron.receiveShadow = true;
      grp.add(apron);

      // Deep foundation plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 4.0, d + 0.4), this.getStdMat(0x57534e, 0.92));
      plinth.position.y = -1.92;
      grp.add(plinth);

      // Store body + parapet cornice
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.getStdMat(def.wall, 0.78));
      body.position.y = h * 0.5 + 0.1;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = true;
      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.5, 0.65, d + 0.5),
        this.getStdMat(def.awning, 0.6)
      );
      parapet.position.y = h + 0.35;
      grp.add(body, parapet);

      // Rooftop AC unit
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 1.2), acMat);
      ac.position.set(-w * 0.22, h + 0.98, -d * 0.15);
      grp.add(ac);

      // Glowing storefront window / garage bay
      const winW = def.kind === 'taller' ? w * 0.58 : w * 0.66;
      const winH = def.kind === 'taller' ? 2.75 : 2.15;
      const frontWin = new THREE.Mesh(
        new THREE.BoxGeometry(winW, winH, 0.14),
        def.kind === 'taller' ? this.getStdMat(0x1e293b, 0.55, 0.45) : glassMat
      );
      frontWin.position.set(0, winH * 0.5 + 0.35, d * 0.5 + 0.04);
      grp.add(frontWin);

      // Striped projecting awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.6, 0.22, 2.2),
        this.getStdMat(def.awning, 0.62)
      );
      awning.position.set(0, 3.05, d * 0.5 + 1.05);
      awning.rotation.x = 0.18;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.64, 0.24, 0.72),
        this.getStdMat(def.stripe, 0.62)
      );
      stripe.position.set(0, 3.05, d * 0.5 + 1.05);
      stripe.rotation.x = 0.18;
      grp.add(awning, stripe);

      // Lit storefront sign bar (glows warmly day/night)
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.62, 0.42, 0.22),
        new THREE.MeshBasicMaterial({ color: def.sign })
      );
      sign.position.set(0, h + 0.45, d * 0.5 + 0.28);
      grp.add(sign);

      // Pharmacy glowing cross or workshop stacked tires
      if (def.kind === 'farmacia') {
        const crossMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
        const cV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.16), crossMat);
        cV.position.set(w * 0.36, h + 0.45, d * 0.5 + 0.34);
        const cH = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.16), crossMat);
        cH.position.copy(cV.position);
        grp.add(cV, cH);
      } else if (def.kind === 'taller') {
        const tireMat = this.getStdMat(0x18181b, 0.92);
        for (let t = 0; t < 3; t++) {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.28, 10), tireMat);
          tire.position.set(w * 0.42, 0.24 + t * 0.28, d * 0.5 + 1.3);
          grp.add(tire);
        }
      }

      this.scene.add(grp);
      const rPad = Math.max(w, d) * 0.5 + 0.5;
      this.boxColliders.push({
        minX: spot.x - rPad,
        maxX: spot.x + rPad,
        minZ: spot.z - rPad,
        maxZ: spot.z + rPad,
      });
    }
  }

  private buildAmbientMotes3D() {
    const grp = new THREE.Group();
    const count = this.isSoftwareGl ? 16 : 30;
    const isNight = this.timePreset === 'noche' || this.timePreset === 'atardecer';
    const mat = new THREE.MeshBasicMaterial({
      color: isNight ? 0xfde047 : 0xfef3c7,
      transparent: true,
      opacity: isNight ? 0.82 : 0.45,
    });
    const geo = new THREE.SphereGeometry(0.08, 4, 4);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      const ox = (Math.random() - 0.5) * 44;
      const oy = 0.9 + Math.random() * 6.5;
      const oz = (Math.random() - 0.5) * 44;
      m.position.set(ox, oy, oz);
      grp.add(m);
      this.ambientMotes.push({
        mesh: m,
        ox,
        oy,
        oz,
        phase: Math.random() * Math.PI * 2,
        speed: 0.45 + Math.random() * 0.75,
      });
    }
    this.ambientMoteGroup = grp;
    this.scene.add(grp);
  }

  private rebuildSpatialGrids() {
    this.propGrid.clear();
    this.boxGrid.clear();
    const CELL = 16;
    const key = (cx: number, cz: number) => cx * 4096 + cz;

    for (const p of this.propColliders) {
      const cx0 = Math.floor((p.x - p.r) / CELL);
      const cx1 = Math.floor((p.x + p.r) / CELL);
      const cz0 = Math.floor((p.z - p.r) / CELL);
      const cz1 = Math.floor((p.z + p.r) / CELL);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const k = key(cx, cz);
          let arr = this.propGrid.get(k);
          if (!arr) {
            arr = [];
            this.propGrid.set(k, arr);
          }
          arr.push(p);
        }
      }
    }

    for (const b of this.boxColliders) {
      const cx0 = Math.floor(b.minX / CELL);
      const cx1 = Math.floor(b.maxX / CELL);
      const cz0 = Math.floor(b.minZ / CELL);
      const cz1 = Math.floor(b.maxZ / CELL);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const k = key(cx, cz);
          let arr = this.boxGrid.get(k);
          if (!arr) {
            arr = [];
            this.boxGrid.set(k, arr);
          }
          arr.push(b);
        }
      }
    }
  }

  private buildCharacterMesh(
    shirt: string,
    pants: string,
    skin: string,
    hat: string,
    isPlayer: boolean,
    uniform: 'civil' | 'pol' | 'mil' = 'civil'
  ) {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    group.add(shadow);

    const legMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pants), roughness: 0.86 });
    const legGeo = new THREE.BoxGeometry(0.36, 1.05, 0.36);
    const legL = new THREE.Mesh(legGeo, legMat);
    legL.position.set(0, 0.52, -0.22);
    const legR = new THREE.Mesh(legGeo, legMat);
    legR.position.set(0, 0.52, 0.22);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.08, 0.88),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(shirt), roughness: 0.72 })
    );
    torso.position.y = 1.56;
    torso.castShadow = !this.isSoftwareGl;

    const armGeo = new THREE.BoxGeometry(0.28, 0.92, 0.28);
    const armColor = uniform === 'civil' ? skin : shirt;
    const armMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(armColor), roughness: 0.68 });
    const armL = new THREE.Mesh(armGeo, armMat);
    armL.position.set(0.05, 1.52, -0.58);
    const armR = new THREE.Mesh(armGeo, armMat);
    armR.position.set(0.05, 1.52, 0.58);

    // Tactical gloves for Police & Military uniforms
    if (uniform !== 'civil') {
      const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
      const glL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.3), gloveMat);
      glL.position.y = -0.36;
      const glR = glL.clone();
      armL.add(glL);
      armR.add(glR);
    }

    // Detailed uniform accessories (duty belt, badge, epaulets, plate-carrier vest, boots)
    if (uniform === 'pol') {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.94), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 }));
      belt.position.y = 1.12;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.2), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.85, roughness: 0.22 }));
      buckle.position.set(0.31, 1.12, 0);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.18), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.28 }));
      badge.position.set(0.31, 1.72, -0.2);
      const epL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.22), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
      epL.position.set(0, 2.11, -0.34);
      const epR = epL.clone();
      epR.position.z = 0.34;
      group.add(belt, buckle, badge, epL, epR);
    } else if (uniform === 'mil') {
      const vestMat = new THREE.MeshStandardMaterial({ color: 0x2c3622, roughness: 0.88 });
      const vest = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.82, 0.94), vestMat);
      vest.position.y = 1.62;
      const pouchMat = new THREE.MeshStandardMaterial({ color: 0x3b492e, roughness: 0.88 });
      for (const pz of [-0.26, 0, 0.26]) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.18), pouchMat);
        pouch.position.set(0.36, 1.48, pz);
        group.add(pouch);
      }
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.96), new THREE.MeshStandardMaterial({ color: 0x1f2419, roughness: 0.85 }));
      belt.position.y = 1.12;
      const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
      const bL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.4), bootMat);
      bL.position.set(0.02, -0.4, 0);
      const bR = bL.clone();
      legL.add(bL);
      legR.add(bR);
      group.add(vest, belt);
    }

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.56, 0.56),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(skin), roughness: 0.66 })
    );
    head.position.y = 2.42;
    head.castShadow = !this.isSoftwareGl;

    if (uniform === 'pol') {
      // Dark navy police peaked cap with gold emblem
      const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 }));
      capBase.position.y = 2.8;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.52), new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.35 }));
      visor.position.set(0.24, 2.68, 0);
      const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.25 }));
      emblem.position.set(0.33, 2.82, 0);
      group.add(capBase, visor, emblem);
    } else if (uniform === 'mil') {
      // Olive tactical military helmet with NVG mount
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0x364528, roughness: 0.75 }));
      dome.position.y = 2.66;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0x26311c, roughness: 0.78 }));
      rim.position.y = 2.66;
      const nvg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.4 }));
      nvg.position.set(0.38, 2.74, 0);
      group.add(dome, rim, nvg);
    } else if (hat) {
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.56, 0.1, 10),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(hat), roughness: 0.8 })
      );
      brim.position.y = 2.72;
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(hat), roughness: 0.78 })
      );
      crown.position.y = 2.86;
      group.add(brim, crown);
    } else {
      const hair = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.2, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9 })
      );
      hair.position.y = 2.74;
      group.add(hair);
    }

    let weaponAnchor: THREE.Group | undefined;
    if (isPlayer) {
      // Tactical backpack + dynamic weapon anchor attached to right arm + muzzle flash
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.68, 0.58),
        new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.82 })
      );
      pack.position.set(-0.42, 1.58, 0);
      group.add(pack);

      weaponAnchor = new THREE.Group();
      weaponAnchor.position.set(0.05, -0.4, 0.04);
      weaponAnchor.rotation.z = -Math.PI / 2;
      armR.add(weaponAnchor);

      const muzzle = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9 })
      );
      muzzle.position.set(0.45, 0.04, 0);
      muzzle.visible = false;
      this.muzzleMesh = muzzle;
      weaponAnchor.add(muzzle);
    }

    group.add(legL, legR, torso, armL, armR, head);
    return { group, parts: { legL, legR, armL, armR, weaponAnchor } };
  }

  private buildVehicleActor(iv: InitVehicle3D, isTraffic: boolean): VehicleActor {
    const group = new THREE.Group();
    const len = iv.len * SCALE;
    const wid = iv.wid * SCALE;
    const isMoto = iv.kind === 'moto';
    const isTruck = iv.kind === 'truck';
    const isPickup = iv.kind === 'pickup';
    const isPol = iv.kind === 'pol';
    const isAmb = iv.kind === 'amb';
    const isMil = iv.kind === 'mil';
    const isSport = iv.kind === 'sport';

    // Contact shadow plane
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(len + 1.4, wid + 1.2),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    group.add(shadow);

    // Metallic body paint & shared lightweight interior/glass materials (avoids clearcoat overdraw in 1st-person)
    const bodyMat = this.getStdMat(iv.c, isSport ? 0.18 : 0.34, isSport ? 0.72 : 0.45);
    const glassMat = this.sharedVehicleGlassMat;
    const interiorDarkMat = this.getStdMat(0x1e2229, 0.88, 0.08);
    const seatMat = this.getStdMat(isSport ? 0x3b181c : isPickup || isMil ? 0x3a3228 : 0x2a2f38, 0.84, 0.05);
    const dashClusterMat = new THREE.MeshStandardMaterial({
      map: this.dashTex,
      emissiveMap: this.dashTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.35,
    });
    const tireMat = this.getStdMat(0x1a1c20, 0.9, 0.05);
    const rimMat = this.getStdMat(0xcbd5e1, 0.25, 0.85);

    const bodyH = isMoto ? 0.62 : isTruck ? 1.15 : 0.78;
    const wheels: THREE.Mesh[] = [];
    const frontWheels: THREE.Group[] = [];
    let steeringWheel: THREE.Group | undefined;
    let dashMesh: THREE.Mesh | undefined;
    const cockpitEyeLocal = new THREE.Vector3(0, 1.85, 0);
    let driverSeatPos = new THREE.Vector3(0, 0.85, 0);

    if (isMoto) {
      // Motorcycle frame, engine, fuel tank, leather saddle, handlebars & digital gauge pod
      const frame = new THREE.Mesh(new THREE.BoxGeometry(len * 0.72, 0.36, wid * 0.48), interiorDarkMat);
      frame.position.set(0, 0.62, 0);
      frame.castShadow = !this.isSoftwareGl;
      const tank = new THREE.Mesh(new THREE.BoxGeometry(len * 0.32, 0.34, wid * 0.56), bodyMat);
      tank.position.set(len * 0.12, 0.92, 0);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(len * 0.34, 0.16, wid * 0.46), seatMat);
      seat.position.set(-len * 0.16, 0.86, 0);
      const forkPivot = new THREE.Group();
      forkPivot.position.set(len * 0.28, 1.05, 0);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 8), rimMat);
      stem.position.set(0.04, -0.18, 0);
      stem.rotation.z = -0.35;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, wid * 1.15, 8), rimMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(0, 0.08, 0);
      const dashPod = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.28), dashClusterMat);
      dashPod.position.set(0.08, 0.14, 0);
      dashPod.rotation.z = -0.45;
      dashMesh = dashPod;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.34), glassMat);
      visor.position.set(0.16, 0.24, 0);
      visor.rotation.z = -0.55;
      visor.renderOrder = 4;
      forkPivot.add(stem, bar, dashPod, visor);
      steeringWheel = forkPivot;
      group.add(frame, tank, seat, forkPivot);
      cockpitEyeLocal.set(-len * 0.12, 1.56, 0);
      driverSeatPos.set(-len * 0.18, 0.96, 0);
    } else {
      // Open-cockpit chassis: lower floor pan + front hood + rear deck/bed + side doors (cockpit stays hollow!)
      const cabLen = isPickup || isTruck ? len * 0.44 : len * 0.58;
      const cabX = isPickup || isTruck ? len * 0.12 : -len * 0.04;
      const cabH = isTruck ? 1.15 : isSport ? 0.68 : 0.88;
      const floorY = 0.44;
      const beltY = floorY + bodyH * 0.78;
      const hoodLen = Math.max(0.4, len / 2 - (cabX + cabLen / 2));
      const rearLen = Math.max(0.4, cabX - cabLen / 2 - (-len / 2));

      // Floor pan & bumpers
      const floorPan = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.16, wid * 0.94), interiorDarkMat);
      floorPan.position.set(0, floorY, 0);
      floorPan.receiveShadow = true;
      const bumperGeo = new THREE.BoxGeometry(0.22, 0.28, wid * 1.02);
      const frontBumper = new THREE.Mesh(bumperGeo, interiorDarkMat);
      frontBumper.position.set(len / 2 + 0.02, floorY + 0.12, 0);
      const rearBumper = new THREE.Mesh(bumperGeo, interiorDarkMat);
      rearBumper.position.set(-len / 2 - 0.02, floorY + 0.12, 0);
      group.add(floorPan, frontBumper, rearBumper);

      // Front engine hood & grille
      const hood = new THREE.Mesh(new THREE.BoxGeometry(hoodLen, bodyH * 0.78, wid), bodyMat);
      hood.position.set(cabX + cabLen / 2 + hoodLen / 2, floorY + bodyH * 0.39, 0);
      hood.castShadow = !this.isSoftwareGl;
      hood.receiveShadow = true;
      group.add(hood);

      // Rear trunk/cargo area
      const rearH = isPickup ? bodyH * 0.56 : isTruck || isAmb ? bodyH + cabH * 0.92 : bodyH * 0.78;
      const rearBody = new THREE.Mesh(new THREE.BoxGeometry(rearLen, rearH, wid), isAmb ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }) : bodyMat);
      rearBody.position.set(-len / 2 + rearLen / 2, floorY + rearH / 2, 0);
      rearBody.castShadow = !this.isSoftwareGl;
      rearBody.receiveShadow = true;
      group.add(rearBody);

      if (isPickup || isTruck) {
        const bedFloor = new THREE.Mesh(
          new THREE.BoxGeometry(rearLen * 0.86, 0.14, wid * 0.82),
          interiorDarkMat
        );
        bedFloor.position.set(-len / 2 + rearLen / 2, floorY + bodyH * 0.55, 0);
        group.add(bedFloor);
      }

      // Thin left & right side door skins + rear cabin bulkhead (so cockpit inside is completely hollow & open!)
      const doorSkinGeo = new THREE.BoxGeometry(cabLen + 0.08, bodyH * 0.76, 0.14);
      const doorL = new THREE.Mesh(doorSkinGeo, bodyMat);
      doorL.position.set(cabX, floorY + bodyH * 0.38, -wid / 2 + 0.07);
      const doorR = new THREE.Mesh(doorSkinGeo, bodyMat);
      doorR.position.set(cabX, floorY + bodyH * 0.38, wid / 2 - 0.07);
      const firewall = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH * 0.76, wid * 0.88), interiorDarkMat);
      firewall.position.set(cabX + cabLen / 2, floorY + bodyH * 0.38, 0);
      const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyH * 0.76, wid * 0.88), interiorDarkMat);
      rearWall.position.set(cabX - cabLen / 2, floorY + bodyH * 0.38, 0);
      group.add(doorL, doorR, firewall, rearWall);

      // INTERIOR COCKPIT: Seats, Center Console, Shifter, Dashboard + Lit Gauges, Steering Wheel!
      const seatZ = wid * 0.22;
      const frontSeatX = cabX + cabLen * 0.02;
      for (const sz of [-seatZ, seatZ]) {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.52), seatMat);
        cushion.position.set(frontSeatX, floorY + 0.22, sz);
        const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.5), seatMat);
        backRest.position.set(frontSeatX - 0.24, floorY + 0.56, sz);
        backRest.rotation.z = 0.18;
        const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.26), seatMat);
        headRest.position.set(frontSeatX - 0.29, floorY + 0.94, sz);
        group.add(cushion, backRest, headRest);
      }

      // Rear passenger bench (sedans/taxis/SUVs/police/military)
      if (!isPickup && !isTruck && cabLen > 1.75) {
        const rBench = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, wid * 0.72), seatMat);
        rBench.position.set(cabX - cabLen * 0.28, floorY + 0.24, 0);
        const rBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, wid * 0.72), seatMat);
        rBack.position.set(cabX - cabLen * 0.42, floorY + 0.55, 0);
        rBack.rotation.z = 0.14;
        group.add(rBench, rBack);
      }

      // Center tunnel console & gear shifter lever
      const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.48, 0.26, 0.24), interiorDarkMat);
      consoleBox.position.set(cabX + cabLen * 0.14, floorY + 0.2, 0);
      const shifterStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.24, 6), rimMat);
      shifterStalk.position.set(cabX + cabLen * 0.18, floorY + 0.42, 0);
      shifterStalk.rotation.z = -0.15;
      const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), interiorDarkMat);
      shifterKnob.position.set(cabX + cabLen * 0.2, floorY + 0.54, 0);
      group.add(consoleBox, shifterStalk, shifterKnob);

      // Dashboard cowl + glowing speedometer/GPS cluster + Police MDT
      const dashX = cabX + cabLen * 0.36;
      const dashBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, wid * 0.84), interiorDarkMat);
      dashBody.position.set(dashX, beltY + 0.06, 0);
      const gaugePanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, wid * 0.68), dashClusterMat);
      gaugePanel.position.set(dashX - 0.19, beltY + 0.1, -wid * 0.04);
      gaugePanel.rotation.z = 0.22;
      dashMesh = gaugePanel;
      group.add(dashBody, gaugePanel);

      if (isPol) {
        const mdt = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.22, 0.3),
          new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
        );
        mdt.position.set(dashX - 0.24, beltY + 0.2, 0.04);
        mdt.rotation.y = -0.22;
        group.add(mdt);
      }

      // Animated 3-Spoke Steering Wheel in driver position (local -Z)
      const wheelTilt = new THREE.Group();
      wheelTilt.position.set(dashX - 0.24, beltY + 0.15, -seatZ);
      wheelTilt.rotation.z = 0.36;
      const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.26, 8), interiorDarkMat);
      colShaft.rotation.z = Math.PI / 2;
      colShaft.position.x = 0.12;
      wheelTilt.add(colShaft);

      const wheelSpinner = new THREE.Group();
      const rimGeoSteer = new THREE.TorusGeometry(0.21, 0.026, 8, 18);
      rimGeoSteer.rotateY(Math.PI / 2);
      const steerRim = new THREE.Mesh(rimGeoSteer, interiorDarkMat);
      const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10), interiorDarkMat);
      steerHub.rotation.z = Math.PI / 2;
      const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 0.035), rimMat);
      spokeV.position.y = -0.1;
      const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.4), rimMat);
      wheelSpinner.add(steerRim, steerHub, spokeV, spokeH);
      wheelTilt.add(wheelSpinner);
      steeringWheel = wheelSpinner;
      group.add(wheelTilt);

      // Roof Pillars (A, B, C) + Roof Cap + Mirrors
      const roofY = beltY + cabH;
      const roofLen = cabLen * 0.82;
      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(roofLen, 0.12, wid * 0.86),
        isPol ? new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 }) : bodyMat
      );
      roofCap.position.set(cabX - cabLen * 0.04, roofY, 0);
      roofCap.castShadow = !this.isSoftwareGl;
      group.add(roofCap);

      const pillarMat = interiorDarkMat;
      const aLen = Math.hypot(cabLen * 0.16, cabH);
      const aTilt = Math.atan2(cabLen * 0.16, cabH);
      for (const side of [-1, 1]) {
        const pz = side * (wid * 0.41);
        // Slanted A-pillar
        const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, aLen, 0.09), pillarMat);
        aPillar.position.set(cabX + cabLen * 0.41, beltY + cabH * 0.5, pz);
        aPillar.rotation.z = aTilt;
        // B-pillar
        const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, cabH, 0.08), pillarMat);
        bPillar.position.set(cabX - cabLen * 0.04, beltY + cabH * 0.5, pz);
        // Rear C-pillar
        const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, cabH, 0.1), pillarMat);
        cPillar.position.set(cabX - cabLen * 0.44, beltY + cabH * 0.5, pz);
        // Exterior wing mirror
        const wingM = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.18), bodyMat);
        wingM.position.set(cabX + cabLen * 0.34, beltY + 0.12, side * (wid * 0.54));
        group.add(aPillar, bPillar, cPillar, wingM);
      }

      // Interior rearview mirror mounted under top of windshield
      const rvMirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.24), interiorDarkMat);
      rvMirror.position.set(cabX + cabLen * 0.28, roofY - 0.14, 0);
      group.add(rvMirror);

      // Transparent Optical Glass Windshields & Side Windows (depthWrite=false so interiors shine through!)
      const wsMesh = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.82, aLen), glassMat);
      wsMesh.position.set(cabX + cabLen * 0.41, beltY + cabH * 0.5, 0);
      wsMesh.rotation.order = 'YXZ';
      wsMesh.rotation.y = Math.PI / 2;
      wsMesh.rotation.x = -aTilt;
      wsMesh.renderOrder = 4;

      const rwMesh = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.8, cabH * 0.92), glassMat);
      rwMesh.position.set(cabX - cabLen * 0.46, beltY + cabH * 0.5, 0);
      rwMesh.rotation.y = Math.PI / 2;
      rwMesh.renderOrder = 4;

      const sideGlassGeo = new THREE.PlaneGeometry(cabLen * 0.78, cabH * 0.82);
      const sideGlassL = new THREE.Mesh(sideGlassGeo, glassMat);
      sideGlassL.position.set(cabX - cabLen * 0.02, beltY + cabH * 0.48, -wid * 0.42);
      sideGlassL.renderOrder = 4;
      const sideGlassR = new THREE.Mesh(sideGlassGeo, glassMat);
      sideGlassR.position.set(cabX - cabLen * 0.02, beltY + cabH * 0.48, wid * 0.42);
      sideGlassR.renderOrder = 4;
      group.add(wsMesh, rwMesh, sideGlassL, sideGlassR);

      // Sport racing stripe & spoiler
      if (isSport) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(hoodLen + 0.02, bodyH * 0.8, 0.42),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
        );
        stripe.position.copy(hood.position);
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, wid * 0.94), bodyMat);
        spoiler.position.set(-len * 0.44, beltY + 0.55, 0);
        group.add(stripe, spoiler);
      }

      // Taxi roof sign
      if (iv.kind === 'taxi') {
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.34, 1.15),
          new THREE.MeshStandardMaterial({ color: 0xf5d442, emissive: 0x5c4a08, roughness: 0.3 })
        );
        sign.position.set(cabX - cabLen * 0.04, roofY + 0.22, 0);
        group.add(sign);
      }

      // Military roof turret
      if (isMil) {
        const tBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.7, 0.82, 0.45, 8),
          new THREE.MeshStandardMaterial({ color: 0x37432a, roughness: 0.78 })
        );
        tBase.position.set(cabX - cabLen * 0.04, roofY + 0.28, 0);
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 2.2, 6),
          new THREE.MeshStandardMaterial({ color: 0x1c2218, metalness: 0.7, roughness: 0.35 })
        );
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(cabX + 1.1, roofY + 0.32, 0);
        group.add(tBase, barrel);
      }

      // Exact driver-seat eye coordinate looking over the steering wheel & dashboard through windshield
      cockpitEyeLocal.set(frontSeatX - 0.06, floorY + 0.98 + cabH * 0.28, -seatZ);
      driverSeatPos.set(frontSeatX - 0.02, floorY + 0.56, -seatZ);
    }

    // Wheels (front wheels wrapped in steering pivots!)
    const wRadius = isMoto ? 0.46 : isTruck ? 0.62 : 0.48;
    const wheelGeo = new THREE.CylinderGeometry(wRadius, wRadius, 0.38, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wRadius * 0.56, wRadius * 0.56, 0.4, 8);
    rimGeo.rotateX(Math.PI / 2);
    const wPositions = isMoto
      ? [[len * 0.34, 0, true], [-len * 0.34, 0, false]] as const
      : [
          [len * 0.32, wid * 0.52, true],
          [len * 0.32, -wid * 0.52, true],
          [-len * 0.32, wid * 0.52, false],
          [-len * 0.32, -wid * 0.52, false],
        ] as const;
    for (const [wx, wz, isFront] of wPositions) {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      tire.add(rim);
      if (isFront) {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(wx, wRadius, wz);
        steerPivot.add(tire);
        group.add(steerPivot);
        frontWheels.push(steerPivot);
      } else {
        tire.position.set(wx, wRadius, wz);
        group.add(tire);
      }
      wheels.push(tire);
    }

    // Headlights & brake lights
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8d6,
      emissive: 0xffe494,
      emissiveIntensity: this.timePreset === 'noche' ? 1.8 : 0.2,
    });
    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.25,
    });
    const hlGeo = new THREE.BoxGeometry(0.14, 0.28, 0.55);
    for (const side of isMoto ? [0] : [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(len / 2 + 0.02, 0.78, side * (wid * 0.32));
      const bl = new THREE.Mesh(hlGeo, brakeMat);
      bl.position.set(-len / 2 - 0.02, 0.78, side * (wid * 0.32));
      group.add(hl, bl);
    }

    // Soft additive headlight cone for night/sunset driving
    const beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(4.2, 18, 10, 1, true);
    beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(len / 2 + 9, 0.85, 0);
    beamGroup.add(beamMesh);
    beamGroup.visible = this.timePreset === 'noche' || this.timePreset === 'atardecer';
    group.add(beamGroup);

    // Police & Ambulance siren lightbar
    let sirenRedMat: THREE.MeshStandardMaterial | undefined;
    let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
    if (isPol || isAmb) {
      sirenRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1f1f, emissiveIntensity: 0.3 });
      sirenBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.3 });
      const barY = isAmb ? 2.48 : 2.18;
      const lr = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.72), sirenRedMat);
      lr.position.set(0.15, barY, -0.38);
      const lb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.72), sirenBlueMat);
      lb.position.set(0.15, barY, 0.38);
      group.add(lr, lb);
    }

    // Real visible seated drivers inside vehicles (NPC traffic driver + player driver for 3rd-person view)
    const hasDriver = isTraffic || isPol || isAmb;
    const npcShirt =
      isPol ? '#1e3a8a' : isMil ? '#3f4f32' : isAmb ? '#e11d48' : iv.kind === 'taxi' ? '#eab308' : ['#dc2626', '#2563eb', '#16a34a', '#9333ea', '#475569'][iv.id % 5];
    const driverGroup = this.buildSeatedDriverMesh(
      npcShirt,
      ['#e5bc9c', '#d9ab86', '#c68f65', '#b07b53'][iv.id % 4],
      isPol || isMil ? '#172554' : iv.kind === 'taxi' ? '#1e293b' : undefined
    );
    driverGroup.position.copy(driverSeatPos);
    driverGroup.visible = hasDriver;
    group.add(driverGroup);

    const playerDriverGroup = this.buildSeatedDriverMesh(this.playerShirtColor, this.playerSkinColor);
    playerDriverGroup.position.copy(driverSeatPos);
    playerDriverGroup.visible = false;
    group.add(playerDriverGroup);

    const x = iv.x * SCALE;
    const z = iv.y * SCALE;
    group.position.set(x, this.getTerrainHeight(x, z), z);
    group.rotation.y = -iv.a;

    const maxHp = isTruck || isMil ? 180 : 120;
    const maxSpeed = isSport ? 44 : isMoto ? 40 : isPol ? 36 : isTruck ? 24 : 31;
    const maxFuel = isTruck || isMil ? 130 : isMoto ? 60 : 100;
    const initFuel = maxFuel * (0.62 + ((iv.id * 17) % 38) / 100);
    return {
      id: iv.id,
      kind: iv.kind,
      label: iv.label,
      x,
      z,
      yaw: iv.a,
      speed: 0,
      steer: 0,
      len,
      wid,
      group,
      wheels,
      frontWheels,
      steeringWheel,
      cockpitEyeLocal,
      headlightMat,
      brakeMat,
      sirenRedMat,
      sirenBlueMat,
      beamGroup,
      lightsOn: this.timePreset === 'noche' || this.timePreset === 'atardecer',
      sirenOn: false,
      maxSpeed,
      hp: maxHp,
      maxHp,
      fuel: initFuel,
      maxFuel,
      dead: false,
      smokeCd: 0,
      isTraffic,
      hasDriver,
      driverGroup,
      playerDriverGroup,
      dashMesh,
      dashStaticMat: dashClusterMat,
      trafficDir: Math.random() < 0.5 ? 1 : -1,
      trafficAxis: Math.abs(Math.cos(iv.a)) > 0.5 ? 'x' : 'z',
      mass: isTruck || isMil ? 3.2 : isAmb || isPol ? 1.85 : isPickup ? 1.7 : isSport ? 1.1 : isMoto ? 0.48 : 1.35,
      suspPitch: 0,
      suspRoll: 0,
      spinVel: 0,
      prevSpeed: 0,
      fireCd: 0,
    };
  }

  private buildSeatedDriverMesh(shirt: string, skin: string, capColor?: string): THREE.Group {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.42), this.getStdMat(shirt, 0.8));
    torso.position.set(0, 0.28, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), this.getStdMat(skin, 0.7));
    head.position.set(0.02, 0.68, 0);
    const armMat = this.getStdMat(shirt, 0.8);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), armMat);
    armL.position.set(0.18, 0.42, -0.2);
    armL.rotation.z = 0.22;
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), armMat);
    armR.position.set(0.18, 0.42, 0.2);
    armR.rotation.z = 0.22;
    g.add(torso, head, armL, armR);
    if (capColor) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.26), this.getStdMat(capColor, 0.65));
      cap.position.set(0.04, 0.82, 0);
      g.add(cap);
    }
    return g;
  }

  private drawLiveDashboard(
    kmh: number,
    fuelPct: number,
    gear: string,
    rpmNorm: number,
    lightsOn: boolean,
    sirenOn: boolean,
    lowFuel: boolean
  ) {
    const ctx = this.activeDashCtx;
    const w = 256;
    const h = 96;
    ctx.fillStyle = '#070b10';
    ctx.fillRect(0, 0, w, h);

    // Subtle bezel border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Helper for sweeping analog dials
    const drawDial = (cx: number, cy: number, r: number, val01: number, color: string, label: string) => {
      const a0 = Math.PI * 0.78;
      const a1 = Math.PI * 2.22;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * Math.max(0, Math.min(1, val01)));
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.stroke();

      const na = a0 + (a1 - a0) * Math.max(0, Math.min(1, val01));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * (r - 6), cy + Math.sin(na) * (r - 6));
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + r * 0.65);
    };

    // RPM dial (left) & Speedometer dial (right)
    drawDial(54, 52, 34, rpmNorm, rpmNorm > 0.82 ? '#ef4444' : '#38bdf8', 'RPM');
    drawDial(202, 52, 34, kmh / 180, '#f5b841', 'KM/H');

    // Center digital readout: Speed + Gear
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(kmh)}`, 128, 36);

    ctx.fillStyle = '#f5b841';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(gear, 128, 54);

    // Fuel gauge bar (live gasolina!)
    const f01 = Math.max(0, Math.min(1, fuelPct / 100));
    const bx = 94;
    const by = 64;
    const bw = 68;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, bw, 11);
    ctx.fillStyle = f01 < 0.2 ? '#ef4444' : f01 < 0.45 ? '#f59e0b' : '#22c55e';
    ctx.fillRect(bx, by, bw * f01, 11);
    ctx.fillStyle = lowFuel ? '#ef4444' : '#cbd5e1';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`GAS ${Math.round(fuelPct)}%`, 128, 88);

    // Status indicators (lights / siren)
    if (lightsOn) {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(10, 10, 10, 6);
    }
    if (sirenOn && Math.floor(this.elapsed * 8) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(w - 20, 10, 10, 6);
    }

    this.activeDashTex.needsUpdate = true;
  }

  private buildFauna3D() {
    const centerX = CX0 * T * SCALE + PT * 6 * T * SCALE;
    const centerZ = CY0 * T * SCALE + PT * 4.5 * T * SCALE;

    const addAnimal = (kind: FaunaActor3D['kind'], x: number, z: number, color: number) => {
      const grp = new THREE.Group();
      const legs: THREE.Mesh[] = [];
      let wingL: THREE.Mesh | undefined;
      let wingR: THREE.Mesh | undefined;

      if (kind === 'bird') {
        const bodyMat = this.getStdMat(color, 0.8);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.2), bodyMat);
        wingL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.55), bodyMat);
        wingL.position.set(0, 0.04, -0.32);
        wingR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.55), bodyMat);
        wingR.position.set(0, 0.04, 0.32);
        grp.add(body, wingL, wingR);
      } else if (kind === 'duck') {
        const bodyMat = this.getStdMat(color, 0.84);
        const headMat = this.getStdMat(0x1b5e3a, 0.78);
        const billMat = this.getStdMat(0xf59e0b, 0.7);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.34), bodyMat);
        body.position.y = 0.08;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), headMat);
        head.position.set(0.24, 0.25, 0);
        const bill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.14), billMat);
        bill.position.set(0.4, 0.22, 0);
        grp.add(body, head, bill);
      } else if (kind === 'fish') {
        const fishMat = this.getStdMat(color, 0.35, 0.25);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.12), fishMat);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.05), fishMat);
        tail.position.set(-0.3, 0, 0);
        grp.add(body, tail);
      } else {
        const isCow = kind === 'cow';
        const isHorse = kind === 'horse';
        const isDeer = kind === 'deer';
        const isRabbit = kind === 'rabbit';
        const isCoyote = kind === 'coyote';
        const bodyLen = isHorse ? 1.85 : isCow ? 1.7 : isDeer ? 1.25 : isCoyote ? 1.05 : isRabbit ? 0.38 : 0.72;
        const bodyH = isHorse ? 0.74 : isCow ? 0.82 : isDeer ? 0.56 : isCoyote ? 0.42 : isRabbit ? 0.22 : 0.34;
        const bodyW = isHorse ? 0.68 : isCow ? 0.85 : isDeer ? 0.48 : isCoyote ? 0.36 : isRabbit ? 0.22 : 0.32;
        const legH = isHorse ? 1.05 : isCow ? 0.72 : isDeer ? 0.78 : isCoyote ? 0.46 : isRabbit ? 0.14 : 0.32;
        const mat = this.getStdMat(color, 0.88);
        const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, bodyH, bodyW), mat);
        body.position.set(0, legH + bodyH * 0.45, 0);
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(
            isHorse ? 0.52 : isCow ? 0.46 : isDeer ? 0.36 : isCoyote ? 0.32 : isRabbit ? 0.18 : 0.24,
            isHorse ? 0.34 : isCow ? 0.42 : isDeer ? 0.28 : isCoyote ? 0.24 : isRabbit ? 0.16 : 0.22,
            isHorse ? 0.32 : isCow ? 0.44 : isDeer ? 0.28 : isCoyote ? 0.24 : isRabbit ? 0.16 : 0.24
          ),
          mat
        );
        head.position.set(
          bodyLen * 0.5 + (isHorse ? 0.24 : isRabbit ? 0.08 : 0.12),
          legH + bodyH * (isHorse ? 1.15 : isDeer ? 0.98 : 0.65),
          0
        );
        grp.add(body, head);
        if (isRabbit) {
          for (const side of [-1, 1]) {
            const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.05), mat);
            ear.position.set(head.position.x - 0.02, head.position.y + 0.16, side * 0.05);
            grp.add(ear);
          }
        }
        if (isCoyote) {
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.12), this.getStdMat(0x5c4632, 0.9));
          tail.position.set(-bodyLen * 0.6, legH + bodyH * 0.42, 0);
          tail.rotation.z = 0.35;
          grp.add(tail);
        }
        if (isHorse) {
          const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.28), mat);
          neck.position.set(bodyLen * 0.44, legH + bodyH * 0.82, 0);
          neck.rotation.z = -0.35;
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), this.getStdMat(0x1f2937, 0.9));
          tail.position.set(-bodyLen * 0.52, legH + 0.12, 0);
          grp.add(neck, tail);
        }
        if (isDeer) {
          const antlerMat = this.getStdMat(0xd6c7a9, 0.85);
          for (const side of [-1, 1]) {
            const ant = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), antlerMat);
            ant.position.set(head.position.x, head.position.y + 0.26, side * 0.1);
            grp.add(ant);
          }
        }
        const legGeo = new THREE.BoxGeometry(isCow ? 0.18 : isHorse ? 0.14 : isRabbit ? 0.07 : 0.11, legH, isCow ? 0.18 : isHorse ? 0.14 : isRabbit ? 0.07 : 0.11);
        for (const [lx, lz] of [
          [bodyLen * 0.32, bodyW * 0.32],
          [bodyLen * 0.32, -bodyW * 0.32],
          [-bodyLen * 0.32, bodyW * 0.32],
          [-bodyLen * 0.32, -bodyW * 0.32],
        ]) {
          const leg = new THREE.Mesh(legGeo, mat);
          leg.position.set(lx, legH * 0.5, lz);
          legs.push(leg);
          grp.add(leg);
        }
      }

      const gy = this.getTerrainHeight(x, z);
      const y = kind === 'bird' ? gy + 16 + Math.random() * 14 : kind === 'duck' ? -0.34 : kind === 'fish' ? -0.78 : gy;
      grp.position.set(x, y, z);
      this.scene.add(grp);
      this.fauna.push({
        kind,
        x,
        y,
        z,
        homeX: x,
        homeZ: z,
        yaw: Math.random() * Math.PI * 2,
        speed:
          kind === 'bird'
            ? 11 + Math.random() * 5
            : kind === 'horse'
              ? 5.4
              : kind === 'coyote'
                ? 4.6
                : kind === 'rabbit'
                  ? 4.2
                  : kind === 'dog'
                    ? 3.8
                    : kind === 'deer'
                      ? 4.4
                      : kind === 'fish'
                        ? 2.4
                        : kind === 'duck'
                          ? 1.4
                          : 1.7,
        walk: Math.random() * 10,
        timer: 2 + Math.random() * 5,
        fleeing: false,
        group: grp,
        legs,
        wingL,
        wingR,
      });
    };

    // Sierra deer herds near hills/forest edges (expanded!)
    const deerSpots: Array<[number, number]> = [
      [(CX0 - 8) * T * SCALE, (CY0 - 5) * T * SCALE],
      [(CX0 + PT * 12 + 4) * T * SCALE, (CY0 + 6) * T * SCALE],
      [(CX0 + PT * 3) * T * SCALE, (CY0 + PT * 9 + 6) * T * SCALE],
      [148 * T * SCALE, 108 * T * SCALE],
      [78 * T * SCALE, 162 * T * SCALE],
    ];
    for (const [sx, sz] of deerSpots) {
      const perHerd = this.isSoftwareGl ? 2 : 3;
      for (let i = 0; i < perHerd; i++) {
        addAnimal('deer', sx + (i - 1) * 5.5, sz + (i % 2) * 4.5, i % 2 === 0 ? 0x9c6b43 : 0x7c5333);
      }
    }

    // Grazing cattle on two pastures
    const cowPastures: Array<[number, number]> = [
      [(CX0 - 6) * T * SCALE, (CY0 + PT * 6) * T * SCALE],
      [142 * T * SCALE, 158 * T * SCALE],
    ];
    for (const [cpx, cpz] of cowPastures) {
      const per = this.isSoftwareGl ? 4 : 6;
      for (let i = 0; i < per; i++) {
        addAnimal('cow', cpx + (i % 3) * 6.5, cpz + Math.floor(i / 3) * 6.5, i % 2 === 0 ? 0xf5f5f4 : 0x5c3d28);
      }
    }

    // Horses near outskirts & valley meadows
    const horseSpots: Array<[number, number]> = [
      [118 * T * SCALE, 162 * T * SCALE],
      [62 * T * SCALE, 158 * T * SCALE],
    ];
    const horseColors = [0x6b3e26, 0x262626, 0xc29b61, 0x8b4513];
    for (const [hpx, hpz] of horseSpots) {
      const per = this.isSoftwareGl ? 3 : 4;
      for (let i = 0; i < per; i++) {
        addAnimal('horse', hpx + i * 6.2, hpz + (i % 2) * 4.8, horseColors[i % horseColors.length]);
      }
    }

    // Friendly stray dogs wandering streets/plaza/shops
    const dogCount = this.isSoftwareGl ? 8 : 12;
    for (let i = 0; i < dogCount; i++) {
      const a = (i / dogCount) * Math.PI * 2;
      addAnimal('dog', centerX + Math.cos(a) * (36 + (i % 3) * 14), centerZ + Math.sin(a) * (32 + (i % 2) * 14), i % 3 === 0 ? 0xc28f5c : i % 3 === 1 ? 0x3b2f2f : 0x9ca3af);
    }

    // Ducks & Fish on Presa Peñitas, Presón de Golondrinas, Laguna El 3, Río Huápoca & Río Sirupa
    const waterFaunaSpots: Array<[number, number]> = [
      [25 * T * SCALE, 136 * T * SCALE],
      [208 * T * SCALE, -44 * T * SCALE],
      [20 * T * SCALE, 84 * T * SCALE],
      [-45 * T * SCALE, 20 * T * SCALE],
      [237 * T * SCALE, 110 * T * SCALE],
    ];
    for (const [wx, wz] of waterFaunaSpots) {
      const ducks = this.isSoftwareGl ? 2 : 3;
      for (let i = 0; i < ducks; i++) {
        addAnimal('duck', wx + (i - 1) * 3.5, wz + (i % 2) * 3.0, i % 2 === 0 ? 0x7c5333 : 0x92623a);
      }
      const fishes = this.isSoftwareGl ? 2 : 4;
      for (let i = 0; i < fishes; i++) {
        addAnimal('fish', wx + (i - 1.5) * 2.8, wz - (i % 2) * 3.2, i % 2 === 0 ? 0x94a3b8 : 0xf59e0b);
      }
    }

    // Rabbits in green valleys (Tres Ojitos, Golondrinas, Nahuerachi) & Coyotes in Sierra slopes
    const valleySpots: Array<[number, number]> = [
      [48 * T * SCALE, -38 * T * SCALE],
      [182 * T * SCALE, -24 * T * SCALE],
      [-18 * T * SCALE, 12 * T * SCALE],
    ];
    for (const [vx, vz] of valleySpots) {
      for (let i = 0; i < 3; i++) {
        addAnimal('rabbit', vx + i * 4.5, vz + (i % 2) * 3.5, i % 2 === 0 ? 0xb8ad9e : 0x8f8273);
      }
    }
    const coyoteSpots: Array<[number, number]> = [
      [18 * T * SCALE, 48 * T * SCALE],
      [226 * T * SCALE, -12 * T * SCALE],
    ];
    for (const [cx, cz] of coyoteSpots) {
      for (let i = 0; i < 3; i++) {
        addAnimal('coyote', cx + i * 5.0, cz + (i % 2) * 4.0, 0x9b8164);
      }
    }

    // Soaring Sierra birds overhead
    const birdCount = this.isSoftwareGl ? 12 : 20;
    for (let i = 0; i < birdCount; i++) {
      const a = (i / birdCount) * Math.PI * 2;
      addAnimal('bird', centerX + Math.cos(a) * (30 + (i % 4) * 30), centerZ + Math.sin(a) * (30 + (i % 3) * 28), i % 3 === 0 ? 0x1f2937 : 0x64748b);
    }
  }

  private buildNpcActor(n: InitNpc3D): NpcActor {
    const built = this.buildCharacterMesh(n.col, n.pants, n.skin, n.hat || '', false);
    const x = n.x * SCALE;
    const z = n.y * SCALE;
    built.group.position.set(x, this.getTerrainHeight(x, z), z);
    built.group.rotation.y = -n.ang;
    const phoneMesh = new THREE.Mesh(
      this.sharedUnitBox,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    phoneMesh.scale.set(0.08, 0.14, 0.03);
    phoneMesh.position.set(0.28, -0.35, 0.04);
    phoneMesh.visible = false;
    built.parts.armR.add(phoneMesh);
    const roll = Math.random();
    const state: NpcBehaviorState = roll < 0.16 ? 'phone' : roll < 0.28 ? 'rest' : 'walk';
    const tRoll = Math.random();
    const temperament: NpcActor['temperament'] =
      tRoll < 0.28 ? 'brave' : tRoll < 0.62 ? 'timid' : 'calm';
    return {
      name: n.name || 'Ciudadano',
      hp: temperament === 'brave' ? 85 : 60,
      maxHp: temperament === 'brave' ? 85 : 60,
      dead: false,
      fleeTimer: 0,
      state,
      stateTimer: 3 + Math.random() * 6,
      temperament,
      mood: 'neutral',
      fightCd: 0.4 + Math.random() * 0.5,
      targetNpc: null,
      targetPlayer: false,
      alertTimer: 0,
      knockX: 0,
      knockZ: 0,
      hitFlash: 0,
      x,
      z,
      yaw: n.ang,
      speed: 3.1 + Math.random() * 1.4,
      walk: Math.random() * 10,
      turnT: 2 + Math.random() * 4,
      group: built.group,
      legL: built.parts.legL,
      legR: built.parts.legR,
      armL: built.parts.armL,
      armR: built.parts.armR,
      phoneMesh,
    };
  }

  private isSolidAt3D(
    x: number,
    z: number,
    radius = 0.85,
    checkProps = true,
    checkBoxes = true,
    allowWater = false
  ): boolean {
    const pts =
      radius > 0.1
        ? [
            [x, z],
            [x - radius, z - radius],
            [x + radius, z - radius],
            [x - radius, z + radius],
            [x + radius, z + radius],
          ]
        : [[x, z]];
    for (const [px, pz] of pts) {
      const tx = Math.floor(px / (T * SCALE));
      const ty = Math.floor(pz / (T * SCALE));
      if (tx <= -DX + 2 || ty <= -DY + 2 || tx >= TW - DX - 2 || ty >= TH - DY - 2) return true;
      const tile = this.world.tt(tx, ty);
      if (!allowWater && tile === 6) return true;
      const isCruzLookout = tile === 7 && tx >= 72 && tx <= 90 && ty >= 11 && ty <= 21;
      if (!isCruzLookout && SOL_TILES.has(tile)) return true;
    }
    const CELL = 16;
    const cx0 = Math.floor((x - radius) / CELL);
    const cx1 = Math.floor((x + radius) / CELL);
    const cz0 = Math.floor((z - radius) / CELL);
    const cz1 = Math.floor((z + radius) / CELL);
    if (checkBoxes && !this.activeHouse) {
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const list = this.boxGrid.get(cx * 4096 + cz);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
              return true;
            }
          }
        }
      }
    }
    if (checkProps && !this.activeHouse) {
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const list = this.propGrid.get(cx * 4096 + cz);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const dx = p.x - x;
            const dz = p.z - z;
            const rr = p.r + radius;
            if (dx * dx + dz * dz < rr * rr) return true;
          }
        }
      }
    }
    return false;
  }

  private isVehicleBlocked3D(
    x: number,
    z: number,
    yaw: number,
    len: number,
    wid: number,
    checkProps = true,
    allowWater = false
  ): boolean {
    const ca = Math.cos(yaw);
    const sa = Math.sin(yaw);
    const r = wid * 0.46;
    for (const off of [-len * 0.34, 0, len * 0.34]) {
      if (this.isSolidAt3D(x + ca * off, z + sa * off, r, checkProps, true, allowWater)) return true;
    }
    return false;
  }

  private getInteriorFloorRelY(h: EnterableHouse3D, x: number, z: number, curPy: number): number {
    if (!h.hasSecondFloor) return 0;
    const lx = x - h.cx;
    const lz = z - h.cz;
    // Stair ramp climb/descend band along left wall
    if (lx >= h.stairMinX - 0.35 && lx <= h.stairMaxX + 0.35 && lz >= h.stairZTop - 0.4 && lz <= h.stairZBot + 0.4) {
      const span = Math.max(0.5, h.stairZBot - h.stairZTop);
      const t = THREE.MathUtils.clamp((h.stairZBot - lz) / span, 0, 1);
      return t * h.upperH;
    }
    // Upstairs mezzanine deck (walkable above, spacious ceiling underneath!)
    if (lz <= h.stairZTop + 0.12 && curPy >= h.upperH * 0.48) {
      return h.upperH;
    }
    return 0;
  }

  private isBlockedInsideHouse(
    h: EnterableHouse3D,
    x: number,
    z: number,
    r = 0.52,
    floor: 0 | 1 = 0
  ): boolean {
    for (const c of h.colliders) {
      if (c.floor !== floor) continue;
      if (Math.abs(x - c.cx) < c.hw + r && Math.abs(z - c.cz) < c.hd + r) {
        return true;
      }
    }
    // Keep player from walking off the front edge of the 2nd floor outside the stair opening
    if (h.hasSecondFloor && floor === 1) {
      const lx = x - h.cx;
      const lz = z - h.cz;
      if (lz > h.stairZTop - 0.2 && (lx < h.stairMinX - 0.1 || lx > h.stairMaxX + 0.15)) {
        return true;
      }
    }
    return false;
  }

  private raymarchWall3D(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ignoreVeh?: VehicleActor
  ): { x: number; z: number; hitVehicle?: VehicleActor } | null {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.ceil(dist / 0.8));
    const CELL = 16;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const sx = x1 + (x2 - x1) * f;
      const sz = z1 + (z2 - z1) * f;
      const tx = Math.floor(sx / (T * SCALE));
      const ty = Math.floor(sz / (T * SCALE));
      const t = this.world.tt(tx, ty);
      if (t === 4 || t === 7 || t === 11) {
        return { x: sx, z: sz };
      }
      if (!this.activeHouse) {
        const key = Math.floor(sx / CELL) * 4096 + Math.floor(sz / CELL);
        const bList = this.boxGrid.get(key);
        if (bList) {
          for (let j = 0; j < bList.length; j++) {
            const b = bList[j];
            if (sx > b.minX && sx < b.maxX && sz > b.minZ && sz < b.maxZ) return { x: sx, z: sz };
          }
        }
        const pList = this.propGrid.get(key);
        if (pList) {
          for (let j = 0; j < pList.length; j++) {
            const p = pList[j];
            const dx = p.x - sx;
            const dz = p.z - sz;
            if (dx * dx + dz * dz < p.r * p.r) return { x: sx, z: sz };
          }
        }
        for (const v of this.vehicles) {
          if (v === ignoreVeh) continue;
          const dx = sx - v.x;
          const dz = sz - v.z;
          if (Math.abs(dx) > v.len + 1 || Math.abs(dz) > v.len + 1) continue;
          const ca = Math.cos(v.yaw);
          const sa = Math.sin(v.yaw);
          const lx = dx * ca + dz * sa;
          const lz = -dx * sa + dz * ca;
          if (Math.abs(lx) < v.len * 0.5 && Math.abs(lz) < v.wid * 0.52) {
            return { x: sx, z: sz, hitVehicle: v };
          }
        }
      }
    }
    return null;
  }

  private pushActorOutOfVehicles3D(r = 0.68) {
    for (const v of this.vehicles) {
      const dx = this.px - v.x;
      const dz = this.pz - v.z;
      const ca = Math.cos(v.yaw);
      const sa = Math.sin(v.yaw);
      const lx = dx * ca + dz * sa;
      const lz = -dx * sa + dz * ca;
      const hl = v.len * 0.52 + r;
      const hw = v.wid * 0.54 + r;
      if (Math.abs(lx) < hl && Math.abs(lz) < hw) {
        const px = hl - Math.abs(lx);
        const pz = hw - Math.abs(lz);
        let nlx = lx;
        let nlz = lz;
        if (px < pz) nlx = (lx >= 0 ? 1 : -1) * hl;
        else nlz = (lz >= 0 ? 1 : -1) * hw;
        const wx = v.x + nlx * ca - nlz * sa;
        const wz = v.z + nlx * sa + nlz * ca;
        if (!this.isSolidAt3D(wx, wz, 0.5, true, true)) {
          this.px = wx;
          this.pz = wz;
        }
      }
    }
  }

  private pushPedsOutOfVehiclesAndActors3D() {
    const pedRadius = 0.56;
    const pushOutVeh = (ax: number, az: number): [number, number, VehicleActor | null] => {
      let rx = ax;
      let rz = az;
      let hitV: VehicleActor | null = null;
      for (const v of this.vehicles) {
        if (Math.abs(rx - v.x) > v.len + 2 || Math.abs(rz - v.z) > v.len + 2) continue;
        const dx = rx - v.x;
        const dz = rz - v.z;
        const ca = Math.cos(v.yaw);
        const sa = Math.sin(v.yaw);
        const lx = dx * ca + dz * sa;
        const lz = -dx * sa + dz * ca;
        const hl = v.len * 0.52 + pedRadius;
        const hw = v.wid * 0.54 + pedRadius;
        if (Math.abs(lx) < hl && Math.abs(lz) < hw) {
          hitV = v;
          const ox = hl - Math.abs(lx);
          const oz = hw - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          if (ox < oz) nlx = (lx >= 0 ? 1 : -1) * hl;
          else nlz = (lz >= 0 ? 1 : -1) * hw;
          const wx = v.x + nlx * ca - nlz * sa;
          const wz = v.z + nlx * sa + nlz * ca;
          if (!this.isSolidAt3D(wx, wz, 0.45, true, true)) {
            rx = wx;
            rz = wz;
          }
        }
      }
      return [rx, rz, hitV];
    };

    if (!this.activeVeh) {
      const [pxOut, pzOut, hitVeh] = pushOutVeh(this.px, this.pz);
      if (hitVeh) {
        const dx = pxOut - this.px;
        const dz = pzOut - this.pz;
        if (!this.isSolidAt3D(pxOut, pzOut, 0.55, true, true)) {
          this.px = pxOut;
          this.pz = pzOut;
        }
        const spd = Math.abs(hitVeh.speed);
        if (spd > 4.2 && this.playerHitCd <= 0) {
          this.playerHitCd = 0.95;
          this.hitStunTimer = 0.72;
          const vDir = hitVeh.speed >= 0 ? 1 : -1;
          const fX = Math.cos(hitVeh.yaw) * vDir;
          const fZ = Math.sin(hitVeh.yaw) * vDir;
          const sepLen = Math.hypot(dx, dz) || 1;
          const outX = dx / sepLen;
          const outZ = dz / sepLen;
          const knockMag = Math.min(20, 7.5 + spd * 0.62);
          this.hitKnockX = (fX * 0.7 + outX * 0.55) * knockMag;
          this.hitKnockZ = (fZ * 0.7 + outZ * 0.55) * knockMag;
          if (this.py <= 0.15) this.vy = Math.min(8.5, 3.2 + spd * 0.22);
          this.camShake = Math.max(this.camShake, Math.min(0.95, 0.28 + spd * 0.03));
          if (this.hornCooldown <= 0) this.playHorn();
          this.playHitThud();
          this.spawnImpactBurst(this.px, this.getTerrainHeight(this.px, this.pz) + this.py + 1.25, this.pz, 0xdc2626, 8);
          const rawDmg = Math.round(Math.min(58, 7 + spd * 1.95));
          let rem = rawDmg;
          if (this.vest > 0) {
            const absorb = Math.min(this.vest, Math.ceil(rem * 0.55));
            this.vest -= absorb;
            rem -= absorb;
          }
          this.hp = Math.max(0, this.hp - rem);
          if (this.hp <= 0) {
            this.hp = this.maxHp;
            this.vest = Math.max(this.vest, 15);
            this.wanted = 0;
            this.px = 86 * T * SCALE;
            this.pz = 104 * T * SCALE;
            this.py = 0;
            this.vy = 0;
            this.hitStunTimer = 0;
            this.hitKnockX = 0;
            this.hitKnockZ = 0;
            this.showToast('Fuiste atropellado · Reanimado en el Hospital General');
          } else {
            this.showToast(spd > 12 ? `¡Te atropellaron! (-${rawDmg} HP)` : `¡Te golpeó un vehículo! (-${rawDmg} HP)`);
          }
          this.pushHud();
        }
      }
    }

    for (const n of this.npcs) {
      if (n.dead) continue;
      const [nx, nz, hitV] = pushOutVeh(n.x, n.z);
      n.x = nx;
      n.z = nz;
      if (hitV && hitV === this.activeVeh && Math.abs(hitV.speed) > 6.5) {
        const dmg = Math.min(85, Math.abs(hitV.speed) * 3.8);
        n.hp -= dmg;
        n.fleeTimer = 8;
        this.spawnImpactBurst(n.x, this.getTerrainHeight(n.x, n.z) + 1.3, n.z, 0xdc2626, 7, 'blood');
        this.reactWitnesses3D(n.x, n.z, 22, 'crash');
        if (n.hp <= 0) {
          n.dead = true;
          if (!this.isSecurityForcePlayer()) {
            this.wanted = Math.min(5, Math.max(1, this.wanted + 1));
          }
          n.group.rotation.z = Math.PI / 2;
          n.group.position.set(n.x, this.getTerrainHeight(n.x, n.z) + 0.35, n.z);
          const corpse: Corpse3D = { name: n.name, x: n.x, z: n.z, group: n.group, claimed: false, progress: 0 };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
          this.showToast(`Atropellaste a ${n.name} · Ambulancia en camino`);
        }
      }
      if (!this.activeVeh) {
        const dx = this.px - n.x;
        const dz = this.pz - n.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 1.1) {
          const push = (1.1 - d) * 0.5;
          const ox = (dx / d) * push;
          const oz = (dz / d) * push;
          if (!this.isSolidAt3D(this.px + ox, this.pz + oz, 0.55)) {
            this.px += ox;
            this.pz += oz;
          }
          if (!this.isSolidAt3D(n.x - ox, n.z - oz, 0.55)) {
            n.x -= ox;
            n.z -= oz;
          }
        }
      }
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      const [ex, ez, hitV] = pushOutVeh(e.x, e.z);
      e.x = ex;
      e.z = ez;
      if (hitV && hitV === this.activeVeh && Math.abs(hitV.speed) > 6.5 && !this.isFriendlySecurityUnit(e)) {
        const dmg = Math.min(95, Math.abs(hitV.speed) * 4.2);
        e.hp -= dmg;
        this.spawnImpactBurst(e.x, this.getTerrainHeight(e.x, e.z) + 1.3, e.z, 0xdc2626, 6);
        if (e.hp <= 0) {
          e.dead = true;
          e.marker.visible = false;
          this.money += 180;
          e.group.rotation.z = Math.PI / 2;
          e.group.position.set(e.x, this.getTerrainHeight(e.x, e.z) + 0.35, e.z);
          const corpse: Corpse3D = { name: e.name, x: e.x, z: e.z, group: e.group, claimed: false, progress: 0 };
          this.corpses.push(corpse);
          this.dispatchAmbulance3D(corpse);
          this.showToast(`Atropellaste a ${e.name} (+$180)`);
        }
      }
      if (!this.activeVeh) {
        const dx = this.px - e.x;
        const dz = this.pz - e.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 1.15) {
          const push = (1.15 - d) * 0.5;
          const ox = (dx / d) * push;
          const oz = (dz / d) * push;
          if (!this.isSolidAt3D(this.px + ox, this.pz + oz, 0.55)) {
            this.px += ox;
            this.pz += oz;
          }
          if (!this.isSolidAt3D(e.x - ox, e.z - oz, 0.55)) {
            e.x -= ox;
            e.z -= oz;
          }
        }
      }
    }
  }

  private resolveVehicleCollisions3D(v: VehicleActor): boolean {
    let hit = false;
    const vCa = Math.cos(v.yaw);
    const vSa = Math.sin(v.yaw);
    const vOff = Math.max(0, v.len * 0.33);
    const vr = v.wid * 0.48;
    for (const o of this.vehicles) {
      if (o === v) continue;
      const ddx = o.x - v.x;
      const ddz = o.z - v.z;
      const maxR = (v.len + o.len) * 0.72;
      if (ddx * ddx + ddz * ddz > maxR * maxR) continue;
      const oCa = Math.cos(o.yaw);
      const oSa = Math.sin(o.yaw);
      const oOff = Math.max(0, o.len * 0.33);
      const or = o.wid * 0.48;
      const minD = vr + or;
      for (const s1 of [-1, 0, 1]) {
        const ax = v.x + vCa * vOff * s1;
        const az = v.z + vSa * vOff * s1;
        for (const s2 of [-1, 0, 1]) {
          const bx = o.x + oCa * oOff * s2;
          const bz = o.z + oSa * oOff * s2;
          const dx = ax - bx;
          const dz = az - bz;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.0001 && d2 < minD * minD) {
            const dist = Math.sqrt(d2);
            const ov = minD - dist;
            const nx = dx / dist;
            const nz = dz / dist;
            const mSum = v.mass + o.mass;
            const vShare = o.mass / mSum;
            const oShare = v.mass / mSum;
            if (!this.isVehicleBlocked3D(v.x + nx * ov * vShare, v.z + nz * ov * vShare, v.yaw, v.len, v.wid, false)) {
              v.x += nx * ov * vShare;
              v.z += nz * ov * vShare;
            }
            if (!this.isVehicleBlocked3D(o.x - nx * ov * oShare, o.z - nz * ov * oShare, o.yaw, o.len, o.wid, false)) {
              o.x -= nx * ov * oShare;
              o.z -= nz * ov * oShare;
            }
            // Momentum transfer & slight yaw spin on hard collisions
            const relSpd = Math.abs(v.speed - o.speed);
            if (relSpd > 3.5) {
              const vNew = (v.speed * (v.mass - o.mass * 0.55) + o.speed * o.mass * 0.95) / mSum;
              const oNew = (o.speed * (o.mass - v.mass * 0.55) + v.speed * v.mass * 0.95) / mSum;
              v.speed = vNew;
              o.speed = oNew;
              const sideJolt = (s1 - s2) * 0.08 * Math.min(18, relSpd);
              v.spinVel += sideJolt * vShare;
              o.spinVel -= sideJolt * oShare;
              if (relSpd > 10 && (v === this.activeVeh || o === this.activeVeh)) {
                this.spawnImpactBurst((ax + bx) * 0.5, this.getTerrainHeight(ax, az) + 1.0, (az + bz) * 0.5, 0xffd166, 6);
                this.playCrashSound(Math.min(1, relSpd / 28));
                this.damageVehicle3D(v, (relSpd - 8) * 0.7 * vShare, ax, az);
                this.damageVehicle3D(o, (relSpd - 8) * 0.7 * oShare, bx, bz);
                this.camShake = Math.max(this.camShake, Math.min(0.95, relSpd * 0.032));
              }
            }
            hit = true;
          }
        }
      }
    }
    return hit;
  }

  private findNearestVehicle(maxDist: number): VehicleActor | null {
    let best: VehicleActor | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private updateLighting(dt: number) {
    const t = TIME_SETTINGS[this.timePreset];
    const lam = 3.2;
    const isRain = this.weatherMode === 'lluvia';
    const isMist = this.weatherMode === 'sierra';
    _col.setHex(t.sky);
    if (isRain) _col.lerp(new THREE.Color(0x4b5c6e), 0.55);
    else if (isMist) _col.lerp(new THREE.Color(0x9fb0bc), 0.42);
    (this.scene.background as THREE.Color).lerp(_col, 1 - Math.exp(-lam * dt));
    const fog = this.scene.fog as THREE.Fog;
    _col.setHex(t.fog);
    if (isRain) _col.lerp(new THREE.Color(0x526373), 0.55);
    else if (isMist) _col.lerp(new THREE.Color(0xa6b6c2), 0.48);
    fog.color.lerp(_col, 1 - Math.exp(-lam * dt));
    const targetNear = isRain ? t.fogNear * 0.5 : isMist ? t.fogNear * 0.42 : t.fogNear;
    const targetFar = isRain ? t.fogFar * 0.55 : isMist ? t.fogFar * 0.48 : t.fogFar;
    fog.near = THREE.MathUtils.damp(fog.near, targetNear, lam, dt);
    fog.far = THREE.MathUtils.damp(fog.far, targetFar, lam, dt);

    _col.setHex(t.sunColor);
    this.sun.color.lerp(_col, 1 - Math.exp(-lam * dt));
    const sunMul = isRain ? 0.52 : isMist ? 0.72 : 1;
    this.sun.intensity = THREE.MathUtils.damp(this.sun.intensity, t.sunIntensity * sunMul, lam, dt);

    if (this.rainLines) {
      this.rainLines.visible = isRain && !this.activeHouse;
      if (this.rainLines.visible) {
        const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
        const dropFall = 34 * dt;
        const cnt = posAttr.count / 2;
        for (let i = 0; i < cnt; i++) {
          let y0 = posAttr.getY(i * 2) - dropFall;
          if (y0 < -1.5) y0 += 28;
          posAttr.setY(i * 2, y0);
          posAttr.setY(i * 2 + 1, y0 - 1.35);
        }
        posAttr.needsUpdate = true;
        this.rainLines.position.set(this.px, this.getTerrainHeight(this.px, this.pz), this.pz);
      }
    }

    // Move shadow camera around player for razor-sharp shadows everywhere on the map!
    this.sun.position.set(
      this.px + t.sunPos[0] * 0.55,
      t.sunPos[1] * 0.72,
      this.pz + t.sunPos[2] * 0.55
    );
    this.sun.target.position.set(this.px, 0, this.pz);

    _col.setHex(t.hemiSky);
    this.hemi.color.lerp(_col, 1 - Math.exp(-lam * dt));
    _col.setHex(t.hemiGround);
    this.hemi.groundColor.lerp(_col, 1 - Math.exp(-lam * dt));
    this.hemi.intensity = THREE.MathUtils.damp(this.hemi.intensity, t.hemiIntensity, lam, dt);
    this.lampBulbMat.emissiveIntensity = THREE.MathUtils.damp(
      this.lampBulbMat.emissiveIntensity,
      t.lampGlow,
      lam,
      dt
    );
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      t.exposure,
      lam,
      dt
    );
    // Warmly illuminate city building windows at sunset & night
    const winGlow = t.lampGlow > 0.1 ? t.lampGlow * 0.85 : 0;
    if (this.wallColonialMat) {
      this.wallColonialMat.emissiveIntensity = THREE.MathUtils.damp(this.wallColonialMat.emissiveIntensity, winGlow, lam, dt);
    }
    if (this.wallCommMat) {
      this.wallCommMat.emissiveIntensity = THREE.MathUtils.damp(this.wallCommMat.emissiveIntensity, winGlow * 1.15, lam, dt);
    }
    if (this.wallIndMat) {
      this.wallIndMat.emissiveIntensity = THREE.MathUtils.damp(this.wallIndMat.emissiveIntensity, winGlow * 0.7, lam, dt);
    }

    // Position pooled streetlamp PointLights onto nearest lamps at dusk/night
    const lampPower = t.lampGlow > 0.1 ? t.lampGlow * 28 : 0;
    if (this.streetPointLights.length > 0) {
      if (lampPower <= 0.1) {
        for (const pl of this.streetPointLights) pl.intensity = 0;
      } else {
        const nearest: Array<{ d: number; x: number; z: number }> = [];
        for (const l of this.world.lamps) {
          const lx = l.x * SCALE;
          const lz = l.y * SCALE;
          const d = Math.hypot(lx - this.px, lz - this.pz);
          if (d < 55) nearest.push({ d, x: lx, z: lz });
        }
        nearest.sort((a, b) => a.d - b.d);
        for (let i = 0; i < this.streetPointLights.length; i++) {
          const pl = this.streetPointLights[i];
          const tgt = nearest[i];
          if (tgt) {
            pl.position.set(tgt.x + 1.5, this.getTerrainHeight(tgt.x, tgt.z) + 6.4, tgt.z);
            pl.intensity = THREE.MathUtils.damp(pl.intensity, lampPower, 4, dt);
          } else {
            pl.intensity = THREE.MathUtils.damp(pl.intensity, 0, 4, dt);
          }
        }
      }
    }
  }

  private pollGamepad3D() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp || !gp.connected) {
      this.gpMoveX = 0;
      this.gpMoveY = 0;
      this.gpLookX = 0;
      this.gpLookY = 0;
      this.gpFire = false;
      this.gpJump = false;
      this.gpBrake = false;
      this.gpSprint = false;
      return;
    }
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
    this.gpMoveX = dz(gp.axes[0] || 0);
    this.gpMoveY = dz(gp.axes[1] || 0);
    this.gpLookX = dz(gp.axes[2] || 0);
    this.gpLookY = dz(gp.axes[3] || 0);

    const b = (i: number) => Boolean(gp.buttons[i]?.pressed || (gp.buttons[i]?.value ?? 0) > 0.35);
    const edge = (i: number) => b(i) && !this.gpPrevBtns[i];

    if (edge(3)) this.toggleVehicle(); // Y: Enter / Exit vehicle
    if (edge(2)) this.triggerXboxX(); // X: Interact / Reload / Lights
    if (edge(4)) {
      if (this.activeVeh) this.playHorn();
      else this.cycleWeapon(-1);
    }
    if (edge(5)) {
      if (this.activeVeh) this.toggleSiren();
      else this.cycleWeapon(1);
    }

    this.gpFire = !this.activeVeh && (b(1) || b(7)); // B or RT
    this.gpBrake = Boolean(this.activeVeh && b(1)); // B handbrake in vehicle
    this.gpJump = !this.activeVeh && b(0); // A jump on foot
    this.gpSprint = b(10) || Boolean(this.activeVeh && b(0)); // L3 or A turbo in vehicle
    if (!this.activeVeh && b(6) !== Boolean(this.gpPrevBtns[6])) {
      this.aimHold = b(6); // LT hold aim
    }

    this.gpPrevBtns = gp.buttons.map((_, idx) => b(idx));
  }

  private updateSimulation(dt: number) {
    this.elapsed += dt;
    if (this.hornCooldown > 0) this.hornCooldown -= dt;

    // Spin parked plane prop slowly
    if (this.propMesh) this.propMesh.rotation.x += dt * 10;

    // Subtle water shimmer height breathing + waterfall turbulence + pulsing HQ beacon rings
    this.waterMesh.position.y = Math.sin(this.elapsed * 1.4) * 0.035;
    for (let i = 0; i < this.waterfallSheets.length; i++) {
      const wf = this.waterfallSheets[i];
      const wfMat = wf.material as THREE.MeshStandardMaterial;
      wfMat.opacity = 0.65 + Math.sin(this.elapsed * 10 + i * 1.7) * 0.14;
      wfMat.emissiveIntensity = 0.36 + Math.cos(this.elapsed * 12 + i) * 0.12;
    }
    if (this.playerHitCd > 0) this.playerHitCd -= dt;
    if (this.hitStunTimer > 0) {
      this.hitStunTimer = Math.max(0, this.hitStunTimer - dt);
      if (!this.activeVeh && !this.activeHouse) {
        const knx = this.px + this.hitKnockX * dt;
        const knz = this.pz + this.hitKnockZ * dt;
        if (!this.isSolidAt3D(knx, this.pz, 0.6)) this.px = knx;
        if (!this.isSolidAt3D(this.px, knz, 0.6)) this.pz = knz;
      }
      this.hitKnockX *= Math.exp(-4.2 * dt);
      this.hitKnockZ *= Math.exp(-4.2 * dt);
    }
    const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.08;
    if (this.polPadRing) this.polPadRing.scale.setScalar(pulse);
    if (this.milPadRing) this.milPadRing.scale.setScalar(pulse);
    if (this.milPadRingEast) this.milPadRingEast.scale.setScalar(pulse);
    if (this.waypointBeaconGroup && this.waypointBeaconGroup.visible) {
      this.waypointBeaconGroup.rotation.y += dt * 1.6;
      if (this.waypoint3D && Math.hypot(this.px - this.waypoint3D.x, this.pz - this.waypoint3D.z) < 6.5) {
        this.clearWaypoint();
        this.onWaypointClearedCb?.();
        this.showToast('Llegaste a tu destino GPS');
      }
    }
    if (this.polGateBar) {
      const nearPolGate = Math.hypot(this.px - 76.8 * T * SCALE, this.pz - 121.4 * T * SCALE) < 15;
      const polOpen = nearPolGate || (this.playerOnDuty && this.playerRole === 'pol');
      this.polGateBar.rotation.z = THREE.MathUtils.damp(this.polGateBar.rotation.z, polOpen ? 1.25 : 0, 6.0, dt);
    }
    if (this.milGateBar) {
      const nearMilSouth = Math.hypot(this.px - 109.5 * T * SCALE, this.pz - 149.2 * T * SCALE) < 16;
      const milOpen = this.milGateOpen || (nearMilSouth && this.playerOnDuty && this.playerRole === 'mil') || (nearMilSouth && this.wanted === 0);
      this.milGateBar.rotation.z = THREE.MathUtils.damp(this.milGateBar.rotation.z, milOpen ? 1.25 : 0, 5.5, dt);
    }
    if (this.milEastGateBar) {
      const nearMilEast = Math.hypot(this.px - 130.0 * T * SCALE, this.pz - 145.65 * T * SCALE) < 14;
      const eOpen = this.milGateOpen || (nearMilEast && (this.wanted === 0 || (this.playerOnDuty && this.playerRole === 'mil')));
      this.milEastGateBar.rotation.z = THREE.MathUtils.damp(this.milEastGateBar.rotation.z, eOpen ? 1.25 : 0, 5.5, dt);
    }
    if (this.flagMesh && this.flagMesh.parent) {
      this.flagMesh.parent.rotation.y = Math.sin(this.elapsed * 2.1) * 0.22;
    }
    this.updateActiveMission3D(dt);

    this.pollGamepad3D();
    const keyFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const keyStr =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const fwd = THREE.MathUtils.clamp(keyFwd - this.touchMoveY - this.gpMoveY, -1, 1);
    const str = THREE.MathUtils.clamp(keyStr + this.touchMoveX + this.gpMoveX, -1, 1);
    const leftStickSprint =
      !this.activeVeh &&
      (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.84 ||
        Math.hypot(this.gpMoveX, this.gpMoveY) > 0.84);
    const sprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchSprint ||
      this.gpSprint ||
      leftStickSprint;
    const brakeOrJump = this.keys.has('Space') || this.touchBrake || this.touchJump || this.gpBrake || this.gpJump;

    const lookX = THREE.MathUtils.clamp(this.touchLookX + this.gpLookX, -1, 1);
    const lookY = THREE.MathUtils.clamp(this.touchLookY + this.gpLookY, -1, 1);
    if (Math.abs(lookX) > 0.06 || Math.abs(lookY) > 0.06) {
      const lookSens = this.isAiming() ? 1.8 : 2.9;
      this.camYaw += lookX * lookSens * dt;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + lookY * 2.1 * dt, -0.22, 1.46);
      this.lastManualCamTs = performance.now();
    }

    if (this.cameraPreset === 'free') {
      // Detachable Free-Fly Camera over all of Ciudad Madera!
      const flySpd = sprint ? 64 : 30;
      const cfx = Math.cos(this.camYaw) * Math.cos(this.camPitch);
      const cfz = Math.sin(this.camYaw) * Math.cos(this.camPitch);
      const crx = -Math.sin(this.camYaw);
      const crz = Math.cos(this.camYaw);
      const upDown = (this.keys.has('Space') || this.keys.has('KeyE') ? 1 : 0) - (this.keys.has('KeyQ') ? 1 : 0);
      this.freeCamPos.x += (cfx * fwd + crx * str) * flySpd * dt;
      this.freeCamPos.z += (cfz * fwd + crz * str) * flySpd * dt;
      this.freeCamPos.y = Math.max(
        this.getTerrainHeight(this.freeCamPos.x, this.freeCamPos.z) + 1.8,
        this.freeCamPos.y + (upDown * flySpd + Math.sin(this.camPitch) * fwd * flySpd * 0.4) * dt
      );
      this.camera.position.copy(this.freeCamPos);
      this.camera.lookAt(
        this.freeCamPos.x + Math.cos(this.camYaw) * Math.cos(this.camPitch) * 20,
        this.freeCamPos.y - Math.sin(this.camPitch) * 20,
        this.freeCamPos.z + Math.sin(this.camYaw) * Math.cos(this.camPitch) * 20
      );
    } else if (this.activeVeh) {
      const v = this.activeVeh;
      if (this.fuelWarnCd > 0) this.fuelWarnCd -= dt;
      if (this.refuelToastCd > 0) this.refuelToastCd -= dt;

      // Hill grade resistance/assist based on forward terrain slope
      const hNow = this.getTerrainHeight(v.x, v.z);
      const hAhead = this.getTerrainHeight(v.x + Math.cos(v.yaw) * 2.2, v.z + Math.sin(v.yaw) * 2.2);
      const slope = THREE.MathUtils.clamp((hAhead - hNow) / 2.2, -0.45, 0.45);

      if (!v.dead && v.fuel > 0) {
        const maxS = sprint ? v.maxSpeed * 1.32 : v.maxSpeed;
        let driveFwd = fwd;
        let pedalStop = false;
        if (this.vehTrans === 'auto') {
          if (this.pedalGas && !this.pedalBrake) driveFwd = Math.max(driveFwd, 1);
          else if (this.pedalBrake && !this.pedalGas) driveFwd = Math.min(driveFwd, -1);
          if (driveFwd > 0.08) v.speed = Math.min(maxS, v.speed + 24 * driveFwd * (sprint ? 1.4 : 1) * dt);
          else if (driveFwd < -0.08) v.speed = Math.max(-13, v.speed + 28 * driveFwd * dt);
          else v.speed *= Math.exp(-2.1 * dt);
        } else {
          if (this.pedalGas && !this.pedalBrake) driveFwd = 1;
          else if (this.pedalBrake) {
            pedalStop = true;
            driveFwd = 0;
          }
          const ratios = [0, 0.25, 0.45, 0.65, 0.84, 1.0];
          if (pedalStop) {
            v.speed *= Math.exp(-6.0 * dt);
            if (Math.abs(v.speed) < 0.25) v.speed = 0;
          } else if (driveFwd > 0.08) {
            if (this.vehGear === -1) {
              v.speed = Math.max(-14, v.speed - 24 * driveFwd * dt);
            } else if (this.vehGear === 0) {
              v.speed *= Math.exp(-2.1 * dt);
            } else {
              const gearCap = maxS * (ratios[this.vehGear] ?? 1);
              if (v.speed < gearCap) {
                v.speed = Math.min(gearCap, v.speed + 24 * driveFwd * (sprint ? 1.4 : 1) * dt);
              } else {
                v.speed *= Math.exp(-1.8 * dt);
              }
            }
          } else if (driveFwd < -0.08) {
            v.speed = Math.max(-13, v.speed + 28 * driveFwd * dt);
          } else {
            v.speed *= Math.exp(-2.1 * dt);
          }
        }
        v.speed -= slope * 14 * dt;
        if (brakeOrJump) v.speed *= Math.exp(-6.5 * dt);

        // Realistic fuel consumption (faster when boosting or climbing hills)
        const burnRate = (Math.abs(driveFwd) > 0.1 ? (sprint ? 0.85 : 0.46) : 0.03) * (1 + Math.max(0, slope) * 1.2);
        v.fuel = Math.max(0, v.fuel - burnRate * dt);
        if (v.fuel <= 0.01) {
          this.showToast('¡Sin gasolina! Busca una gasolinera');
        } else if (v.fuel < v.maxFuel * 0.16 && this.fuelWarnCd <= 0) {
          this.fuelWarnCd = 16;
          this.showToast('Combustible bajo · Pasa por la gasolinera');
        }

        const dirSign = v.speed >= -0.4 ? 1 : -1;
        const turnRate = Math.min(1, Math.abs(v.speed) / 8) * 2.25;
        const nextYaw = v.yaw + str * turnRate * dirSign * dt;
        if (!this.isVehicleBlocked3D(v.x, v.z, nextYaw, v.len, v.wid, true, true)) {
          v.yaw = nextYaw;
        }
      } else {
        v.speed *= Math.exp(-3.4 * dt);
        if (Math.abs(v.speed) < 0.25) v.speed = 0;
        if (v.fuel <= 0 && Math.abs(fwd) > 0.2 && this.fuelWarnCd <= 0) {
          this.fuelWarnCd = 5;
          this.showToast('Sin gasolina · Ve a recargar');
        }
      }

      // Auto-refuel when slow/stopped at any Gas Station canopy
      if (!v.dead && v.fuel < v.maxFuel && Math.abs(v.speed) < 6) {
        for (const g of this.world.gasStations) {
          if (Math.hypot(v.x - g.x * SCALE, v.z - g.y * SCALE) < 12.5) {
            v.fuel = Math.min(v.maxFuel, v.fuel + 24 * dt);
            if (this.refuelToastCd <= 0) {
              this.refuelToastCd = 4;
              this.showToast('Cargando gasolina...');
            }
            break;
          }
        }
      }

      // Realistic water resistance & splashes when crossing rivers/dams
      const vTile = this.world.tt(Math.floor(v.x / (T * SCALE)), Math.floor(v.z / (T * SCALE)));
      const vWaterD =
        vTile === 16 ? 0 : this.sampleGridBilinear(this.waterDepthGrid, v.x / (T * SCALE), v.z / (T * SCALE));
      if (this.waterSplashCd > 0) this.waterSplashCd -= dt;
      if (vWaterD > 0.22 && !v.dead) {
        v.speed *= Math.exp(-(vWaterD > 0.6 ? 3.5 : 1.9) * vWaterD * dt);
        if (Math.abs(v.speed) > 2.4 && this.waterSplashCd <= 0) {
          this.waterSplashCd = 0.085;
          const gyW = this.getTerrainHeight(v.x, v.z);
          this.spawnWaterSplash(v.x, Math.max(-0.25, gyW + 0.3), v.z, 5);
        }
      }

      const travel = v.speed * dt;
      const subSteps = Math.max(1, Math.ceil(Math.abs(travel) / 0.65));
      let hitWall = false;
      for (let s = 0; s < subSteps; s++) {
        const stepX = (Math.cos(v.yaw) * travel) / subSteps;
        const stepZ = (Math.sin(v.yaw) * travel) / subSteps;
        if (!this.isVehicleBlocked3D(v.x + stepX, v.z, v.yaw, v.len, v.wid, true, true)) v.x += stepX;
        else hitWall = true;
        if (!this.isVehicleBlocked3D(v.x, v.z + stepZ, v.yaw, v.len, v.wid, true, true)) v.z += stepZ;
        else hitWall = true;
        if (hitWall) break;
      }
      const hitCar = this.resolveVehicleCollisions3D(v);
      if (hitWall || hitCar) {
        const impactSpd = Math.abs(v.speed);
        if (impactSpd > 9) {
          this.camShake = Math.max(this.camShake, Math.min(0.85, impactSpd * 0.025));
          this.playCrashSound(Math.min(1, impactSpd / 28));
          this.spawnImpactBurst(v.x, this.getTerrainHeight(v.x, v.z) + 0.9, v.z, 0xffd166, 6, 'spark');
          this.spawnSmokePuff(v.x, this.getTerrainHeight(v.x, v.z) + 1.1, v.z, 0xd4d4d8, 2);
          this.reactWitnesses3D(v.x, v.z, 20, 'crash');
          if (impactSpd > 18) this.damageVehicle3D(v, (impactSpd - 16) * 0.8, v.x, v.z);
        }
        v.speed *= -0.35;
      }
      if (Math.abs(v.spinVel) > 0.01) {
        v.yaw += v.spinVel * dt;
        v.spinVel *= Math.exp(-6.5 * dt);
      }
      if (!v.dead && v.hp < v.maxHp * 0.48) {
        v.smokeCd -= dt;
        if (v.smokeCd <= 0) {
          v.smokeCd = v.hp < v.maxHp * 0.25 ? 0.09 : 0.16;
          const sx = v.x + Math.cos(v.yaw) * (v.len * 0.34);
          const sz = v.z + Math.sin(v.yaw) * (v.len * 0.34);
          const sy = this.getTerrainHeight(v.x, v.z) + 1.32;
          this.spawnSmokePuff(sx, sy, sz, v.hp < v.maxHp * 0.25 ? 0x18181b : 0x3f3f46, 2);
          if (v.hp < v.maxHp * 0.25) {
            this.spawnImpactBurst(sx, sy + 0.15, sz, 0xff6b2b, 2, 'ember');
          }
        }
      }

      // Dynamic suspension physics: accel squat, brake nose-dive, cornering body roll & slope pitch!
      const accel = (v.speed - v.prevSpeed) / Math.max(0.008, dt);
      v.prevSpeed = v.speed;
      const targetPitch = THREE.MathUtils.clamp(accel * 0.0032 - slope * 0.65, -0.22, 0.22);
      const targetRoll = THREE.MathUtils.clamp(str * (Math.abs(v.speed) / Math.max(10, v.maxSpeed)) * 0.095, -0.11, 0.11);
      v.suspPitch = THREE.MathUtils.damp(v.suspPitch, targetPitch, 9.5, dt);
      v.suspRoll = THREE.MathUtils.damp(v.suspRoll, targetRoll, 9.5, dt);

      const gy = this.getTerrainHeight(v.x, v.z);
      v.group.position.set(v.x, gy, v.z);
      v.group.rotation.order = 'YXZ';
      v.group.rotation.y = -v.yaw;
      v.group.rotation.z = v.suspPitch;
      v.group.rotation.x = v.suspRoll;
      v.brakeMat.emissiveIntensity = fwd < -0.08 || brakeOrJump ? 2.4 : 0.25;

      // Cooldown timers for crash audio, tire drift smoke & exhaust puffs
      if (this.crashSoundCd > 0) this.crashSoundCd -= dt;
      if (this.skidCd > 0) this.skidCd -= dt;
      if (this.exhaustCd > 0) this.exhaustCd -= dt;

      // Tire drift / hard braking smoke puffs behind rear wheels
      if (this.skidCd <= 0 && !v.dead && ((Math.abs(str) > 0.45 && Math.abs(v.speed) > 10.5) || (brakeOrJump && Math.abs(v.speed) > 7.5))) {
        this.skidCd = 0.09;
        const rCos = Math.cos(v.yaw);
        const rSin = Math.sin(v.yaw);
        const rearX = v.x - rCos * (v.len * 0.36);
        const rearZ = v.z - rSin * (v.len * 0.36);
        for (const side of [-1, 1]) {
          this.spawnSmokePuff(
            rearX - rSin * side * (v.wid * 0.42),
            gy + 0.18,
            rearZ + rCos * side * (v.wid * 0.42),
            0xd4d4d8,
            1
          );
        }
      }
      // Subtle exhaust puffs when accelerating hard or boosting
      if (this.exhaustCd <= 0 && !v.dead && v.fuel > 0 && fwd > 0.35 && (sprint || Math.abs(v.speed) < 12)) {
        this.exhaustCd = sprint ? 0.1 : 0.18;
        const ex = v.x - Math.cos(v.yaw) * (v.len * 0.52);
        const ez = v.z - Math.sin(v.yaw) * (v.len * 0.52);
        this.spawnSmokePuff(ex, gy + 0.36, ez, sprint ? 0x6b7280 : 0x9ca3af, 1);
      }

      // Animate steering wheel & front wheel steering pivot + wheel rolling
      v.steer = THREE.MathUtils.damp(v.steer, str, 12, dt);
      if (v.steeringWheel) {
        if (v.kind === 'moto') v.steeringWheel.rotation.y = -v.steer * 0.45;
        else v.steeringWheel.rotation.x = v.steer * 1.35;
      }
      for (const fw of v.frontWheels) fw.rotation.y = -v.steer * 0.38;
      for (const w of v.wheels) w.rotation.z -= (v.speed * dt) / 0.5;

      // Throttled live cockpit dashboard texture update (~12 Hz)
      this.dashUpdateAccum += dt;
      if (this.dashUpdateAccum >= 0.08) {
        this.dashUpdateAccum = 0;
        const kmh = Math.abs(v.speed) * 3.6;
        const gear = this.computeVehicleGear(v.speed);
        const rpmNorm = v.fuel <= 0 ? 0 : kmh < 2 ? 0.14 : Math.min(0.98, 0.24 + ((kmh % 34) / 34) * 0.7);
        this.drawLiveDashboard(kmh, (v.fuel / v.maxFuel) * 100, gear, rpmNorm, v.lightsOn, v.sirenOn, v.fuel < v.maxFuel * 0.2);
      }

      this.px = v.x;
      this.pz = v.z;
      this.pYaw = v.yaw;

      // Smoothly center camera forward while driving (faster in 1st-person cockpit!)
      const recenterDelay = this.cameraPreset === 'first' ? 1400 : 4200;
      const recenterRate = this.cameraPreset === 'first' ? 4.2 : 1.5;
      if (!this.dragging && Math.abs(v.speed) > 2.5 && performance.now() - this.lastManualCamTs > recenterDelay) {
        const diff = Math.atan2(Math.sin(v.yaw - this.camYaw), Math.cos(v.yaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-recenterRate * dt));
      }
    } else {
      // On-foot & real 3D swimming movement relative to camera yaw
      const pTileBefore = this.world.tt(Math.floor(this.px / (T * SCALE)), Math.floor(this.pz / (T * SCALE)));
      const pWaterBefore =
        this.activeHouse || pTileBefore === 16
          ? 0
          : this.sampleGridBilinear(this.waterDepthGrid, this.px / (T * SCALE), this.pz / (T * SCALE));
      const inDeepWaterNow = !this.activeHouse && pTileBefore !== 16 && (pTileBefore === 6 || pWaterBefore > 0.34);
      const speed = inDeepWaterNow ? (sprint ? 8.6 : 5.8) : sprint ? 14.5 : 8.8;
      const camFwdX = Math.cos(this.camYaw);
      const camFwdZ = Math.sin(this.camYaw);
      const camRightX = -camFwdZ;
      const camRightZ = camFwdX;
      let mx = camFwdX * fwd + camRightX * str;
      let mz = camFwdZ * fwd + camRightZ * str;
      const ml = Math.hypot(mx, mz);
      if (ml > 0.05) {
        const mag = Math.min(1, ml);
        mx /= ml;
        mz /= ml;
        const nx = this.px + mx * speed * mag * dt;
        const nz = this.pz + mz * speed * mag * dt;
        if (this.activeHouse) {
          // Keep player cleanly inside house bounds AND collide with floor-appropriate furniture/railings!
          const h = this.activeHouse;
          const pFloor: 0 | 1 = this.py >= h.upperH * 0.48 ? 1 : 0;
          const cx = THREE.MathUtils.clamp(nx, h.cx - h.bw / 2 + 0.85, h.cx + h.bw / 2 - 0.85);
          const cz = THREE.MathUtils.clamp(nz, h.cz - h.bd / 2 + 0.85, h.cz + h.bd / 2 - 0.85);
          if (!this.isBlockedInsideHouse(h, cx, this.pz, 0.48, pFloor)) this.px = cx;
          if (!this.isBlockedInsideHouse(h, this.px, cz, 0.48, pFloor)) this.pz = cz;
        } else {
          if (!this.isSolidAt3D(nx, this.pz, 0.72, true, true, true)) this.px = nx;
          if (!this.isSolidAt3D(this.px, nz, 0.72, true, true, true)) this.pz = nz;
        }
        if (!this.touchFire && !this.gpFire && !this.keys.has('KeyG') && !this.isAiming() && this.cameraPreset !== 'first') {
          const targetYaw = Math.atan2(mz, mx);
          const diff = Math.atan2(Math.sin(targetYaw - this.pYaw), Math.cos(targetYaw - this.pYaw));
          this.pYaw += diff * (1 - Math.exp(-12 * dt));
        }
        this.pWalk += dt * (inDeepWaterNow ? (sprint ? 9.5 : 6.4) : sprint ? 12 : 7.8) * mag;
      } else {
        this.pWalk = 0;
      }
      if (this.isAiming() || this.cameraPreset === 'first') {
        const diff = Math.atan2(Math.sin(this.camYaw - this.pYaw), Math.cos(this.camYaw - this.pYaw));
        this.pYaw += diff * (1 - Math.exp(-18 * dt));
      }
      if (!this.activeHouse) this.pushActorOutOfVehicles3D(0.68);

      const pTile = this.world.tt(Math.floor(this.px / (T * SCALE)), Math.floor(this.pz / (T * SCALE)));
      const pWaterD =
        this.activeHouse || pTile === 16
          ? 0
          : this.sampleGridBilinear(this.waterDepthGrid, this.px / (T * SCALE), this.pz / (T * SCALE));
      this.isSwimming = !this.activeHouse && pTile !== 16 && (pTile === 6 || pWaterD > 0.34);

      const gy = this.activeHouse ? this.activeHouse.floorY + 0.22 : this.getTerrainHeight(this.px, this.pz);
      if (this.swimHopCooldown > 0) this.swimHopCooldown -= dt;
      if (this.isSwimming) {
        // Buoyant water float at water surface (-0.34m) + jump hop onto piers/banks
        const targetSurfaceWorldY = (ml > 0.08 ? -1.06 : -1.72) + Math.sin(this.elapsed * 3.2) * 0.05;
        const floatTargetPy = Math.max(0, targetSurfaceWorldY - gy);
        if ((this.keys.has('Space') || this.touchJump || this.gpJump) && this.swimHopCooldown <= 0 && this.py <= floatTargetPy + 0.38) {
          this.vy = 8.4;
          this.swimHopCooldown = 0.45;
        }
        if (this.swimHopCooldown > 0.12) {
          this.vy -= 24 * dt;
          this.py = Math.max(floatTargetPy, this.py + this.vy * dt);
        } else {
          this.vy = (floatTargetPy - this.py) * 8.5;
          this.py = THREE.MathUtils.damp(this.py, floatTargetPy, 9.0, dt);
        }
        if (this.waterSplashCd > 0) this.waterSplashCd -= dt;
        if (this.waterSplashCd <= 0 && (ml > 0.1 || Math.random() < dt * 2.5)) {
          this.waterSplashCd = ml > 0.1 ? 0.18 : 0.48;
          this.spawnWaterSplash(this.px, -0.22, this.pz, ml > 0.1 ? 4 : 2);
        }
      } else {
        const supportY = this.activeHouse
          ? this.getInteriorFloorRelY(this.activeHouse, this.px, this.pz, this.py)
          : 0;
        if ((this.keys.has('Space') || this.touchJump || this.gpJump) && this.py <= supportY + 0.08) this.vy = 9.5;
        this.vy -= 26 * dt;
        this.py += this.vy * dt;
        if (this.py < supportY) {
          this.py = supportY;
          this.vy = 0;
        } else if (this.activeHouse && Math.abs(this.py - supportY) < 0.55 && this.vy <= 0) {
          // Snap smoothly while walking down the wooden stairs
          this.py = THREE.MathUtils.damp(this.py, supportY, 20, dt);
        }
        if (!this.activeHouse && pWaterD > 0.14 && ml > 0.1) {
          if (this.waterSplashCd > 0) this.waterSplashCd -= dt;
          if (this.waterSplashCd <= 0) {
            this.waterSplashCd = 0.22;
            this.spawnWaterSplash(this.px, -0.18, this.pz, 3);
          }
        }
      }

      this.playerGroup.position.set(this.px, gy + this.py, this.pz);
      this.playerGroup.rotation.order = 'YXZ';
      this.playerGroup.rotation.y = -this.pYaw;
      this.playerGroup.rotation.z = THREE.MathUtils.damp(
        this.playerGroup.rotation.z,
        this.isSwimming ? (ml > 0.08 ? -1.04 : -0.14) : 0,
        10,
        dt
      );

      if (this.isSwimming) {
        const stroke = Math.sin(this.pWalk + this.elapsed * 2.2);
        this.playerParts.legL.rotation.z = stroke * 0.48;
        this.playerParts.legR.rotation.z = -stroke * 0.48;
        this.playerParts.armL.rotation.z = 1.1 + stroke * 1.15;
        this.playerParts.armR.rotation.z = 1.1 - stroke * 1.15;
      } else {
        const swing = ml > 0.05 ? Math.sin(this.pWalk) * 0.55 : 0;
        this.playerParts.legL.rotation.z = swing;
        this.playerParts.legR.rotation.z = -swing;
        this.playerParts.armL.rotation.z = -swing * 0.85;
        const attacking = this.touchFire || this.gpFire || this.keys.has('KeyG') || this.isAiming() || this.meleeSwingTimer > 0;
        const meleeSwing = this.meleeSwingTimer > 0 ? Math.sin((this.meleeSwingTimer / 0.3) * Math.PI) * 1.15 : 0;
        this.playerParts.armR.rotation.z = attacking
          ? 1.42 + meleeSwing + this.recoilKick * 0.35
          : swing * 0.85;
      }
    }

    // Reload timer, recoil & melee swing decay
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const w = WEAPONS[this.weaponId] || WEAPONS[2];
        this.maxAmmo = w.mag || 15;
        this.ammo = this.maxAmmo;
        this.weaponMags[this.weaponId] = this.ammo;
        this.showToast(`Cargador lleno (${w.n})`);
      }
    }
    if (this.meleeSwingTimer > 0) this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 18, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 14, dt);
    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 12, dt);

    // Hold-to-fire rapid shooting (mobile button, gamepad or KeyG)
    if (this.touchFire || this.gpFire || this.keys.has('KeyG')) {
      this.shoot();
    }

    // Cooldowns, muzzle flash, dynamic light & toast timer
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        if (this.muzzleMesh) this.muzzleMesh.visible = false;
        this.fpsMuzzleMesh.visible = false;
      }
    }
    this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 22, dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.backupCooldown > 0) this.backupCooldown = Math.max(0, this.backupCooldown - dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Smart right-hand lane traffic AI with braking, pedestrian/player courtesy & intersection turns
    const nightLights = this.timePreset === 'noche' || this.timePreset === 'atardecer';
    for (const v of this.vehicles) {
      if (v.isTraffic && v !== this.activeVeh && !v.dead) {
        const cosY = Math.cos(v.yaw);
        const sinY = Math.sin(v.yaw);
        const horiz = Math.abs(cosY) >= Math.abs(sinY);
        const dir = horiz ? (cosY >= 0 ? 1 : -1) : (sinY >= 0 ? 1 : -1);
        v.yaw = horiz ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);

        const fx = Math.cos(v.yaw);
        const fz = Math.sin(v.yaw);
        const rx = -fz;
        const rz = fx;
        const tx = v.x / (T * SCALE);
        const tz = v.z / (T * SCALE);
        const nearCol = THREE.MathUtils.clamp(Math.round((tx - CX0 - 2) / PT), 0, 11);
        const nearRow = THREE.MathUtils.clamp(Math.round((tz - CY0 - 2) / PT), 0, 8);

        // Stay centered in right-hand lane
        if (horiz) {
          const laneZ = (CY0 + nearRow * PT + (dir > 0 ? 2.85 : 1.15)) * T * SCALE;
          v.z += (laneZ - v.z) * Math.min(1, dt * 6);
        } else {
          const laneX = (CX0 + nearCol * PT + (dir > 0 ? 1.15 : 2.85)) * T * SCALE;
          v.x += (laneX - v.x) * Math.min(1, dt * 6);
        }

        // Intersection turning once per junction
        const ixX = (CX0 + nearCol * PT + 2) * T * SCALE;
        const ixZ = (CY0 + nearRow * PT + 2) * T * SCALE;
        const ixKey = `${nearCol},${nearRow}`;
        if (Math.hypot(v.x - ixX, v.z - ixZ) < 3.2 && this.ixTurned.get(v.id) !== ixKey) {
          this.ixTurned.set(v.id, ixKey);
          const choices: Array<{ h: boolean; d: number }> = [];
          const valid = (h: boolean, d: number) => (h ? (d > 0 ? nearCol < 11 : nearCol > 0) : d > 0 ? nearRow < 8 : nearRow > 0);
          if (valid(horiz, dir)) choices.push({ h: horiz, d: dir }, { h: horiz, d: dir });
          if (valid(!horiz, 1)) choices.push({ h: !horiz, d: 1 });
          if (valid(!horiz, -1)) choices.push({ h: !horiz, d: -1 });
          if (choices.length === 0) choices.push({ h: horiz, d: -dir });
          const pick = choices[(Math.random() * choices.length) | 0];
          v.yaw = pick.h ? (pick.d > 0 ? 0 : Math.PI) : (pick.d > 0 ? Math.PI / 2 : -Math.PI / 2);
          if (pick.h) v.z = (CY0 + nearRow * PT + (pick.d > 0 ? 2.85 : 1.15)) * T * SCALE;
          else v.x = (CX0 + nearCol * PT + (pick.d > 0 ? 1.15 : 2.85)) * T * SCALE;
        }

        // Update 3D traffic light bulbs and check intersection signal obedience
        let shouldStop = false;
        if (!v.sirenOn && Math.hypot(v.x - ixX, v.z - ixZ) >= 3.2) {
          for (const rig of this.trafficLights3D) {
            const dx = rig.x - v.x;
            const dz = rig.z - v.z;
            const fwdDist = dx * fx + dz * fz;
            const latDist = Math.abs(dx * rx + dz * rz);
            if (fwdDist > 6.5 && fwdDist < 15 && latDist < RW * T * SCALE * 0.65) {
              const phase = getTrafficLightPhase(rig.col, rig.row, this.elapsed);
              const blocked = horiz
                ? phase === 'ns_green' || phase === 'ns_yellow'
                : phase === 'ew_green' || phase === 'ew_yellow';
              if (blocked) {
                shouldStop = true;
                break;
              }
            }
          }
        }
        if (!shouldStop) {
          for (const o of this.vehicles) {
            if (o === v) continue;
            const dx = o.x - v.x;
            const dz = o.z - v.z;
            const fwd = dx * fx + dz * fz;
            const lat = Math.abs(dx * rx + dz * rz);
            if (fwd > 0 && fwd < (v.len + o.len) * 0.5 + 5.5 && lat < 3.2) {
              shouldStop = true;
              break;
            }
          }
        }
        if (!shouldStop) {
          const dx = this.px - v.x;
          const dz = this.pz - v.z;
          const fwd = dx * fx + dz * fz;
          const lat = Math.abs(dx * rx + dz * rz);
          // Honk & slam brakes at reasonable distance — but stepping right in front of a fast car CAN run you over!
          if (!this.activeVeh && fwd > 6.2 && fwd < v.len * 0.5 + 8.5 && lat < 2.6) {
            shouldStop = true;
            if (Math.abs(v.speed) > 6 && this.hornCooldown <= 0) this.playHorn();
          }
        }
        if (!shouldStop) {
          for (const n of this.npcs) {
            const dx = n.x - v.x;
            const dz = n.z - v.z;
            const fwd = dx * fx + dz * fz;
            const lat = Math.abs(dx * rx + dz * rz);
            if (fwd > 0 && fwd < v.len * 0.5 + 6 && lat < 2.8) {
              shouldStop = true;
              break;
            }
          }
        }

        const targetSpd = shouldStop ? 0 : 10.5;
        v.speed += (targetSpd - v.speed) * Math.min(1, dt * (shouldStop ? 8 : 3.5));
        v.brakeMat.emissiveIntensity = shouldStop ? 2.4 : 0.25;
        const nx = v.x + Math.cos(v.yaw) * v.speed * dt;
        const nz = v.z + Math.sin(v.yaw) * v.speed * dt;
        if (!this.isVehicleBlocked3D(nx, nz, v.yaw, v.len, v.wid, false)) {
          v.x = nx;
          v.z = nz;
        } else {
          v.yaw += Math.PI;
          v.speed = 0;
        }
        this.resolveVehicleCollisions3D(v);
        v.group.position.set(v.x, this.getTerrainHeight(v.x, v.z), v.z);
        v.group.rotation.y = -v.yaw;
        for (const w of v.wheels) w.rotation.z -= (v.speed * dt) / 0.5;
      }
      const lit = v === this.activeVeh ? v.lightsOn : nightLights;
      v.headlightMat.emissiveIntensity = lit ? 2.1 : 0.18;
      if (v.beamGroup) v.beamGroup.visible = lit;
      if (v.sirenRedMat && v.sirenBlueMat) {
        const flash = Math.floor(this.elapsed * 9) % 2 === 0;
        v.sirenRedMat.emissiveIntensity = v.sirenOn && flash ? 2.8 : 0.2;
        v.sirenBlueMat.emissiveIntensity = v.sirenOn && !flash ? 2.8 : 0.2;
      }
    }

    // Update 3D traffic light signals dynamically every frame
    for (const rig of this.trafficLights3D) {
      const ph = getTrafficLightPhase(rig.col, rig.row, this.elapsed);
      rig.nsGrn.emissiveIntensity = ph === 'ns_green' ? 3.2 : 0.12;
      rig.nsYel.emissiveIntensity = ph === 'ns_yellow' ? 3.2 : 0.12;
      rig.nsRed.emissiveIntensity = ph === 'ew_green' || ph === 'ew_yellow' ? 3.2 : 0.12;
      rig.ewGrn.emissiveIntensity = ph === 'ew_green' ? 3.2 : 0.12;
      rig.ewYel.emissiveIntensity = ph === 'ew_yellow' ? 3.2 : 0.12;
      rig.ewRed.emissiveIntensity = ph === 'ns_green' || ph === 'ns_yellow' ? 3.2 : 0.12;
    }

    // Update suspects, bandits & allied police/military reinforcements
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.marker.rotation.y += dt * 2.5;
      e.marker.position.y = 4.1 + Math.sin(this.elapsed * 3.8 + e.id) * 0.2;
      e.fireCd = Math.max(0, e.fireCd - dt);

      if (e.cuffed) {
        const dx = this.px - e.x;
        const dz = this.pz - e.z;
        const d = Math.hypot(dx, dz);
        if (d > 4.2 && d < 55) {
          e.yaw = Math.atan2(dz, dx);
          const nx = e.x + (dx / d) * 6.2 * dt;
          const nz = e.z + (dz / d) * 6.2 * dt;
          if (!this.isSolidAt3D(nx, nz)) {
            e.x = nx;
            e.z = nz;
          }
        }
      } else if (this.isFriendlySecurityUnit(e) || (this.wanted === 0 && (e.faction === 'pol' || e.faction === 'mil'))) {
        // Allied or fellow security force unit: engage nearby bandits/hostiles, NEVER shoot player!
        let target: EnemyActor3D | null = null;
        let bestD = 36;
        for (const h of this.enemies) {
          if (h.dead || this.isFriendlySecurityUnit(h) || h.cuffed) continue;
          const d = Math.hypot(h.x - e.x, h.z - e.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
        if (target) {
          e.yaw = Math.atan2(target.z - e.z, target.x - e.x);
          if (e.fireCd <= 0) {
            e.fireCd = 0.7 + Math.random() * 0.4;
            this.spawnTracer(e.x, 2.0, e.z, target.x, 1.8, target.z, e.faction === 'mil' ? 0x86efac : 0x60a5fa);
            target.hp -= 16;
            if (target.hp <= 0) {
              target.dead = true;
              target.group.visible = false;
              this.money += 140;
              this.showToast(`Apoyo neutralizó a ${target.name} (+$140)`);
            }
          }
        } else if (e.ally) {
          // Only summoned backup escorts the player across the city
          const dx = this.px - e.x;
          const dz = this.pz - e.z;
          const d = Math.hypot(dx, dz);
          if (d > 6.5) {
            e.yaw = Math.atan2(dz, dx);
            const sp = d > 16 ? 11.5 : 7.0;
            const nx = e.x + (dx / d) * sp * dt;
            const nz = e.z + (dz / d) * sp * dt;
            if (!this.isSolidAt3D(nx, nz)) {
              e.x = nx;
              e.z = nz;
              e.walk += dt * 7;
            }
          }
        }
      } else {
        // Hostile suspect: engage player (never if friendly security unit)
        const dPlayer = Math.hypot(this.px - e.x, this.pz - e.z);
        if (dPlayer < 24 && dPlayer > 4) {
          e.yaw = Math.atan2(this.pz - e.z, this.px - e.x);
          if (dPlayer > 10) {
            const nx = e.x + Math.cos(e.yaw) * 4.5 * dt;
            const nz = e.z + Math.sin(e.yaw) * 4.5 * dt;
            if (!this.isSolidAt3D(nx, nz)) {
              e.x = nx;
              e.z = nz;
              e.walk += dt * 5;
            }
          }
          if (e.fireCd <= 0 && !this.activeVeh) {
            e.fireCd = 1.6 + Math.random() * 0.9;
            this.spawnTracer(e.x, 1.9, e.z, this.px, 1.9, this.pz, 0xff595e);
            const dmg = 5;
            if (this.vest > 0) this.vest = Math.max(0, this.vest - dmg);
            else this.hp = Math.max(10, this.hp - dmg);
          }
        }
      }

      const sw = Math.sin(e.walk) * 0.45;
      e.legL.rotation.z = sw;
      e.legR.rotation.z = -sw;
      e.armL.rotation.z = -sw * 0.7;
      e.armR.rotation.z = sw * 0.7;
      e.group.position.set(e.x, this.getTerrainHeight(e.x, e.z), e.z);
      e.group.rotation.y = -e.yaw;
    }

    // Update tracer beams
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Update rich typed particles (sparks, billowing smoke, blood droplets, splashes, embers)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      const tNorm = 1 - Math.max(0, p.life / p.maxLife);
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.kind !== 'smoke' && p.kind !== 'ember') {
        const gFloor = this.getTerrainHeight(p.mesh.position.x, p.mesh.position.z) + 0.08;
        if (p.mesh.position.y < gFloor) {
          p.mesh.position.y = gFloor;
          p.vy = Math.abs(p.vy) * (p.kind === 'spark' ? 0.42 : 0.15);
          p.vx *= 0.62;
          p.vz *= 0.62;
        }
      }
      const s = Math.max(0.06, p.baseScale * (1 + p.grow * tNorm));
      p.mesh.scale.setScalar(s);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Subtle continuous smoke wisps from Taquería grill & Mirador firepit embers
    this.grillSmokeCd -= dt;
    if (this.grillSmokeCd <= 0) {
      this.grillSmokeCd = 0.55;
      if (this.grillPos && Math.hypot(this.px - this.grillPos.x, this.pz - this.grillPos.z) < 62) {
        this.spawnSmokePuff(this.grillPos.x, this.grillPos.y, this.grillPos.z, 0xe5e7eb, 1);
      }
      if (this.firepitPos && Math.hypot(this.px - this.firepitPos.x, this.pz - this.firepitPos.z) < 62) {
        this.spawnSmokePuff(this.firepitPos.x, this.firepitPos.y, this.firepitPos.z, 0x9ca3af, 1);
        this.spawnImpactBurst(this.firepitPos.x, this.firepitPos.y - 0.05, this.firepitPos.z, 0xff7b2e, 1, 'ember');
      }
    }

    // Ambient drifting fireflies (at dusk/night) / sunlit dust motes (during day) orbiting near player
    if (this.ambientMoteGroup && this.ambientMotes.length > 0) {
      const showMotes = !this.activeHouse;
      this.ambientMoteGroup.visible = showMotes;
      if (showMotes) {
        const isNight = this.timePreset === 'noche' || this.timePreset === 'atardecer';
        const mMat = this.ambientMotes[0].mesh.material as THREE.MeshBasicMaterial;
        mMat.color.setHex(isNight ? 0xfde047 : 0xfef3c7);
        mMat.opacity = isNight ? 0.85 : 0.36;
        const pgy = this.getTerrainHeight(this.px, this.pz);
        for (const am of this.ambientMotes) {
          const ph = this.elapsed * am.speed + am.phase;
          am.mesh.position.set(
            this.px + am.ox + Math.sin(ph * 0.7) * 2.2,
            pgy + am.oy + Math.cos(ph * 1.1) * 0.85,
            this.pz + am.oz + Math.cos(ph * 0.6) * 2.2
          );
        }
      }
    }

    // Periodic autonomous NPC-vs-NPC street disagreement / fistfight (independent of player!)
    this.npcBrawlCd -= dt;
    if (this.npcBrawlCd <= 0 && this.npcs.length >= 6) {
      this.npcBrawlCd = 28 + Math.random() * 20;
      for (let tries = 0; tries < 10; tries++) {
        const a = this.npcs[(Math.random() * this.npcs.length) | 0];
        if (!a || a.dead || a.state === 'fight' || a.state === 'flee') continue;
        const b = this.npcs.find(
          (o) => o !== a && !o.dead && o.state !== 'fight' && o.state !== 'flee' && Math.hypot(o.x - a.x, o.z - a.z) < 9.5
        );
        if (b) {
          a.state = 'fight';
          b.state = 'fight';
          a.targetNpc = b;
          b.targetNpc = a;
          a.targetPlayer = false;
          b.targetPlayer = false;
          a.mood = 'angry';
          b.mood = 'angry';
          a.stateTimer = 11 + Math.random() * 6;
          b.stateTimer = 11 + Math.random() * 6;
          this.reactWitnesses3D((a.x + b.x) * 0.5, (a.z + b.z) * 0.5, 16, 'fight');
          if (Math.hypot(this.px - a.x, this.pz - a.z) < 42) {
            this.showToast(`Pleito callejero entre ${a.name} y ${b.name}`);
          }
          break;
        }
      }
    }

    // Human-like NPC AI state machine ('walk' | 'chat' | 'phone' | 'rest' | 'flee' | 'film' | 'fight' | 'cower' | 'watch')
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.dead) continue;

      if (n.fightCd > 0) n.fightCd -= dt;
      if (n.hitFlash > 0) n.hitFlash -= dt;
      if (Math.abs(n.knockX) > 0.05 || Math.abs(n.knockZ) > 0.05) {
        const kx = n.x + n.knockX * dt;
        const kz = n.z + n.knockZ * dt;
        if (!this.isSolidAt3D(kx, kz, 0.5)) {
          n.x = kx;
          n.z = kz;
        }
        n.knockX *= Math.exp(-9 * dt);
        n.knockZ *= Math.exp(-9 * dt);
      }

      if (n.state === 'fight') {
        n.stateTimer -= dt;
        if (n.targetPlayer && !this.activeHouse && !this.activeVeh) {
          const dx = this.px - n.x;
          const dz = this.pz - n.z;
          const d = Math.hypot(dx, dz);
          if (n.stateTimer <= 0 || d > 28) {
            n.targetPlayer = false;
            n.state = 'walk';
            n.mood = 'neutral';
            n.stateTimer = 4;
          } else {
            n.yaw = Math.atan2(dz, dx);
            if (d > 1.75) {
              const sp = n.speed * 1.65;
              const nx = n.x + (dx / d) * sp * dt;
              const nz = n.z + (dz / d) * sp * dt;
              if (!this.isSolidAt3D(nx, nz, 0.55)) {
                n.x = nx;
                n.z = nz;
              }
              n.walk += dt * 7.2;
            } else if (n.fightCd <= 0) {
              n.fightCd = 0.85 + Math.random() * 0.4;
              this.playHitThud();
              this.camShake = Math.max(this.camShake, 0.25);
              this.spawnImpactBurst(this.px, this.getTerrainHeight(this.px, this.pz) + 1.4, this.pz, 0xdc2626, 4, 'blood');
              const dmg = 5;
              if (this.vest > 0) this.vest = Math.max(0, this.vest - dmg);
              else this.hp = Math.max(10, this.hp - dmg);
            }
          }
        } else if (n.targetNpc && !n.targetNpc.dead) {
          const opp = n.targetNpc;
          const dx = opp.x - n.x;
          const dz = opp.z - n.z;
          const d = Math.hypot(dx, dz);
          if (n.stateTimer <= 0 || d > 22) {
            n.targetNpc = null;
            n.state = 'walk';
            n.mood = 'neutral';
            n.stateTimer = 4 + Math.random() * 4;
          } else {
            n.yaw = Math.atan2(dz, dx);
            if (d > 1.5) {
              const nx = n.x + (dx / d) * (n.speed * 1.35) * dt;
              const nz = n.z + (dz / d) * (n.speed * 1.35) * dt;
              if (!this.isSolidAt3D(nx, nz, 0.5)) {
                n.x = nx;
                n.z = nz;
              }
              n.walk += dt * 6.2;
            } else if (n.fightCd <= 0) {
              n.fightCd = 0.7 + Math.random() * 0.55;
              opp.hp -= 5 + Math.random() * 6;
              opp.knockX = (dx / Math.max(0.2, d)) * 3.8;
              opp.knockZ = (dz / Math.max(0.2, d)) * 3.8;
              opp.hitFlash = 0.2;
              this.spawnImpactBurst(opp.x, this.getTerrainHeight(opp.x, opp.z) + 1.5, opp.z, 0xf59e0b, 3, 'spark');
              if (opp.hp < 18) {
                // Loser backs off & flees so town fights feel natural without littering endless corpses
                opp.targetNpc = null;
                opp.fleeTimer = 7;
                opp.mood = 'scared';
                opp.hp = 24;
                n.targetNpc = null;
                n.state = 'rest';
                n.mood = 'neutral';
                n.stateTimer = 4;
              }
            }
          }
        } else {
          n.targetNpc = null;
          n.targetPlayer = false;
          n.state = 'walk';
          n.mood = 'neutral';
          n.stateTimer = 4;
        }
      } else if (n.state === 'cower') {
        n.stateTimer -= dt;
        if (n.stateTimer <= 0) {
          n.state = 'flee';
          n.fleeTimer = 3.2;
        }
      } else if (n.fleeTimer > 0) {
        n.fleeTimer -= dt;
        n.state = 'flee';
      } else if (n.state === 'flee') {
        n.state = 'walk';
        n.mood = 'neutral';
        n.stateTimer = 4 + Math.random() * 5;
      } else {
        n.stateTimer -= dt;
        // Citizens stop to film nearby EMS rescues or corpses
        if (this.corpses.length > 0 && n.state !== 'film' && Math.random() < dt * 0.25) {
          const c = this.corpses[0];
          if (Math.hypot(c.x - n.x, c.z - n.z) < 16) {
            n.state = 'film';
            n.stateTimer = 6 + Math.random() * 5;
            n.yaw = Math.atan2(c.z - n.z, c.x - n.x);
          }
        }
        if (n.stateTimer <= 0) {
          const r = Math.random();
          if (r < 0.5) {
            n.state = 'walk';
            n.stateTimer = 5 + Math.random() * 7;
            // Occasionally drift toward a hangout spot (taquería, basketball court, mirador)
            if (this.hangoutSpots.length > 0 && Math.random() < 0.35) {
              const sp = this.hangoutSpots[(Math.random() * this.hangoutSpots.length) | 0];
              if (Math.hypot(sp.x - n.x, sp.z - n.z) < 95) {
                n.yaw = Math.atan2(sp.z - n.z, sp.x - n.x) + (Math.random() - 0.5) * 0.4;
              }
            }
          } else if (r < 0.68) {
            n.state = 'phone';
            n.stateTimer = 3.5 + Math.random() * 4.5;
          } else if (r < 0.82) {
            n.state = 'rest';
            n.stateTimer = 3 + Math.random() * 4;
          } else {
            const partner = this.npcs[(i + 1) % this.npcs.length];
            if (partner && !partner.dead && partner !== n && Math.hypot(partner.x - n.x, partner.z - n.z) < 9) {
              n.state = 'chat';
              n.mood = 'social';
              n.stateTimer = 5 + Math.random() * 5;
              n.yaw = Math.atan2(partner.z - n.z, partner.x - n.x);
            } else {
              n.state = 'walk';
              n.stateTimer = 4 + Math.random() * 5;
            }
          }
        }
      }

      const moving = n.state === 'walk' || n.state === 'flee';
      const bobY = n.state === 'cower' ? -0.34 : 0;
      if (moving) {
        if (n.state === 'walk') {
          n.turnT -= dt;
          if (n.turnT <= 0) {
            n.yaw += (Math.random() - 0.5) * 1.6;
            n.turnT = 2.8 + Math.random() * 4.5;
          }
        }
        const sp = n.state === 'flee' ? n.speed * 2.15 : n.speed;
        const nx = n.x + Math.cos(n.yaw) * sp * dt;
        const nz = n.z + Math.sin(n.yaw) * sp * dt;
        if (!this.isSolidAt3D(nx, nz, 0.55)) {
          n.x = nx;
          n.z = nz;
        } else {
          n.yaw += Math.PI * 0.65;
        }
        n.walk += dt * (n.state === 'flee' ? 8.8 : 4.2);
        const s = Math.sin(n.walk) * 0.42;
        n.legL.rotation.z = s;
        n.legR.rotation.z = -s;
        n.armL.rotation.z = -s * 0.7;
        n.armR.rotation.z = s * 0.7;
      } else if (n.state === 'fight') {
        const s = Math.sin(n.walk) * 0.35;
        n.legL.rotation.z = s;
        n.legR.rotation.z = -s;
        const punch = Math.sin(this.elapsed * 13 + i);
        n.armR.rotation.z = 1.25 + punch * 0.65;
        n.armL.rotation.z = 1.1 - punch * 0.6;
      } else if (n.state === 'cower') {
        n.legL.rotation.z = 0.25;
        n.legR.rotation.z = -0.25;
        n.armL.rotation.z = 1.9 + Math.sin(this.elapsed * 14 + i) * 0.1;
        n.armR.rotation.z = 1.9 - Math.sin(this.elapsed * 14 + i) * 0.1;
      } else {
        n.legL.rotation.z = 0;
        n.legR.rotation.z = 0;
        if (n.state === 'phone' || n.state === 'film') {
          n.armR.rotation.z = n.state === 'film' ? 1.18 : 0.92;
          n.armL.rotation.z = 0.25;
        } else if (n.state === 'chat' || n.state === 'watch') {
          n.armR.rotation.z = Math.sin(this.elapsed * 4.2 + i) * 0.28 + (n.state === 'watch' ? 0.18 : 0.35);
          n.armL.rotation.z = Math.cos(this.elapsed * 3.4 + i) * 0.22;
        } else {
          n.armL.rotation.z = 0;
          n.armR.rotation.z = 0;
        }
      }
      if (n.phoneMesh) n.phoneMesh.visible = n.state === 'phone' || n.state === 'film';
      n.group.position.set(n.x, this.getTerrainHeight(n.x, n.z) + bobY, n.z);
      n.group.rotation.y = -n.yaw;
    }

    // Update animated wildlife fauna & dynamic city events
    this.updateFauna3D(dt);
    this.updateWorldEvents3D(dt);

    // Keep NPCs, enemies & player cleanly separated from each other and vehicles (and detect car hits)
    if (!this.activeHouse) this.pushPedsOutOfVehiclesAndActors3D();

    // Update ejected brass casings physics
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.vy -= 19 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.z += c.rz * dt;
      const floorH =
        (this.activeHouse
          ? this.activeHouse.floorY + 0.22 + this.getInteriorFloorRelY(this.activeHouse, c.mesh.position.x, c.mesh.position.z, c.mesh.position.y - this.activeHouse.floorY)
          : this.getTerrainHeight(c.mesh.position.x, c.mesh.position.z)) +
        0.04;
      if (c.mesh.position.y < floorH) {
        c.mesh.position.y = floorH;
        c.vy = Math.abs(c.vy) * 0.42;
        c.vx *= 0.65;
        c.vz *= 0.65;
      }
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        c.mesh.geometry.dispose();
        (c.mesh.material as THREE.Material).dispose();
        this.casings.splice(i, 1);
      }
    }

    // Update thrown grenades with bounce physics & explosive detonation
    for (let i = this.thrownGrenades.length - 1; i >= 0; i--) {
      const g = this.thrownGrenades[i];
      g.fuse -= dt;
      g.vy -= 22 * dt;
      const nx = g.x + g.vx * dt;
      const nz = g.z + g.vz * dt;
      if (!this.isSolidAt3D(nx, g.z, 0.25, true, true)) g.x = nx;
      else g.vx *= -0.45;
      if (!this.isSolidAt3D(g.x, nz, 0.25, true, true)) g.z = nz;
      else g.vz *= -0.45;
      g.y += g.vy * dt;
      const floorH =
        (this.activeHouse
          ? this.activeHouse.floorY + 0.22 + this.getInteriorFloorRelY(this.activeHouse, g.x, g.z, g.y - this.activeHouse.floorY)
          : this.getTerrainHeight(g.x, g.z)) + 0.18;
      if (g.y < floorH) {
        g.y = floorH;
        g.vy = Math.abs(g.vy) * 0.45;
        g.vx *= 0.68;
        g.vz *= 0.68;
      }
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;
      if (g.fuse <= 0) {
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.thrownGrenades.splice(i, 1);
        this.explodeAt3D(g.x, g.y, g.z, 12.5, 145);
      }
    }

    // Update shockwave blast spheres
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const prog = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.mesh.scale.setScalar(0.5 + prog * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog) * 0.72);
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Update EMS ambulances & paramedic body pickups
    this.updateEmsUnits3D(dt);

    // Animate glowing loot items & resident/shopkeeper NPC inside currently entered house
    if (this.activeHouse) {
      for (const it of this.activeHouse.loot) {
        if (it.taken) continue;
        it.mesh.rotation.y += dt * 1.9;
        it.mesh.position.y = it.y - this.activeHouse.floorY + Math.sin(this.elapsed * 3.2 + it.x) * 0.11;
      }
      if (this.interiorResident && this.interiorResidentParts && this.interiorResident.visible) {
        const alert = Boolean(this.activeHouse.residentAlert);
        const bob = alert ? Math.sin(this.elapsed * 9) * 0.04 : Math.sin(this.elapsed * 2.1) * 0.015;
        this.interiorResident.position.y = this.activeHouse.floorY + 0.22 + bob;
        // Raise arms in surrender when loot is stolen in front of them!
        this.interiorResidentParts.armL.rotation.x = THREE.MathUtils.damp(
          this.interiorResidentParts.armL.rotation.x,
          alert ? -2.75 : Math.sin(this.elapsed * 1.6) * 0.12,
          9,
          dt
        );
        this.interiorResidentParts.armR.rotation.x = THREE.MathUtils.damp(
          this.interiorResidentParts.armR.rotation.x,
          alert ? -2.75 : -Math.sin(this.elapsed * 1.6) * 0.12,
          9,
          dt
        );
      }
      const baseLit = this.activeHouse.hasSecondFloor ? 34 : 24;
      this.interiorLight.intensity = baseLit + Math.sin(this.elapsed * 3.1) * 0.9;
    }

    // Smooth camera orbit + over-the-shoulder ADS + First-Person Viewmodel Rig!
    const ads = this.isAiming();
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, ads ? 1 : 0, 14, dt);
    const desiredFov =
      this.weaponId === 10 && ads
        ? 22
        : ads
          ? 39
          : this.cameraPreset === 'first'
            ? this.activeVeh
              ? 78
              : 72
            : 58;
    if (Math.abs(desiredFov - this.currentFov) > 0.05) {
      this.currentFov += (desiredFov - this.currentFov) * Math.min(1, dt * 11);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const groundY = this.activeHouse ? this.activeHouse.floorY + 0.22 : this.getTerrainHeight(this.px, this.pz);
    this.muzzleLight.position.set(
      this.px + Math.cos(this.pYaw) * 0.9,
      groundY + this.py + 2.0,
      this.pz + Math.sin(this.pYaw) * 0.9
    );

    if (this.cameraPreset === 'first') {
      const shakeX = (Math.random() - 0.5) * this.camShake * 0.14;
      const shakeY = (Math.random() - 0.5) * this.camShake * 0.14;
      if (this.activeVeh) {
        this.playerGroup.visible = false;
        this.fpsRig.visible = false;
        const v = this.activeVeh;
        const eye = v.cockpitEyeLocal;
        const ca = Math.cos(v.yaw);
        const sa = Math.sin(v.yaw);
        const vx = v.x + eye.x * ca - eye.z * sa;
        const vz = v.z + eye.x * sa + eye.z * ca;
        const roadBump = Math.abs(v.speed) > 1.5 ? Math.sin(this.elapsed * 22) * 0.012 : 0;
        const vy = this.getTerrainHeight(v.x, v.z) + eye.y + roadBump;
        const effPitch = THREE.MathUtils.clamp(this.camPitch, -0.45, 0.55);
        this.camera.position.set(vx + shakeX, vy + shakeY, vz);
        this.camera.lookAt(
          vx + Math.cos(this.camYaw) * Math.cos(effPitch) * 28,
          vy - Math.sin(effPitch) * 28,
          vz + Math.sin(this.camYaw) * Math.cos(effPitch) * 28
        );
      } else {
        this.playerGroup.visible = false;
        this.fpsRig.visible = true;
        const walkBob = this.pWalk > 0 ? Math.sin(this.pWalk * 2) * 0.045 : 0;
        const walkSway = this.pWalk > 0 ? Math.cos(this.pWalk) * 0.018 : 0;
        const rawEyeY = groundY + this.py + 2.38 + walkBob;
        const eyeY = this.isSwimming ? Math.max(-0.08, rawEyeY) : rawEyeY;
        this.camera.position.set(this.px + shakeX, eyeY + shakeY, this.pz);
        const effPitch = THREE.MathUtils.clamp(this.camPitch - this.recoilPitch, -1.1, 1.1);
        this.camera.lookAt(
          this.px + Math.cos(this.camYaw) * Math.cos(effPitch) * 22,
          eyeY - Math.sin(effPitch) * 22,
          this.pz + Math.sin(this.camYaw) * Math.cos(effPitch) * 22
        );

        // Animate 1st-person viewmodel (idle breath, walk/sprint sway, ADS sights, reload dip, melee slash, recoil kick)
        const breathY = Math.sin(this.elapsed * 2.1) * 0.0055;
        const reloadDip = this.reloadTimer > 0 ? Math.sin((this.reloadTimer / 0.95) * Math.PI) * 0.24 : 0;
        const meleeSlash = this.meleeSwingTimer > 0 ? Math.sin((this.meleeSwingTimer / 0.3) * Math.PI) : 0;
        this.fpsRig.position.set(
          THREE.MathUtils.lerp(0.24, 0.0, this.adsBlend) + walkSway * (1 - this.adsBlend * 0.72) - meleeSlash * 0.22,
          THREE.MathUtils.lerp(-0.23, -0.155, this.adsBlend) + Math.abs(walkBob) * 0.25 + breathY - reloadDip,
          THREE.MathUtils.lerp(-0.48, -0.35, this.adsBlend) + this.recoilKick * 0.12 - meleeSlash * 0.12
        );
        this.fpsRig.rotation.set(
          this.recoilKick * 0.3 - meleeSlash * 0.72 - reloadDip * 0.92,
          meleeSlash * 0.85,
          reloadDip * 0.45 + (this.pWalk > 0 ? walkSway * 0.85 : 0)
        );
      }
    } else if (this.cameraPreset !== 'free') {
      this.playerGroup.visible = !this.activeVeh;
      this.fpsRig.visible = false;
      const lookY = this.activeVeh ? 2.1 : ads ? 2.55 : 2.3;
      const rightX = -Math.sin(this.camYaw) * (ads ? 0.95 : 0);
      const rightZ = Math.cos(this.camYaw) * (ads ? 0.95 : 0);
      _v3.set(this.px + rightX, groundY + this.py + lookY, this.pz + rightZ);
      this.camLookTarget.lerp(_v3, 1 - Math.exp(-10 * dt));

      const effDist = ads ? Math.min(this.camDist, 6.2) : this.camDist;
      const effPitch = ads ? THREE.MathUtils.clamp(this.camPitch, -0.15, 0.48) : this.camPitch;
      const horiz = Math.cos(effPitch) * effDist;
      const vert = Math.sin(effPitch) * effDist;
      _v3b.set(
        this.camLookTarget.x - Math.cos(this.camYaw) * horiz + (Math.random() - 0.5) * this.camShake * 0.3,
        Math.max(
          this.getTerrainHeight(this.camLookTarget.x - Math.cos(this.camYaw) * horiz, this.camLookTarget.z - Math.sin(this.camYaw) * horiz) + 1.2,
          this.camLookTarget.y + vert + (ads ? 0.55 : 1.4) + (Math.random() - 0.5) * this.camShake * 0.3
        ),
        this.camLookTarget.z - Math.sin(this.camYaw) * horiz
      );
      this.camPosCurrent.lerp(_v3b, 1 - Math.exp(-11 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookTarget);
    }

    this.updateLighting(dt);

    this.hudAccum += dt;
    if (this.hudAccum > 0.1) {
      this.hudAccum = 0;
      this.pushHud();
    }
  }

  private computeVehicleGear(speed: number, mode: 'auto' | 'manual' = this.vehTrans): string {
    if (mode === 'manual') {
      if (this.vehGear === -1) return 'R';
      if (this.vehGear === 0) return 'N';
      return String(THREE.MathUtils.clamp(this.vehGear, 1, 5));
    }
    const kmh = Math.abs(speed) * 3.6;
    if (speed < -0.5) return 'R';
    if (kmh < 2) return 'N';
    if (kmh < 26) return '1';
    if (kmh < 52) return '2';
    if (kmh < 82) return '3';
    if (kmh < 115) return '4';
    return '5';
  }

  private updateFauna3D(dt: number) {
    for (let i = 0; i < this.fauna.length; i++) {
      const a = this.fauna[i];
      if (a.kind === 'bird') {
        a.yaw += Math.sin(this.elapsed * 0.25 + i) * 0.35 * dt;
        a.x += Math.cos(a.yaw) * a.speed * dt;
        a.z += Math.sin(a.yaw) * a.speed * dt;
        if (Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 95) {
          a.yaw = Math.atan2(a.homeZ - a.z, a.homeX - a.x);
        }
        const flap = Math.sin(this.elapsed * 9 + i) * 0.55;
        if (a.wingL) a.wingL.rotation.x = flap;
        if (a.wingR) a.wingR.rotation.x = -flap;
        a.group.position.set(a.x, a.y + Math.sin(this.elapsed * 1.4 + i) * 1.2, a.z);
        a.group.rotation.y = -a.yaw;
        continue;
      }

      if (a.kind === 'duck' || a.kind === 'fish') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.timer = 2 + Math.random() * 4;
          a.yaw = Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 14 ? Math.atan2(a.homeZ - a.z, a.homeX - a.x) : a.yaw + (Math.random() - 0.5) * 1.8;
        }
        const nx = a.x + Math.cos(a.yaw) * a.speed * dt;
        const nz = a.z + Math.sin(a.yaw) * a.speed * dt;
        if (this.world.tt(Math.floor(nx / (T * SCALE)), Math.floor(nz / (T * SCALE))) === 6) {
          a.x = nx;
          a.z = nz;
        } else {
          a.yaw += Math.PI * 0.75;
        }
        const bob = a.kind === 'duck' ? Math.sin(this.elapsed * 3.4 + i) * 0.04 : Math.sin(this.elapsed * 4.2 + i) * 0.06;
        a.group.position.set(a.x, (a.kind === 'duck' ? -0.34 : -0.78) + bob, a.z);
        a.group.rotation.y = -a.yaw + (a.kind === 'fish' ? Math.sin(this.elapsed * 8 + i) * 0.14 : 0);
        continue;
      }

      const dPlayer = Math.hypot(this.px - a.x, this.pz - a.z);
      if ((a.kind === 'deer' || a.kind === 'horse' || a.kind === 'dog' || a.kind === 'rabbit' || a.kind === 'coyote') && dPlayer < (this.activeVeh ? 18 : 11)) {
        a.fleeing = true;
        a.yaw = Math.atan2(a.z - this.pz, a.x - this.px);
      } else if (a.fleeing && dPlayer > 28) {
        a.fleeing = false;
      }

      a.timer -= dt;
      if (!a.fleeing && a.timer <= 0) {
        a.timer = 2.5 + Math.random() * 5;
        if (Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 36) {
          a.yaw = Math.atan2(a.homeZ - a.z, a.homeX - a.x);
        } else {
          a.yaw += (Math.random() - 0.5) * 2.1;
        }
      }

      const sp = a.fleeing ? a.speed * 2.1 : a.speed * 0.65;
      const nx = a.x + Math.cos(a.yaw) * sp * dt;
      const nz = a.z + Math.sin(a.yaw) * sp * dt;
      if (!this.isSolidAt3D(nx, nz, 0.55, true, true, false)) {
        a.x = nx;
        a.z = nz;
      } else {
        a.yaw += Math.PI * 0.7;
      }
      a.walk += dt * (a.fleeing ? 11 : 4.5);
      const sw = Math.sin(a.walk) * 0.45;
      for (let l = 0; l < a.legs.length; l++) {
        a.legs[l].rotation.z = l % 2 === 0 ? sw : -sw;
      }
      const hop = a.kind === 'rabbit' ? Math.abs(Math.sin(a.walk * 1.4)) * 0.24 : 0;
      a.group.position.set(a.x, this.getTerrainHeight(a.x, a.z) + hop, a.z);
      a.group.rotation.y = -a.yaw;
    }
  }

  private updateWorldEvents3D(dt: number) {
    if (this.activeEventTimer > 0) {
      this.activeEventTimer -= dt;
      if (this.activeEventTimer <= 0) this.activeEventText = null;
    }
    this.eventTimer -= dt;
    if (this.eventTimer > 0) return;
    this.eventTimer = 38 + Math.random() * 22;

    const roll = Math.random();
    if (roll < 0.24) {
      // Event: Independent police vs bandit skirmish elsewhere in the city
      const a = Math.random() * Math.PI * 2;
      const sx = this.px + Math.cos(a) * 46;
      const sz = this.pz + Math.sin(a) * 46;
      if (!this.isSolidAt3D(sx, sz, 0.8)) {
        this.spawnEnemyActor3D({
          id: this.nextActorId++,
          name: 'Delincuente armado',
          x: sx / SCALE,
          y: sz / SCALE,
          faction: 'bandit',
          hp: 90,
          maxHp: 90,
          shirt: '#dc2626',
          pants: '#1f2937',
          hat: 'gorra',
          ally: false,
        });
        if (!this.isSolidAt3D(sx + 6.5, sz + 3, 0.8)) {
          this.spawnEnemyActor3D({
            id: this.nextActorId++,
            name: 'Patrulla Municipal',
            x: (sx + 6.5) / SCALE,
            y: (sz + 3) / SCALE,
            faction: 'pol',
            hp: 110,
            maxHp: 110,
            shirt: '#1d4ed8',
            pants: '#0f172a',
            hat: 'gorra',
            ally: false,
          });
        }
        this.activeEventText = 'Balacera: Policía enfrenta a delincuentes en otro sector';
        this.activeEventTimer = 10;
        this.showToast(this.activeEventText);
      }
    } else if (roll < 0.46) {
      // Event: Street brawl between citizens with crowd filming on phones
      const live = this.npcs.filter((n) => !n.dead && n.state !== 'fight');
      if (live.length >= 2) {
        const a = live[0];
        const b = live.find((o) => o !== a && Math.hypot(o.x - a.x, o.z - a.z) < 12) || live[1];
        a.state = 'fight';
        b.state = 'fight';
        a.targetNpc = b;
        b.targetNpc = a;
        a.mood = 'angry';
        b.mood = 'angry';
        a.stateTimer = 14;
        b.stateTimer = 14;
        this.reactWitnesses3D((a.x + b.x) * 0.5, (a.z + b.z) * 0.5, 18, 'fight');
        this.activeEventText = `Pelea callejera: ${a.name} y ${b.name} · Vecinos grabando`;
        this.activeEventTimer = 10;
        this.showToast(this.activeEventText);
      }
    } else if (roll < 0.68) {
      // Event: Roadside vehicle breakdown with billowing dark smoke
      const candidates = this.vehicles.filter((v) => v !== this.activeVeh && !v.dead && v.isTraffic);
      if (candidates.length > 0) {
        const pick = candidates[(Math.random() * candidates.length) | 0];
        pick.hp = Math.min(pick.hp, pick.maxHp * 0.34);
        pick.speed = 0;
        this.spawnSmokePuff(pick.x, this.getTerrainHeight(pick.x, pick.z) + 1.4, pick.z, 0x27272a, 6);
        this.reactWitnesses3D(pick.x, pick.z, 18, 'crash');
        this.activeEventText = `Avería: ${pick.label} detenido con humo`;
        this.activeEventTimer = 10;
        this.showToast(this.activeEventText);
      }
    } else if (roll < 0.85) {
      // Event: Deer herd crossing near hills
      for (const a of this.fauna) {
        if (a.kind === 'deer') a.yaw = Math.atan2(this.pz - a.z, this.px - a.x);
      }
      this.activeEventText = 'Fauna: Manada de venados baja de los cerros';
      this.activeEventTimer = 9;
      this.showToast(this.activeEventText);
    } else {
      // Event: Citizens gathering at the Terraza / Cancha / Mirador
      const spot =
        this.hangoutSpots.length > 0
          ? this.hangoutSpots[(Math.random() * this.hangoutSpots.length) | 0]
          : null;
      for (const n of this.npcs) {
        if (!n.dead && n.state !== 'fight' && Math.random() < 0.48) {
          n.state = Math.random() < 0.55 ? 'chat' : 'phone';
          n.mood = 'social';
          n.stateTimer = 9;
          if (spot && Math.hypot(spot.x - n.x, spot.z - n.z) < 60) {
            n.yaw = Math.atan2(spot.z - n.z, spot.x - n.x);
          }
        }
      }
      this.activeEventText = spot
        ? `Ciudad viva: Ambiente en ${spot.name}`
        : 'Ciudad viva: Reunión de vecinos en la zona';
      this.activeEventTimer = 9;
      this.showToast(this.activeEventText);
    }
  }

  private pushHud() {
    const wx = this.px / SCALE;
    const wy = this.pz / SCALE;
    const near = this.activeVeh ? null : this.findNearestVehicle(7.5);
    let arrestTarget: Hud3DSnapshot['arrestTarget'] = null;
    let bestD = 14;
    let alliesCount = 0;
    let hostilesCount = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (this.isFriendlySecurityUnit(e)) {
        alliesCount++;
        continue;
      }
      hostilesCount++;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestD) {
        bestD = d;
        arrestTarget = { name: e.name, distM: Math.round(d), cuffed: e.cuffed };
      }
    }
    const aim = this.getAimTarget();
    const lockedTarget: Hud3DSnapshot['lockedTarget'] = aim
      ? {
          name: aim.actor.name,
          hp: Math.max(0, Math.round(aim.actor.hp)),
          maxHp: aim.actor.maxHp,
          isNpc: aim.kind === 'npc',
          isAlly: aim.kind === 'enemy' ? this.isFriendlySecurityUnit(aim.actor) : false,
        }
      : null;

    let nearbyDoor: Hud3DSnapshot['nearbyDoor'] = null;
    let nearbyLoot: Hud3DSnapshot['nearbyLoot'] = null;
    let insideHouse: Hud3DSnapshot['insideHouse'] = null;

    if (this.activeHouse) {
      const h = this.activeHouse;
      const pFloor: 0 | 1 = this.py >= h.upperH * 0.48 ? 1 : 0;
      const totalLoot = h.loot.length;
      const looted = h.loot.filter((l) => l.taken).length;
      insideHouse = {
        name: h.hasSecondFloor ? `${h.name} · Piso ${pFloor + 1}` : h.name,
        looted,
        totalLoot,
      };
      if (pFloor === 0 && Math.hypot(h.exitX - this.px, h.exitZ - this.pz) < 4.5) {
        nearbyDoor = { name: h.name, isExit: true, remainingLoot: totalLoot - looted };
      }
      let bestLD = 4.6;
      for (const it of h.loot) {
        if (it.taken) continue;
        if (it.floor !== pFloor) continue;
        const d = Math.hypot(it.x - this.px, it.z - this.pz);
        if (d < bestLD) {
          bestLD = d;
          nearbyLoot = {
            label: it.label,
            valueText: it.kind === 'med' ? '+50 HP' : it.kind === 'ammo' ? 'Munición' : `+$${it.value}`,
          };
        }
      }
    } else if (!this.activeVeh) {
      const d = this.findNearestDoor(6.8);
      if (d) {
        nearbyDoor = { name: d.name, isExit: false, remainingLoot: d.loot.filter((l) => !l.taken).length };
      }
    }

    const curWeapon = WEAPONS[this.weaponId] || WEAPONS[2];
    const snapshot: Hud3DSnapshot = {
      zone: this.world.zoneNameAt(wx, wy),
      street: this.world.streetNameAt(wx, wy),
      inVehicle: Boolean(this.activeVeh),
      vehicleLabel: this.activeVeh?.label || '',
      speedKmh: this.activeVeh ? Math.round(Math.abs(this.activeVeh.speed) * 3.6) : 0,
      vehicleFuel: this.activeVeh ? Math.round((this.activeVeh.fuel / this.activeVeh.maxFuel) * 100) : 100,
      vehicleGear: this.activeVeh ? this.computeVehicleGear(this.activeVeh.speed) : 'N',
      vehicleTrans: this.vehTrans,
      activeEvent: this.activeEventText,
      nearbyHQ: this.getNearbyHQ(),
      hqMenuOpen: this.hqMenuOpen,
      milGateOpen: this.milGateOpen,
      activeMission: this.activeMission
        ? {
            title: this.activeMission.title,
            desc: this.activeMission.desc,
            distM: Math.round(Math.hypot(this.px - this.activeMission.tx, this.pz - this.activeMission.tz) * 1.8),
            kind: this.activeMission.kind,
            remainingHostiles:
              this.activeMission.objKind === 'clear'
                ? this.activeMission.targetActors.filter((a) => !a.dead && !a.cuffed).length
                : undefined,
            step:
              this.activeMission.checkpoints && this.activeMission.checkpoints.length > 1
                ? `${(this.activeMission.stepIndex ?? 0) + 1}/${this.activeMission.checkpoints.length}`
                : undefined,
            timer:
              typeof this.activeMission.timer === 'number'
                ? Math.max(0, Math.ceil(this.activeMission.timer))
                : undefined,
            reward: this.activeMission.reward > 0 ? this.activeMission.reward : undefined,
          }
        : null,
      storyActive: this.storyMode,
      storyProtagonistId: this.storyProtagonistId,
      storyAvailableSwitchIds: this.storyAvailableSwitchIds,
      nearbyVehicle: near ? near.label : null,
      lightsOn: this.activeVeh?.lightsOn ?? false,
      sirenOn: this.activeVeh?.sirenOn ?? false,
      timePreset: this.timePreset,
      cameraPreset: this.cameraPreset,
      worldX: Math.round(wx / T),
      worldY: Math.round(wy / T),
      headingDeg: Math.round((((this.pYaw * 180) / Math.PI) % 360 + 360) % 360),
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      vest: Math.round(this.vest),
      money: Math.round(this.money),
      wanted: this.wanted,
      arrests: this.arrests,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      backupCooldown: Math.ceil(this.backupCooldown),
      arrestTarget,
      lockedTarget,
      nearbyDoor,
      nearbyLoot,
      insideHouse,
      corpsesWaiting: this.corpses.length,
      emsActive: this.emsUnits.length,
      toast: this.toastText,
      alliesCount,
      hostilesCount,
      aiming: this.isAiming(),
      role: this.playerRole,
      onDuty: this.playerOnDuty,
      weaponId: this.weaponId,
      weaponName: curWeapon.n,
      weaponIsMelee: Boolean(curWeapon.m),
      weaponIsGrenade: Boolean(curWeapon.g),
      grenades: this.grenades,
      reloading: this.reloadTimer > 0,
      vehicleHp: this.activeVeh ? Math.round((this.activeVeh.hp / this.activeVeh.maxHp) * 100) : 100,
      weather: this.weatherMode,
      swimming: this.isSwimming,
      waypoint: this.waypoint3D
        ? {
            label: this.waypoint3D.label,
            distM: Math.round(Math.hypot(this.px - this.waypoint3D.x, this.pz - this.waypoint3D.z) * 1.8),
          }
        : null,
    };
    this.lastSnapshot = snapshot;
    this.onHud(snapshot);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed || this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    this.updateSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerCancelBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.preventCtx);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.sharedUnitBox.dispose();
    this.sharedSparkGeo.dispose();
    this.sharedPuffGeo.dispose();
    this.sharedDropGeo.dispose();
    this.sharedVehicleGlassMat.dispose();
    this.stdMatCache.forEach((m) => m.dispose());
    this.stdMatCache.clear();
    this.basicMatCache.forEach((m) => m.dispose());
    this.basicMatCache.clear();
    this.shadowTex.dispose();
    this.facadeTex.dispose();
    this.facadeCommTex.dispose();
    this.facadeIndTex.dispose();
    this.facadeEmissiveTex.dispose();
    this.facadeCommEmissiveTex.dispose();
    this.facadeIndEmissiveTex.dispose();
    this.interiorFloorTexs.home.dispose();
    this.interiorFloorTexs.shop.dispose();
    this.interiorFloorTexs.work.dispose();
    this.interiorFloorTexs.gov.dispose();
    this.dashTex.dispose();
    this.activeDashTex.dispose();
    this.activeDashMat.dispose();
    this.terrainTex.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
