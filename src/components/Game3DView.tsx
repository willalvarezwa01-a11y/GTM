import { useEffect, useRef, useState } from 'react';
import {
  Bandage,
  Camera,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Compass,
  Crosshair,
  DoorOpen,
  Eye,
  Gem,
  Heart,
  Layers,
  LogOut,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Mountain,
  Plus,
  Radio as RadioIcon,
  RotateCw,
  Shield,
  Siren,
  SlidersHorizontal,
  Smartphone,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Target,
  Trophy,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { GameAudio } from '../game/audio';
import {
  STORY_PROTAGONISTS,
  StoryChapter,
  StoryProtagonistId,
} from '../game/story';
import { WeatherKind } from '../game/types';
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
import { getElementLayout, LayoutConfig, placedStyle } from '../game/layout';
import { fastTapProps } from './fastTap';
import { FreeRoamHubModal } from './FreeRoamHubModal';
import { SteeringWheelControl } from './SteeringWheelControl';
import { GearShifterControl, PedalsControl } from './VehicleDriveControls';

export interface Engine3DInitData {
  playerX: number;
  playerY: number;
  playerAng: number;
  pc: string;
  pp: string;
  ph: string;
  skin: string;
  dayTimeMin: number;
  weather?: WeatherKind;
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
  story?: {
    chapter: StoryChapter;
    protagonistId: StoryProtagonistId;
    onComplete: (ch: StoryChapter) => void;
  };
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
    ownedWeapons?: number[];
    mags?: Record<number, number>;
    grenades?: number;
    weather?: WeatherKind;
    role?: 'civil' | 'pol' | 'mil';
    onDuty?: boolean;
  };
}

interface Game3DViewProps {
  world: WorldData;
  initData: Engine3DInitData;
  audio?: GameAudio;
  layout: LayoutConfig;
  layoutEditorOpen?: boolean;
  isTouchDevice: boolean;
  isFullscreen: boolean;
  unreadSocial?: number;
  waypoint?: { x: number; y: number } | null;
  onToggleFullscreen: () => void;
  onOpenLayout: () => void;
  onOpenPhone?: (sync: Sync3DResult) => void;
  onOpenMap?: (sync: Sync3DResult) => void;
  onClearWaypoint?: () => void;
  onExitTo2D: (sync: Sync3DResult) => void;
  onExitStory?: () => void;
}

const TIME_OPTIONS: { id: TimePreset3D; label: string; Icon: typeof Sun }[] = [
  { id: 'amanecer', label: 'Amanecer', Icon: Sunrise },
  { id: 'dia', label: 'Día', Icon: Sun },
  { id: 'atardecer', label: 'Atardecer', Icon: Sunset },
  { id: 'noche', label: 'Noche', Icon: Moon },
];

const CAMERA_OPTIONS: { id: CameraPreset3D; label: string }[] = [
  { id: 'chase', label: '3ra Pers.' },
  { id: 'wide', label: 'Lejana' },
  { id: 'aerial', label: 'Aérea' },
  { id: 'first', label: '1ra Pers.' },
  { id: 'free', label: 'Libre' },
];

const WEATHER_OPTIONS: { id: WeatherKind; label: string; Icon: typeof Sun }[] = [
  { id: 'despejado', label: 'Despejado', Icon: Sun },
  { id: 'lluvia', label: 'Lluvia', Icon: CloudRain },
  { id: 'sierra', label: 'Sierra / Niebla', Icon: Mountain },
];

export function Game3DView({
  world,
  initData,
  audio,
  layout,
  layoutEditorOpen = false,
  isTouchDevice,
  isFullscreen,
  unreadSocial = 0,
  waypoint = null,
  onToggleFullscreen,
  onOpenLayout,
  onOpenPhone,
  onOpenMap,
  onClearWaypoint,
  onExitTo2D,
  onExitStory,
}: Game3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const radarRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<CiudadMadera3D | null>(null);
  const initRef = useRef(initData);
  const worldRef = useRef(world);
  const onOpenPhoneRef = useRef(onOpenPhone);
  const onOpenMapRef = useRef(onOpenMap);
  const onClearWaypointRef = useRef(onClearWaypoint);
  onOpenPhoneRef.current = onOpenPhone;
  onOpenMapRef.current = onOpenMap;
  onClearWaypointRef.current = onClearWaypoint;

  // Mobile Xbox Left Stick (L) & X/Y/B/A pointer state
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPtrRef = useRef<number | null>(null);
  const bPtrRef = useRef<number | null>(null);
  const aPtrRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [bPressed, setBPressed] = useState(false);
  const [aPressed, setAPressed] = useState(false);

  const lookPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);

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
    cameraPreset: 'chase',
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
    vehicleTrans: 'auto',
    activeEvent: null,
    nearbyHQ: null,
    hqMenuOpen: null,
    milGateOpen: false,
    activeMission: null,
    storyActive: Boolean(initData.story),
    storyProtagonistId: initData.story?.protagonistId ?? null,
    storyAvailableSwitchIds: initData.story?.chapter.availableSwitchIds ?? [],
    weather: initData.weather ?? 'despejado',
    swimming: false,
    waypoint: null,
  });
  const [dockOpen, setDockOpen] = useState(false);
  const [freeRoamOpen, setFreeRoamOpen] = useState(false);
  const [radioState, setRadioState] = useState(() => ({
    name: audio?.getStationName() ?? 'Apagada',
    playing: audio?.isPlaying() ?? false,
    isCustom: audio?.isCustomStation() ?? false,
  }));

  const refreshRadioState = () => {
    if (!audio) return;
    setRadioState({
      name: audio.getStationName(),
      playing: audio.isPlaying(),
      isCustom: audio.isCustomStation(),
    });
  };

  const handleCycleRadio = () => {
    if (!audio) return;
    audio.cycleStation();
    refreshRadioState();
  };

  const handleNextSong = () => {
    if (!audio) return;
    if (audio.isCustomStation() && audio.getCustomSongs().length > 0) {
      audio.nextCustomSong();
      refreshRadioState();
    } else {
      handleCycleRadio();
    }
  };

  const showTouch =
    !layoutEditorOpen &&
    (layout.touchMode === 'always' || (layout.touchMode === 'auto' && isTouchDevice));

  const buildSyncResult = (): Sync3DResult =>
    simRef.current
      ? simRef.current.getPlayerSyncData()
      : {
          wx: initRef.current.playerX,
          wy: initRef.current.playerY,
          ang: initRef.current.playerAng,
          dayTimeMin: initRef.current.dayTimeMin,
        };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const sim = new CiudadMadera3D(container, worldRef.current, initRef.current, (snapshot) => {
      setHud(snapshot);
    });
    sim.setOverlayCallbacks({
      onOpenPhone: () => onOpenPhoneRef.current?.(sim.getPlayerSyncData()),
      onOpenMap: () => onOpenMapRef.current?.(sim.getPlayerSyncData()),
      onWaypointCleared: () => onClearWaypointRef.current?.(),
    });
    simRef.current = sim;

    return () => {
      sim.dispose();
      simRef.current = null;
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = radarRef.current;
      const sim = simRef.current;
      if (c && sim) {
        const ctx = c.getContext('2d');
        if (ctx) sim.drawRadar(ctx, c.width, c.height);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!simRef.current) return;
    if (waypoint) {
      simRef.current.setWaypoint(waypoint.x, waypoint.y, 'GPS');
    } else {
      simRef.current.clearWaypoint();
    }
  }, [waypoint?.x, waypoint?.y]);

  useEffect(() => {
    if (!audio) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      audio.updateRadio(dt);
      const nextName = audio.getStationName();
      const nextPlaying = audio.isPlaying();
      const nextCustom = audio.isCustomStation();
      setRadioState((prev) =>
        prev.name === nextName && prev.playing === nextPlaying && prev.isCustom === nextCustom
          ? prev
          : { name: nextName, playing: nextPlaying, isCustom: nextCustom }
      );
    }, 60);
    return () => window.clearInterval(timer);
  }, [audio]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyU' || (e.code === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        setDockOpen((prev) => !prev);
      } else if (e.code === 'KeyN') {
        handleCycleRadio();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [audio]);

  const handleExit = () => {
    onExitTo2D(buildSyncResult());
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

  const releaseAllTouch = () => {
    stickPtrRef.current = null;
    bPtrRef.current = null;
    aPtrRef.current = null;
    lookPointersRef.current.clear();
    pinchDistRef.current = null;
    setKnob({ x: 0, y: 0 });
    setBPressed(false);
    setAPressed(false);
    simRef.current?.setTouchMove(0, 0);
    simRef.current?.setTouchLook(0, 0);
    simRef.current?.setTouchBrake(false);
    simRef.current?.setTouchJump(false);
    simRef.current?.setTouchSprint(false);
    simRef.current?.setTouchFire(false);
    simRef.current?.setPedalGas(false);
    simRef.current?.setPedalBrake(false);
  };

  useEffect(() => {
    // Reset driving/foot pointer inputs cleanly whenever entering/exiting a vehicle
    releaseAllTouch();
  }, [hud.inVehicle]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) releaseAllTouch();
    };
    window.addEventListener('blur', releaseAllTouch);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', releaseAllTouch);
      document.removeEventListener('visibilitychange', onVis);
      releaseAllTouch();
    };
  }, []);

  const releaseB = (pointerId?: number) => {
    if (pointerId !== undefined && bPtrRef.current !== pointerId) return;
    bPtrRef.current = null;
    setBPressed(false);
    simRef.current?.setTouchBrake(false);
    simRef.current?.setTouchFire(false);
  };

  const releaseA = (pointerId?: number) => {
    if (pointerId !== undefined && aPtrRef.current !== pointerId) return;
    aPtrRef.current = null;
    setAPressed(false);
    simRef.current?.setTouchSprint(false);
    simRef.current?.setTouchJump(false);
  };

  const fastTap = (key: string, fn: () => void) => fastTapProps(`g3d-${key}`, fn);

  const globalScale = layout.controlScale ?? 1;
  const globalOpacity = layout.controlOpacity ?? 0.9;

  const hs = layout.hudScale;
  const ho = layout.hudOpacity;

  const infoPos = getElementLayout(layout, '3d', 'info');
  const moneyPos = getElementLayout(layout, '3d', 'money');
  const vitalsPos = getElementLayout(layout, '3d', 'vitals');
  const radarPos = getElementLayout(layout, '3d', 'radar');
  const topActionsPos = getElementLayout(layout, '3d', 'topActions');
  const missionToastPos = getElementLayout(layout, '3d', 'missionToast');
  const contextBannerPos = getElementLayout(layout, '3d', 'contextBanner');
  const crosshairPos = getElementLayout(layout, '3d', 'crosshair');
  const dockPos = getElementLayout(layout, '3d', 'dock');
  const readoutPos = getElementLayout(layout, '3d', 'statusReadout');
  const leftPos = getElementLayout(layout, '3d', 'leftControl');
  const rightPos = getElementLayout(layout, '3d', 'rightControl');
  const vehActPos = getElementLayout(layout, '3d', 'vehicleActions');
  const shifterPos = getElementLayout(layout, '3d', 'shifter');
  const pedalsPos = getElementLayout(layout, '3d', 'pedals');

  const radarClass =
    layout.radarSize === 'sm'
      ? 'w-[106px] h-[78px]'
      : layout.radarSize === 'lg'
        ? 'w-[156px] h-[114px] sm:w-[188px] sm:h-[138px]'
        : 'w-[126px] h-[92px] sm:w-[152px] sm:h-[112px]';

  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    lookPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (lookPointersRef.current.size === 2) {
      const pts = Array.from(lookPointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const map = lookPointersRef.current;
    const prev = map.get(e.pointerId);
    if (!prev) return;
    if (map.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      map.set(e.pointerId, { x: e.clientX, y: e.clientY });
      simRef.current?.orbitCamera(dx, dy);
    } else if (map.size >= 2) {
      const ptsBefore = Array.from(map.values());
      const prevMidX = (ptsBefore[0].x + ptsBefore[1].x) * 0.5;
      const prevMidY = (ptsBefore[0].y + ptsBefore[1].y) * 0.5;
      map.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = Array.from(map.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchDistRef.current !== null) {
        const delta = pinchDistRef.current - dist;
        if (Math.abs(delta) > 0.5) {
          simRef.current?.zoomCamera(delta * 0.14);
        }
      }
      pinchDistRef.current = dist;
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      simRef.current?.orbitCamera((midX - prevMidX) * 0.55, (midY - prevMidY) * 0.55);
    }
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointersRef.current.delete(e.pointerId);
    if (lookPointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
  };

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#0b1014] select-none touch-none overscroll-none">
      {/* Dedicated WebGL container (no CSS blur/filter layers over canvas) */}
      <div ref={mountRef} className="w-full h-full touch-none" aria-label="Ciudad Madera en 3D" />

      {/* Mobile full-screen multi-touch camera orbit + 2-finger pinch-to-zoom pad (under HUD & buttons at z-10) */}
      {showTouch && !dockOpen && !hud.hqMenuOpen && !freeRoamOpen && (
        <div
          className="fixed inset-0 z-10 touch-none"
          onPointerDown={onLookDown}
          onPointerMove={onLookMove}
          onPointerUp={onLookUp}
          onPointerCancel={onLookUp}
          onLostPointerCapture={() => {
            lookPointersRef.current.clear();
            pinchDistRef.current = null;
          }}
        />
      )}

      {/* Crosshair Reticle + ADS Precision Ring + Target Lock Readout */}
      {!crosshairPos.hidden && !hud.inVehicle && (
        <div
          style={placedStyle(crosshairPos, hs, ho, 20)}
          className="pointer-events-none flex flex-col items-center"
        >
          <div
            className={`relative flex items-center justify-center transition-all ${
              hud.aiming ? 'w-5 h-5' : 'w-7 h-7'
            }`}
          >
            {hud.aiming && (
              <span className="absolute inset-0 rounded-full border gtm-accent-border" />
            )}
            <span
              className={`absolute w-1.5 h-1.5 rounded-full ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'gtm-accent-bg' : 'bg-white'
              }`}
            />
            <span
              className={`absolute left-0 w-2 h-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'gtm-accent-bg' : 'bg-white/80'
              }`}
            />
            <span
              className={`absolute right-0 w-2 h-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'gtm-accent-bg' : 'bg-white/80'
              }`}
            />
            <span
              className={`absolute top-0 h-2 w-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'gtm-accent-bg' : 'bg-white/80'
              }`}
            />
            <span
              className={`absolute bottom-0 h-2 w-[2px] ${
                hud.lockedTarget ? 'bg-[#ff4d4f]' : hud.aiming ? 'gtm-accent-bg' : 'bg-white/80'
              }`}
            />
          </div>
          {hud.lockedTarget && (
            <div className="mt-1 hud-surface border border-[#ff4d4f]/55 px-2 py-0.5 text-center min-w-[110px]">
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

      {/* Safe-area positioned HUD stage */}
      <div className="fixed inset-2.5 sm:inset-3.5 z-30 pointer-events-none">
        {/* Info: Zone, Street & Compass */}
        {!infoPos.hidden && (
          <div
            style={placedStyle(infoPos, hs, ho, 31)}
            className="hud-surface px-3 py-1.5 w-[178px] sm:w-[228px] pointer-events-auto"
          >
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 gtm-accent-text shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold text-[#eef2f5] truncate">{hud.zone}</span>
              <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 gtm-accent-text shrink-0">
                3D
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#eef2f5]/72 font-mono tabular-nums">
              <span className="truncate font-sans">{hud.street}</span>
              <span aria-hidden="true">·</span>
              <Compass className="w-3 h-3 text-[#48c6ff] shrink-0" />
              <span>{hud.headingDeg}°</span>
            </div>
          </div>
        )}

        {/* Money, GPS / Arrests, Wanted & Radio */}
        {!moneyPos.hidden && (
          <div
            style={placedStyle(moneyPos, hs, ho, 31)}
            className="hud-surface px-3 py-1.5 min-w-[160px] pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2.5">
              <span className="font-mono tabular-nums font-bold text-xs sm:text-sm text-[#38d36e]">
                ${hud.money.toLocaleString('es-MX')}
              </span>
              {hud.swimming ? (
                <span className="text-[10px] font-bold text-[#38bdf8]">Nadando</span>
              ) : hud.waypoint ? (
                <span className="text-[10px] font-mono text-[#48c6ff]">
                  GPS {hud.waypoint.distM}m
                </span>
              ) : (
                <span className="text-[10px] font-mono text-[#48c6ff] hidden sm:inline">
                  Arrestos: {hud.arrests}
                </span>
              )}
              {hud.wanted > 0 && (
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: Math.min(5, hud.wanted) }).map((_, i) => (
                    <Star key={i} className="w-3 h-3 gtm-accent-text fill-current" />
                  ))}
                </div>
              )}
            </div>
            {radioState.playing && (
              <button
                type="button"
                onClick={handleNextSong}
                title="Cambiar canción o estación"
                className="mt-1 w-full text-left text-[10px] gtm-accent-text hover:text-white truncate border-t border-white/10 pt-1 cursor-pointer"
              >
                ♪ {radioState.name}
              </button>
            )}
          </div>
        )}

        {/* Vitals: HP & Vest */}
        {!vitalsPos.hidden && (
          <div
            style={placedStyle(vitalsPos, hs, ho, 31)}
            className="hud-surface px-3 py-1.5 w-[162px] sm:w-[196px] flex flex-col gap-1 pointer-events-auto"
          >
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
        )}

        {/* Live 3D Minimap Radar */}
        {!radarPos.hidden && (
          <button
            type="button"
            style={placedStyle(radarPos, hs, ho, 30)}
            onClick={() => onOpenMap?.(buildSyncResult())}
            title="Abrir mapa completo (M)"
            className="pointer-events-auto overflow-hidden hud-surface shadow-lg hover:border-[#f5b841]/75 transition-colors cursor-pointer"
          >
            <canvas
              ref={radarRef}
              width={196}
              height={144}
              className={`block ${radarClass} pixel-canvas`}
            />
            <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-[#0b1014]/80 text-[8px] font-mono font-bold text-[#eef2f5]/85">
              N · M
            </span>
            <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[9px] font-mono text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              <span className="truncate">{hud.zone.split('·')[0].trim()}</span>
              {hud.waypoint ? (
                <span className="text-[#48c6ff] shrink-0">{hud.waypoint.distM}m</span>
              ) : hud.activeMission ? (
                <span className="gtm-accent-text shrink-0">{hud.activeMission.distM}m</span>
              ) : null}
            </div>
          </button>
        )}

        {/* Mission, Story Switcher, Toasts & Unit Counter */}
        {!missionToastPos.hidden && (
          <div
            style={placedStyle(missionToastPos, hs, ho, 29)}
            className="flex flex-col items-center gap-1.5 max-w-[82vw] md:max-w-md pointer-events-none"
          >
            {hud.activeMission && (
              <div className="hud-surface border gtm-accent-border px-3 py-1 sm:px-3.5 sm:py-1.5 text-center shadow-lg">
                <div className="flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold gtm-accent-text">
                  <span className="truncate max-w-[180px] sm:max-w-[230px]">
                    {hud.activeMission.title}
                  </span>
                  {hud.activeMission.step && (
                    <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-white/10 text-white shrink-0">
                      {hud.activeMission.step}
                    </span>
                  )}
                  <span className="font-mono tabular-nums text-[#eef2f5] shrink-0">
                    {hud.activeMission.distM}m
                  </span>
                  {typeof hud.activeMission.reward === 'number' && (
                    <span className="font-mono tabular-nums text-[#38d36e] shrink-0">
                      +${hud.activeMission.reward}
                    </span>
                  )}
                  {typeof hud.activeMission.timer === 'number' && (
                    <span className="font-mono tabular-nums text-[#ff6b6b] shrink-0">
                      {hud.activeMission.timer}s
                    </span>
                  )}
                  {hud.activeMission.remainingHostiles !== undefined && (
                    <span className="font-mono tabular-nums text-[#ff6b6b] shrink-0">
                      · {hud.activeMission.remainingHostiles}
                      <span className="hidden md:inline"> hostiles</span>
                    </span>
                  )}
                </div>
                <p className="hidden md:block text-[11px] text-[#eef2f5]/78 mt-0.5 leading-snug">
                  {hud.activeMission.desc}
                </p>
              </div>
            )}
            {hud.storyActive && hud.storyAvailableSwitchIds.length > 1 && (
              <div className="pointer-events-auto flex items-center gap-1 hud-surface border border-white/15 p-1">
                {hud.storyAvailableSwitchIds.map((pid) => {
                  const pDef = STORY_PROTAGONISTS[pid];
                  const active = hud.storyProtagonistId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => simRef.current?.switchStoryProtagonist(pid)}
                      className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1a2835] text-white border border-white/30'
                          : 'text-[#eef2f5]/70 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: pDef.color }}
                      />
                      {pDef.alias}
                    </button>
                  );
                })}
              </div>
            )}
            {hud.toast && (
              <div className="hud-surface border gtm-accent-border px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold gtm-accent-text text-center">
                {hud.toast}
              </div>
            )}
            <div className="hidden md:flex items-center gap-2 text-[10px] font-mono hud-surface border border-white/10 px-2.5 py-0.5 text-[#eef2f5]/75">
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
        )}

        {/* Top utility actions */}
        {!topActionsPos.hidden && (
        <div
          style={placedStyle(topActionsPos, hs, ho, 32)}
          className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 pointer-events-auto max-w-[66vw] sm:max-w-none"
        >
          <button
            type="button"
            onClick={() => setFreeRoamOpen(true)}
            title="Misiones y Tiempo Libre (Carreras, Taxi, Pesca, Dados)"
            className="flex items-center gap-1 hud-surface hover:bg-[#38d36e] hover:text-[#0b1014] text-[#38d36e] font-bold text-[11px] px-2 py-2 cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Misiones</span>
          </button>
          {onOpenMap && (
            <button
              type="button"
              onClick={() => onOpenMap(buildSyncResult())}
              title="Mapa de Ciudad Madera (M)"
              className="hud-surface hover:bg-[#1b2731] text-[#eef2f5] p-2 cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
          )}
          {onOpenPhone && (
            <button
              type="button"
              onClick={() => onOpenPhone(buildSyncResult())}
              title="Celular · MaderaNet (P)"
              className="relative hud-surface hover:bg-[#1b2731] text-[#eef2f5] p-2 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              {unreadSocial > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#ff595e] text-white font-mono text-[9px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">
                  {Math.min(9, unreadSocial)}
                </span>
              )}
            </button>
          )}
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
            title="Refuerzos militares (B)"
            className="flex items-center gap-1 bg-[#24331d]/92 hover:bg-[#314628] border border-[#70b35e]/40 text-[#86efac] font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {hud.backupCooldown > 0 ? `Mil (${hud.backupCooldown}s)` : 'Militar (B)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              simRef.current?.setCameraPreset(hud.cameraPreset === 'first' ? 'chase' : 'first')
            }
            title="Alternar 1ra persona (V)"
            className={`flex items-center gap-1 font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap border touch-none ${
              hud.cameraPreset === 'first'
                ? 'bg-[#f5b841] border-[#f5b841] text-[#0b1014]'
                : 'hud-surface hover:bg-[#1b2731] text-[#eef2f5]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">1ra Pers.</span>
          </button>
          <button
            type="button"
            onClick={() =>
              simRef.current?.setCameraPreset(hud.cameraPreset === 'free' ? 'chase' : 'free')
            }
            title="Alternar cámara libre (C)"
            className={`flex items-center gap-1 font-bold text-[11px] px-2 py-2 rounded-md cursor-pointer whitespace-nowrap border touch-none ${
              hud.cameraPreset === 'free'
                ? 'bg-[#48c6ff] border-[#48c6ff] text-[#0b1014]'
                : 'hud-surface hover:bg-[#1b2731] text-[#eef2f5]'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Libre (C)</span>
          </button>
          <div className="flex items-center overflow-hidden hud-surface">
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
            onClick={() => simRef.current?.cycleWeather()}
            title={`Clima: ${hud.weather} (cambiar)`}
            className={`p-2 rounded-md border cursor-pointer ${
              hud.weather === 'lluvia'
                ? 'bg-[#17364f] border-[#48c6ff]/60 text-[#7dd3fc]'
                : hud.weather === 'sierra'
                  ? 'bg-[#1c2b27] border-[#6ee7b7]/50 text-[#6ee7b7]'
                  : 'hud-surface hover:bg-[#1b2731] text-[#eef2f5]'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" />
          </button>
          {audio && (
            <button
              type="button"
              onClick={handleCycleRadio}
              title={`Radio: ${radioState.name} (N)`}
              className={`p-2 rounded-md border cursor-pointer ${
                radioState.playing
                  ? 'bg-[#f5b841] border-[#f5b841] text-[#0b1014]'
                  : 'hud-surface hover:bg-[#1b2731] text-[#eef2f5]'
              }`}
            >
              <RadioIcon className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLayout}
            title="Personalizar Layout y controles"
            className="hud-surface hover:bg-[#1b2731] text-[#eef2f5] p-2 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="hud-surface hover:bg-[#1b2731] text-[#eef2f5] p-2 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          {hud.storyActive && onExitStory && (
            <button
              type="button"
              onClick={onExitStory}
              title="Salir de Modo Historia"
              className="flex items-center gap-1 bg-[#2b1518]/92 hover:bg-[#3e1d22] border border-[#ff595e]/45 text-[#fca5a5] font-bold text-[11px] px-2.5 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir Historia</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExit}
            className="flex items-center gap-1 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-[11px] sm:text-xs px-2.5 sm:px-3 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>2D</span>
          </button>
        </div>
        )}

        {/* Contextual action banners (event, house interior, loot, door, arrest, HQ, mobile EMS) */}
        {!contextBannerPos.hidden &&
          (hud.activeEvent ||
            hud.insideHouse ||
            hud.nearbyLoot ||
            hud.nearbyDoor ||
            hud.arrestTarget ||
            hud.nearbyHQ ||
            hud.emsActive > 0 ||
            hud.corpsesWaiting > 0) && (
          <div
            style={placedStyle(contextBannerPos, hs, ho, 30)}
            className="flex flex-col items-center gap-1.5 max-w-[90vw] pointer-events-none"
          >
            {hud.activeEvent && (
              <div className="hud-surface border border-[#48c6ff]/50 px-3 py-1 text-[11px] font-semibold text-[#7dd3fc] text-center">
                {hud.activeEvent}
              </div>
            )}
            {hud.insideHouse && (
              <div className="pointer-events-auto flex items-center gap-2 hud-surface border gtm-accent-border px-2.5 py-1 text-[11px] text-[#eef2f5]">
                <DoorOpen className="w-3.5 h-3.5 gtm-accent-text shrink-0" />
                <span className="font-semibold truncate max-w-[140px]">{hud.insideHouse.name}</span>
                <span className="font-mono text-[10px] text-[#38d36e]">
                  {hud.insideHouse.looted}/{hud.insideHouse.totalLoot}
                </span>
                <button
                  type="button"
                  onClick={() => simRef.current?.exitCurrentHouse()}
                  className="px-2 py-0.5 rounded gtm-accent-bg text-[#0b1014] text-[10px] font-bold cursor-pointer"
                >
                  Salir
                </button>
              </div>
            )}
            {hud.nearbyLoot && (
              <button
                type="button"
                onClick={() => simRef.current?.interactOrArrest()}
                className="pointer-events-auto flex items-center gap-1.5 hud-surface border gtm-accent-border px-3 py-1.5 text-[11px] font-bold text-[#ffd166] cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5" />
                Robar: {hud.nearbyLoot.label} ({hud.nearbyLoot.valueText})
              </button>
            )}
            {hud.nearbyDoor && !hud.nearbyLoot && (
              <button
                type="button"
                onClick={() => simRef.current?.interactOrArrest()}
                className="pointer-events-auto flex items-center gap-1.5 hud-surface border border-[#38d36e]/60 px-3 py-1.5 text-[11px] font-bold text-[#6ee7b7] cursor-pointer"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                {hud.nearbyDoor.isExit
                  ? `Salir de ${hud.nearbyDoor.name}`
                  : `Entrar: ${hud.nearbyDoor.name} (${hud.nearbyDoor.remainingLoot})`}
              </button>
            )}
            {hud.arrestTarget && !hud.nearbyLoot && !hud.nearbyDoor && !hud.nearbyHQ && (
              <button
                type="button"
                onClick={() => simRef.current?.interactOrArrest()}
                className="pointer-events-auto flex items-center gap-1.5 hud-surface border border-[#48c6ff]/70 px-3 py-1.5 text-[11px] font-bold text-[#7dd3fc] shadow-lg cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                {hud.arrestTarget.cuffed
                  ? `Remitir: ${hud.arrestTarget.name}`
                  : `Arrestar: ${hud.arrestTarget.name}`}{' '}
                <span className="font-mono text-[10px] text-[#eef2f5]/85">
                  {hud.arrestTarget.distM}m
                </span>
              </button>
            )}
            {hud.nearbyHQ && !hud.nearbyLoot && !hud.nearbyDoor && !hud.hqMenuOpen && (
              <button
                type="button"
                onClick={() => simRef.current?.openHqMenu(hud.nearbyHQ)}
                className={`pointer-events-auto flex items-center gap-1.5 hud-surface px-3 py-1.5 text-[11px] font-bold border cursor-pointer ${
                  hud.nearbyHQ === 'pol'
                    ? 'border-[#48c6ff]/70 text-[#7dd3fc]'
                    : 'border-[#7fb069]/70 text-[#b7e4a0]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                {hud.nearbyHQ === 'pol' ? 'Comandancia Policía (E)' : 'Cuartel Militar (E)'}
              </button>
            )}
            {(hud.emsActive > 0 || hud.corpsesWaiting > 0) && (
              <div className="md:hidden flex items-center gap-1 hud-surface border border-[#ff595e]/40 px-2 py-0.5 text-[10px] font-mono text-[#fca5a5]">
                <Siren className="w-3 h-3 text-[#ff595e]" />
                <span>EMS: {hud.emsActive} · Cuerpos: {hud.corpsesWaiting}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* HQ INTERACTIVE PANEL: COMANDANCIA MUNICIPAL / CUARTEL MILITAR */}
      {hud.hqMenuOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-black/45">
          <div
            className={`w-full max-w-sm [@media(max-height:480px)]:max-w-md max-h-[92dvh] flex flex-col rounded-xl bg-[#0b1014]/95 border shadow-2xl overflow-hidden ${
              hud.hqMenuOpen === 'pol' ? 'border-[#48c6ff]/50' : 'border-[#7fb069]/50'
            }`}
          >
            <div
              className={`flex items-center justify-between px-4 py-2.5 sm:py-3 border-b border-white/10 shrink-0 ${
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

            <div className="gtm-scroll flex-1 overflow-y-auto p-3 sm:p-3.5 flex flex-col gap-2 text-xs">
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

              <button
                type="button"
                disabled={hud.role !== hud.hqMenuOpen || !hud.onDuty}
                onClick={() => simRef.current?.dispatchHqMission(hud.hqMenuOpen!)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border font-semibold ${
                  hud.role === hud.hqMenuOpen && hud.onDuty
                    ? 'bg-[#172836] hover:bg-[#20364a] border-[#f5b841]/45 text-[#eef2f5] cursor-pointer'
                    : 'bg-[#10161c] border-white/5 text-[#eef2f5]/40 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-2">
                  <RadioIcon className="w-4 h-4 text-[#f5b841]" />
                  {hud.hqMenuOpen === 'pol' ? 'Misión policial por radio' : 'Operación militar por radio'}
                </span>
                <span className="text-[10px] text-[#f5b841]">
                  {hud.role === hud.hqMenuOpen && hud.onDuty ? 'ACTIVO' : 'EN SERVICIO'}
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

      {/* MOBILE MULTI-TOUCH CONTROLS: Left Stick / Wheel, Compact YXBA, Shifter, Pedals, Diamond XYBA */}
      {showTouch && (
        <div className="fixed inset-2.5 sm:inset-3.5 z-20 pointer-events-none select-none touch-none">
          {/* Left Control: Steering Wheel (vehicle) OR Left Joystick (on foot) */}
          <div
            style={placedStyle(leftPos, globalScale, globalOpacity, 22)}
            className="pointer-events-auto touch-none"
          >
            {hud.inVehicle ? (
              <SteeringWheelControl
                onSteer={(val) => simRef.current?.setTouchSteer(val)}
              />
            ) : (
              <div
                ref={stickRef}
                aria-label="Joystick izquierdo L"
                className="relative w-24 h-24 sm:w-28 sm:h-28 [@media(max-height:460px)]:w-[88px] [@media(max-height:460px)]:h-[88px] rounded-full bg-[#0b1014]/65 border-2 border-white/25 pointer-events-auto touch-none shadow-lg"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (stickPtrRef.current !== null) return;
                  stickPtrRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  updateStick(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (stickPtrRef.current !== e.pointerId) return;
                  e.stopPropagation();
                  updateStick(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => releaseStick(e.pointerId)}
                onPointerCancel={(e) => releaseStick(e.pointerId)}
                onLostPointerCapture={() => releaseStick()}
              >
                <span className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-px bg-white/10 pointer-events-none" />
                <span className="absolute inset-y-3 left-1/2 -translate-x-1/2 w-px bg-white/10 pointer-events-none" />
                <div
                  className="absolute left-1/2 top-1/2 w-10 h-10 sm:w-12 sm:h-12 -ml-5 -mt-5 sm:-ml-6 sm:-mt-6 rounded-full bg-[#1a222a]/95 border-2 border-white/75 shadow-lg flex items-center justify-center pointer-events-none"
                  style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
                >
                  <span className="text-[10px] font-black text-white/90">L</span>
                </div>
              </div>
            )}
          </div>

          {hud.inVehicle ? (
            <>
              {!vehActPos.hidden && (
                <div
                  style={placedStyle(vehActPos, globalScale, globalOpacity, 22)}
                  className="flex items-center gap-1.5 pointer-events-auto touch-none"
                >
                  <button
                    type="button"
                    {...fastTap('veh-y', () => simRef.current?.toggleVehicle())}
                    aria-label="Botón Y: Salir"
                    className="w-9 h-9 rounded-full bg-[#1e1b09]/95 active:scale-90 border-2 border-[#eab308] text-[#facc15] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer"
                  >
                    <span className="text-[11px] leading-none pointer-events-none">Y</span>
                    <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Salir</span>
                  </button>
                  <button
                    type="button"
                    {...fastTap('veh-x', () => simRef.current?.triggerXboxX())}
                    aria-label="Botón X: Luces"
                    className="w-9 h-9 rounded-full bg-[#0d192b]/95 active:scale-90 border-2 border-[#3b82f6] text-[#60a5fa] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer"
                  >
                    <span className="text-[11px] leading-none pointer-events-none">X</span>
                    <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Luces</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Botón B: Freno de mano"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (bPtrRef.current !== null) return;
                      bPtrRef.current = e.pointerId;
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                      setBPressed(true);
                      simRef.current?.setTouchBrake(true);
                    }}
                    onPointerUp={(e) => releaseB(e.pointerId)}
                    onPointerCancel={(e) => releaseB(e.pointerId)}
                    onLostPointerCapture={() => releaseB()}
                    className={`w-9 h-9 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                      bPressed
                        ? 'bg-[#ef4444] border-white text-white scale-90'
                        : 'bg-[#2a0f12]/95 border-[#ef4444] text-[#f87171]'
                    }`}
                  >
                    <span className="text-[11px] leading-none pointer-events-none">B</span>
                    <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Mano</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Botón A: Turbo"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (aPtrRef.current !== null) return;
                      aPtrRef.current = e.pointerId;
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                      setAPressed(true);
                      simRef.current?.setTouchSprint(true);
                    }}
                    onPointerUp={(e) => releaseA(e.pointerId)}
                    onPointerCancel={(e) => releaseA(e.pointerId)}
                    onLostPointerCapture={() => releaseA()}
                    className={`w-9 h-9 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                      aPressed
                        ? 'bg-[#22c55e] border-white text-[#07140c] scale-90'
                        : 'bg-[#0b2314]/95 border-[#22c55e] text-[#4ade80]'
                    }`}
                  >
                    <span className="text-[11px] leading-none pointer-events-none">A</span>
                    <span className="text-[6px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">Turbo</span>
                  </button>
                </div>
              )}

              <div
                style={placedStyle(shifterPos, globalScale, globalOpacity, 22)}
                className="pointer-events-auto touch-none"
              >
                <GearShifterControl
                  gear={hud.vehicleGear}
                  trans={hud.vehicleTrans}
                  onToggleTrans={() => simRef.current?.toggleTransmission()}
                  onSetGear={(g) => simRef.current?.setGear(g)}
                  onShiftUp={() => simRef.current?.shiftGear(1)}
                  onShiftDown={() => simRef.current?.shiftGear(-1)}
                />
              </div>

              <div
                style={placedStyle(pedalsPos, globalScale, globalOpacity, 22)}
                className="pointer-events-auto touch-none"
              >
                <PedalsControl
                  trans={hud.vehicleTrans}
                  onGas={(on) => simRef.current?.setPedalGas(on)}
                  onBrake={(on) => simRef.current?.setPedalBrake(on)}
                />
              </div>
            </>
          ) : (
            /* Xbox Diamond Cluster: Y (top), X (left), B (right), A (bottom) */
            <div
              style={placedStyle(rightPos, globalScale, globalOpacity, 22)}
              className="relative w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] [@media(max-height:460px)]:w-[96px] [@media(max-height:460px)]:h-[96px] pointer-events-auto touch-none"
            >
              {/* Y - Top (Yellow): Enter vehicle */}
              <button
                type="button"
                {...fastTap('foot-y', () => simRef.current?.toggleVehicle())}
                aria-label="Botón Y: Auto"
                className="absolute left-1/2 top-0 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#1e1b09]/95 active:scale-90 border-2 border-[#eab308] text-[#facc15] font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer"
              >
                <span className="text-xs sm:text-sm leading-none pointer-events-none">Y</span>
                <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
                  Auto
                </span>
              </button>

              {/* X - Left (Blue): Context use / Reload */}
              <button
                type="button"
                {...fastTap('foot-x', () => simRef.current?.triggerXboxX())}
                aria-label="Botón X: Usar / Recargar"
                className={`absolute left-0 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full active:scale-90 border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                  hud.nearbyLoot || hud.nearbyDoor || hud.nearbyHQ || hud.arrestTarget
                    ? 'bg-[#1d4ed8] border-white text-white'
                    : 'bg-[#0d192b]/95 border-[#3b82f6] text-[#60a5fa]'
                }`}
              >
                <span className="text-xs sm:text-sm leading-none pointer-events-none">X</span>
                <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
                  {hud.nearbyLoot || hud.nearbyDoor || hud.nearbyHQ || hud.arrestTarget
                    ? 'Usar'
                    : 'Recarg'}
                </span>
              </button>

              {/* B - Right (Red): Hold Fire on foot */}
              <button
                type="button"
                aria-label="Botón B: Disparar"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (bPtrRef.current !== null) return;
                  bPtrRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setBPressed(true);
                  simRef.current?.setTouchFire(true);
                }}
                onPointerUp={(e) => releaseB(e.pointerId)}
                onPointerCancel={(e) => releaseB(e.pointerId)}
                onLostPointerCapture={() => releaseB()}
                className={`absolute right-0 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                  bPressed
                    ? 'bg-[#ef4444] border-white text-white scale-90'
                    : 'bg-[#2a0f12]/95 border-[#ef4444] text-[#f87171]'
                }`}
              >
                <span className="text-xs sm:text-sm leading-none pointer-events-none">B</span>
                <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
                  Fuego
                </span>
              </button>

              {/* A - Bottom (Green): Hold Jump on foot */}
              <button
                type="button"
                aria-label="Botón A: Saltar"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (aPtrRef.current !== null) return;
                  aPtrRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setAPressed(true);
                  simRef.current?.setTouchJump(true);
                }}
                onPointerUp={(e) => releaseA(e.pointerId)}
                onPointerCancel={(e) => releaseA(e.pointerId)}
                onLostPointerCapture={() => releaseA()}
                className={`absolute left-1/2 bottom-0 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 font-black flex flex-col items-center justify-center shadow-lg touch-none transition-transform cursor-pointer ${
                  aPressed
                    ? 'bg-[#22c55e] border-white text-[#07140c] scale-90'
                    : 'bg-[#0b2314]/95 border-[#22c55e] text-[#4ade80]'
                }`}
              >
                <span className="text-xs sm:text-sm leading-none pointer-events-none">A</span>
                <span className="text-[6px] sm:text-[7px] font-bold opacity-85 leading-none mt-0.5 pointer-events-none">
                  Saltar
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Safe-area positioned dock & weapon/vehicle readout */}
      <div className="fixed inset-2.5 sm:inset-3.5 z-30 pointer-events-none">
        {/* Collapsible controls dock + Bajar/Subir/Sirena/Arrestar */}
        {!dockPos.hidden && (
        <div
          style={placedStyle(dockPos, hs, ho, 31)}
          className="flex flex-col items-start gap-2 pointer-events-none"
        >
        {dockOpen && (
          <div className="gtm-scroll hud-surface border border-white/15 p-2.5 sm:p-3 w-[min(92vw,395px)] max-h-[68dvh] overflow-y-auto pointer-events-auto flex flex-col gap-2.5 sm:gap-3">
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
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#eef2f5]/60 mb-1.5">
                Clima de la sierra
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {WEATHER_OPTIONS.map(({ id, label, Icon }) => {
                  const active = hud.weather === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => simRef.current?.setWeather(id)}
                      className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#48c6ff] text-[#0b1014]'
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
              <span><strong className="text-[#eef2f5] font-mono">Arrastrar / Pellizcar</strong> Cámara</span>
              <span><strong className="text-[#eef2f5] font-mono">C</strong> Cámara Libre</span>
              <span><strong className="text-[#eef2f5] font-mono">Rueda / +-</strong> Zoom</span>
              <span><strong className="text-[#eef2f5] font-mono">WASD</strong> Mover / Volar</span>
              <span><strong className="text-[#eef2f5] font-mono">E</strong> Entrar / Robar / Arrestar</span>
              <span><strong className="text-[#eef2f5] font-mono">M</strong> Mapa · <strong className="text-[#eef2f5] font-mono">P</strong> Celular</span>
              <span><strong className="text-[#eef2f5] font-mono">K/B</strong> Refuerzos</span>
              <span><strong className="text-[#eef2f5] font-mono">F</strong> Auto</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto max-w-[68vw]">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="flex items-center gap-1.5 hud-surface hover:bg-[#172128] border border-white/15 px-3 py-1.5 text-xs font-semibold text-[#eef2f5] transition-colors cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5 text-[#f5b841]" /> : <ChevronUp className="w-3.5 h-3.5 text-[#f5b841]" />}
            {dockOpen ? 'Ocultar' : 'Zonas'}
          </button>

          {hud.inVehicle ? (
            <>
              <button
                type="button"
                {...fastTap('dock-exit', () => simRef.current?.toggleVehicle())}
                className="flex items-center gap-1.5 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer shadow touch-none"
              >
                <Car className="w-3.5 h-3.5 pointer-events-none" />
                <span className="pointer-events-none">Bajar</span>
              </button>
              <button
                type="button"
                {...fastTap('dock-siren', () => simRef.current?.toggleSiren())}
                title="Sirena (J)"
                className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-bold border transition-colors cursor-pointer touch-none ${
                  hud.sirenOn
                    ? 'bg-[#ff595e] border-white text-white'
                    : 'bg-[#0b1014]/92 border-white/20 text-[#eef2f5]'
                }`}
              >
                <Siren className="w-3.5 h-3.5 pointer-events-none" />
                <span className="pointer-events-none">Sirena</span>
              </button>
            </>
          ) : hud.nearbyVehicle ? (
            <button
              type="button"
              {...fastTap('dock-enter', () => simRef.current?.toggleVehicle())}
              className="flex items-center gap-1.5 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer shadow touch-none"
            >
              <Car className="w-3.5 h-3.5 pointer-events-none" />
              <span className="pointer-events-none">Subir: {hud.nearbyVehicle}</span>
            </button>
          ) : null}

          {hud.arrestTarget && (
            <button
              type="button"
              {...fastTap('dock-arrest', () => simRef.current?.interactOrArrest())}
              className="flex items-center gap-1.5 bg-[#0f2938]/95 hover:bg-[#174057] border border-[#48c6ff]/70 text-[#7dd3fc] rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer shadow touch-none"
            >
              <Shield className="w-3.5 h-3.5 pointer-events-none" />
              <span className="pointer-events-none">{hud.arrestTarget.cuffed ? 'Remitir' : 'Arrestar'}</span>
            </button>
          )}
          </div>
        </div>
        )}

      {/* Compact weapon / vehicle readout */}
      {!readoutPos.hidden && (
        <div
          style={placedStyle(readoutPos, hs, ho, 31)}
          className="hud-surface border border-white/15 px-3 py-1.5 pointer-events-auto"
        >
        {hud.inVehicle ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => simRef.current?.toggleTransmission()}
              title="Cambiar transmisión Automática / Manual (T)"
              className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] leading-none cursor-pointer border ${
                hud.vehicleTrans === 'manual'
                  ? 'bg-[#f5b841] border-[#fde68a] text-[#0b1014]'
                  : 'bg-[#172128] border-white/15 text-[#7dd3fc]'
              }`}
            >
              {hud.vehicleTrans === 'manual' ? 'MAN' : 'AUTO'}
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => simRef.current?.shiftGear(-1)}
                title="Bajar cambio ([)"
                className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-xs font-mono font-bold leading-none cursor-pointer"
              >
                -
              </button>
              <span className="px-1.5 py-0.5 rounded bg-[#f5b841]/20 border border-[#f5b841]/50 text-[#f5b841] font-mono font-bold text-xs leading-none">
                {hud.vehicleGear}
              </span>
              <button
                type="button"
                onClick={() => simRef.current?.shiftGear(1)}
                title="Subir cambio (])"
                className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-xs font-mono font-bold leading-none cursor-pointer"
              >
                +
              </button>
            </div>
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
      )}
      </div>

      {freeRoamOpen && (
        <FreeRoamHubModal
          mode="3d"
          money={hud.money}
          activeMissionTitle={hud.activeMission?.title ?? null}
          activeMissionStep={hud.activeMission?.step ?? null}
          activeMissionTimer={hud.activeMission?.timer ?? null}
          onStartMission={(def) => simRef.current?.startFreeRoamMission(def)}
          onCancelMission={() => simRef.current?.cancelActiveMission()}
          onTeleport={(tx, ty) => {
            simRef.current?.teleportToTile(tx, ty);
            setFreeRoamOpen(false);
          }}
          onGrantMoney={(amt, reason) =>
            simRef.current?.grantFreeRoamReward(amt, reason)
          }
          onClose={() => setFreeRoamOpen(false)}
        />
      )}
    </div>
  );
}
