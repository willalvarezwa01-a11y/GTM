import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bandage,
  Camera,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  DoorOpen,
  Eye,
  Gem,
  Heart,
  Layers,
  Lightbulb,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Plus,
  RotateCw,
  Shield,
  Siren,
  SlidersHorizontal,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Target,
  Users,
  Video,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  CameraPreset3D,
  CiudadMadera3D,
  Hud3DSnapshot,
  InitEnemy3D,
  InitNpc3D,
  InitVehicle3D,
  LANDMARKS_3D,
  TimePreset3D,
} from '../game/world3d';
import { WorldData } from '../game/worldGen';
import { LayoutConfig } from './LayoutSettingsModal';

export interface Engine3DInitData {
  playerX: number;
  playerY: number;
  playerAng: number;
  pc: string;
  pp: string;
  ph: string;
  skin: string;
  dayTimeMin: number;
  role?: 'civil' | 'pol' | 'mil';
  onDuty?: boolean;
  weaponId?: number;
  ownedWeapons?: number[];
  mags?: Record<number, number>;
  grenades?: number;
  hp?: number;
  maxHp?: number;
  vest?: number;
  money?: number;
  wanted?: number;
  ammo?: number;
  maxAmmo?: number;
  vehicles: InitVehicle3D[];
  npcs: InitNpc3D[];
  enemies?: InitEnemy3D[];
}

export interface Sync3DResult {
  wx: number;
  wy: number;
  ang: number;
  dayTimeMin: number;
  stats?: {
    hp?: number;
    vest?: number;
    money?: number;
    wanted?: number;
    arrests?: number;
    weaponId?: number;
    mags?: Record<number, number>;
    grenades?: number;
  };
}

interface Game3DViewProps {
  world: WorldData;
  initData: Engine3DInitData;
  layout: LayoutConfig;
  isTouchDevice: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenLayout: () => void;
  onExitTo2D: (sync: Sync3DResult) => void;
}

const TIME_OPTIONS: { id: TimePreset3D; label: string; Icon: typeof Sun }[] = [
  { id: 'amanecer', label: 'Amanecer', Icon: Sunrise },
  { id: 'dia', label: 'Día', Icon: Sun },
  { id: 'atardecer', label: 'Atardecer', Icon: Sunset },
  { id: 'noche', label: 'Noche', Icon: Moon },
];

const CAMERA_OPTIONS: { id: CameraPreset3D; label: string }[] = [
  { id: 'gta', label: 'GTA' },
  { id: 'wide', label: 'Lejana' },
  { id: 'aerial', label: 'Aérea' },
  { id: 'first', label: '1ra Pers.' },
  { id: 'free', label: 'Libre' },
];

export function Game3DView({
  world,
  initData,
  layout,
  isTouchDevice,
  isFullscreen,
  onToggleFullscreen,
  onOpenLayout,
  onExitTo2D,
}: Game3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<CiudadMadera3D | null>(null);
  const initRef = useRef(initData);
  const worldRef = useRef(world);

  // Mobile virtual joystick, driving steering arrows/pedals, multitouch action pointers & camera look state
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPtrRef = useRef<number | null>(null);
  const steerLeftPtrRef = useRef<number | null>(null);
  const steerRightPtrRef = useRef<number | null>(null);
  const gasPtrRef = useRef<number | null>(null);
  const revPtrRef = useRef<number | null>(null);
  const brakePtrRef = useRef<number | null>(null);
  const jumpPtrRef = useRef<number | null>(null);
  const firePtrRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [steerDir, setSteerDir] = useState<-1 | 0 | 1>(0);
  const [pedalPressed, setPedalPressed] = useState({ brake: false, rev: false, gas: false });
  const [sprintOn, setSprintOn] = useState(false);
  const [firing, setFiring] = useState(false);

  const lookPtrRef = useRef<number | null>(null);
  const lookLastRef = useRef({ x: 0, y: 0 });
  const lookMovedRef = useRef(0);
  const lookStartTsRef = useRef(0);

  const [hud, setHud] = useState<Hud3DSnapshot>({
    zone: 'Ciudad Madera',
    street: 'Centro',
    inVehicle: false,
    vehicleLabel: '',
    speedKmh: 0,
    nearbyVehicle: null,
    lightsOn: false,
    sirenOn: false,
    timePreset: 'dia',
    cameraPreset: 'gta',
    worldX: initData.playerX,
    worldY: initData.playerY,
    headingDeg: 0,
    hp: initData.hp ?? 100,
    maxHp: initData.maxHp ?? 100,
    vest: initData.vest ?? 25,
    money: initData.money ?? 1500,
    wanted: initData.wanted ?? 0,
    arrests: 0,
    ammo: initData.ammo ?? 15,
    maxAmmo: initData.maxAmmo ?? 15,
    backupCooldown: 0,
    arrestTarget: null,
    lockedTarget: null,
    nearbyDoor: null,
    nearbyLoot: null,
    insideHouse: null,
    corpsesWaiting: 0,
    emsActive: 0,
    toast: null,
    alliesCount: 0,
    hostilesCount: 4,
    aiming: false,
    role: initData.role ?? 'civil',
    onDuty: initData.onDuty ?? false,
    weaponId: initData.weaponId ?? 2,
    weaponName: 'Glock 9mm',
    weaponIsMelee: false,
    weaponIsGrenade: false,
    grenades: initData.grenades ?? 2,
    reloading: false,
    vehicleHp: 100,
    vehicleFuel: 100,
    vehicleGear: 'N',
    activeEvent: null,
    nearbyHQ: null,
    hqMenuOpen: null,
    milGateOpen: false,
  });
  const [dockOpen, setDockOpen] = useState(false);

  const showTouch =
    layout.touchMode === 'always' || (layout.touchMode === 'auto' && isTouchDevice);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const sim = new CiudadMadera3D(container, worldRef.current, initRef.current, (snapshot) => {
      setHud(snapshot);
    });
    simRef.current = sim;

    return () => {
      sim.dispose();
      simRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyU' || (e.code === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleExit = () => {
    const sync = simRef.current
      ? simRef.current.getPlayerSyncData()
      : {
          wx: initRef.current.playerX,
          wy: initRef.current.playerY,
          ang: initRef.current.playerAng,
          dayTimeMin: initRef.current.dayTimeMin,
        };
    onExitTo2D(sync);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = r.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    simRef.current?.setTouchMove(dx / maxR, dy / maxR);
  };

  const releaseStick = (pointerId?: number) => {
    if (pointerId !== undefined && stickPtrRef.current !== pointerId) return;
    stickPtrRef.current = null;
    setKnob({ x: 0, y: 0 });
    simRef.current?.setTouchMove(0, 0);
  };

  useEffect(() => {
    // Reset driving/foot pointer inputs cleanly whenever entering/exiting a vehicle
    stickPtrRef.current = null;
    steerLeftPtrRef.current = null;
    steerRightPtrRef.current = null;
    gasPtrRef.current = null;
    revPtrRef.current = null;
    brakePtrRef.current = null;
    setKnob({ x: 0, y: 0 });
    setSteerDir(0);
    setPedalPressed({ brake: false, rev: false, gas: false });
    simRef.current?.setTouchMove(0, 0);
    simRef.current?.setTouchBrake(false);
    if (hud.inVehicle) {
      setSprintOn(false);
      simRef.current?.setTouchSprint(false);
      setFiring(false);
      simRef.current?.setTouchFire(false);
    }
  }, [hud.inVehicle]);

  const ctrlScaleStyle = {
    transform: `scale(${layout.controlScale})`,
    opacity: layout.controlOpacity,
  };

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#0b1014] select-none touch-none overscroll-none">
      {/* Dedicated WebGL container (no CSS blur/filter layers over canvas) */}
      <div ref={mountRef} className="w-full h-full touch-none" aria-label="Ciudad Madera en 3D" />

      {/* Mobile touch-drag camera look pad (right open half, or left if swapped) */}
      {showTouch && (
        <div
          className={`fixed top-20 bottom-44 z-10 touch-none ${
            layout.swapSides ? 'left-0 right-1/2' : 'left-1/2 right-0'
          }`}
          onPointerDown={(e) => {
            if (lookPtrRef.current !== null) return;
            lookPtrRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            lookLastRef.current = { x: e.clientX, y: e.clientY };
            lookMovedRef.current = 0;
            lookStartTsRef.current = performance.now();
          }}
          onPointerMove={(e) => {
            if (lookPtrRef.current !== e.pointerId) return;
            const dx = e.clientX - lookLastRef.current.x;
            const dy = e.clientY - lookLastRef.current.y;
            lookMovedRef.current += Math.hypot(dx, dy);
            lookLastRef.current = { x: e.clientX, y: e.clientY };
            simRef.current?.orbitCamera(dx, dy);
          }}
          onPointerUp={(e) => {
            if (lookPtrRef.current !== e.pointerId) return;
            if (lookMovedRef.current < 10 && performance.now() - lookStartTsRef.current < 260) {
              simRef.current?.shoot();
            }
            lookPtrRef.current = null;
          }}
          onPointerCancel={() => {
            lookPtrRef.current = null;
          }}
        />
      )}

      {/* GTA V Center Crosshair Reticle + ADS Precision Ring + Target Lock Readout */}
      {layout.showCrosshair3D && !hud.inVehicle && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none flex flex-col items-center">
          <div
            className={`relative flex items-center justify-center transition-all ${
              hud.aiming ? 'w-5 h-5' : 'w-7 h-7'
            }`}
          >
            {hud.aiming && (
              <span className="absolute inset-0 rounded-full border border-[#f5b841]/85" />
            )}
            <span
              className={`absolute w-1.5 h-1.5 rounded-full ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'bg-[#f5b841]' : 'bg-white'
              }`}
            />
            <span
              className={`absolute left-0 w-2 h-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'bg-[#f5b841]' : 'bg-white/80'
              }`}
            />
            <span
              className={`absolute right-0 w-2 h-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'bg-[#f5b841]' : 'bg-white/80'
              }`}
            />
            <span
              className={`absolute top-0 h-2 w-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'bg-[#f5b841]' : 'bg-white/80'
              }`}
            />
            <span
              className={`absolute bottom-0 h-2 w-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'bg-[#f5b841]' : 'bg-white/80'
              }`}
            />
          </div>
          {hud.lockedTarget && (
            <div className="mt-1 bg-[#0b1014]/88 border border-[#ff4d4f]/55 rounded px-2 py-0.5 text-center min-w-[110px]">
              <div className="text-[10px] font-bold text-[#ff6b6b] leading-tight truncate">
                {hud.lockedTarget.name}
                {hud.lockedTarget.isNpc ? ' (Civil)' : ''}
              </div>
              <div className="mt-0.5 h-1 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#ff4d4f]"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.lockedTarget.hp / hud.lockedTarget.maxHp) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top row HUD */}
      <div className="fixed top-2.5 left-2.5 right-2.5 z-30 flex items-start justify-between gap-2 pointer-events-none">
        {/* Top-left: Location + Vitals + Money + Wanted */}
        <div className="bg-[#0b1014]/90 border border-white/15 rounded-md px-3 py-2 w-[180px] sm:w-[240px] pointer-events-auto">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#f5b841] shrink-0" />
            <span className="text-[11px] sm:text-xs font-bold text-[#eef2f5] truncate">{hud.zone}</span>
            <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#f5b841]/20 text-[#f5b841] shrink-0">
              3D
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#eef2f5]/72 font-mono tabular-nums">
            <span className="truncate font-sans">{hud.street}</span>
            <span aria-hidden="true">·</span>
            <Compass className="w-3 h-3 text-[#48c6ff] shrink-0" />
            <span>{hud.headingDeg}°</span>
          </div>

          <div className="mt-1.5 flex flex-col gap-1 border-t border-white/10 pt-1.5">
            <div className="flex items-center gap-1.5">
              <Heart className="w-3 h-3 text-[#38d36e] shrink-0" />
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full ${hud.hp < 35 ? 'bg-[#ff595e]' : 'bg-[#38d36e]'}`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-[#eef2f5]/85 w-6 text-right">{hud.hp}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-[#48c6ff] shrink-0" />
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#48c6ff]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.vest))}%` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-[#eef2f5]/85 w-6 text-right">{hud.vest}</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/10 pt-1">
            <span className="font-mono tabular-nums font-bold text-xs sm:text-sm text-[#38d36e]">
              ${hud.money.toLocaleString('es-MX')}
            </span>
            <span className="text-[10px] font-mono text-[#48c6ff] hidden sm:inline">
              Arrestos: {hud.arrests}
            </span>
            {hud.wanted > 0 && (
              <div className="flex items-center gap-0.5">
                {Array.from({ length: Math.min(5, hud.wanted) }).map((_, i) => (
                  <Star key={i} className="w-3 h-3 text-[#f5b841] fill-[#f5b841]" />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Top-center: Toast notifications, house interior status, contextual actions & EMS */}
        <div className="hidden md:flex flex-col items-center gap-1.5 max-w-md pointer-events-none">
          {hud.toast && (
            <div className="bg-[#0b1014]/92 border border-[#f5b841]/45 rounded-md px-3 py-1.5 text-xs font-semibold text-[#f5b841] text-center">
              {hud.toast}
            </div>
          )}
          {hud.insideHouse && (
            <div className="pointer-events-auto flex items-center gap-2 bg-[#161c22]/94 border border-[#f5b841]/45 rounded-md px-3 py-1 text-xs text-[#eef2f5]">
              <DoorOpen className="w-3.5 h-3.5 text-[#f5b841] shrink-0" />
              <span className="font-semibold truncate max-w-[180px]">{hud.insideHouse.name}</span>
              <span className="font-mono text-[10px] text-[#38d36e]">
                Botín {hud.insideHouse.looted}/{hud.insideHouse.totalLoot}
              </span>
              <button
                type="button"
                onClick={() => simRef.current?.exitCurrentHouse()}
                className="ml-1 px-2 py-0.5 rounded bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] text-[10px] font-bold cursor-pointer"
              >
                Salir
              </button>
            </div>
          )}
          {hud.nearbyLoot && (
            <button
              type="button"
              onClick={() => simRef.current?.interactOrArrest()}
              className="pointer-events-auto flex items-center gap-1.5 bg-[#2e230a]/94 hover:bg-[#44340e] border border-[#f5b841]/70 rounded-md px-3 py-1.5 text-xs font-bold text-[#ffd166] cursor-pointer"
            >
              <Gem className="w-3.5 h-3.5" />
              [E] Robar: {hud.nearbyLoot.label}{' '}
              <span className="font-mono text-[10px] text-[#38d36e]">({hud.nearbyLoot.valueText})</span>
            </button>
          )}
          {hud.nearbyDoor && !hud.nearbyLoot && (
            <button
              type="button"
              onClick={() => simRef.current?.interactOrArrest()}
              className="pointer-events-auto flex items-center gap-1.5 bg-[#122620]/94 hover:bg-[#1a382f] border border-[#38d36e]/60 rounded-md px-3 py-1.5 text-xs font-bold text-[#6ee7b7] cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              {hud.nearbyDoor.isExit
                ? `[E] Salir de ${hud.nearbyDoor.name}`
                : `[E] Entrar: ${hud.nearbyDoor.name} (${hud.nearbyDoor.remainingLoot} botín)`}
            </button>
          )}
          {hud.arrestTarget && !hud.nearbyLoot && !hud.nearbyDoor && (
            <button
              type="button"
              onClick={() => simRef.current?.interactOrArrest()}
              className="pointer-events-auto flex items-center gap-1.5 bg-[#0f2938]/92 hover:bg-[#174057] border border-[#48c6ff]/55 rounded-md px-3 py-1.5 text-xs font-bold text-[#48c6ff] cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              {hud.arrestTarget.cuffed
                ? `[E] Remitir: ${hud.arrestTarget.name}`
                : `[E] Arrestar: ${hud.arrestTarget.name}`}{' '}
              <span className="font-mono text-[10px] text-[#eef2f5]/80">{hud.arrestTarget.distM}m</span>
            </button>
          )}
          <div className="flex items-center gap-2 text-[10px] font-mono bg-[#0b1014]/82 border border-white/10 rounded px-2.5 py-0.5 text-[#eef2f5]/75">
            <span>Aliados: <strong className="text-[#48c6ff]">{hud.alliesCount}</strong></span>
            <span>·</span>
            <span>Hostiles: <strong className="text-[#ff6b6b]">{hud.hostilesCount}</strong></span>
            {(hud.emsActive > 0 || hud.corpsesWaiting > 0) && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1 text-[#fca5a5]">
                  <Siren className="w-3 h-3 text-[#ff595e]" />
                  EMS: <strong>{hud.emsActive}</strong> · Cuerpos: <strong>{hud.corpsesWaiting}</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-right: Tactical Reinforcements + Layout + Fullscreen + Return to 2D */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 pointer-events-auto max-w-[56vw]">
          <button
            type="button"
            onClick={() => simRef.current?.callBackup('pol')}
            title="Refuerzos policiales (K)"
            className="flex items-center gap-1 bg-[#142c4d]/92 hover:bg-[#1d3e6b] border border-[#48c6ff]/40 text-[#48c6ff] font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {hud.backupCooldown > 0 ? `Pol (${hud.backupCooldown}s)` : 'Policía (K)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => simRef.current?.callBackup('mil')}
            title="Refuerzos militares (M)"
            className="flex items-center gap-1 bg-[#24331d]/92 hover:bg-[#314628] border border-[#70b35e]/40 text-[#86efac] font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {hud.backupCooldown > 0 ? `Mil (${hud.backupCooldown}s)` : 'Militar (M)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              simRef.current?.setCameraPreset(hud.cameraPreset === 'first' ? 'gta' : 'first')
            }
            title="Alternar 1ra persona (V)"
            className={`flex items-center gap-1 font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap border touch-none ${
              hud.cameraPreset === 'first'
                ? 'bg-[#f5b841] border-[#f5b841] text-[#0b1014]'
                : 'bg-[#0b1014]/92 hover:bg-[#1b2731] border-white/15 text-[#eef2f5]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">1ra Pers.</span>
          </button>
          <button
            type="button"
            onClick={() =>
              simRef.current?.setCameraPreset(hud.cameraPreset === 'free' ? 'gta' : 'free')
            }
            title="Alternar cámara libre (C)"
            className={`flex items-center gap-1 font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap border touch-none ${
              hud.cameraPreset === 'free'
                ? 'bg-[#48c6ff] border-[#48c6ff] text-[#0b1014]'
                : 'bg-[#0b1014]/92 hover:bg-[#1b2731] border-white/15 text-[#eef2f5]'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Libre (C)</span>
          </button>
          <div className="flex items-center rounded-md overflow-hidden border border-white/15 bg-[#0b1014]/92">
            <button
              type="button"
              onClick={() => simRef.current?.zoomCamera(-6)}
              title="Acercar cámara (+)"
              className="p-2 text-[#eef2f5] hover:bg-[#1b2731] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => simRef.current?.zoomCamera(6)}
              title="Alejar cámara (-)"
              className="p-2 text-[#eef2f5] hover:bg-[#1b2731] border-l border-white/10 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenLayout}
            title="Personalizar Layout y controles"
            className="bg-[#0b1014]/92 hover:bg-[#1b2731] border border-white/15 text-[#eef2f5] p-2 rounded-md cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="bg-[#0b1014]/92 hover:bg-[#1b2731] border border-white/15 text-[#eef2f5] p-2 rounded-md cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleExit}
            className="flex items-center gap-1 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-[11px] sm:text-xs px-2.5 sm:px-3 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>2D</span>
          </button>
        </div>
      </div>

      {/* Mobile toast, live event, EMS & contextual house/loot banners */}
      <div className="fixed top-28 md:top-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 max-w-[90vw] pointer-events-none">
        {hud.activeEvent && (
          <div className="bg-[#0b1014]/92 border border-[#48c6ff]/50 rounded-md px-3 py-1 text-[11px] font-semibold text-[#7dd3fc] text-center">
            {hud.activeEvent}
          </div>
        )}
        {hud.toast && (
          <div className="md:hidden bg-[#0b1014]/92 border border-[#f5b841]/45 rounded-md px-3 py-1 text-[11px] font-semibold text-[#f5b841] text-center">
            {hud.toast}
          </div>
        )}
        {hud.insideHouse && (
          <div className="pointer-events-auto flex items-center gap-2 bg-[#161c22]/94 border border-[#f5b841]/45 rounded-md px-2.5 py-1 text-[11px] text-[#eef2f5]">
            <DoorOpen className="w-3.5 h-3.5 text-[#f5b841] shrink-0" />
            <span className="font-semibold truncate max-w-[130px]">{hud.insideHouse.name}</span>
            <span className="font-mono text-[10px] text-[#38d36e]">
              {hud.insideHouse.looted}/{hud.insideHouse.totalLoot}
            </span>
            <button
              type="button"
              onClick={() => simRef.current?.exitCurrentHouse()}
              className="px-2 py-0.5 rounded bg-[#f5b841] text-[#0b1014] text-[10px] font-bold"
            >
              Salir
            </button>
          </div>
        )}
        {hud.nearbyLoot && (
          <button
            type="button"
            onClick={() => simRef.current?.interactOrArrest()}
            className="pointer-events-auto flex items-center gap-1.5 bg-[#2e230a]/94 border border-[#f5b841]/70 rounded-md px-3 py-1.5 text-[11px] font-bold text-[#ffd166]"
          >
            <Gem className="w-3.5 h-3.5" />
            Robar: {hud.nearbyLoot.label} ({hud.nearbyLoot.valueText})
          </button>
        )}
        {hud.nearbyDoor && !hud.nearbyLoot && (
          <button
            type="button"
            onClick={() => simRef.current?.interactOrArrest()}
            className="pointer-events-auto flex items-center gap-1.5 bg-[#122620]/94 border border-[#38d36e]/60 rounded-md px-3 py-1.5 text-[11px] font-bold text-[#6ee7b7]"
          >
            <DoorOpen className="w-3.5 h-3.5" />
            {hud.nearbyDoor.isExit
              ? `Salir de ${hud.nearbyDoor.name}`
              : `Entrar: ${hud.nearbyDoor.name} (${hud.nearbyDoor.remainingLoot})`}
          </button>
        )}
        {hud.nearbyHQ && !hud.nearbyLoot && !hud.nearbyDoor && !hud.hqMenuOpen && (
          <button
            type="button"
            onClick={() => simRef.current?.openHqMenu(hud.nearbyHQ)}
            className={`pointer-events-auto flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold border ${
              hud.nearbyHQ === 'pol'
                ? 'bg-[#0e203d]/95 border-[#48c6ff]/70 text-[#7dd3fc]'
                : 'bg-[#1a2815]/95 border-[#7fb069]/70 text-[#b7e4a0]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            {hud.nearbyHQ === 'pol' ? 'Comandancia Policía (E)' : 'Cuartel Militar (E)'}
          </button>
        )}
        {(hud.emsActive > 0 || hud.corpsesWaiting > 0) && (
          <div className="flex items-center gap-1 bg-[#0b1014]/88 border border-[#ff595e]/40 rounded px-2 py-0.5 text-[10px] font-mono text-[#fca5a5]">
            <Siren className="w-3 h-3 text-[#ff595e]" />
            <span>EMS: {hud.emsActive} · Cuerpos: {hud.corpsesWaiting}</span>
          </div>
        )}
      </div>

      {/* HQ INTERACTIVE PANEL: COMANDANCIA MUNICIPAL / CUARTEL MILITAR */}
      {hud.hqMenuOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/45">
          <div
            className={`w-full max-w-sm rounded-xl bg-[#0b1014]/95 border shadow-2xl overflow-hidden ${
              hud.hqMenuOpen === 'pol' ? 'border-[#48c6ff]/50' : 'border-[#7fb069]/50'
            }`}
          >
            <div
              className={`flex items-center justify-between px-4 py-3 border-b border-white/10 ${
                hud.hqMenuOpen === 'pol' ? 'bg-[#102646]' : 'bg-[#1e2f19]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Shield
                  className={`w-4 h-4 ${
                    hud.hqMenuOpen === 'pol' ? 'text-[#48c6ff]' : 'text-[#8fd16c]'
                  }`}
                />
                <div className="leading-tight">
                  <div className="text-sm font-bold text-[#eef2f5]">
                    {hud.hqMenuOpen === 'pol' ? 'Comandancia Municipal' : 'Cuartel Militar'}
                  </div>
                  <div className="text-[10px] text-[#eef2f5]/70">
                    {hud.role === hud.hqMenuOpen && hud.onDuty
                      ? 'En servicio activo · Fuego amigo desactivado'
                      : 'Servicios, vehículos y armería oficial'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => simRef.current?.openHqMenu(null)}
                aria-label="Cerrar"
                className="p-1 rounded hover:bg-white/10 text-[#eef2f5]/80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 flex flex-col gap-2 text-xs">
              <button
                type="button"
                onClick={() => simRef.current?.setHqDuty(hud.hqMenuOpen!)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg font-semibold cursor-pointer border transition-colors ${
                  hud.role === hud.hqMenuOpen && hud.onDuty
                    ? 'bg-[#2a1719] hover:bg-[#3a1f22] border-[#ff595e]/45 text-[#fca5a5]'
                    : hud.hqMenuOpen === 'pol'
                      ? 'bg-[#15315c] hover:bg-[#1c4077] border-[#48c6ff]/50 text-[#e0f2fe]'
                      : 'bg-[#283f20] hover:bg-[#345129] border-[#8fd16c]/50 text-[#ecfccb]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  {hud.role === hud.hqMenuOpen && hud.onDuty
                    ? 'Salir de servicio'
                    : hud.hqMenuOpen === 'pol'
                      ? 'Entrar de servicio (Policía)'
                      : 'Enlistarse / Entrar de servicio'}
                </span>
                <span className="text-[10px] opacity-80">
                  {hud.role === hud.hqMenuOpen && hud.onDuty ? 'ACTIVO' : 'UNIFORME'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => simRef.current?.spawnHqVehicle(hud.hqMenuOpen!)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#161f28] hover:bg-[#1f2c38] border border-white/12 text-[#eef2f5] font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-[#f5b841]" />
                  {hud.hqMenuOpen === 'pol' ? 'Pedir Patrulla Municipal' : 'Desplegar Humvee Táctico'}
                </span>
                <span className="text-[10px] text-[#f5b841]">GRATIS</span>
              </button>

              <button
                type="button"
                onClick={() => simRef.current?.openHqArmory(hud.hqMenuOpen!)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#161f28] hover:bg-[#1f2c38] border border-white/12 text-[#eef2f5] font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#38d36e]" />
                  Armería (Armas + Chaleco + Vida)
                </span>
                <span className="text-[10px] text-[#38d36e]">100%</span>
              </button>

              <button
                type="button"
                onClick={() => simRef.current?.callBackup(hud.hqMenuOpen!)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#161f28] hover:bg-[#1f2c38] border border-white/12 text-[#eef2f5] font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#48c6ff]" />
                  Pedir Refuerzos
                </span>
                <span className="text-[10px] text-[#48c6ff]">
                  {hud.hqMenuOpen === 'pol' ? 'POL' : 'MIL'}
                </span>
              </button>

              {hud.hqMenuOpen === 'pol' ? (
                <button
                  type="button"
                  onClick={() => simRef.current?.payFineClearWanted()}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#2a220e] hover:bg-[#3a2f12] border border-[#f5b841]/45 text-[#fde68a] font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-[#f5b841]" />
                    Pagar fianza / Limpiar estrellas
                  </span>
                  <span className="font-mono text-[10px]">
                    {hud.wanted > 0 ? `$${hud.wanted * 250}` : 'Limpio'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => simRef.current?.toggleMilGate()}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#1c2817] hover:bg-[#263820] border border-[#8fd16c]/45 text-[#d9f99d] font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Siren className="w-4 h-4 text-[#8fd16c]" />
                    {hud.milGateOpen ? 'Cerrar retén militar' : 'Abrir retén militar'}
                  </span>
                  <span className="text-[10px] font-mono">
                    {hud.milGateOpen ? 'ABIERTO' : 'CERRADO'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => simRef.current?.openHqMenu(null)}
                className="mt-1 w-full py-2 rounded-lg bg-white/8 hover:bg-white/14 text-[#eef2f5]/85 font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GTA V MOBILE TOUCH CONTROLS */}
      {showTouch && (
        <div
          className={`fixed inset-x-0 bottom-14 z-20 flex items-end justify-between px-4 pointer-events-none ${
            layout.swapSides ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          {/* Left Control: Steering Arrows in Vehicle, Analog Joystick on Foot */}
          <div
            className="pointer-events-auto origin-bottom-left"
            style={ctrlScaleStyle}
          >
            {hud.inVehicle ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Girar izquierda"
                  onPointerDown={(e) => {
                    if (steerLeftPtrRef.current !== null) return;
                    steerLeftPtrRef.current = e.pointerId;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setSteerDir(-1);
                    simRef.current?.setTouchSteer(-1);
                  }}
                  onPointerUp={(e) => {
                    if (steerLeftPtrRef.current !== e.pointerId) return;
                    steerLeftPtrRef.current = null;
                    const nextDir: -1 | 0 | 1 = steerRightPtrRef.current !== null ? 1 : 0;
                    setSteerDir(nextDir);
                    simRef.current?.setTouchSteer(nextDir);
                  }}
                  onPointerCancel={(e) => {
                    if (steerLeftPtrRef.current !== e.pointerId) return;
                    steerLeftPtrRef.current = null;
                    const nextDir: -1 | 0 | 1 = steerRightPtrRef.current !== null ? 1 : 0;
                    setSteerDir(nextDir);
                    simRef.current?.setTouchSteer(nextDir);
                  }}
                  className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center touch-none transition-transform shadow-lg ${
                    steerDir === -1
                      ? 'bg-[#f5b841] border-white text-[#0b1014] scale-95'
                      : 'bg-[#0b1014]/78 border-white/30 text-white'
                  }`}
                >
                  <ArrowLeft className="w-8 h-8 stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  aria-label="Girar derecha"
                  onPointerDown={(e) => {
                    if (steerRightPtrRef.current !== null) return;
                    steerRightPtrRef.current = e.pointerId;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setSteerDir(1);
                    simRef.current?.setTouchSteer(1);
                  }}
                  onPointerUp={(e) => {
                    if (steerRightPtrRef.current !== e.pointerId) return;
                    steerRightPtrRef.current = null;
                    const nextDir: -1 | 0 | 1 = steerLeftPtrRef.current !== null ? -1 : 0;
                    setSteerDir(nextDir);
                    simRef.current?.setTouchSteer(nextDir);
                  }}
                  onPointerCancel={(e) => {
                    if (steerRightPtrRef.current !== e.pointerId) return;
                    steerRightPtrRef.current = null;
                    const nextDir: -1 | 0 | 1 = steerLeftPtrRef.current !== null ? -1 : 0;
                    setSteerDir(nextDir);
                    simRef.current?.setTouchSteer(nextDir);
                  }}
                  className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center touch-none transition-transform shadow-lg ${
                    steerDir === 1
                      ? 'bg-[#f5b841] border-white text-[#0b1014] scale-95'
                      : 'bg-[#0b1014]/78 border-white/30 text-white'
                  }`}
                >
                  <ArrowRight className="w-8 h-8 stroke-[2.5]" />
                </button>
              </div>
            ) : (
              <div
                ref={stickRef}
                className="relative w-28 h-28 rounded-full bg-[#0b1014]/55 border-2 border-white/30 touch-none"
                onPointerDown={(e) => {
                  if (stickPtrRef.current !== null) return;
                  stickPtrRef.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateStick(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (stickPtrRef.current !== e.pointerId) return;
                  updateStick(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => releaseStick(e.pointerId)}
                onPointerCancel={(e) => releaseStick(e.pointerId)}
              >
                <div
                  className="absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-white/75 border border-white shadow-lg"
                  style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
                />
              </div>
            )}
          </div>

          {/* Right Action Cluster (full multitouch pointerId isolation) */}
          <div
            className="pointer-events-auto flex flex-col items-end gap-2 origin-bottom-right"
            style={ctrlScaleStyle}
          >
            {hud.inVehicle ? (
              <>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      simRef.current?.setCameraPreset(hud.cameraPreset === 'first' ? 'gta' : 'first')
                    }
                    title="Vista interior (1ra persona)"
                    className={`w-11 h-11 rounded-full flex flex-col items-center justify-center border touch-none ${
                      hud.cameraPreset === 'first'
                        ? 'bg-[#f5b841] border-white text-[#0b1014]'
                        : 'bg-[#0b1014]/78 border-white/25 text-white'
                    }`}
                  >
                    <Eye className="w-4 h-4" />
                    <span className="text-[7px] font-bold leading-none mt-0.5">Cabina</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.toggleLights()}
                    className={`w-11 h-11 rounded-full flex items-center justify-center border border-white/25 font-bold touch-none ${
                      hud.lightsOn ? 'bg-[#ffe066] text-[#0b1014]' : 'bg-[#0b1014]/75 text-white'
                    }`}
                  >
                    <Lightbulb className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.playHorn()}
                    className="w-11 h-11 rounded-full bg-[#0b1014]/75 border border-white/25 text-white flex items-center justify-center touch-none"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.toggleSiren()}
                    className={`w-11 h-11 rounded-full flex items-center justify-center border border-white/25 touch-none ${
                      hud.sirenOn ? 'bg-[#ff595e] text-white' : 'bg-[#0b1014]/75 text-white'
                    }`}
                  >
                    <Siren className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.toggleVehicle()}
                    className="w-12 h-12 rounded-full bg-[#f5b841] text-[#0b1014] font-bold text-xs flex flex-col items-center justify-center touch-none"
                  >
                    <Car className="w-4 h-4" />
                    <span className="text-[9px] leading-none">Bajar</span>
                  </button>
                </div>
                <div className="flex items-end gap-2.5">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (brakePtrRef.current !== null) return;
                      brakePtrRef.current = e.pointerId;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setPedalPressed((p) => ({ ...p, brake: true }));
                      simRef.current?.setTouchBrake(true);
                    }}
                    onPointerUp={(e) => {
                      if (brakePtrRef.current !== e.pointerId) return;
                      brakePtrRef.current = null;
                      setPedalPressed((p) => ({ ...p, brake: false }));
                      simRef.current?.setTouchBrake(false);
                    }}
                    onPointerCancel={(e) => {
                      if (brakePtrRef.current !== e.pointerId) return;
                      brakePtrRef.current = null;
                      setPedalPressed((p) => ({ ...p, brake: false }));
                      simRef.current?.setTouchBrake(false);
                    }}
                    className={`w-12 h-14 rounded-xl border-2 font-extrabold text-[10px] flex flex-col items-center justify-center gap-1 touch-none transition-transform shadow-lg ${
                      pedalPressed.brake
                        ? 'bg-[#ff3b3f] border-white text-white scale-95 translate-y-0.5'
                        : 'bg-[#361519]/90 border-[#ff595e]/70 text-[#ffd6d6]'
                    }`}
                  >
                    <span className="w-7 h-1 rounded-full bg-current opacity-60" />
                    <span className="leading-none">MANO</span>
                    <span className="w-7 h-1 rounded-full bg-current opacity-60" />
                  </button>
                  <button
                    type="button"
                    aria-label="Pedal de freno y reversa"
                    onPointerDown={(e) => {
                      if (revPtrRef.current !== null) return;
                      revPtrRef.current = e.pointerId;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setPedalPressed((p) => ({ ...p, rev: true }));
                      simRef.current?.setTouchThrottle(0.95);
                    }}
                    onPointerUp={(e) => {
                      if (revPtrRef.current !== e.pointerId) return;
                      revPtrRef.current = null;
                      setPedalPressed((p) => ({ ...p, rev: false }));
                      simRef.current?.setTouchThrottle(gasPtrRef.current !== null ? -1 : 0);
                    }}
                    onPointerCancel={(e) => {
                      if (revPtrRef.current !== e.pointerId) return;
                      revPtrRef.current = null;
                      setPedalPressed((p) => ({ ...p, rev: false }));
                      simRef.current?.setTouchThrottle(gasPtrRef.current !== null ? -1 : 0);
                    }}
                    className={`w-14 h-20 rounded-xl border-2 font-extrabold text-[10px] flex flex-col items-center justify-between py-2 touch-none transition-transform shadow-lg ${
                      pedalPressed.rev
                        ? 'bg-[#ff595e] border-white text-white scale-95 translate-y-1'
                        : 'bg-[#192028]/92 border-white/35 text-white'
                    }`}
                  >
                    <span className="w-9 h-1.5 rounded-full bg-[#ff595e]" />
                    <div className="flex flex-col gap-1 w-8 opacity-45">
                      <span className="h-[2px] w-full bg-white rounded-full" />
                      <span className="h-[2px] w-full bg-white rounded-full" />
                      <span className="h-[2px] w-full bg-white rounded-full" />
                    </div>
                    <span className="text-[9px] tracking-wider leading-none">FRENO</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Pedal acelerador"
                    onPointerDown={(e) => {
                      if (gasPtrRef.current !== null) return;
                      gasPtrRef.current = e.pointerId;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setPedalPressed((p) => ({ ...p, gas: true }));
                      simRef.current?.setTouchSprint(true);
                      simRef.current?.setTouchThrottle(-1);
                    }}
                    onPointerUp={(e) => {
                      if (gasPtrRef.current !== e.pointerId) return;
                      gasPtrRef.current = null;
                      setPedalPressed((p) => ({ ...p, gas: false }));
                      simRef.current?.setTouchSprint(false);
                      simRef.current?.setTouchThrottle(revPtrRef.current !== null ? 0.95 : 0);
                    }}
                    onPointerCancel={(e) => {
                      if (gasPtrRef.current !== e.pointerId) return;
                      gasPtrRef.current = null;
                      setPedalPressed((p) => ({ ...p, gas: false }));
                      simRef.current?.setTouchSprint(false);
                      simRef.current?.setTouchThrottle(revPtrRef.current !== null ? 0.95 : 0);
                    }}
                    className={`w-16 h-24 rounded-xl border-2 font-extrabold text-xs flex flex-col items-center justify-between py-2 touch-none transition-transform shadow-xl ${
                      pedalPressed.gas
                        ? 'bg-[#38d36e] border-white text-[#0b1014] scale-95 translate-y-1'
                        : 'bg-[#11291b]/94 border-[#38d36e]/75 text-[#86efac]'
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                    <div className="flex flex-col gap-1.5 w-10 opacity-55">
                      <span className="h-[2.5px] w-full bg-current rounded-full" />
                      <span className="h-[2.5px] w-full bg-current rounded-full" />
                      <span className="h-[2.5px] w-full bg-current rounded-full" />
                      <span className="h-[2.5px] w-full bg-current rounded-full" />
                    </div>
                    <span className="text-[10px] tracking-wider leading-none">GAS</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => simRef.current?.toggleAiming()}
                    className={`w-11 h-11 rounded-full flex flex-col items-center justify-center border touch-none ${
                      hud.aiming
                        ? 'bg-[#f5b841] border-white text-[#0b1014]'
                        : 'bg-[#0b1014]/78 border-white/25 text-white'
                    }`}
                    title="Apuntar"
                  >
                    <Target className="w-4 h-4" />
                    <span className="text-[7px] font-bold leading-none mt-0.5">Mira</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.reload()}
                    className="w-11 h-11 rounded-full bg-[#0b1014]/78 border border-white/25 text-white flex items-center justify-center touch-none"
                    title="Recargar"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.quickHeal()}
                    className="w-11 h-11 rounded-full bg-[#173022]/90 border border-[#38d36e]/40 text-[#38d36e] flex items-center justify-center touch-none"
                    title="Curar"
                  >
                    <Bandage className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.interactOrArrest()}
                    className={`w-11 h-11 rounded-full flex items-center justify-center border touch-none ${
                      hud.nearbyLoot
                        ? 'bg-[#f5b841] border-white text-[#0b1014]'
                        : hud.nearbyDoor
                          ? 'bg-[#122620]/94 border-[#38d36e]/70 text-[#6ee7b7]'
                          : 'bg-[#142c4d]/90 border-[#48c6ff]/50 text-[#48c6ff]'
                    }`}
                    title={
                      hud.nearbyLoot
                        ? 'Robar objeto (E)'
                        : hud.nearbyDoor
                          ? hud.nearbyDoor.isExit
                            ? 'Salir (E)'
                            : 'Entrar (E)'
                          : 'Arrestar / Interactuar (E)'
                    }
                  >
                    {hud.nearbyLoot ? (
                      <Gem className="w-4 h-4" />
                    ) : hud.nearbyDoor ? (
                      <DoorOpen className="w-4 h-4" />
                    ) : (
                      <Shield className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => simRef.current?.toggleVehicle()}
                    className="w-11 h-11 rounded-full bg-[#f5b841]/92 text-[#0b1014] flex items-center justify-center touch-none"
                    title="Subir al auto"
                  >
                    <Car className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSprintOn((prev) => {
                        const next = !prev;
                        simRef.current?.setTouchSprint(next);
                        return next;
                      });
                    }}
                    className={`w-12 h-12 rounded-full border text-[10px] font-bold flex flex-col items-center justify-center touch-none ${
                      sprintOn
                        ? 'bg-[#48c6ff] border-white text-[#0b1014]'
                        : 'bg-[#0b1014]/78 border-white/25 text-white'
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                    <span className="text-[8px]">Correr</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (jumpPtrRef.current !== null) return;
                      jumpPtrRef.current = e.pointerId;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      simRef.current?.setTouchJump(true);
                    }}
                    onPointerUp={(e) => {
                      if (jumpPtrRef.current !== e.pointerId) return;
                      jumpPtrRef.current = null;
                      simRef.current?.setTouchJump(false);
                    }}
                    onPointerCancel={(e) => {
                      if (jumpPtrRef.current !== e.pointerId) return;
                      jumpPtrRef.current = null;
                      simRef.current?.setTouchJump(false);
                    }}
                    className="w-12 h-12 rounded-full bg-[#0b1014]/78 border border-white/25 text-white flex flex-col items-center justify-center touch-none"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span className="text-[8px]">Saltar</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (firePtrRef.current !== null) return;
                      firePtrRef.current = e.pointerId;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setFiring(true);
                      simRef.current?.setTouchFire(true);
                    }}
                    onPointerUp={(e) => {
                      if (firePtrRef.current !== e.pointerId) return;
                      firePtrRef.current = null;
                      setFiring(false);
                      simRef.current?.setTouchFire(false);
                    }}
                    onPointerCancel={(e) => {
                      if (firePtrRef.current !== e.pointerId) return;
                      firePtrRef.current = null;
                      setFiring(false);
                      simRef.current?.setTouchFire(false);
                    }}
                    className={`w-[72px] h-[72px] rounded-full border-2 font-extrabold text-[11px] flex flex-col items-center justify-center touch-none shadow-lg ${
                      firing
                        ? 'bg-[#ff3b3f] border-white text-white scale-95'
                        : 'bg-[#ff595e]/92 border-white/45 text-white'
                    }`}
                  >
                    <Crosshair className="w-6 h-6" />
                    <span className="text-[9px] tracking-wide">FUEGO</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bottom-left collapsible controls dock */}
      <div className="fixed bottom-2.5 left-2.5 z-30 flex flex-col items-start gap-2 pointer-events-none">
        {dockOpen && (
          <div className="bg-[#0b1014]/94 border border-white/15 rounded-md p-3 w-[min(92vw,395px)] pointer-events-auto flex flex-col gap-3">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#eef2f5]/60 mb-1.5">
                Hora del día
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_OPTIONS.map(({ id, label, Icon }) => {
                  const active = hud.timePreset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => simRef.current?.setTimePreset(id)}
                      className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#f5b841] text-[#0b1014]'
                          : 'bg-[#172128] text-[#eef2f5]/85 hover:bg-[#22303a]'
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#eef2f5]/60 mb-1.5">
                <Camera className="w-3 h-3" />
                Cámara (V)
              </div>
              <div className="grid grid-cols-5 gap-1">
                {CAMERA_OPTIONS.map((cam) => {
                  const active = hud.cameraPreset === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => simRef.current?.setCameraPreset(cam.id)}
                      className={`rounded px-1.5 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer truncate ${
                        active
                          ? 'bg-[#48c6ff] text-[#0b1014]'
                          : 'bg-[#172128] text-[#eef2f5]/85 hover:bg-[#22303a]'
                      }`}
                    >
                      {cam.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#eef2f5]/60 mb-1.5">
                Ir a zona de Ciudad Madera
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LANDMARKS_3D.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => simRef.current?.teleportToTile(lm.tx, lm.ty)}
                    className="rounded px-2.5 py-1 text-[11px] font-medium bg-[#172128] hover:bg-[#253642] text-[#eef2f5] border border-white/10 transition-colors cursor-pointer"
                  >
                    {lm.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[10px] text-[#eef2f5]/60 border-t border-white/10 pt-2 flex flex-wrap gap-x-3 gap-y-1">
              <span><strong className="text-[#eef2f5] font-mono">Click / G</strong> Disparar</span>
              <span><strong className="text-[#eef2f5] font-mono">Arrastrar</strong> Cámara</span>
              <span><strong className="text-[#eef2f5] font-mono">C</strong> Cámara Libre</span>
              <span><strong className="text-[#eef2f5] font-mono">Rueda / +-</strong> Zoom</span>
              <span><strong className="text-[#eef2f5] font-mono">WASD</strong> Mover / Volar</span>
              <span><strong className="text-[#eef2f5] font-mono">E</strong> Entrar / Robar / Arrestar</span>
              <span><strong className="text-[#eef2f5] font-mono">K/M</strong> Refuerzos</span>
              <span><strong className="text-[#eef2f5] font-mono">F</strong> Auto</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="flex items-center gap-1.5 bg-[#0b1014]/90 hover:bg-[#172128] border border-white/15 rounded-md px-3 py-1.5 text-xs font-semibold text-[#eef2f5] transition-colors cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5 text-[#f5b841]" /> : <ChevronUp className="w-3.5 h-3.5 text-[#f5b841]" />}
            {dockOpen ? 'Ocultar' : 'Zonas'}
          </button>

          {!hud.inVehicle && hud.nearbyVehicle && (
            <button
              type="button"
              onClick={() => simRef.current?.toggleVehicle()}
              className="flex items-center gap-1.5 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer"
            >
              <Car className="w-3.5 h-3.5" />
              {hud.nearbyVehicle}
            </button>
          )}
        </div>
      </div>

      {/* Bottom-right compact weapon/vehicle readout */}
      <div className="fixed bottom-2.5 right-2.5 z-30 bg-[#0b1014]/92 border border-white/15 rounded-md px-3 py-1.5 pointer-events-auto">
        {hud.inVehicle ? (
          <div className="flex items-center gap-2.5">
            <span className="px-1.5 py-0.5 rounded bg-[#f5b841]/20 border border-[#f5b841]/50 text-[#f5b841] font-mono font-bold text-xs leading-none">
              {hud.vehicleGear}
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-display font-bold text-xl leading-none tabular-nums text-[#eef2f5]">
                {hud.speedKmh}
              </span>
              <span className="text-[10px] text-[#eef2f5]/60 font-mono">km/h</span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-[54px]">
              <div className="flex items-center justify-between text-[9px] font-mono leading-none">
                <span className="text-[#eef2f5]/60">GAS</span>
                <span
                  className={`tabular-nums font-bold ${
                    hud.vehicleFuel < 20
                      ? 'text-[#ff595e]'
                      : hud.vehicleFuel < 45
                        ? 'text-[#f5b841]'
                        : 'text-[#38d36e]'
                  }`}
                >
                  {hud.vehicleFuel}%
                </span>
              </div>
              <div className="w-14 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    hud.vehicleFuel < 20
                      ? 'bg-[#ff595e]'
                      : hud.vehicleFuel < 45
                        ? 'bg-[#f5b841]'
                        : 'bg-[#38d36e]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.vehicleFuel))}%` }}
                />
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#eef2f5] hidden sm:inline truncate max-w-[100px]">
              {hud.vehicleLabel}
            </span>
            <span
              className={`text-[10px] font-mono tabular-nums ${
                hud.vehicleHp < 40 ? 'text-[#ff595e]' : 'text-[#38d36e]'
              }`}
              title="Estado del vehículo"
            >
              {hud.vehicleHp}%
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => simRef.current?.cycleWeapon(-1)}
              title="Arma anterior (Z)"
              className="p-1 rounded bg-[#172128] hover:bg-[#253642] text-[#eef2f5] cursor-pointer touch-none"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-semibold text-[#eef2f5] hidden sm:inline truncate max-w-[110px]">
              {hud.weaponName}
            </span>
            <button
              type="button"
              onClick={() => simRef.current?.cycleWeapon(1)}
              title="Siguiente arma (X)"
              className="p-1 rounded bg-[#172128] hover:bg-[#253642] text-[#eef2f5] cursor-pointer touch-none"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums font-bold text-[#f5b841] ml-1">
              {hud.reloading
                ? 'Recargando...'
                : hud.weaponIsMelee
                  ? 'Cuerpo a cuerpo'
                  : hud.weaponIsGrenade
                    ? `${hud.grenades} gran.`
                    : `${hud.ammo} / ${hud.maxAmmo}`}
            </span>
            <div className="hidden md:flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={() => simRef.current?.toggleAiming()}
                title="Apuntar (Click der.)"
                className={`p-1 rounded cursor-pointer touch-none ${
                  hud.aiming ? 'bg-[#f5b841] text-[#0b1014]' : 'bg-[#172128] text-[#eef2f5]'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => simRef.current?.shoot()}
                title="Disparar (G / Click)"
                className="p-1 rounded bg-[#f5b841] text-[#0b1014] cursor-pointer touch-none"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => simRef.current?.interactOrArrest()}
                title="Entrar / Robar / Arrestar (E)"
                className="p-1 rounded bg-[#142c4d] text-[#48c6ff] cursor-pointer touch-none"
              >
                {hud.nearbyLoot ? (
                  <Gem className="w-3.5 h-3.5 text-[#ffd166]" />
                ) : hud.nearbyDoor ? (
                  <DoorOpen className="w-3.5 h-3.5 text-[#6ee7b7]" />
                ) : (
                  <Shield className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => simRef.current?.reload()}
                title="Recargar (R)"
                className="p-1 rounded bg-[#172128] text-[#eef2f5] cursor-pointer touch-none"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => simRef.current?.quickHeal()}
                title="Curar (Q)"
                className="p-1 rounded bg-[#173022] text-[#38d36e] cursor-pointer touch-none"
              >
                <Bandage className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
