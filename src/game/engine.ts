import { GameAudio } from './audio';
import {
  BLOCK_BULLET_TILES,
  BUILD_COST,
  CAR_TYPES,
  CX0,
  CY0,
  DEFAULT_CONFIG,
  DX,
  DY,
  FARM_PLOT,
  inCity,
  MIL_RANKS,
  NCX,
  NCY,
  NPC_FIRST_NAMES,
  NPC_JOBS,
  NPC_LAST_NAMES,
  OUTFITS,
  POLICE_RANKS,
  PROPERTY_LOTS_DEF,
  PT,
  RADIO_CALLS,
  RADIO_STATIONS,
  RANCH_CORRAL,
  RANCH_HOUSE_X,
  RANCH_HOUSE_Y,
  RW,
  SOL_TILES,
  T,
  TH,
  TW,
  WEAPON_MODS,
  WEAPONS,
  WH,
  WW,
} from './data';
import { FreeRoamMissionDef, recordMissionCompletion } from './freeRoam';
import {
  DEALER_NAMES,
  DEALER_SPAWN_POINTS,
  DEFAULT_MAFIA_STATE,
  getMafiaMarketPrices,
  getMafiaRank,
  MAFIA_PLAZAS,
  MAFIA_RANKS,
  MafiaState,
  SUBSTANCE_LIST,
  SUBSTANCES,
  SubstanceKey,
  totalStashUnits,
} from './mafia';
import {
  BuildingInterior,
  buildBuildingInterior,
  getTrafficLightPhase,
  InteriorLootDef,
} from './interiors';
import { CropState, FloatingText, GameRenderer, RenderState } from './renderer';
import { STORY_PROTAGONISTS, StoryChapter, StoryProtagonistId } from './story';
import {
  ActiveJob,
  AmmoKey,
  Bullet,
  CharacterProfile,
  Corpse,
  DetentionCase,
  Enemy,
  Fauna,
  GameConfig,
  GameMode,
  Grenade,
  HomeObject,
  HudSnapshot,
  Inventory,
  Npc,
  PanelOption,
  PanelState,
  Particle,
  PropertyLot,
  SkidMark,
  SocialPost,
  ToastMsg,
  Vehicle,
  VehicleKind,
  WeatherKind,
  WorldItem,
} from './types';
import { generateWorld, WorldData } from './worldGen';

const SAVE_KEY = 'gtm_save_v2';
const CFG_KEY = 'gtm_cfg_v2';

const DEFAULT_INV = (): Inventory => ({
  a9: 60,
  a76: 0,
  a357: 0,
  a12: 0,
  a30: 0,
  g: 2,
  band: 3,
  med: 1,
  meat: 1,
  money: 450,
  key: 1,
  wood: 0,
  cement: 0,
  steel: 0,
  glass: 0,
  seeds: 2,
});

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[(Math.random() * arr.length) | 0];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface NearbyAction {
  text: string;
  x: number;
  y: number;
  run: () => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  public world: WorldData;
  public audio: GameAudio;
  public cfg: GameConfig;

  private mode: GameMode = 'title';
  private raf = 0;
  private lastTs = 0;
  private time = 0;
  private hitStop = 0;
  private hudTimer = 0;
  private saveTimer = 0;
  private wantDecay = 0;
  private policeSpawnTimer = 0;
  private day = 1;
  private dayTimeMin = 9 * 60 + 30;
  private shakeMag = 0;
  private camX = 0;
  private camY = 0;
  private viewW = 420;
  private viewH = 240;

  private nextId = 1;
  private toastId = 1;
  private toasts: ToastMsg[] = [];
  private cheatBuf = '';
  private panelOpen = false;
  private pausedFor3D = false;
  private unreadSocial = 0;
  private deathCause = 'Heridas graves en Ciudad Madera';
  private policeSupportCooldown = 0;
  private milSupportCooldown = 0;
  private arrestProgress = 0;
  private arrestAgency: 'pol' | 'mil' = 'pol';
  private contrabandAlertCooldown = 0;
  private mafia: MafiaState = DEFAULT_MAFIA_STATE();
  private mafiaEscortCooldown = 0;
  private milGateOpen = false;

  // Player state
  private player = {
    name: 'Carlos Madera',
    x: 0,
    y: 0,
    ang: 0,
    walk: 0,
    moving: false,
    hp: 100,
    maxHp: 100,
    vest: 25,
    maxVest: 100,
    stamina: 100,
    bleeding: false,
    armHp: 100,
    legHp: 100,
    crouching: false,
    inCover: false,
    swimming: false,
    sniperMode: false,
    weaponId: 2,
    fireCd: 0,
    reloadT: 0,
    flash: 0,
    muzzle: 0,
    stepT: 0,
    pc: '#2f6fb5',
    pp: '#2b2b3a',
    ph: '',
    skin: '#d9ab86',
    veh: null as Vehicle | null,
    role: 'civil' as 'civil' | 'pol' | 'mil',
    onDuty: false,
    polRank: 0,
    milRank: 0,
    xp: 0,
    wanted: 0,
    dead: false,
    inHome: false,
    insideBuildingId: -1,
    ownedWeapons: new Set<number>([0, 1, 2]),
    mags: {} as Record<number, number>,
    mods: {} as Record<number, Array<'mira' | 'silenciador' | 'cargador'>>,
    ownedOutfits: new Set<number>([0]),
  };

  private inv: Inventory = DEFAULT_INV();
  private stash: Partial<Inventory> = { a9: 30, band: 2, money: 200 };
  private vehicles: Vehicle[] = [];
  private enemies: Enemy[] = [];
  private npcs: Npc[] = [];
  private fauna: Fauna[] = [];
  private bullets: Bullet[] = [];
  private grenades: Grenade[] = [];
  private particles: Particle[] = [];
  private skidMarks: SkidMark[] = [];
  private corpses: Corpse[] = [];
  private emsUnits: Array<{
    veh: Vehicle;
    target: Corpse;
    state: 'toScene' | 'loading' | 'return';
    toastSent: boolean;
  }> = [];
  private worldItems: WorldItem[] = [];
  private floatingTexts: FloatingText[] = [];
  private homeObjects: HomeObject[] = [];
  private interiors = new Map<number, BuildingInterior>();
  private collectedLootIds = new Set<string>();
  private properties: PropertyLot[] = [];
  private cases: DetentionCase[] = [];
  private posts: SocialPost[] = [];
  private characters: CharacterProfile[] = [];
  private crop: CropState = { stage: 0, timer: 0 };
  private activeJob: ActiveJob | null = null;
  private waypoint: { x: number; y: number } | null = null;
  private lockTarget: Enemy | null = null;
  private nearbyAction: NearbyAction | null = null;
  private discoTimer = 0;
  private storySession: {
    chapter: StoryChapter;
    protagonistId: StoryProtagonistId;
    onComplete: (chapter: StoryChapter) => void;
  } | null = null;

  // Input state
  private keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private mouseWorldX = 0;
  private mouseWorldY = 0;
  private mouseAimActive = false;
  private mouseDown = false;
  private rightMouseDown = false;
  private aimToggle = false;
  private touchMove = { x: 0, y: 0 };
  private touchAim = { x: 0, y: 0 };
  private touchFire = false;
  private touchBrake = false;
  private touchSprint = false;
  private pedalGas = false;
  private pedalBrake = false;
  private gpMove = { x: 0, y: 0 };
  private gpAim = { x: 0, y: 0 };
  private gpFire = false;
  private gpBrake = false;
  private gpSprint = false;
  private gpPrevBtns: boolean[] = [];

  // Callbacks
  private onHud: (s: HudSnapshot) => void;
  private onPanel: (p: PanelState | null) => void;
  private onOpenFullMap: () => void;
  private onCloseAllOverlays?: () => void;
  private onOpenFreeRoam?: () => void;
  private onOpenUpdate?: () => void;

  // Bound event listeners
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: PointerEvent) => void;
  private onMouseDownBound: (e: PointerEvent) => void;
  private onMouseUpBound: (e: PointerEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onBlurBound: () => void;
  private onResizeBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: {
      onHud: (s: HudSnapshot) => void;
      onPanel: (p: PanelState | null) => void;
      onOpenFullMap: () => void;
      onCloseAllOverlays?: () => void;
      onOpenFreeRoam?: () => void;
      onOpenUpdate?: () => void;
    }
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onHud = callbacks.onHud;
    this.onPanel = callbacks.onPanel;
    this.onOpenFullMap = callbacks.onOpenFullMap;
    this.onCloseAllOverlays = callbacks.onCloseAllOverlays;
    this.onOpenFreeRoam = callbacks.onOpenFreeRoam;
    this.onOpenUpdate = callbacks.onOpenUpdate;

    this.cfg = this.loadConfig();
    this.world = generateWorld();
    this.audio = new GameAudio(this.cfg);

    this.resetWorldState(false);

    // Pre-position camera over Plaza E. Zapata for live title screen
    this.camX = (CX0 + PT * 4.5) * T - this.viewW / 2;
    this.camY = (CY0 + PT * 4.2) * T - this.viewH / 2;

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) {
        this.rightMouseDown = false;
        this.resize();
        this.pushHud();
      }
    };
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onBlurBound = () => {
      this.keys.clear();
      this.mouseDown = false;
      this.rightMouseDown = false;
      this.mouseAimActive = false;
      this.touchMove = { x: 0, y: 0 };
      this.touchAim = { x: 0, y: 0 };
      this.touchFire = false;
      this.touchBrake = false;
      this.touchSprint = false;
    };
    this.onResizeBound = () => this.resize();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    canvas.addEventListener('pointermove', this.onMouseMoveBound);
    canvas.addEventListener('pointerdown', this.onMouseDownBound);
    canvas.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('pointerup', this.onMouseUpBound);
    canvas.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('resize', this.onResizeBound);

    this.resize();
    this.lastTs = performance.now();
    this.pushHud();
    this.raf = requestAnimationFrame((ts) => this.loop(ts));
  }

  public destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.canvas.removeEventListener('pointermove', this.onMouseMoveBound);
    this.canvas.removeEventListener('pointerdown', this.onMouseDownBound);
    this.canvas.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('pointerup', this.onMouseUpBound);
    this.canvas.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.audio.dispose();
  }

  private isSecurityForcePlayer(): boolean {
    return this.player.role === 'pol' || this.player.role === 'mil' || this.player.onDuty;
  }

  private isFriendlySecurity(e: Enemy): boolean {
    return this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil');
  }

  private findNearestAimTarget(maxRange = 230): Enemy | null {
    const p = this.player;
    let best: Enemy | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (e.dead || e.detained || e.cuffed || e.radioFollow) continue;
      if (this.isFriendlySecurity(e)) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist > maxRange) continue;
      const hasSight = this.hasLos(p.x, p.y, e.x, e.y);
      // 2D auto-aim strictly locks onto whoever is closest (with a small penalty only if behind a solid wall)
      const score = dist + (hasSight ? 0 : 48);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private isAiming(): boolean {
    return !this.player.veh && !this.player.dead && (this.aimToggle || this.rightMouseDown);
  }

  private toggleAim() {
    if (this.player.veh) {
      this.toast('Baja del vehículo para apuntar', 'info');
      return;
    }
    this.aimToggle = !this.aimToggle;
    if (this.aimToggle) {
      const target = this.findNearestAimTarget(215);
      if (target) {
        this.lockTarget = target;
        this.toast(`Apuntando: ${target.name || 'Objetivo'}`, 'info');
      } else {
        this.lockTarget = null;
        this.toast('Modo apuntar activado', 'info');
      }
    } else {
      this.lockTarget = null;
      this.toast('Apuntado desactivado', 'info');
    }
    this.resize();
    this.pushHud();
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, window.innerWidth || this.canvas.clientWidth || 1280);
    const h = Math.max(1, window.innerHeight || this.canvas.clientHeight || 720);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cfgZm = Number.isFinite(this.cfg.zm) && this.cfg.zm > 0.2 ? clamp(this.cfg.zm, 0.6, 2.0) : 1;
    const aimZoom = this.player.sniperMode && this.player.weaponId === 10 ? 0.62 : this.isAiming() ? 0.84 : 1;
    const zoom = aimZoom * cfgZm;
    const baseScale = w < 640 ? 2.15 : 2.55;
    this.viewW = Math.max(1, w / (baseScale / zoom));
    this.viewH = Math.max(1, h / (baseScale / zoom));
  }

  public hasSave(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  private loadConfig(): GameConfig {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const merged: GameConfig = { ...DEFAULT_CONFIG, ...parsed, keys: { ...DEFAULT_CONFIG.keys, ...(parsed.keys || {}) } };
        if (!Number.isFinite(merged.zm) || merged.zm <= 0.2 || merged.zm > 3) merged.zm = DEFAULT_CONFIG.zm;
        if (!Number.isFinite(merged.vol)) merged.vol = DEFAULT_CONFIG.vol;
        if (!Number.isFinite(merged.rv)) merged.rv = DEFAULT_CONFIG.rv;
        if (!Number.isFinite(merged.sfx)) merged.sfx = DEFAULT_CONFIG.sfx;
        if (!Number.isFinite(merged.music)) merged.music = DEFAULT_CONFIG.music;
        if (!Number.isFinite(merged.bs)) merged.bs = DEFAULT_CONFIG.bs;
        return merged;
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_CONFIG, keys: { ...DEFAULT_CONFIG.keys } };
  }

  public updateConfig(patch: Partial<GameConfig>) {
    this.cfg = { ...this.cfg, ...patch };
    this.audio.updateConfig(this.cfg);
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg));
    } catch {
      // ignore
    }
    this.resize();
    this.pushHud();
  }

  public startNewGame() {
    this.storySession = null;
    this.audio.unlock();
    this.resetWorldState(true);
    this.mode = 'playing';
    this.closePanel();
    this.toast('Bienvenido a Ciudad Madera, Chihuahua', 'good');
    this.pushHud();
  }

  public continueGame() {
    this.storySession = null;
    this.audio.unlock();
    if (this.loadGame()) {
      this.mode = 'playing';
      this.closePanel();
      this.toast('Partida cargada', 'good');
    } else {
      this.startNewGame();
    }
    this.pushHud();
  }

  public startStoryChapter(
    chapter: StoryChapter,
    protagonistId: StoryProtagonistId,
    onComplete: (ch: StoryChapter) => void
  ) {
    this.audio.unlock();
    this.resetWorldState(false);
    this.storySession = { chapter, protagonistId, onComplete };
    const pDef = STORY_PROTAGONISTS[protagonistId];

    this.dayTimeMin = chapter.timeOfDayMin;
    this.player.name = pDef.name;
    this.player.pc = pDef.shirt;
    this.player.pp = pDef.pants;
    this.player.ph = pDef.hat;
    this.player.skin = pDef.skin;
    this.player.role = 'civil';
    this.player.onDuty = false;
    this.player.wanted = 0;
    this.player.hp = 100;
    this.player.vest = 40;
    this.player.x = chapter.startTile.tx * T + 8;
    this.player.y = chapter.startTile.ty * T + 8;
    this.player.ownedWeapons = new Set([0, 1, 2, chapter.weaponId]);
    this.player.weaponId = chapter.weaponId;
    this.inv.a9 = Math.max(this.inv.a9, 90);
    this.inv.a76 = Math.max(this.inv.a76, 90);
    this.inv.a357 = Math.max(this.inv.a357, 36);
    this.inv.band = Math.max(this.inv.band, 3);

    if (chapter.startVehicle) {
      const car = this.spawnVehicle(
        chapter.startVehicle,
        this.player.x + 18,
        this.player.y + 8,
        0,
        true,
        `${pDef.alias} · Vehículo`
      );
      this.player.veh = car;
    }

    const tx = chapter.objective.targetTx * T + 8;
    const ty = chapter.objective.targetTy * T + 8;
    if (chapter.objective.kind === 'clear') {
      const count = chapter.objective.enemyCount ?? 2;
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const ex = tx + Math.cos(ang) * 26;
        const ey = ty + Math.sin(ang) * 26;
        this.spawnEnemy('bandit', ex, ey, chapter.objective.enemyLabel || 'Vigía');
        const last = this.enemies[this.enemies.length - 1];
        if (last) {
          last.hp = 55;
          last.mx = 55;
        }
      }
    }

    this.activeJob = {
      id: chapter.id,
      title: `Cap. ${chapter.number}: ${chapter.objective.title}`,
      desc: chapter.objective.desc,
      tx,
      ty,
      reward: 0,
      kind: chapter.objective.kind === 'clear' ? 'clear' : 'go',
    };
    this.mode = 'playing';
    this.closePanel();
    this.camX = this.player.x - this.viewW / 2;
    this.camY = this.player.y - this.viewH / 2;
    this.toast(`Modo Historia · ${pDef.name}`, 'good');
    this.pushHud();
  }

  public switchStoryProtagonist(id: StoryProtagonistId) {
    if (!this.storySession) return;
    this.storySession.protagonistId = id;
    const pDef = STORY_PROTAGONISTS[id];
    this.player.name = pDef.name;
    this.player.pc = pDef.shirt;
    this.player.pp = pDef.pants;
    this.player.ph = pDef.hat;
    this.player.skin = pDef.skin;
    this.player.ownedWeapons.add(pDef.defaultWeaponId);
    this.player.weaponId = pDef.defaultWeaponId;
    this.audio.playUi();
    this.toast(`Protagonista activo: ${pDef.name}`, 'info');
    this.pushHud();
  }

  public startFreeRoamMission(def: FreeRoamMissionDef) {
    if (this.mode !== 'playing') {
      if (this.hasSave()) this.continueGame();
      else this.startNewGame();
    }
    this.closePanel();
    this.player.inHome = false;
    this.player.insideBuildingId = -1;
    if (def.teleportStart) {
      this.player.veh = null;
      this.player.x = def.startTile.tx * T + 8;
      this.player.y = def.startTile.ty * T + 8;
      this.camX = this.player.x - this.viewW / 2;
      this.camY = this.player.y - this.viewH / 2;
    }
    if (def.spawnVehicle) {
      const car = this.spawnVehicle(
        def.spawnVehicle,
        this.player.x + 18,
        this.player.y + 8,
        0,
        true,
        `${def.title.split(' ')[0]} · Vehículo`
      );
      this.player.veh = car;
    }
    const first = def.checkpoints[0];
    const tx = first.tx * T + 8;
    const ty = first.ty * T + 8;
    if (def.type === 'combat') {
      const count = def.enemyCount ?? 3;
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        this.spawnEnemy(
          'bandit',
          tx + Math.cos(ang) * 28,
          ty + Math.sin(ang) * 28,
          def.enemyLabel || 'Sospechoso armado'
        );
      }
    }
    this.activeJob = {
      id: `fr_${def.id}_${Date.now()}`,
      title: def.title,
      desc: def.checkpoints.length > 1 ? `Siguiente: ${first.label}` : def.desc,
      tx,
      ty,
      reward: def.reward,
      kind: def.type === 'combat' ? 'clear' : def.type === 'delivery' ? 'deliver' : 'go',
      timer: def.timerSec,
      missionType: def.type,
      checkpoints: def.checkpoints,
      stepIndex: 0,
      checkpointBonus: def.checkpointBonus,
      elapsed: 0,
    };
    this.audio.playAlert();
    this.toast(`¡En marcha! ${def.title}`, 'warn');
    this.pushHud();
  }

  public cancelActiveJob() {
    if (!this.activeJob) return;
    this.activeJob = null;
    this.toast('Actividad cancelada', 'info');
    this.pushHud();
  }

  public grantFreeRoamReward(amount: number, reason: string) {
    if (amount >= 0) {
      this.inv.money += amount;
      this.audio.playCoin();
      this.addFloating(this.player.x, this.player.y - 14, `+$${amount}`, '#38d36e');
      this.toast(`${reason} (+$${amount})`, 'good');
    } else {
      const spend = Math.min(this.inv.money, Math.abs(amount));
      this.inv.money -= spend;
      this.toast(`${reason} (-$${spend})`, 'warn');
    }
    this.saveGame(true);
    this.pushHud();
  }

  public teleportToTile(tx: number, ty: number, label: string) {
    if (this.mode !== 'playing') return;
    this.player.inHome = false;
    this.player.insideBuildingId = -1;
    const x = tx * T + 8;
    const y = ty * T + 8;
    if (this.player.veh) {
      this.player.veh.x = x;
      this.player.veh.y = y;
      this.player.veh.v = 0;
    }
    this.player.x = x;
    this.player.y = y;
    this.camX = this.player.x - this.viewW / 2;
    this.camY = this.player.y - this.viewH / 2;
    this.audio.playUi();
    this.toast(`Viajaste a ${label}`, 'info');
    this.pushHud();
  }

  public exitStoryToFreePlay(targetMode: 'title' | 'playing' = 'playing') {
    this.storySession = null;
    if (targetMode === 'title') {
      this.resetWorldState(true);
      this.mode = 'title';
      this.closePanel();
      this.pushHud();
      return;
    }
    this.continueGame();
  }

  public isStoryActive(): boolean {
    return Boolean(this.storySession);
  }

  public respawnAtHospital() {
    if (this.storySession) {
      this.startStoryChapter(
        this.storySession.chapter,
        this.storySession.protagonistId,
        this.storySession.onComplete
      );
      return;
    }
    const hosp = this.world.shops.find((s) => s.k === 'hosp');
    const fee = Math.min(this.inv.money, 150);
    this.inv.money -= fee;
    this.player.dead = false;
    this.player.hp = this.player.maxHp;
    this.player.vest = Math.max(this.player.vest, 15);
    this.player.bleeding = false;
    this.player.armHp = 100;
    this.player.legHp = 100;
    this.player.stamina = 100;
    this.player.wanted = 0;
    this.player.veh = null;
    this.player.x = hosp ? hosp.x * T + 8 : this.world.homeSpawn.x;
    this.player.y = hosp ? (hosp.y + 1.8) * T : this.world.homeSpawn.y;
    this.mode = 'playing';
    this.toast(`Alta en Hospital General${fee ? ` (-$${fee})` : ''}`, 'info');
    this.saveGame();
    this.pushHud();
  }

  public setTouchInput(
    move: { x: number; y: number },
    fire: boolean,
    brake = false,
    aim?: { x: number; y: number },
    sprint = false
  ) {
    this.touchMove = move;
    this.touchFire = fire;
    this.touchBrake = brake;
    if (aim) this.touchAim = aim;
    this.touchSprint = sprint;
    if (Math.hypot(move.x, move.y) > 0.08 || fire || brake || sprint) {
      this.mouseAimActive = false;
      this.mouseDown = false;
    }
  }

  public setPedalInput(gas: boolean, brake: boolean) {
    this.pedalGas = gas;
    this.pedalBrake = brake;
    if (gas || brake) {
      this.mouseAimActive = false;
      this.mouseDown = false;
    }
  }

  public triggerAction(action: string) {
    this.audio.unlock();
    if (action === 'use') this.interact();
    else if (action === 'car') this.toggleVehicle();
    else if (action === 'reload') this.startReload();
    else if (action === 'heal') this.quickHeal();
    else if (action === 'crouch') {
      if (!this.player.veh) {
        this.player.crouching = !this.player.crouching;
        this.toast(this.player.crouching ? 'Agachado' : 'De pie', 'info');
      }
    } else if (action === 'weaponPrev') this.cycleWeapon(-1);
    else if (action === 'weaponNext') this.cycleWeapon(1);
    else if (action === 'horn') this.honk();
    else if (action === 'lights') this.toggleLights();
    else if (action === 'siren') this.toggleSiren();
    else if (action === 'trans') this.toggleTransmission();
    else if (action === 'gearUp') this.shiftGear(1);
    else if (action === 'gearDown') this.shiftGear(-1);
    else if (action.startsWith('setGear:')) this.setVehicleGear(Number(action.slice(8)));
    else if (action === 'radio') this.cycleRadio();
    else if (action === 'nextSong') this.nextRadioSong();
    else if (action === 'radioMenu') this.openRadioPanel();
    else if (action === 'phone') this.openPhonePanel();
    else if (action === 'inv') this.openInventoryPanel();
    else if (action === 'settings') this.openSettingsPanel();
    else if (action === 'map') this.onOpenFullMap();
    else if (action === 'lock') this.cycleLockTarget();
    else if (action === 'aim') this.toggleAim();
    else if (action === 'sniper') this.toggleSniperMode();
    else if (action === 'walkie') this.openWalkiePanel();
    else if (action === 'backup') this.requestBackup();
    else if (action === 'arrest') this.tryQuickArrest();
    else if (action === 'mafia') this.openMafiaPanel();
  }

  public getAudio(): GameAudio {
    return this.audio;
  }

  public setPanelOpen(open: boolean) {
    this.panelOpen = open;
    if (open) {
      this.mouseDown = false;
      this.rightMouseDown = false;
      this.keys.clear();
    }
  }

  public closePanel() {
    this.panelOpen = false;
    this.onPanel(null);
  }

  public setPausedFor3D(paused: boolean) {
    this.pausedFor3D = paused;
    if (paused) {
      this.keys.clear();
      this.mouseDown = false;
      this.rightMouseDown = false;
      this.touchMove = { x: 0, y: 0 };
      this.touchAim = { x: 0, y: 0 };
      this.touchFire = false;
      this.touchBrake = false;
      this.touchSprint = false;
      this.pedalGas = false;
      this.pedalBrake = false;
      this.audio.updateEngine(false, 0, 0);
    } else {
      this.lastTs = performance.now();
      this.pushHud();
    }
  }

  public syncFrom3D(
    wx: number,
    wy: number,
    ang: number,
    dayTimeMin?: number,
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
    }
  ) {
    if (Number.isFinite(wx)) this.player.x = clamp(wx, (-DX + 3) * T, (TW - DX - 3) * T);
    if (Number.isFinite(wy)) this.player.y = clamp(wy, (-DY + 3) * T, (TH - DY - 3) * T);
    if (Number.isFinite(ang)) this.player.ang = ang;
    this.player.veh = null;
    this.player.swimming = this.world.tt(Math.floor(this.player.x / T), Math.floor(this.player.y / T)) === 6;
    if (typeof dayTimeMin === 'number' && Number.isFinite(dayTimeMin)) {
      this.dayTimeMin = ((dayTimeMin % 1440) + 1440) % 1440;
    }
    if (stats) {
      if (stats.weather && (stats.weather === 'despejado' || stats.weather === 'lluvia' || stats.weather === 'sierra')) {
        if (this.cfg.weather !== stats.weather) {
          this.updateConfig({ weather: stats.weather });
        }
      }
      if (stats.role === 'civil' || stats.role === 'pol' || stats.role === 'mil') {
        this.player.role = stats.role;
      }
      if (typeof stats.onDuty === 'boolean') {
        this.player.onDuty = stats.onDuty;
        if (this.player.onDuty && this.player.role === 'pol') {
          this.player.pc = '#1f4e8c';
          this.player.pp = '#0f172a';
          this.player.ph = '#172554';
        } else if (this.player.onDuty && this.player.role === 'mil') {
          this.player.pc = '#4a5a3a';
          this.player.pp = '#2f3d23';
          this.player.ph = '#364528';
        }
      }
      if (Array.isArray(stats.ownedWeapons)) {
        for (const wid of stats.ownedWeapons) {
          if (typeof wid === 'number' && WEAPONS[wid]) {
            this.player.ownedWeapons.add(wid);
          }
        }
      }
      if (typeof stats.hp === 'number' && Number.isFinite(stats.hp)) {
        this.player.hp = clamp(stats.hp, 10, this.player.maxHp);
      }
      if (typeof stats.vest === 'number' && Number.isFinite(stats.vest)) {
        this.player.vest = clamp(stats.vest, 0, this.player.maxVest);
      }
      if (typeof stats.money === 'number' && Number.isFinite(stats.money)) {
        this.inv.money = Math.max(0, Math.round(stats.money));
      }
      if (typeof stats.wanted === 'number' && Number.isFinite(stats.wanted)) {
        this.player.wanted = clamp(Math.round(stats.wanted), 0, 5);
      }
      if (typeof stats.arrests === 'number' && stats.arrests > 0) {
        this.player.xp += Math.round(stats.arrests * 25);
      }
      if (typeof stats.weaponId === 'number' && this.player.ownedWeapons.has(stats.weaponId)) {
        this.player.weaponId = stats.weaponId;
      }
      if (stats.mags) {
        for (const [k, v] of Object.entries(stats.mags)) {
          const id = Number(k);
          if (Number.isFinite(id) && typeof v === 'number' && Number.isFinite(v)) {
            this.player.mags[id] = Math.max(0, Math.round(v));
          }
        }
      }
      if (typeof stats.grenades === 'number' && Number.isFinite(stats.grenades)) {
        this.inv.g = Math.max(0, Math.round(stats.grenades));
      }
    }
    this.camX = this.player.x - this.viewW / 2;
    this.camY = this.player.y - this.viewH / 2;
    this.pushHud();
  }

  public getEngine3DSnapshot() {
    const w = WEAPONS[this.player.weaponId] || WEAPONS[2];
    const maxMag = w.mag || 15;
    return {
      playerX: this.player.x,
      playerY: this.player.y,
      playerAng: this.player.ang,
      pc: this.player.pc,
      pp: this.player.pp,
      ph: this.player.ph,
      skin: this.player.skin,
      dayTimeMin: this.dayTimeMin,
      weather: this.cfg.weather,
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      vest: Math.round(this.player.vest),
      money: Math.round(this.inv.money),
      wanted: this.player.wanted,
      arrests: this.cases.length,
      onDuty: this.player.onDuty,
      role: this.player.role,
      weaponId: this.player.weaponId,
      ownedWeapons: Array.from(this.player.ownedWeapons),
      mags: { ...this.player.mags },
      grenades: this.inv.g,
      ammo: this.player.mags[this.player.weaponId] ?? maxMag,
      maxAmmo: maxMag,
      vehicles: this.vehicles.slice(0, 42).map((v) => ({
        id: v.id,
        kind: v.kind,
        x: v.x,
        y: v.y,
        a: v.a,
        c: v.c,
        len: v.len,
        wid: v.wid,
        label: v.label || 'Vehículo',
        isTraffic: Boolean(v.isTraffic),
      })),
      npcs: this.npcs.slice(0, 36).map((n) => ({
        id: n.id,
        name: n.nm || 'Ciudadano',
        x: n.x,
        y: n.y,
        col: n.col,
        pants: n.pants,
        skin: n.skin,
        hat: n.hat,
        ang: n.ang,
      })),
      enemies: this.enemies
        .filter((e) => !e.dead && !e.detained)
        .slice(0, 18)
        .map((e) => ({
          id: e.id,
          name: e.name || 'Sospechoso',
          faction: e.faction,
          x: e.x,
          y: e.y,
          shirt: e.shirt,
          pants: e.pants,
          hat: e.hat,
          hp: e.hp,
          maxHp: e.mx,
          cuffed: Boolean(e.cuffed),
          ally: Boolean(e.radioFollow),
        })),
    };
  }

  public setWaypoint(wx: number, wy: number, label?: string) {
    this.waypoint = { x: wx, y: wy };
    this.audio.playUi();
    this.toast(label ? `GPS fijado: ${label}` : 'GPS fijado en el mapa', 'info');
    this.pushHud();
  }

  public clearWaypoint() {
    this.waypoint = null;
    this.pushHud();
  }

  public getDeathCause() {
    return this.deathCause;
  }

  public getRenderState(): RenderState {
    return {
      world: this.world,
      time: this.time,
      dayTimeMin: this.dayTimeMin,
      weather: this.cfg.weather,
      camX: this.camX,
      camY: this.camY,
      viewW: this.viewW,
      viewH: this.viewH,
      shakeX: (Math.random() - 0.5) * this.shakeMag * 2,
      shakeY: (Math.random() - 0.5) * this.shakeMag * 2,
      player: {
        x: this.player.x,
        y: this.player.y,
        ang: this.player.ang,
        walk: this.player.walk,
        moving: this.player.moving,
        crouching: this.player.crouching,
        aiming: this.isAiming(),
        inCover: this.player.inCover,
        swimming: this.player.swimming,
        sniperMode: this.player.sniperMode,
        inHome: this.player.inHome,
        insideBuildingId: this.player.insideBuildingId,
        pc: this.player.pc,
        pp: this.player.pp,
        ph: this.player.ph,
        skin: this.player.skin,
        weaponId: this.player.weaponId,
        veh: this.player.veh,
        flash: this.player.flash,
        muzzle: this.player.muzzle,
        dead: this.player.dead,
        onDuty: this.player.onDuty,
        role: this.player.role,
        mouseWorldX: this.mouseWorldX,
        mouseWorldY: this.mouseWorldY,
      },
      vehicles: this.vehicles,
      enemies: this.enemies,
      npcs: this.npcs,
      fauna: this.fauna,
      bullets: this.bullets,
      grenades: this.grenades,
      particles: this.particles,
      skidMarks: this.skidMarks,
      corpses: this.corpses,
      worldItems: this.worldItems,
      floatingTexts: this.floatingTexts,
      homeObjects: this.homeObjects,
      currentInterior:
        this.player.insideBuildingId >= 0
          ? this.interiors.get(this.player.insideBuildingId) ?? null
          : null,
      collectedLootIds: this.collectedLootIds,
      properties: this.properties,
      crop: this.crop,
      activeJob: this.activeJob,
      waypoint: this.waypoint,
      lockTarget: this.lockTarget && !this.lockTarget.dead ? { x: this.lockTarget.x, y: this.lockTarget.y, name: this.lockTarget.name } : null,
      arrestProgress: this.arrestProgress > 0 ? Math.min(1, this.arrestProgress / 1.6) : 0,
      promptWorld: this.mode === 'playing' && this.nearbyAction ? { x: this.nearbyAction.x, y: this.nearbyAction.y, text: this.nearbyAction.text } : null,
      discoActive: this.discoTimer > 0 || (this.dayTimeMin / 60 >= 19 || this.dayTimeMin / 60 <= 3),
    };
  }

  public drawMinimap(ctx: CanvasRenderingContext2D, w: number, h: number, fullMap: boolean) {
    this.renderer.drawMinimap(ctx, w, h, this.getRenderState(), fullMap);
  }

  private resetWorldState(resetCharacters: boolean) {
    this.inv = DEFAULT_INV();
    this.mafia = DEFAULT_MAFIA_STATE();
    this.arrestProgress = 0;
    this.stash = { a9: 30, band: 2, money: 200 };
    this.vehicles = [];
    this.enemies = [];
    this.npcs = [];
    this.fauna = [];
    this.bullets = [];
    this.grenades = [];
    this.particles = [];
    this.skidMarks = [];
    this.corpses = [];
    this.emsUnits = [];
    this.worldItems = [];
    this.floatingTexts = [];
    this.cases = [];
    this.activeJob = null;
    this.waypoint = null;
    this.lockTarget = null;
    this.crop = { stage: 0, timer: 0 };
    this.day = 1;
    this.dayTimeMin = 9 * 60 + 30;
    this.unreadSocial = 0;

    const home = this.world.shops.find((s) => s.k === 'home')!;
    const hb = this.world.buildings[this.world.homeBuildingId];
    this.homeObjects = [
      { x: (hb.x + 1.5) * T, y: (hb.y + 1.5) * T, k: 'bed', l: 'Cama', c: '#4f7cac' },
      { x: (hb.x + 3.5) * T, y: (hb.y + 1.5) * T, k: 'wd', l: 'Ropero', c: '#8a5a2e' },
      { x: (hb.x + 1.5) * T, y: (hb.y + 3.1) * T, k: 'st', l: 'Baúl', c: '#6e5233' },
    ];

    this.interiors.clear();
    this.collectedLootIds.clear();
    for (const b of this.world.buildings) {
      if (b.id === this.world.homeBuildingId) continue;
      const shop = this.world.shops.find((s) => s.id === b.id);
      const intr = buildBuildingInterior(b, shop);
      if (intr) this.interiors.set(b.id, intr);
    }

    this.properties = PROPERTY_LOTS_DEF.map((def) => ({
      ...def,
      owned: false,
      built: false,
      progress: { wood: 0, cement: 0, steel: 0, glass: 0 },
      furniture: 0,
    }));

    this.posts = [
      {
        id: 'p1',
        author: 'Noticias Madera',
        text: 'Clima agradable en Ciudad Madera. La Plaza Emiliano Zapata y la Piña Monumental lucen con buena afluencia.',
        time: '09:00',
        likes: 14,
        isNews: true,
      },
      {
        id: 'p2',
        author: 'Mercado Madera',
        text: 'Nuevas tiendas abiertas en el valle y buena afluencia de visitantes en el centro.',
        time: '08:20',
        likes: 8,
      },
      {
        id: 'p3',
        author: 'Comandancia Municipal',
        text: 'Línea abierta para aspirantes a policía municipal y guardia en la Carretera 16.',
        time: '07:45',
        likes: 21,
        isNews: true,
      },
    ];

    this.player.x = home.x * T + 8;
    this.player.y = (home.y + 1.8) * T;
    this.player.ang = Math.PI / 2;
    this.player.hp = 100;
    this.player.vest = 25;
    this.player.stamina = 100;
    this.player.bleeding = false;
    this.player.armHp = 100;
    this.player.legHp = 100;
    this.player.crouching = false;
    this.player.inCover = false;
    this.player.sniperMode = false;
    this.player.weaponId = 2;
    this.player.veh = null;
    this.player.dead = false;
    this.player.wanted = 0;
    this.player.role = 'civil';
    this.player.onDuty = false;
    this.player.ownedWeapons = new Set([0, 1, 2]);
    this.player.ownedOutfits = new Set([0]);
    this.player.mods = {};
    this.player.mags = {};
    for (const w of WEAPONS) {
      if (w.mag) this.player.mags[w.id] = w.mag;
    }
    this.applyOutfit(0);

    if (resetCharacters || this.characters.length === 0) {
      this.characters = [
        {
          id: 'char_1',
          name: 'Carlos Madera',
          role: 'civil',
          rank: 0,
          xp: 0,
          money: 450,
          x: this.player.x,
          y: this.player.y,
          pc: this.player.pc,
          pp: this.player.pp,
          ph: this.player.ph,
          skin: this.player.skin,
          hp: 100,
          vest: 25,
        },
      ];
    }

    this.spawnInitialWorldEntities();
  }

  private spawnInitialWorldEntities() {
    // Player starter pickup in home garage
    const home = this.world.shops.find((s) => s.k === 'home')!;
    this.spawnVehicle('pickup', (home.x - 2) * T + 8, (home.y + 3.2) * T, 0, true, 'Mi Pickup');

    // Dealership showcase cars
    const agency = this.world.shops.find((s) => s.k === 'car');
    if (agency) {
      this.spawnVehicle('sport', (agency.x - 1) * T, (agency.y + 1.5) * T, 0, false);
      this.spawnVehicle('suv', (agency.x + 1.6) * T, (agency.y + 1.5) * T, 0, false);
      this.spawnVehicle('moto', (agency.x - 1) * T, (agency.y + 3.5) * T, 0, false);
    }

    // Police & Military vehicles parked inside delimited bays
    this.spawnVehicle('pol', 75.5 * T, 143.5 * T, -Math.PI / 2, false, 'Patrulla 01');
    this.spawnVehicle('pol', 78.6 * T, 143.5 * T, -Math.PI / 2, false, 'Patrulla 02');
    this.spawnVehicle('mil', 99 * T, 143 * T, 0, false, 'Humvee 01');
    this.spawnVehicle('mil', 105 * T, 143 * T, 0, false, 'Humvee 02');
    this.spawnVehicle('amb', 109 * T, 60 * T, 0, false, 'Ambulancia');

    // Parked regional vehicles (Aeródromo, Presón de Golondrinas, Presa Peñitas, Nahuerachi)
    this.spawnVehicle('suv', 171 * T, 136 * T, 0, false);
    this.spawnVehicle('sport', 166 * T, 144 * T, 0, false);
    this.spawnVehicle('pickup', 202 * T, -30 * T, 0, false);
    this.spawnVehicle('pickup', 42 * T, 122 * T, Math.PI / 2, false);
    this.spawnVehicle('truck', 214 * T, 58 * T, 0, false);
    this.spawnVehicle('pickup', -36 * T, -8 * T, 0, false);

    // City traffic vehicles aligned to right-hand lanes (scaled for NCX=11 city)
    const kinds: VehicleKind[] = ['civil', 'pickup', 'suv', 'taxi', 'truck', 'moto', 'sport'];
    for (let i = 0; i < 26; i++) {
      const horiz = i % 2 === 0;
      const roadIdx = 1 + (i % (horiz ? NCY - 1 : NCX - 1));
      const dir = (i % 4 < 2) ? 1 : -1;
      const laneOff = horiz ? (dir > 0 ? 2.85 : 1.15) : (dir > 0 ? 1.15 : 2.85);
      const seg = 1 + (i % (horiz ? NCX - 1 : NCY - 1));
      const x = horiz ? (CX0 + seg * PT + rand(5, 9)) * T : (CX0 + roadIdx * PT + laneOff) * T;
      const y = horiz ? (CY0 + roadIdx * PT + laneOff) * T : (CY0 + seg * PT + rand(5, 9)) * T;
      const ang = horiz ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      const v = this.spawnVehicle(pick(kinds), x, y, ang, false);
      v.isTraffic = true;
      v.aiSpeed = rand(42, 62);
      v.aiDir = dir;
      v.aiStuck = 0;
      v.aiGoal = { x: -999, y: -999 };
      v.lights = this.dayTimeMin / 60 >= 18 || this.dayTimeMin / 60 <= 6 ? 1 : 0;
    }

    // Citizens (NPCs)
    for (let i = 0; i < 42; i++) {
      const bx = CX0 + ((Math.random() * NCX) | 0) * PT + 2;
      const by = CY0 + ((Math.random() * NCY) | 0) * PT + 2;
      const x = (bx + rand(1, 3)) * T;
      const y = (by + rand(1, 3)) * T;
      const shirtCol = pick(['#3b82f6', '#e11d48', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#f1f5f9', '#475569']);
      const job = pick(NPC_JOBS);
      this.npcs.push({
        id: this.nextId++,
        nm: `${pick(NPC_FIRST_NAMES)} ${pick(NPC_LAST_NAMES)}`,
        job,
        x,
        y,
        homeX: x,
        homeY: y,
        workX: (CX0 + rand(5, PT * NCX - 5)) * T,
        workY: (CY0 + rand(5, PT * NCY - 5)) * T,
        goalX: x + rand(-80, 80),
        goalY: y + rand(-80, 80),
        path: [],
        col: shirtCol,
        pants: pick(['#1e293b', '#334155', '#4b382a', '#2c4a7a']),
        hat: Math.random() < 0.3 ? pick(['#8a5a2a', '#1f2937', '#cbd5e1', '#b91c1c']) : undefined,
        skin: pick(['#e0b896', '#d1a17a', '#c48f65', '#ebcba9']),
        ang: rand(0, Math.PI * 2),
        walk: 0,
        dead: 0,
        mood: 'normal',
        sayTimer: rand(2, 12),
        rel: 0,
        ev: [],
        speed: rand(20, 30),
        stuckT: 0,
        pauseT: rand(0, 3),
      });
    }

    // Sierra & Canyon bandits
    for (let i = 0; i < 10; i++) {
      this.spawnEnemy('bandit', rand(20, 56) * T, rand(28, 92) * T, 'Bandido de la Sierra');
    }
    for (let i = 0; i < 4; i++) {
      this.spawnEnemy('bandit', rand(-56, -24) * T, rand(-28, 48) * T, 'Fugitivo de Huápoca');
    }
    // City street criminals near Yonke & outskirts
    for (let i = 0; i < 4; i++) {
      this.spawnEnemy('sierra', rand(47, 58) * T, rand(78, 92) * T, 'Asaltante');
    }

    // Police officers near Comandancia
    for (let i = 0; i < 4; i++) {
      this.spawnEnemy('pol', (73 + i * 2) * T, 130 * T, `Oficial ${pick(NPC_LAST_NAMES)}`);
    }
    // Military personnel at Cuartel Militar
    for (let i = 0; i < 5; i++) {
      this.spawnEnemy('mil', (98 + i * 4) * T, 132 * T, `Soldado ${pick(NPC_LAST_NAMES)}`);
    }

    // Street dealers (vendedores de contrabando) for both civil trading and police/mil arrests
    for (let i = 0; i < DEALER_SPAWN_POINTS.length; i++) {
      const pt = DEALER_SPAWN_POINTS[i];
      this.spawnDealer((pt.tx + rand(-2, 2)) * T, (pt.ty + rand(-2, 2)) * T, DEALER_NAMES[i % DEALER_NAMES.length]);
    }

    // Fauna: deer in Sierra & Tres Ojitos, cows/bulls in Ranch corral, dogs/cats in town, birds flying
    for (let i = 0; i < 14; i++) {
      const fx = i < 9 ? rand(12, 54) * T : rand(30, 72) * T;
      const fy = i < 9 ? rand(24, 108) * T : rand(-56, -26) * T;
      this.fauna.push({
        id: this.nextId++,
        kind: 'deer',
        x: fx,
        y: fy,
        vx: 0,
        vy: 0,
        ang: rand(0, Math.PI * 2),
        hp: 30,
        timer: rand(1, 5),
        homeX: fx,
        homeY: fy,
      });
    }
    for (let i = 0; i < 7; i++) {
      const cx = (RANCH_CORRAL.x + rand(2, RANCH_CORRAL.w - 2)) * T;
      const cy = (RANCH_CORRAL.y + rand(2, RANCH_CORRAL.h - 2)) * T;
      this.fauna.push({
        id: this.nextId++,
        kind: i === 0 ? 'bull' : 'cow',
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        ang: rand(0, Math.PI * 2),
        hp: 60,
        timer: rand(1, 4),
        homeX: cx,
        homeY: cy,
      });
    }
    for (let i = 0; i < 5; i++) {
      const fx = (CX0 + rand(8, PT * NCX - 8)) * T;
      const fy = (CY0 + rand(8, PT * NCY - 8)) * T;
      this.fauna.push({
        id: this.nextId++,
        kind: i % 2 === 0 ? 'dog' : 'cat',
        x: fx,
        y: fy,
        vx: 0,
        vy: 0,
        ang: rand(0, Math.PI * 2),
        hp: 20,
        timer: rand(1, 4),
        homeX: fx,
        homeY: fy,
      });
    }
    for (let i = 0; i < 18; i++) {
      const fx = rand(-40, 225) * T;
      const fy = rand(-55, 185) * T;
      this.fauna.push({
        id: this.nextId++,
        kind: 'bird',
        x: fx,
        y: fy,
        vx: rand(18, 34),
        vy: rand(-10, 10),
        ang: 0,
        hp: 5,
        timer: rand(2, 6),
        homeX: fx,
        homeY: fy,
      });
    }
    // Ducks & fish on dams, lakes, and rivers
    const waterAnchors = [
      { x: 25, y: 136 }, // Presa Peñitas
      { x: 204, y: -42 }, // Presón de Golondrinas
      { x: 215, y: 27 }, // Laguna El 3
      { x: -45, y: 20 }, // Río Huápoca
      { x: 237, y: 110 }, // Río Sirupa
    ];
    for (let i = 0; i < 14; i++) {
      const anchor = waterAnchors[i % waterAnchors.length];
      let fx = (anchor.x + rand(-5, 5)) * T;
      let fy = (anchor.y + rand(-6, 6)) * T;
      if (this.world.tt(Math.floor(fx / T), Math.floor(fy / T)) !== 6) {
        fx = anchor.x * T;
        fy = anchor.y * T;
      }
      this.fauna.push({
        id: this.nextId++,
        kind: 'duck',
        x: fx,
        y: fy,
        vx: rand(-8, 8),
        vy: rand(-8, 8),
        ang: rand(0, Math.PI * 2),
        hp: 10,
        timer: rand(1, 4),
        homeX: fx,
        homeY: fy,
      });
    }
    for (let i = 0; i < 16; i++) {
      const anchor = waterAnchors[i % waterAnchors.length];
      const fx = (anchor.x + rand(-4, 4)) * T;
      const fy = (anchor.y + rand(-5, 5)) * T;
      this.fauna.push({
        id: this.nextId++,
        kind: 'fish',
        x: fx,
        y: fy,
        vx: rand(-12, 12),
        vy: rand(-12, 12),
        ang: rand(0, Math.PI * 2),
        hp: 5,
        timer: rand(1, 3),
        homeX: fx,
        homeY: fy,
      });
    }
    // Rabbits in valleys & meadows
    for (let i = 0; i < 12; i++) {
      const fx = rand(-25, 215) * T;
      const fy = rand(-45, 175) * T;
      if (this.isSolidTile(fx, fy, false)) continue;
      this.fauna.push({
        id: this.nextId++,
        kind: 'rabbit',
        x: fx,
        y: fy,
        vx: 0,
        vy: 0,
        ang: rand(0, Math.PI * 2),
        hp: 8,
        timer: rand(1, 3),
        homeX: fx,
        homeY: fy,
      });
    }
    // Coyotes in Sierra hills and eastern valleys
    for (let i = 0; i < 7; i++) {
      const fx = (i < 4 ? rand(-30, 32) : rand(190, 224)) * T;
      const fy = rand(-20, 145) * T;
      if (this.isSolidTile(fx, fy, false)) continue;
      this.fauna.push({
        id: this.nextId++,
        kind: 'coyote',
        x: fx,
        y: fy,
        vx: 0,
        vy: 0,
        ang: rand(0, Math.PI * 2),
        hp: 35,
        timer: rand(1, 4),
        homeX: fx,
        homeY: fy,
      });
    }

    // Scattered pickups in Sierra
    this.worldItems.push(
      { x: 35 * T, y: 42 * T, k: 'money', q: 120 },
      { x: 22 * T, y: 83 * T, k: 'band', q: 2 },
      { x: 53 * T, y: 85 * T, k: 'a9', q: 24 }
    );
  }

  private spawnVehicle(
    kind: VehicleKind,
    x: number,
    y: number,
    a: number,
    owned = false,
    label?: string
  ): Vehicle {
    const def = CAR_TYPES[kind] || CAR_TYPES.civil;
    const v: Vehicle = {
      id: this.nextId++,
      x,
      y,
      a,
      v: 0,
      len: def.len,
      wid: kind === 'moto' ? 7 : kind === 'truck' ? 15 : 13,
      c: def.c,
      kind,
      mul: def.mul,
      hp: def.hp,
      mx: def.hp,
      fuel: 100,
      maxFuel: 100,
      odo: 0,
      lights: 0,
      siren: 0,
      horn: 0,
      trans: 'auto',
      gear: 1,
      rpm: 900,
      nitro: 100,
      owned,
      label: label || def.label,
    };
    this.vehicles.push(v);
    return v;
  }

  private spawnDealer(x: number, y: number, name?: string): Enemy {
    const e = this.spawnEnemy('dealer', x, y, name || pick(DEALER_NAMES));
    e.isDealer = true;
    e.hp = 60;
    e.mx = 60;
    e.col = '#7e22ce';
    e.shirt = pick(['#581c87', '#6b21a8', '#3b0764', '#4c1d95']);
    e.pants = '#0f172a';
    e.hat = '#f59e0b';
    e.w = 2;
    e.dealerStash = {
      alcohol: 1 + ((Math.random() * 4) | 0),
      hierba: 1 + ((Math.random() * 3) | 0),
      polvo: Math.random() < 0.65 ? 1 + ((Math.random() * 2) | 0) : 0,
    };
    return e;
  }

  private spawnEnemy(faction: Enemy['faction'], x: number, y: number, name?: string): Enemy {
    const isPol = faction === 'pol';
    const isMil = faction === 'mil';
    const isDealer = faction === 'dealer';
    const e: Enemy = {
      id: this.nextId++,
      x,
      y,
      hp: isMil ? 95 : isPol ? 80 : isDealer ? 60 : 55,
      mx: isMil ? 95 : isPol ? 80 : isDealer ? 60 : 55,
      ang: rand(0, Math.PI * 2),
      faction,
      name: name || (isPol ? 'Oficial' : isMil ? 'Soldado' : isDealer ? pick(DEALER_NAMES) : 'Sospechoso'),
      col: isPol ? '#1f4e8c' : isMil ? '#4a5a3a' : isDealer ? '#6b21a8' : '#7f1d1d',
      shirt: isPol ? '#1f4e8c' : isMil ? '#4a5a3a' : isDealer ? '#581c87' : pick(['#7f1d1d', '#3f3f46', '#78350f']),
      pants: isPol ? '#0f172a' : isMil ? '#2f3d23' : '#18181b',
      hat: isPol ? '#172554' : isMil ? '#364528' : isDealer ? '#f59e0b' : '#27272a',
      w: isMil ? 3 : isPol ? 2 : isDealer ? 2 : pick([2, 4, 8]),
      cd: rand(0.4, 1.2),
      dead: 0,
      alert: 0,
      homeX: x,
      homeY: y,
      patrolX: x + rand(-60, 60),
      patrolY: y + rand(-60, 60),
      patrolT: rand(1, 5),
      walk: 0,
      flash: 0,
    };
    this.enemies.push(e);
    return e;
  }

  private isSolidFurnitureAt(wx: number, wy: number): boolean {
    const idx = this.world.ti(Math.floor(wx / T), Math.floor(wy / T));
    if (idx < 0) return false;
    const bId = this.world.bid[idx];
    if (!bId) return false;
    const intr = this.interiors.get(bId);
    if (!intr) return false;
    for (const f of intr.furniture) {
      if (!f.solid) continue;
      const fx = intr.cx + f.ox;
      const fy = intr.cy + f.oy;
      if (Math.abs(wx - fx) < f.w * 0.5 && Math.abs(wy - fy) < f.h * 0.5) {
        return true;
      }
    }
    return false;
  }

  private isSolidTile(wx: number, wy: number, allowWater = false): boolean {
    const tx = Math.floor(wx / T);
    const ty = Math.floor(wy / T);
    const t = this.world.tt(tx, ty);
    if (!allowWater && t === 6) return true;
    if (SOL_TILES.has(t)) return true;
    if (t === 12 && this.isSolidFurnitureAt(wx, wy)) return true;
    return false;
  }

  private bulletBlocked(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / T);
    const ty = Math.floor(wy / T);
    return BLOCK_BULLET_TILES.has(this.world.tt(tx, ty));
  }

  private hasLos(x1: number, y1: number, x2: number, y2: number): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist / 10);
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      if (this.bulletBlocked(x1 + dx * f, y1 + dy * f)) return false;
    }
    return true;
  }

  private moveWithCollision(
    x: number,
    y: number,
    dx: number,
    dy: number,
    r: number,
    allowWater = false
  ): { x: number; y: number; hit: boolean } {
    let hit = false;
    let nx = x + dx;
    if (
      this.isSolidTile(nx - r, y - r, allowWater) ||
      this.isSolidTile(nx + r, y - r, allowWater) ||
      this.isSolidTile(nx - r, y + r, allowWater) ||
      this.isSolidTile(nx + r, y + r, allowWater)
    ) {
      nx = x;
      hit = true;
    }
    let ny = y + dy;
    if (
      this.isSolidTile(nx - r, ny - r, allowWater) ||
      this.isSolidTile(nx + r, ny - r, allowWater) ||
      this.isSolidTile(nx - r, ny + r, allowWater) ||
      this.isSolidTile(nx + r, ny + r, allowWater)
    ) {
      ny = y;
      hit = true;
    }
    return {
      x: clamp(nx, (-DX + 2) * T, (TW - DX - 2) * T),
      y: clamp(ny, (-DY + 2) * T, (TH - DY - 2) * T),
      hit,
    };
  }

  private loop(ts: number) {
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    if (this.pausedFor3D) {
      this.raf = requestAnimationFrame((nextTs) => this.loop(nextTs));
      return;
    }
    this.time += rawDt;

    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
    } else {
      const dt = rawDt;
      this.update(dt);
    }

    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w > 0 && h > 0 && Number.isFinite(this.viewW) && this.viewW > 0 && Number.isFinite(this.viewH) && this.viewH > 0) {
      this.renderer.render(this.ctx, w, h, this.getRenderState());
    }

    this.hudTimer -= rawDt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.08;
      this.pushHud();
    }

    this.raf = requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private update(dt: number) {
    this.shakeMag = Math.max(0, this.shakeMag - dt * 16);
    if (this.discoTimer > 0) this.discoTimer -= dt;

    // Day/night clock progression
    if (this.cfg.autoTime && this.mode === 'playing' && !this.panelOpen) {
      this.dayTimeMin += dt * 4.5; // ~1 game hour every 13 real seconds
      if (this.dayTimeMin >= 1440) {
        this.dayTimeMin -= 1440;
        this.day++;
        this.addNews(`Amanece el día ${this.day} en Ciudad Madera.`);
      }
    }

    // Crop growth
    if (this.crop.stage === 1 || this.crop.stage === 2) {
      this.crop.timer -= dt;
      if (this.crop.timer <= 0) {
        this.crop.stage++;
        this.crop.timer = this.crop.stage === 2 ? 25 : 0;
        if (this.crop.stage === 3) {
          this.toast('¡Tu cultivo está listo para cosechar en la Parcela!', 'good');
        }
      }
    }

    // Audio ambience
    this.audio.updateRain(this.mode === 'playing' && this.cfg.weather === 'lluvia');
    this.audio.updateRadio(dt);

    // Title screen live diorama orbit
    if (this.mode === 'title') {
      this.updateTraffic(dt);
      this.updateNpcs(dt);
      this.updateFauna(dt);
      const centerX = (CX0 + PT * 4.4) * T;
      const centerY = (CY0 + PT * 4.1) * T;
      this.camX = centerX + Math.sin(this.time * 0.14) * 90 - this.viewW / 2;
      this.camY = centerY + Math.cos(this.time * 0.11) * 55 - this.viewH / 2;
      return;
    }

    this.pollGamepad2D();
    if (this.mode === 'playing' && !this.panelOpen) {
      if (this.player.veh) {
        this.updatePlayerVehicle(dt);
      } else {
        this.updatePlayerOnFoot(dt);
      }
      this.updateNearbyAction();
      this.updateActiveJob(dt);
      this.updateWanted(dt);
    } else {
      this.audio.updateEngine(false, 0, 0);
      this.audio.updateSiren(false, dt);
    }

    this.updateTraffic(dt);
    this.updateNpcs(dt);
    this.updateEnemies(dt);
    this.updateFauna(dt);
    this.updateBullets(dt);
    this.updateGrenades(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updatePickups();
    this.updateEmsUnits(dt);

    // Update inside building state (for roof fade-out)
    const biIdx = this.world.ti(Math.floor(this.player.x / T), Math.floor(this.player.y / T));
    const bId = biIdx >= 0 ? this.world.bid[biIdx] : 0;
    const tHere = this.world.tt(Math.floor(this.player.x / T), Math.floor(this.player.y / T));
    this.player.insideBuildingId = tHere === 12 || tHere === 9 ? bId : -1;
    this.player.inHome = this.player.insideBuildingId === this.world.homeBuildingId;

    // Smooth camera tracking with slight aim/velocity look-ahead
    let targetX = this.player.x;
    let targetY = this.player.y;
    if (this.player.veh) {
      const look = Math.min(48, Math.abs(this.player.veh.v) * 0.25);
      targetX += Math.cos(this.player.veh.a) * look * Math.sign(this.player.veh.v || 1);
      targetY += Math.sin(this.player.veh.a) * look * Math.sign(this.player.veh.v || 1);
    } else if (this.player.sniperMode && this.player.weaponId === 10) {
      targetX += (this.mouseWorldX - this.player.x) * 0.35;
      targetY += (this.mouseWorldY - this.player.y) * 0.35;
    } else if (this.isAiming()) {
      targetX += Math.cos(this.player.ang) * 28;
      targetY += Math.sin(this.player.ang) * 28;
    } else {
      targetX += Math.cos(this.player.ang) * 14;
      targetY += Math.sin(this.player.ang) * 14;
    }
    const desiredCamX = clamp(targetX - this.viewW / 2, -DX * T, WW - DX * T - this.viewW);
    const desiredCamY = clamp(targetY - this.viewH / 2, -DY * T, WH - DY * T - this.viewH);
    const smooth = 1 - Math.exp(-8 * dt);
    this.camX += (desiredCamX - this.camX) * smooth;
    this.camY += (desiredCamY - this.camY) * smooth;

    // Update mouse world coords
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      this.mouseWorldX = this.camX + (this.mouseX / rect.width) * this.viewW;
      this.mouseWorldY = this.camY + (this.mouseY / rect.height) * this.viewH;
    }

    // Autosave every 30s
    this.saveTimer += dt;
    if (this.saveTimer > 30 && this.mode === 'playing') {
      this.saveTimer = 0;
      this.saveGame(true);
    }
  }

  private pollGamepad2D() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp || !gp.connected) {
      this.gpMove = { x: 0, y: 0 };
      this.gpAim = { x: 0, y: 0 };
      this.gpFire = false;
      this.gpBrake = false;
      this.gpSprint = false;
      return;
    }
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
    this.gpMove = { x: dz(gp.axes[0] || 0), y: dz(gp.axes[1] || 0) };
    this.gpAim = { x: dz(gp.axes[2] || 0), y: dz(gp.axes[3] || 0) };
    const b = (i: number) => Boolean(gp.buttons[i]?.pressed || (gp.buttons[i]?.value ?? 0) > 0.35);
    const edge = (i: number) => b(i) && !this.gpPrevBtns[i];
    if (this.mode === 'playing' && !this.panelOpen) {
      if (edge(3)) this.toggleVehicle(); // Y
      if (edge(2)) {
        // X: interact if near prompt, else reload (or lights in car)
        if (this.nearbyAction) this.interact();
        else if (this.player.veh) this.toggleLights();
        else this.startReload();
      }
      if (edge(0) && !this.player.veh) this.toggleAim(); // A on foot toggles aim
      if (edge(4)) this.cycleWeapon(-1); // LB
      if (edge(5)) this.cycleWeapon(1); // RB
    }
    this.gpFire = !this.player.veh && (b(1) || b(7)); // B or RT
    this.gpBrake = Boolean(this.player.veh && b(1)); // B handbrake in car
    this.gpSprint = b(0) || b(10); // A (nitro in car) or L3
    this.gpPrevBtns = gp.buttons.map((_, idx) => b(idx));
  }

  private getMovementVector(): { ix: number; iy: number; sprint: boolean } {
    let ix = this.touchMove.x + this.gpMove.x;
    let iy = this.touchMove.y + this.gpMove.y;
    if (this.keys.has(this.cfg.keys.up) || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has(this.cfg.keys.down) || this.keys.has('ArrowDown')) iy += 1;
    if (this.keys.has(this.cfg.keys.left) || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has(this.cfg.keys.right) || this.keys.has('ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }
    const stickSprint =
      Math.hypot(this.touchMove.x, this.touchMove.y) > 0.84 ||
      Math.hypot(this.gpMove.x, this.gpMove.y) > 0.84;
    const sprint =
      this.keys.has(this.cfg.keys.sprint) ||
      this.keys.has('ShiftRight') ||
      this.touchSprint ||
      this.gpSprint ||
      stickSprint;
    return { ix, iy, sprint };
  }

  private updatePlayerOnFoot(dt: number) {
    const p = this.player;
    this.audio.updateEngine(false, 0, 0);
    this.audio.updateSiren(false, dt);
    p.flash = Math.max(0, p.flash - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);
    p.fireCd = Math.max(0, p.fireCd - dt);

    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) this.finishReload();
    }

    const { ix, iy, sprint } = this.getMovementVector();
    const moving = Math.hypot(ix, iy) > 0.1;
    p.moving = moving;

    // Stamina & sprint
    const canSprint = moving && sprint && !p.crouching && p.stamina > 5;
    if (canSprint) {
      p.stamina = Math.max(0, p.stamina - dt * 24);
    } else {
      p.stamina = Math.min(100, p.stamina + dt * (moving ? 10 : 22));
    }

    // Bleeding drain
    if (p.bleeding) {
      p.hp = Math.max(0, p.hp - dt * 1.6);
      if (Math.random() < dt * 2) {
        this.spawnParticle(p.x, p.y, rand(-8, 8), rand(-8, 8), '#c1121f', 2, 0.35, 'blood');
      }
      if (p.hp <= 0) this.killPlayer('Desangrado');
    }

    const tileUnder = this.world.tt(Math.floor(p.x / T), Math.floor(p.y / T));
    p.swimming = !p.veh && p.insideBuildingId < 0 && tileUnder === 6;

    let speed = p.swimming ? 56 : 78;
    if (canSprint) speed = p.swimming ? 84 : 122;
    else if (p.crouching && !p.swimming) speed = 46;
    if (p.legHp < 50) speed *= 0.72;

    if (moving) {
      const res = this.moveWithCollision(p.x, p.y, ix * speed * dt, iy * speed * dt, 4.5, true);
      p.x = res.x;
      p.y = res.y;
      p.walk += dt * (p.swimming ? 1.25 : canSprint ? 1.7 : 1.05);
      p.stepT -= dt;
      if (p.stepT <= 0) {
        p.stepT = p.swimming ? 0.28 : canSprint ? 0.24 : 0.34;
        const t = this.world.tt(Math.floor(p.x / T), Math.floor(p.y / T));
        if (t === 6) {
          this.spawnParticle(p.x, p.y, rand(-10, 10), rand(-10, 10), '#bae6fd', 4.5, 0.48, 'ring');
          this.audio.tone(210, 0.05, 'sine', 0.03);
        } else {
          this.audio.playStep(t === 3 || t === 5);
        }
      }
    } else if (p.swimming && Math.random() < dt * 1.4) {
      this.spawnParticle(p.x, p.y, 0, 0, '#93c5fd', 4.2, 0.55, 'ring');
    }
    this.pushActorOutOfVehicles(p, 4.8);

    // Check nearby wall cover when crouching
    p.inCover =
      p.crouching &&
      (this.isSolidTile(p.x + 9, p.y) ||
        this.isSolidTile(p.x - 9, p.y) ||
        this.isSolidTile(p.x, p.y + 9) ||
        this.isSolidTile(p.x, p.y - 9));

    // Clear invalid lockTarget (dead, detained, cuffed, friendly security force, ally escort, or out of range)
    if (
      this.lockTarget &&
      (this.lockTarget.dead ||
        this.lockTarget.detained ||
        this.lockTarget.cuffed ||
        this.lockTarget.radioFollow ||
        this.isFriendlySecurity(this.lockTarget) ||
        Math.hypot(this.lockTarget.x - p.x, this.lockTarget.y - p.y) > 240)
    ) {
      this.lockTarget = null;
    }

    const wantsFire = this.mouseDown || this.touchFire || this.gpFire || this.keys.has('Space');
    const stickAim = Math.hypot(this.touchAim.x, this.touchAim.y) > 0.18 ? this.touchAim : Math.hypot(this.gpAim.x, this.gpAim.y) > 0.18 ? this.gpAim : null;

    // 2D ONLY: Always auto-lock onto whoever is closest while aiming (or firing without manual stick aim)
    if (this.isAiming() || (wantsFire && !stickAim && !this.mouseAimActive)) {
      this.lockTarget = this.findNearestAimTarget(230);
    }

    // Aim angle (lock target > right stick > mouse > movement)
    if (this.lockTarget) {
      p.ang = Math.atan2(this.lockTarget.y - p.y, this.lockTarget.x - p.x);
    } else if (stickAim) {
      p.ang = Math.atan2(stickAim.y, stickAim.x);
    } else if (this.mouseAimActive) {
      p.ang = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);
    } else if (moving) {
      p.ang = Math.atan2(iy, ix);
    }

    // Firing
    if (wantsFire && p.fireCd <= 0 && p.reloadT <= 0) {
      this.fireWeapon();
    }
  }

  private updatePlayerVehicle(dt: number) {
    const v = this.player.veh!;
    const p = this.player;
    p.flash = Math.max(0, p.flash - dt);

    let throttle =
      (this.keys.has(this.cfg.keys.up) || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has(this.cfg.keys.down) || this.keys.has('ArrowDown') ? 1 : 0) -
      this.touchMove.y -
      this.gpMove.y;
    if (v.trans === 'auto') {
      if (this.pedalGas && !this.pedalBrake) throttle = Math.max(throttle, 1);
      else if (this.pedalBrake && !this.pedalGas) throttle = Math.min(throttle, -1);
    } else if (this.pedalGas && !this.pedalBrake) {
      throttle = 1;
    }
    const steerIn =
      (this.keys.has(this.cfg.keys.right) || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has(this.cfg.keys.left) || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.touchMove.x +
      this.gpMove.x;
    const handbrake = this.keys.has('Space') || this.touchBrake || this.gpBrake;
    const pedalStop = v.trans === 'manual' && this.pedalBrake;
    const nitroPressed =
      (this.keys.has(this.cfg.keys.sprint) || this.touchSprint || this.gpSprint) &&
      v.nitro > 4 &&
      throttle > 0.1 &&
      v.gear !== 0;

    v.steer = clamp(steerIn, -1, 1);
    v.brake = handbrake || pedalStop || (throttle < -0.1 && v.v > 8);

    const tHere = this.world.tt(Math.floor(v.x / T), Math.floor(v.y / T));
    const inWater = tHere === 6;
    const offRoadMul = inWater ? 0.32 : tHere === 3 || tHere === 5 || tHere === 16 ? 1 : tHere === 13 ? 0.88 : 0.72;
    const baseMax = 165 * v.mul * offRoadMul;
    const gearCap = v.trans === 'manual' ? (v.gear === -1 ? 58 : v.gear === 0 ? 0 : (baseMax * v.gear) / 5) : baseMax;
    const maxSpd = nitroPressed ? gearCap * 1.32 : gearCap;

    if (v.fuel > 0) {
      if (v.trans === 'manual') {
        if (pedalStop) {
          v.v *= Math.exp(-5.8 * dt);
          if (Math.abs(v.v) < 2) v.v = 0;
        } else if (throttle > 0.05) {
          if (v.gear === -1) {
            v.v = Math.max(-58 * v.mul, v.v - 105 * clamp(throttle, 0, 1) * dt);
            v.fuel = Math.max(0, v.fuel - dt * 0.38);
          } else if (v.gear === 0) {
            v.v *= Math.exp(-2.1 * dt);
            if (Math.abs(v.v) < 2) v.v = 0;
          } else {
            const accel = (nitroPressed ? 210 : 128) * v.mul;
            v.v = Math.min(maxSpd, v.v + accel * clamp(throttle, 0, 1) * dt);
            v.fuel = Math.max(0, v.fuel - dt * (nitroPressed ? 1.4 : 0.52));
          }
        } else if (throttle < -0.05) {
          v.v = Math.max(-55 * v.mul, v.v - 150 * dt);
        } else {
          v.v *= Math.exp(-2.1 * dt);
          if (Math.abs(v.v) < 2) v.v = 0;
        }
      } else if (throttle > 0.05) {
        const accel = (nitroPressed ? 210 : 128) * v.mul;
        v.v = Math.min(maxSpd, v.v + accel * clamp(throttle, 0, 1) * dt);
        v.fuel = Math.max(0, v.fuel - dt * (nitroPressed ? 1.4 : 0.52));
        if (nitroPressed) {
          v.nitro = Math.max(0, v.nitro - dt * 28);
          this.spawnParticle(
            v.x - Math.cos(v.a) * (v.len / 2),
            v.y - Math.sin(v.a) * (v.len / 2),
            rand(-20, 20),
            rand(-20, 20),
            '#ff9f1c',
            3,
            0.22
          );
        }
      } else if (throttle < -0.05) {
        if (v.v > 6) {
          v.v = Math.max(0, v.v - 210 * dt);
        } else {
          v.v = Math.max(-55 * v.mul, v.v - 95 * dt);
          v.fuel = Math.max(0, v.fuel - dt * 0.35);
        }
      } else {
        v.v *= Math.exp(-2.1 * dt);
        if (Math.abs(v.v) < 2) v.v = 0;
      }
    } else {
      v.v *= Math.exp(-2.6 * dt);
      if (throttle > 0.2 && Math.random() < dt * 0.7) {
        this.toast('Sin gasolina · visita una gasolinera o taller', 'warn');
      }
    }

    if (!nitroPressed) {
      v.nitro = Math.min(100, v.nitro + dt * 5);
    }

    if (handbrake) {
      v.v *= Math.exp(-4.5 * dt);
    }
    if (inWater) {
      v.v *= Math.exp(-2.8 * dt);
      if (Math.abs(v.v) > 8 && Math.random() < dt * 12) {
        this.spawnParticle(v.x, v.y, rand(-24, 24), rand(-24, 24), '#bae6fd', 3.4, 0.38, 'ring');
      }
    }

    // Steering scaled smoothly with speed
    const turnDir = v.v >= -1 ? 1 : -1;
    const speedFactor = clamp(Math.abs(v.v) / 60, 0, 1);
    const turnRate = (v.kind === 'moto' ? 3.5 : 2.65) * (handbrake ? 1.35 : 1);
    v.a += v.steer * turnRate * speedFactor * turnDir * dt;

    // Auto transmission gear + RPM
    const absV = Math.abs(v.v);
    if (v.trans === 'auto') {
      if (v.v < -2) v.gear = -1;
      else if (absV < 2) v.gear = 0;
      else v.gear = clamp(Math.ceil((absV / Math.max(1, baseMax)) * 5), 1, 5);
    }
    const targetRpm = v.gear === 0 ? 900 : 1200 + ((absV % (baseMax / 5 + 1)) / (baseMax / 5 + 1)) * 5800;
    v.rpm += (targetRpm - v.rpm) * Math.min(1, dt * 8);

    // Move & collide (tiles + solid vehicle-to-vehicle hull collisions)
    const prevX = v.x;
    const prevY = v.y;
    const res = this.moveWithCollision(v.x, v.y, Math.cos(v.a) * v.v * dt, Math.sin(v.a) * v.v * dt, v.wid * 0.56, true);
    v.x = res.x;
    v.y = res.y;
    const vehHit = this.resolveVehicleCollisions(v);
    if ((res.hit || vehHit) && absV > 45) {
      const dmg = Math.floor(absV * (res.hit ? 0.14 : 0.08));
      v.hp = Math.max(0, v.hp - dmg);
      this.shakeMag = Math.max(this.shakeMag, Math.min(5, absV * 0.04));
      this.audio.playCrash(absV / 160);
      v.v *= -0.22;
      for (let i = 0; i < 6; i++) {
        this.spawnParticle(v.x, v.y, rand(-60, 60), rand(-60, 60), '#ffd166', 2, 0.25, 'spark');
      }
      if (v.hp <= 0) {
        this.explodeAt(v.x, v.y, 75);
        this.exitVehicle(true);
      }
    }

    // Skidmarks when drifting / braking hard
    const drifting = (handbrake && absV > 36) || (Math.abs(v.steer) > 0.7 && absV > 95);
    if (drifting) {
      const rx = -Math.sin(v.a) * (v.wid * 0.36);
      const ry = Math.cos(v.a) * (v.wid * 0.36);
      this.skidMarks.push(
        { x1: prevX + rx, y1: prevY + ry, x2: v.x + rx, y2: v.y + ry, alpha: 0.75 },
        { x1: prevX - rx, y1: prevY - ry, x2: v.x - rx, y2: v.y - ry, alpha: 0.75 }
      );
      if (this.skidMarks.length > 260) this.skidMarks.splice(0, 2);
    }
    this.audio.updateScreech(drifting, dt);

    // Damage smoke
    if (v.hp < v.mx * 0.4 && Math.random() < dt * 10) {
      this.spawnParticle(
        v.x + Math.cos(v.a) * (v.len * 0.35),
        v.y + Math.sin(v.a) * (v.len * 0.35),
        rand(-8, 8),
        rand(-14, -4),
        v.hp < v.mx * 0.2 ? '#ff6b35' : '#4b5563',
        4.5,
        0.7,
        'smoke'
      );
    }

    // Odometer
    v.odo += Math.hypot(v.x - prevX, v.y - prevY) * 0.01;

    // Run over enemies (never harm allied police/military when player is police/military)
    if (absV > 52) {
      for (const e of this.enemies) {
        if (e.dead || e.detained) continue;
        if (this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil')) continue;
        if (Math.hypot(e.x - v.x, e.y - v.y) < v.wid * 0.8 + 4) {
          this.damageEnemy(e, Math.floor(absV * 0.8), 'player');
          this.audio.playCrash(0.45);
          this.shakeMag = Math.max(this.shakeMag, 2.5);
        }
      }
      for (const n of this.npcs) {
        if (n.dead) continue;
        if (Math.hypot(n.x - v.x, n.y - v.y) < v.wid * 0.7 + 3) {
          n.dead = 1;
          const corpse: Corpse = { x: n.x, y: n.y, col: n.col, pants: n.pants, name: n.nm, loot: { money: 25 }, ang: v.a };
          this.corpses.push(corpse);
          this.dispatchAmbulance2D(corpse);
          this.raiseWanted(1, 'Atropello en la vía pública');
          this.toast(`Atropellaste a ${n.nm}`, 'bad');
        }
      }
    }

    // Military Humvee turret
    if (v.kind === 'mil') {
      v.turretAng = Math.atan2(this.mouseWorldY - v.y, this.mouseWorldX - v.x);
      p.fireCd = Math.max(0, p.fireCd - dt);
      if ((this.mouseDown || this.touchFire) && p.fireCd <= 0) {
        p.fireCd = 0.14;
        this.audio.playWeapon(3);
        const ang = v.turretAng;
        this.bullets.push({
          x: v.x + Math.cos(ang) * 12,
          y: v.y + Math.sin(ang) * 12,
          vx: Math.cos(ang) * 440,
          vy: Math.sin(ang) * 440,
          d: 26,
          from: 'player',
          col: '#ffe066',
          life: 0.9,
        });
        this.shakeMag = Math.max(this.shakeMag, 1.4);
      }
    }

    p.x = v.x;
    p.y = v.y;
    p.ang = v.a;
    this.audio.updateEngine(true, v.rpm, clamp(absV / Math.max(1, baseMax), 0, 1));
    this.audio.updateSiren(Boolean(v.siren), dt);
  }

  private fireWeapon() {
    const p = this.player;
    const w = WEAPONS[p.weaponId];
    if (!w) return;
    const mods = p.mods[w.id] || [];
    const silenced = mods.includes('silenciador');
    const laser = mods.includes('mira');

    if (w.g) {
      if (this.inv.g <= 0) {
        this.toast('Sin granadas', 'warn');
        p.fireCd = 0.4;
        return;
      }
      this.inv.g--;
      p.fireCd = w.rt;
      this.grenades.push({
        x: p.x + Math.cos(p.ang) * 8,
        y: p.y + Math.sin(p.ang) * 8,
        vx: Math.cos(p.ang) * 135,
        vy: Math.sin(p.ang) * 135,
        z: 4,
        vz: 82,
        t: 1.5,
      });
      this.audio.tone(240, 0.08, 'triangle', 0.04);
      return;
    }

    if (w.m) {
      p.fireCd = w.rt;
      this.audio.playWeapon(w.id);
      const rg = w.rg || 22;
      for (const e of this.enemies) {
        if (e.dead || e.detained) continue;
        if (this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil')) continue;
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= rg) {
          this.damageEnemy(e, w.d, 'player');
          this.audio.playHit();
        }
      }
      // Chop trees near Aserradero if using Machete or Navaja
      if (w.id === 7 || w.id === 1) {
        this.tryChopNearbyTree();
      }
      return;
    }

    // Firearm
    const mag = p.mags[w.id] || 0;
    if (mag <= 0) {
      this.startReload();
      return;
    }
    p.mags[w.id] = mag - 1;
    p.fireCd = w.rt;
    p.muzzle = 0.06;
    this.shakeMag = Math.max(this.shakeMag, w.id === 9 || w.id === 10 ? 3.2 : 1.1);
    this.audio.playWeapon(w.id);

    const pellets = w.pel || 1;
    const baseSpread = (w.sc || 0.05) * (laser ? 0.5 : 1) * (p.crouching ? 0.68 : 1) * (this.isAiming() ? 0.45 : 1);
    for (let i = 0; i < pellets; i++) {
      const a = p.ang + rand(-baseSpread, baseSpread);
      const sp = w.sp || 340;
      this.bullets.push({
        x: p.x + Math.cos(p.ang) * 9,
        y: p.y + Math.sin(p.ang) * 9,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        d: w.d,
        from: 'player',
        col: w.id === 10 ? '#fff5b8' : '#ffd166',
        life: w.id === 10 ? 1.4 : 0.72,
      });
    }

    // Shell casing
    this.spawnParticle(
      p.x + Math.cos(p.ang + 1.4) * 5,
      p.y + Math.sin(p.ang + 1.4) * 5,
      Math.cos(p.ang + 1.5) * rand(18, 32),
      Math.sin(p.ang + 1.5) * rand(18, 32),
      '#e9c46a',
      1.6,
      0.35,
      'casing'
    );

    if (!silenced) {
      // Alert nearby NPCs & enemies
      for (const n of this.npcs) {
        if (!n.dead && Math.hypot(n.x - p.x, n.y - p.y) < 150) {
          n.mood = 'asustado';
          n.say = { t: pick(['¡Ayuda!', '¡Disparos!', '¡Corran!']), l: 2.2 };
        }
      }
      if (this.player.role === 'civil' || !this.player.onDuty) {
        if (Math.random() < 0.25 && inCity(p.x / T, p.y / T)) {
          this.raiseWanted(1, 'Detonaciones de arma en la ciudad');
        }
      }
    }
  }

  private getWeaponMagCap(wId: number): number {
    const w = WEAPONS[wId];
    if (!w || !w.mag) return 0;
    const mods = this.player.mods[wId] || [];
    return mods.includes('cargador') ? Math.round(w.mag * 1.5) : w.mag;
  }

  private startReload() {
    const p = this.player;
    const w = WEAPONS[p.weaponId];
    if (!w || !w.mag || !w.a || p.reloadT > 0) return;
    const cap = this.getWeaponMagCap(w.id);
    if ((p.mags[w.id] || 0) >= cap) return;
    if ((this.inv[w.a] || 0) <= 0) {
      this.toast(`Sin ${w.a === 'a12' ? 'cartuchos cal. 12' : 'munición'}`, 'warn');
      return;
    }
    p.reloadT = w.id === 9 || w.id === 10 ? 1.25 : 0.85;
    this.audio.playReload();
  }

  private finishReload() {
    const p = this.player;
    const w = WEAPONS[p.weaponId];
    if (!w || !w.mag || !w.a) return;
    const cap = this.getWeaponMagCap(w.id);
    const need = cap - (p.mags[w.id] || 0);
    const avail = this.inv[w.a] || 0;
    const load = Math.min(need, avail);
    p.mags[w.id] = (p.mags[w.id] || 0) + load;
    this.inv[w.a] -= load;
    this.toast(`Recargado (${p.mags[w.id]}/${cap})`, 'info');
  }

  private cycleWeapon(dir: number) {
    const owned = Array.from(this.player.ownedWeapons).sort((a, b) => a - b);
    if (owned.length <= 1) return;
    const idx = owned.indexOf(this.player.weaponId);
    const next = owned[(idx + dir + owned.length) % owned.length];
    this.player.weaponId = next;
    this.player.reloadT = 0;
    this.player.sniperMode = false;
    this.resize();
    this.audio.playUi();
    this.pushHud();
  }

  private selectWeapon(id: number) {
    if (!this.player.ownedWeapons.has(id)) return;
    this.player.weaponId = id;
    this.player.reloadT = 0;
    this.player.sniperMode = false;
    this.resize();
    this.audio.playUi();
    this.pushHud();
  }

  private toggleSniperMode() {
    if (this.player.weaponId !== 10 || this.player.veh) {
      this.toast('Equipa el Rifle de caza para usar la mira', 'info');
      return;
    }
    this.player.sniperMode = !this.player.sniperMode;
    this.resize();
    this.pushHud();
  }

  private quickHeal() {
    if (this.player.hp >= this.player.maxHp && !this.player.bleeding) {
      this.toast('Salud al máximo', 'info');
      return;
    }
    if (this.inv.med > 0) {
      this.inv.med--;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 65);
      this.player.bleeding = false;
      this.player.armHp = 100;
      this.player.legHp = 100;
      this.audio.playCoin();
      this.addFloating(this.player.x, this.player.y - 10, '+65 HP', '#38d36e');
      this.toast('Usaste un botiquín', 'good');
    } else if (this.inv.band > 0) {
      this.inv.band--;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28);
      this.player.bleeding = false;
      this.audio.playCoin();
      this.addFloating(this.player.x, this.player.y - 10, '+28 HP', '#38d36e');
      this.toast('Usaste una venda', 'good');
    } else {
      this.toast('No tienes vendas ni botiquines', 'warn');
    }
  }

  private damageEnemy(e: Enemy, dmg: number, from: 'player' | 'enemy' | 'pol' | 'mil') {
    if (from === 'player' && this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil')) {
      return;
    }
    e.hp -= dmg;
    e.flash = 0.14;
    e.alert = 12;
    this.addFloating(e.x, e.y - 12, `-${dmg}`, '#ff6b6b');
    for (let i = 0; i < 4; i++) {
      this.spawnParticle(e.x, e.y, rand(-35, 35), rand(-35, 35), '#c1121f', 2, 0.28, 'blood');
    }
    if (from === 'player' && (e.faction === 'pol' || e.faction === 'mil')) {
      this.raiseWanted(e.faction === 'mil' ? 3 : 2, 'Agresión a corporación de seguridad');
    }
    if (e.hp <= 0) {
      e.dead = 1;
      const moneyDrop = e.faction === 'bandit' || e.faction === 'sierra' ? Math.floor(rand(65, 160)) : Math.floor(rand(20, 60));
      const corpse: Corpse = {
        x: e.x,
        y: e.y,
        col: e.shirt,
        pants: e.pants,
        name: e.name,
        loot: { money: moneyDrop, a9: Math.floor(rand(4, 12)), band: Math.random() < 0.4 ? 1 : 0 },
        ang: e.ang,
      };
      this.corpses.push(corpse);
      this.dispatchAmbulance2D(corpse);
      this.worldItems.push({ x: e.x + rand(-6, 6), y: e.y + rand(-6, 6), k: 'money', q: moneyDrop });
      if (this.lockTarget === e) this.lockTarget = null;
      if (from === 'player' && (e.faction === 'bandit' || e.faction === 'sierra' || e.faction === 'dealer')) {
        this.addXp(e.faction === 'dealer' ? 35 : 25);
        if (e.faction === 'dealer') {
          this.mafia.rep += 18;
          if (e.dealerStash) {
            this.mafia.substances.alcohol += e.dealerStash.alcohol;
            this.mafia.substances.hierba += e.dealerStash.hierba;
            this.mafia.substances.polvo += e.dealerStash.polvo;
            const gained = totalStashUnits(e.dealerStash);
            if (gained > 0) this.toast(`Recuperaste ${gained} sustancia(s) de ${e.name}`, 'good');
          }
          if (!this.isSecurityForcePlayer()) {
            this.raiseWanted(1, 'Ajuste de cuentas con vendedor callejero');
          }
        }
      }
      if (from === 'player' && this.activeJob?.kind === 'clear') {
        const rem = this.enemies.filter(
          (q) => !q.dead && (q.faction === 'bandit' || q.faction === 'dealer') && Math.hypot(q.x - this.activeJob!.tx, q.y - this.activeJob!.ty) < 180
        );
        if (rem.length === 0) this.completeJob();
      }
    }
  }

  private damagePlayer(dmg: number, source: string) {
    if (this.player.dead) return;
    if (this.isSecurityForcePlayer() && (source === 'Fuego policial' || source === 'Fuego militar')) {
      return;
    }
    const red = this.player.inCover ? 0.55 : this.player.crouching ? 0.8 : 1;
    let d = Math.max(1, Math.round(dmg * red));
    if (this.player.vest > 0) {
      const absorbed = Math.min(this.player.vest, Math.ceil(d * 0.65));
      this.player.vest -= absorbed;
      d -= absorbed;
    }
    this.player.hp = Math.max(0, this.player.hp - d);
    this.player.flash = 0.16;
    this.shakeMag = Math.max(this.shakeMag, 2.4);
    this.audio.playHit();
    if (Math.random() < 0.14 && d >= 6) this.player.bleeding = true;
    if (this.player.hp <= 0) {
      this.killPlayer(source);
    }
  }

  private killPlayer(cause: string) {
    this.player.dead = true;
    this.deathCause = cause;
    this.mode = 'dead';
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.aimToggle = false;
    this.audio.playExplosion();
    this.pushHud();
  }

  private explodeAt(x: number, y: number, radius: number) {
    this.audio.playExplosion();
    this.shakeMag = Math.max(this.shakeMag, 7.5);
    this.hitStop = 0.04;
    this.spawnParticle(x, y, 0, 0, '#ff9f1c', radius * 0.85, 0.42, 'ring');
    for (let i = 0; i < 24; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(30, 140);
      this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, i % 2 ? '#ff6b35' : '#ffd166', rand(3, 6), rand(0.3, 0.7), 'smoke');
    }
    for (const e of this.enemies) {
      if (e.dead || e.detained) continue;
      if (this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil')) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < radius) this.damageEnemy(e, Math.round((1 - d / radius) * 120), 'player');
    }
    const pd = Math.hypot(this.player.x - x, this.player.y - y);
    if (pd < radius) {
      this.damagePlayer(Math.round((1 - pd / radius) * 55), 'Onda expansiva');
    }
    if (!this.isSecurityForcePlayer()) {
      this.raiseWanted(1, 'Explosión reportada en la zona');
    }
  }

  private raiseWanted(add: number, reason: string) {
    const prev = this.player.wanted;
    this.player.wanted = Math.min(5, this.player.wanted + add);
    this.wantDecay = 22;
    if (this.player.wanted > prev) {
      this.audio.playAlert();
      this.toast(`Búsqueda nivel ${this.player.wanted} ★ · ${reason}`, 'warn');
      this.addNews(`${reason} cerca de ${this.world.streetNameAt(this.player.x, this.player.y)}.`);
    }
  }

  private updateWanted(dt: number) {
    if (this.player.wanted <= 0) return;
    this.wantDecay -= dt;
    if (this.wantDecay <= 0) {
      this.player.wanted = Math.max(0, this.player.wanted - 1);
      this.wantDecay = 18;
      if (this.player.wanted === 0) this.toast('La policía perdió tu rastro', 'good');
    }
    this.policeSpawnTimer -= dt;
    if (this.policeSpawnTimer <= 0) {
      this.policeSpawnTimer = 14 - this.player.wanted * 1.8;
      const activePol = this.enemies.filter((e) => !e.dead && e.faction === 'pol' && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 320).length;
      if (activePol < Math.min(5, 1 + this.player.wanted)) {
        const ang = rand(0, Math.PI * 2);
        const sx = this.player.x + Math.cos(ang) * 210;
        const sy = this.player.y + Math.sin(ang) * 210;
        if (!this.isSolidTile(sx, sy)) {
          const cop = this.spawnEnemy(this.player.wanted >= 4 ? 'mil' : 'pol', sx, sy, this.player.wanted >= 4 ? 'Operativo Militar' : 'Patrullero');
          cop.alert = 30;
        }
      }
    }
  }

  private updateTraffic(dt: number) {
    const isNight = this.dayTimeMin / 60 >= 18 || this.dayTimeMin / 60 <= 6;
    const emergencyCar = this.vehicles.find((ev) => ev.siren && !ev.isTraffic);

    for (const v of this.vehicles) {
      if (v === this.player.veh || !v.isTraffic) continue;
      v.lights = isNight ? 1 : 0;

      // Determine cardinal axis & direction (0=E, 1=S, 2=W, 3=N)
      const cosA = Math.cos(v.a);
      const sinA = Math.sin(v.a);
      const horiz = Math.abs(cosA) >= Math.abs(sinA);
      const dir = horiz ? (cosA >= 0 ? 1 : -1) : (sinA >= 0 ? 1 : -1);
      const targetAng = horiz ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      v.a = targetAng;

      const fx = Math.cos(targetAng);
      const fy = Math.sin(targetAng);
      const rx = -fy;
      const ry = fx;

      // Snap smoothly onto the exact right-hand lane center of the current city road
      const tx = v.x / T;
      const ty = v.y / T;
      if (horiz) {
        const row = clamp(Math.round((ty - CY0 - 2) / PT), 0, NCY);
        const laneY = (CY0 + row * PT + (dir > 0 ? 2.85 : 1.15)) * T;
        v.y += (laneY - v.y) * Math.min(1, dt * 6);
      } else {
        const col = clamp(Math.round((tx - CX0 - 2) / PT), 0, NCX);
        const laneX = (CX0 + col * PT + (dir > 0 ? 1.15 : 2.85)) * T;
        v.x += (laneX - v.x) * Math.min(1, dt * 6);
      }

      // Check intersection entry for clean turning (once per intersection)
      const nearCol = clamp(Math.round((tx - CX0 - 2) / PT), 0, NCX);
      const nearRow = clamp(Math.round((ty - CY0 - 2) / PT), 0, NCY);
      const ixCenterX = (CX0 + nearCol * PT + 2) * T;
      const ixCenterY = (CY0 + nearRow * PT + 2) * T;
      const inIntersection = Math.hypot(v.x - ixCenterX, v.y - ixCenterY) < 16;

      if (!v.aiGoal) v.aiGoal = { x: -999, y: -999 };
      if (inIntersection && (v.aiGoal.x !== nearCol || v.aiGoal.y !== nearRow)) {
        v.aiGoal = { x: nearCol, y: nearRow };
        const options: Array<{ h: boolean; d: number }> = [];
        const canGo = (h: boolean, d: number) => {
          if (h) return d > 0 ? nearCol < NCX : nearCol > 0;
          return d > 0 ? nearRow < NCY : nearRow > 0;
        };
        if (canGo(horiz, dir)) options.push({ h: horiz, d: dir }, { h: horiz, d: dir });
        if (canGo(!horiz, 1)) options.push({ h: !horiz, d: 1 });
        if (canGo(!horiz, -1)) options.push({ h: !horiz, d: -1 });
        if (options.length === 0) options.push({ h: horiz, d: -dir });
        const chosen = options[(Math.random() * options.length) | 0];
        if (chosen.h !== horiz || chosen.d !== dir) {
          v.a = chosen.h ? (chosen.d > 0 ? 0 : Math.PI) : (chosen.d > 0 ? Math.PI / 2 : -Math.PI / 2);
          v.aiDir = chosen.d;
          // Align to new lane smoothly
          if (chosen.h) {
            v.y = (CY0 + nearRow * PT + (chosen.d > 0 ? 2.85 : 1.15)) * T;
          } else {
            v.x = (CX0 + nearCol * PT + (chosen.d > 0 ? 1.15 : 2.85)) * T;
          }
        }
      }

      // Yield / Brake logic: check vehicles ahead, player, pedestrians, walls, and sirens
      let targetSpd = v.aiSpeed || 52;
      let shouldStop = false;

      // 0) Obey intersection traffic lights (stop smoothly before crosswalk on red/yellow unless sirens active)
      if (!v.siren && !inIntersection) {
        for (const tl of this.world.trafficLights) {
          const dx = tl.x - v.x;
          const dy = tl.y - v.y;
          const fwd = dx * fx + dy * fy;
          const lat = Math.abs(dx * rx + dy * ry);
          if (fwd > 26 && fwd < 58 && lat < RW * T * 0.65) {
            const phase = getTrafficLightPhase(tl.col, tl.row, this.time);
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

      // 1) Respect vehicles ahead in the same lane (safe following gap)
      for (const other of this.vehicles) {
        if (other === v) continue;
        const dx = other.x - v.x;
        const dy = other.y - v.y;
        const fwd = dx * fx + dy * fy;
        const lat = Math.abs(dx * rx + dy * ry);
        const safeGap = (v.len + other.len) * 0.5 + 22;
        if (fwd > 0 && fwd < safeGap && lat < Math.max(v.wid, other.wid) * 0.9 + 5) {
          shouldStop = true;
          break;
        }
      }

      // 2) Respect player on foot or crossing ahead
      if (!shouldStop && !this.player.dead) {
        const dx = this.player.x - v.x;
        const dy = this.player.y - v.y;
        const fwd = dx * fx + dy * fy;
        const lat = Math.abs(dx * rx + dy * ry);
        if (fwd > 0 && fwd < v.len * 0.5 + 32 && lat < v.wid * 0.95 + 8) {
          shouldStop = true;
        }
      }

      // 3) Respect pedestrians (NPCs) crossing ahead
      if (!shouldStop) {
        for (const n of this.npcs) {
          if (n.dead) continue;
          const dx = n.x - v.x;
          const dy = n.y - v.y;
          const fwd = dx * fx + dy * fy;
          const lat = Math.abs(dx * rx + dy * ry);
          if (fwd > 0 && fwd < v.len * 0.5 + 24 && lat < v.wid * 0.85 + 6) {
            shouldStop = true;
            break;
          }
        }
      }

      // 4) Yield/slow down if an emergency siren is nearby
      if (!shouldStop && emergencyCar && Math.hypot(emergencyCar.x - v.x, emergencyCar.y - v.y) < 92) {
        targetSpd *= 0.25;
      }

      // 5) Hard wall/edge check (never drive off-road or into buildings)
      const frontX = v.x + Math.cos(v.a) * (v.len * 0.65 + 10);
      const frontY = v.y + Math.sin(v.a) * (v.len * 0.65 + 10);
      if (this.isSolidTile(frontX, frontY) || !inCity(frontX / T, frontY / T)) {
        // Reverse direction cleanly on edge of city
        v.a = Math.atan2(-Math.sin(v.a), -Math.cos(v.a));
        v.aiStuck = (v.aiStuck || 0) + 1;
        if (v.aiStuck > 4) {
          // Gently reset onto a safe nearby road lane
          const rCol = clamp(Math.round((v.x / T - CX0 - 2) / PT), 1, NCX - 1);
          const rRow = clamp(Math.round((v.y / T - CY0 - 2) / PT), 1, NCY - 1);
          v.x = (CX0 + rCol * PT + 2.85) * T;
          v.y = (CY0 + rRow * PT + 2.85) * T;
          v.aiStuck = 0;
        }
        shouldStop = true;
      } else {
        v.aiStuck = 0;
      }

      // Smooth acceleration & braking with real brake lights
      const desiredV = shouldStop ? 0 : targetSpd;
      const accel = shouldStop ? 185 : 95;
      if (v.v < desiredV) v.v = Math.min(desiredV, v.v + accel * dt);
      else v.v = Math.max(desiredV, v.v - accel * dt);
      v.brake = shouldStop || v.v > desiredV + 4;

      if (Math.abs(v.v) > 0.2) {
        v.x += Math.cos(v.a) * v.v * dt;
        v.y += Math.sin(v.a) * v.v * dt;
        this.resolveVehicleCollisions(v);
      }
    }
  }

  private updateNpcs(dt: number) {
    for (const n of this.npcs) {
      if (n.dead) continue;
      if (n.say && n.say.l > 0) {
        n.say.l -= dt;
        if (n.say.l <= 0) n.say = undefined;
      }
      if (n.cuffed) continue;

      // Pedestrians pause cautiously if a moving car is right in front of them
      let yieldForCar = false;
      for (const v of this.vehicles) {
        if (Math.abs(v.v) < 12) continue;
        const dist = Math.hypot(v.x - n.x, v.y - n.y);
        if (dist < 26) {
          yieldForCar = true;
          break;
        }
      }
      if (yieldForCar && n.mood !== 'asustado') {
        n.pauseT = Math.max(n.pauseT, 0.35);
        continue;
      }

      const dx = n.goalX - n.x;
      const dy = n.goalY - n.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        n.pauseT -= dt;
        if (n.pauseT <= 0) {
          n.pauseT = rand(1.4, 4.2);
          // Pick sidewalk corner along city blocks (tile 5) so NPCs respect streets
          const col = ((Math.random() * (NCX + 1)) | 0);
          const row = ((Math.random() * (NCY + 1)) | 0);
          const sideX = Math.random() < 0.5 ? 4.4 : 10.6;
          const sideY = Math.random() < 0.5 ? 4.4 : 10.6;
          n.goalX = (CX0 + Math.min(NCX - 1, col) * PT + sideX) * T;
          n.goalY = (CY0 + Math.min(NCY - 1, row) * PT + sideY) * T;
        }
      } else {
        const sp = n.mood === 'asustado' ? n.speed * 1.9 : n.speed;
        const a = Math.atan2(dy, dx);
        n.ang = a;
        const res = this.moveWithCollision(n.x, n.y, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, 4);
        if (res.hit) {
          n.goalX = n.x + rand(-56, 56);
          n.goalY = n.y + rand(-56, 56);
        } else {
          n.x = res.x;
          n.y = res.y;
          n.walk += dt;
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    if (this.policeSupportCooldown > 0) this.policeSupportCooldown = Math.max(0, this.policeSupportCooldown - dt);
    if (this.milSupportCooldown > 0) this.milSupportCooldown = Math.max(0, this.milSupportCooldown - dt);
    if (this.mafiaEscortCooldown > 0) this.mafiaEscortCooldown = Math.max(0, this.mafiaEscortCooldown - dt);
    if (this.contrabandAlertCooldown > 0) this.contrabandAlertCooldown = Math.max(0, this.contrabandAlertCooldown - dt);

    // Police / military spot civilian players carrying contraband
    const carriedSub = totalStashUnits(this.mafia.substances);
    if (
      this.mode === 'playing' &&
      !this.player.dead &&
      !this.isSecurityForcePlayer() &&
      carriedSub > 0 &&
      this.player.wanted === 0 &&
      this.contrabandAlertCooldown <= 0
    ) {
      const spotter = this.enemies.find(
        (e) =>
          !e.dead &&
          !e.detained &&
          !e.radioFollow &&
          (e.faction === 'pol' || e.faction === 'mil') &&
          Math.hypot(e.x - this.player.x, e.y - this.player.y) < 58 &&
          this.hasLos(e.x, e.y, this.player.x, this.player.y)
      );
      if (spotter) {
        this.contrabandAlertCooldown = 14;
        spotter.say = { t: '¡Alto! Portas mercancía ilegal', l: 3.5 };
        this.raiseWanted(this.mafia.substances.polvo > 0 ? 2 : 1, 'Posesión de sustancias ilegales');
      }
    }

    // Player custody/arrest sequence when wanted and police/military closes in
    const playerStoppedInVeh = Boolean(this.player.veh && Math.abs(this.player.veh.v) < 28);
    if (
      this.mode === 'playing' &&
      this.player.wanted > 0 &&
      (!this.player.veh || playerStoppedInVeh) &&
      !this.player.dead &&
      !this.isSecurityForcePlayer()
    ) {
      const arrestingCop = this.enemies.find(
        (e) =>
          !e.dead &&
          !e.detained &&
          !e.radioFollow &&
          (e.faction === 'pol' || e.faction === 'mil') &&
          Math.hypot(e.x - this.player.x, e.y - this.player.y) < 34
      );
      if (arrestingCop) {
        this.arrestAgency = arrestingCop.faction === 'mil' ? 'mil' : 'pol';
        if (this.arrestProgress < 0.1) {
          arrestingCop.say = { t: '¡ALTO! ¡Quedas arrestado!', l: 2.5 };
        }
        this.arrestProgress += dt;
        if (this.arrestProgress >= 1.6) {
          this.arrestPlayer(this.arrestAgency);
        }
      } else {
        this.arrestProgress = Math.max(0, this.arrestProgress - dt * 1.4);
      }
    } else {
      this.arrestProgress = 0;
    }

    // Keep street dealers populated in Madera
    const aliveDealers = this.enemies.filter((e) => !e.dead && !e.detained && e.faction === 'dealer').length;
    if (aliveDealers < 6) {
      const pt = pick(DEALER_SPAWN_POINTS);
      this.spawnDealer((pt.tx + rand(-2, 2)) * T, (pt.ty + rand(-2, 2)) * T, pick(DEALER_NAMES));
    }

    for (let idx = this.enemies.length - 1; idx >= 0; idx--) {
      const e = this.enemies[idx];
      if (e.dead || e.detained) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.cd = Math.max(0, e.cd - dt);
      if (e.say && e.say.l > 0) {
        e.say.l -= dt;
        if (e.say.l <= 0) e.say = undefined;
      }
      if (e.cuffed) {
        // Follow player loyally to patrol car or jail cell
        const d = Math.hypot(this.player.x - e.x, this.player.y - e.y);
        if (d > 20 && d < 260) {
          const a = Math.atan2(this.player.y - e.y, this.player.x - e.x);
          const res = this.moveWithCollision(e.x, e.y, Math.cos(a) * 68 * dt, Math.sin(a) * 68 * dt, 4);
          e.x = res.x;
          e.y = res.y;
          e.ang = a;
          e.walk += dt;
        }
        continue;
      }

      // Allied police/military backup squad AI (follows player & engages bandits/criminals)
      if (e.radioFollow) {
        if (e.radioLife != null) {
          e.radioLife -= dt;
          if (e.radioLife <= 0) {
            this.enemies.splice(idx, 1);
            continue;
          }
        }
        const threat = this.enemies.find(
          (o) =>
            !o.dead &&
            !o.detained &&
            !o.cuffed &&
            !o.radioFollow &&
            (o.faction === 'bandit' || o.faction === 'sierra' || o.faction === 'dealer') &&
            Math.hypot(o.x - e.x, o.y - e.y) < 220
        );
        if (threat) {
          const a = Math.atan2(threat.y - e.y, threat.x - e.x);
          e.ang = a;
          const dtThreat = Math.hypot(threat.x - e.x, threat.y - e.y);
          if (dtThreat > 68) {
            const res = this.moveWithCollision(e.x, e.y, Math.cos(a) * 58 * dt, Math.sin(a) * 58 * dt, 4);
            e.x = res.x;
            e.y = res.y;
            e.walk += dt;
          }
          if (e.cd <= 0 && this.hasLos(e.x, e.y, threat.x, threat.y)) {
            e.cd = e.radioFaction === 'mil' ? 0.34 : 0.48;
            const spAng = a + rand(-0.08, 0.08);
            this.bullets.push({
              x: e.x + Math.cos(a) * 8,
              y: e.y + Math.sin(a) * 8,
              vx: Math.cos(spAng) * 290,
              vy: Math.sin(spAng) * 290,
              d: e.radioFaction === 'mil' ? 16 : 12,
              from: e.radioFaction === 'mil' ? 'mil' : 'pol',
              col: e.radioFaction === 'mil' ? '#9be564' : '#60a5fa',
              life: 0.9,
            });
          }
        } else {
          const dp = Math.hypot(this.player.x - e.x, this.player.y - e.y);
          if (dp > 44) {
            const a = Math.atan2(this.player.y - e.y, this.player.x - e.x);
            e.ang = a;
            const spd = dp > 120 ? 92 : 62;
            const res = this.moveWithCollision(e.x, e.y, Math.cos(a) * spd * dt, Math.sin(a) * spd * dt, 4);
            e.x = res.x;
            e.y = res.y;
            e.walk += dt;
          }
        }
        continue;
      }

      const dToP = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      const isSecEnemy = e.faction === 'pol' || e.faction === 'mil';
      const hostileToPlayer =
        e.faction === 'bandit' ||
        e.faction === 'sierra' ||
        (e.faction === 'dealer' && e.alert > 0) ||
        (isSecEnemy && this.player.wanted > 0 && !this.isSecurityForcePlayer());

      if (hostileToPlayer && dToP < 195 && this.hasLos(e.x, e.y, this.player.x, this.player.y) && this.mode === 'playing') {
        e.alert = Math.max(e.alert, 10);
        const a = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        e.ang = a;
        // Police & military close in to arrest when wanted <= 2 (or close range), otherwise hold tactical distance
        const tryArrestClose = isSecEnemy && (this.player.wanted <= 2 || dToP < 65);
        const stopDist = tryArrestClose ? 18 : 75;
        const moveSpd = tryArrestClose ? 58 : 44;
        if (dToP > stopDist) {
          const res = this.moveWithCollision(e.x, e.y, Math.cos(a) * moveSpd * dt, Math.sin(a) * moveSpd * dt, 4);
          e.x = res.x;
          e.y = res.y;
          e.walk += dt;
        }
        // Only shoot immediately if not trying to peacefully cuff at 1-star wanted
        const shouldFire = !(isSecEnemy && this.player.wanted <= 1 && dToP < 95);
        if (shouldFire && e.cd <= 0 && !this.player.dead) {
          e.cd = e.faction === 'mil' ? 0.45 : rand(0.75, 1.35);
          const spAng = a + rand(-0.14, 0.14);
          this.bullets.push({
            x: e.x + Math.cos(a) * 8,
            y: e.y + Math.sin(a) * 8,
            vx: Math.cos(spAng) * 240,
            vy: Math.sin(spAng) * 240,
            d: e.faction === 'mil' ? 11 : 7,
            from: e.faction === 'pol' ? 'pol' : e.faction === 'mil' ? 'mil' : 'enemy',
            col: e.faction === 'pol' ? '#60a5fa' : '#ff7b7b',
            life: 0.9,
          });
        }
      } else {
        e.patrolT -= dt;
        if (e.patrolT <= 0) {
          e.patrolT = rand(2, 6);
          e.patrolX = e.homeX + rand(-55, 55);
          e.patrolY = e.homeY + rand(-55, 55);
        }
        const dx = e.patrolX - e.x;
        const dy = e.patrolY - e.y;
        if (Math.hypot(dx, dy) > 8) {
          const a = Math.atan2(dy, dx);
          e.ang = a;
          const res = this.moveWithCollision(e.x, e.y, Math.cos(a) * 24 * dt, Math.sin(a) * 24 * dt, 4);
          if (!res.hit) {
            e.x = res.x;
            e.y = res.y;
            e.walk += dt * 0.7;
          }
        }
      }
    }
  }

  private updateFauna(dt: number) {
    for (const a of this.fauna) {
      if (a.kind === 'bird') {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.ang = Math.atan2(a.vy, a.vx);
        a.timer -= dt;
        if (a.timer <= 0) {
          a.timer = rand(2, 6);
          const na = a.ang + rand(-1.2, 1.2);
          const sp = rand(22, 36);
          a.vx = Math.cos(na) * sp;
          a.vy = Math.sin(na) * sp;
        }
        if (a.x < (-DX + 5) * T || a.x > (TW - DX - 5) * T) a.vx *= -1;
        if (a.y < (-DY + 5) * T || a.y > (TH - DY - 5) * T) a.vy *= -1;
        continue;
      }
      if (a.kind === 'duck' || a.kind === 'fish') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.timer = rand(1.5, 4.2);
          const ang = Math.atan2(a.homeY - a.y, a.homeX - a.x) + rand(-1.3, 1.3);
          const sp = a.kind === 'fish' ? rand(10, 20) : rand(6, 13);
          a.vx = Math.cos(ang) * sp;
          a.vy = Math.sin(ang) * sp;
          a.ang = ang;
        }
        const nx = a.x + a.vx * dt;
        const ny = a.y + a.vy * dt;
        if (this.world.tt(Math.floor(nx / T), Math.floor(ny / T)) === 6) {
          a.x = nx;
          a.y = ny;
        } else {
          a.vx = -a.vx;
          a.vy = -a.vy;
          a.ang = Math.atan2(a.vy, a.vx);
        }
        continue;
      }
      a.timer -= dt;
      const dToP = Math.hypot(this.player.x - a.x, this.player.y - a.y);
      if ((a.kind === 'deer' || a.kind === 'rabbit' || a.kind === 'coyote') && dToP < (a.kind === 'rabbit' ? 54 : 68)) {
        const flee = Math.atan2(a.y - this.player.y, a.x - this.player.x);
        const fleeSp = a.kind === 'rabbit' ? 76 : a.kind === 'coyote' ? 68 : 65;
        a.vx = Math.cos(flee) * fleeSp;
        a.vy = Math.sin(flee) * fleeSp;
        a.ang = flee;
      } else if (a.timer <= 0) {
        a.timer = rand(1.8, 4.8);
        if (Math.random() < 0.42) {
          a.vx = 0;
          a.vy = 0;
        } else {
          const ang = Math.atan2(a.homeY - a.y, a.homeX - a.x) + rand(-1.5, 1.5);
          const sp = a.kind === 'cow' || a.kind === 'bull' ? 12 : a.kind === 'rabbit' ? 28 : 22;
          a.vx = Math.cos(ang) * sp;
          a.vy = Math.sin(ang) * sp;
          a.ang = ang;
        }
      }
      const res = this.moveWithCollision(a.x, a.y, a.vx * dt, a.vy * dt, 3.5, false);
      a.x = res.x;
      a.y = res.y;
    }
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || this.bulletBlocked(b.x, b.y)) {
        this.spawnParticle(b.x, b.y, rand(-25, 25), rand(-25, 25), '#ffd166', 1.8, 0.16, 'spark');
        this.bullets.splice(i, 1);
        continue;
      }
      if (b.from === 'player') {
        let hit = false;
        for (const e of this.enemies) {
          if (e.dead || e.detained) continue;
          if (this.isSecurityForcePlayer() && (e.faction === 'pol' || e.faction === 'mil')) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < 8) {
            this.damageEnemy(e, b.d, 'player');
            hit = true;
            break;
          }
        }
        if (hit) {
          this.bullets.splice(i, 1);
          continue;
        }
        // Allow shooting civilian NPCs (sandbox style) with wanted star consequence
        for (const n of this.npcs) {
          if (n.dead) continue;
          if (Math.hypot(n.x - b.x, n.y - b.y) < 7.5) {
            n.dead = 1;
            const corpse: Corpse = {
              x: n.x,
              y: n.y,
              col: n.col,
              pants: n.pants,
              name: n.nm || 'Ciudadano',
              loot: { money: 20 + Math.floor(Math.random() * 45) },
              ang: Math.atan2(b.vy, b.vx),
            };
            this.corpses.push(corpse);
            this.dispatchAmbulance2D(corpse);
            for (let k = 0; k < 6; k++) {
              this.spawnParticle(n.x, n.y, rand(-45, 45), rand(-45, 45), '#dc2626', 2.1, 0.35, 'blood');
            }
            this.audio.playHit();
            this.raiseWanted(1, 'Agresión armada en vía pública');
            this.toast(`Disparaste a ${n.nm || 'un ciudadano'}`, 'bad');
            hit = true;
            break;
          }
        }
        if (hit) {
          this.bullets.splice(i, 1);
          continue;
        }
        for (const v of this.vehicles) {
          if (v === this.player.veh) continue;
          if (Math.hypot(v.x - b.x, v.y - b.y) < v.wid * 0.75) {
            v.hp -= b.d * 0.7;
            this.spawnParticle(b.x, b.y, rand(-35, 35), rand(-35, 35), '#ffd166', 2, 0.2, 'spark');
            if (v.hp <= 0) {
              this.explodeAt(v.x, v.y, 70);
              v.hp = v.mx * 0.15;
            }
            hit = true;
            break;
          }
        }
        if (hit) {
          this.bullets.splice(i, 1);
          continue;
        }
      } else {
        // Allied police/military backup bullets hit bandits & criminals cleanly
        if (b.from === 'pol' || b.from === 'mil') {
          let hitHostile = false;
          for (const e of this.enemies) {
            if (e.dead || e.detained || e.cuffed || e.radioFollow) continue;
            if (e.faction !== 'bandit' && e.faction !== 'sierra' && e.faction !== 'dealer') continue;
            if (Math.hypot(e.x - b.x, e.y - b.y) < 7.5) {
              this.damageEnemy(e, b.d, b.from);
              hitHostile = true;
              break;
            }
          }
          if (hitHostile) {
            this.bullets.splice(i, 1);
            continue;
          }
          // Skip friendly-fire on the player when police/military, on duty, or not wanted
          if (this.isSecurityForcePlayer() || this.player.wanted === 0) continue;
        }
        if (!this.player.dead && Math.hypot(this.player.x - b.x, this.player.y - b.y) < 6.5) {
          this.damagePlayer(b.d, b.from === 'pol' ? 'Fuego policial' : b.from === 'mil' ? 'Fuego militar' : 'Tiroteo en Madera');
          this.bullets.splice(i, 1);
        }
      }
    }
  }

  private updateGrenades(dt: number) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= Math.exp(-1.5 * dt);
      g.vy *= Math.exp(-1.5 * dt);
      g.vz -= 220 * dt;
      g.z += g.vz * dt;
      if (g.z < 0) {
        g.z = 0;
        g.vz *= -0.4;
      }
      g.t -= dt;
      if (g.t <= 0) {
        this.explodeAt(g.x, g.y, 78);
        this.grenades.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.t -= dt;
      if (pt.t <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updatePickups() {
    for (let i = this.worldItems.length - 1; i >= 0; i--) {
      const it = this.worldItems[i];
      if (Math.hypot(it.x - this.player.x, it.y - this.player.y) < 16) {
        this.inv[it.k] = (this.inv[it.k] || 0) + it.q;
        this.audio.playCoin();
        this.addFloating(it.x, it.y - 8, it.k === 'money' ? `+$${it.q}` : `+${it.q} ${it.k}`, '#38d36e');
        this.worldItems.splice(i, 1);
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    c: string,
    s: number,
    mt: number,
    kind?: Particle['kind']
  ) {
    if (this.particles.length > 260) this.particles.shift();
    this.particles.push({ x, y, vx, vy, t: mt, mt, c, s, kind });
  }

  private addFloating(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({ x, y, vy: -18, text, color, life: 0.9, maxLife: 0.9 });
  }

  private toast(text: string, tone: ToastMsg['tone'] = 'info') {
    const id = this.toastId++;
    this.toasts = [...this.toasts.slice(-2), { id, text, tone }];
    setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
    }, 3400);
  }

  private addNews(text: string) {
    const hh = String(Math.floor(this.dayTimeMin / 60)).padStart(2, '0');
    const mm = String(Math.floor(this.dayTimeMin % 60)).padStart(2, '0');
    this.posts.unshift({
      id: `n_${Date.now()}_${Math.random()}`,
      author: 'Alerta Ciudad Madera',
      text,
      time: `${hh}:${mm}`,
      likes: 1,
      isNews: true,
    });
    if (this.posts.length > 25) this.posts.pop();
    this.unreadSocial++;
  }

  private addXp(amount: number) {
    this.player.xp += amount;
    if (this.player.role === 'pol') {
      const nextRank = Math.min(POLICE_RANKS.length - 1, Math.floor(this.player.xp / 100));
      if (nextRank > this.player.polRank) {
        this.player.polRank = nextRank;
        this.toast(`¡Ascenso policial! Nuevo rango: ${POLICE_RANKS[nextRank]}`, 'good');
        this.audio.playCoin();
      }
    } else if (this.player.role === 'mil') {
      const nextRank = Math.min(MIL_RANKS.length - 1, Math.floor(this.player.xp / 100));
      if (nextRank > this.player.milRank) {
        this.player.milRank = nextRank;
        this.toast(`¡Ascenso militar! Nuevo rango: ${MIL_RANKS[nextRank]}`, 'good');
        this.audio.playCoin();
      }
    }
  }

  private updateNearbyAction() {
    this.nearbyAction = null;
    const p = this.player;

    if (p.veh) {
      // Gas station refueling while inside vehicle
      const gas = this.world.gasStations.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < 58);
      if (gas) {
        this.nearbyAction = {
          text: '[E] Cargar gasolina',
          x: gas.x,
          y: gas.y - 12,
          run: () => this.openGasPanel(gas.name),
        };
        return;
      }
      const tal = this.world.shops.find((s) => s.k === 'tal');
      if (tal && Math.hypot(tal.x * T - p.x, tal.y * T - p.y) < 62) {
        this.nearbyAction = {
          text: '[E] Taller mecánico',
          x: tal.x * T,
          y: tal.y * T - 12,
          run: () => this.openShopPanel(tal),
        };
      }
      return;
    }

    // 1. Cuff / escort / load into patrol / book nearby suspect when on duty
    const cuffedSuspect = this.enemies.find((e) => !e.dead && !e.detained && e.cuffed && Math.hypot(e.x - p.x, e.y - p.y) < 42);
    if (cuffedSuspect) {
      if (Math.hypot(p.x - 69 * T, p.y - 145 * T) < 66 || Math.hypot(p.x - 117 * T, p.y - 143 * T) < 66) {
        this.nearbyAction = {
          text: '[E] Ingresar detenido a celda',
          x: cuffedSuspect.x,
          y: cuffedSuspect.y,
          run: () => this.bookSuspect(cuffedSuspect),
        };
        return;
      }
      const nearPatrol = this.vehicles.find(
        (v) => (v.kind === 'pol' || v.kind === 'mil') && Math.hypot(v.x - p.x, v.y - p.y) < 58
      );
      if (nearPatrol) {
        this.nearbyAction = {
          text: '[E] Subir detenido a patrulla y trasladar',
          x: cuffedSuspect.x,
          y: cuffedSuspect.y,
          run: () => this.bookSuspect(cuffedSuspect, true),
        };
        return;
      }
    }

    if (this.isSecurityForcePlayer()) {
      const target = this.enemies.find(
        (e) =>
          !e.dead &&
          !e.detained &&
          !e.cuffed &&
          !e.radioFollow &&
          (e.faction === 'bandit' || e.faction === 'sierra' || e.faction === 'dealer') &&
          Math.hypot(e.x - p.x, e.y - p.y) < 52
      );
      if (target) {
        this.nearbyAction = {
          text:
            target.faction === 'dealer'
              ? `[E] Arrestar vendedor: ${target.name || 'Sospechoso'}`
              : `[E] Esposar sospechoso`,
          x: target.x,
          y: target.y,
          run: () => this.cuffEnemy(target),
        };
        return;
      }
    } else {
      // Civilian players can trade substances directly with street dealers
      const dealer = this.enemies.find(
        (e) => !e.dead && !e.detained && !e.cuffed && e.faction === 'dealer' && Math.hypot(e.x - p.x, e.y - p.y) < 42
      );
      if (dealer) {
        this.nearbyAction = {
          text: `[E] Negociar con ${dealer.name || 'Vendedor'} (Mafia)`,
          x: dealer.x,
          y: dealer.y,
          run: () => this.openDealerPanel(dealer),
        };
        return;
      }
    }

    // 1b. Military base gate checkpoint (Cuartel Militar)
    if (Math.hypot(p.x - 130 * T, p.y - 145.5 * T) < 44) {
      this.nearbyAction = {
        text: this.milGateOpen ? '[E] Cerrar retén militar' : '[E] Abrir retén militar',
        x: 130 * T,
        y: 145.5 * T,
        run: () => this.toggleMilGate(),
      };
      return;
    }

    // 2. Home & enterable building interior lootable objects
    if (p.inHome) {
      const ho = this.homeObjects.find((o) => Math.hypot(o.x - p.x, o.y - p.y) < 26);
      if (ho) {
        this.nearbyAction = {
          text: `[E] ${ho.l}`,
          x: ho.x,
          y: ho.y,
          run: () => this.interactHomeObject(ho),
        };
        return;
      }
    } else if (p.insideBuildingId >= 0) {
      const intr = this.interiors.get(p.insideBuildingId);
      if (intr) {
        let bestIt: InteriorLootDef | null = null;
        let bestD = 26;
        for (const it of intr.loot) {
          if (this.collectedLootIds.has(it.id)) continue;
          const d = Math.hypot(intr.cx + it.ox - p.x, intr.cy + it.oy - p.y);
          if (d < bestD) {
            bestD = d;
            bestIt = it;
          }
        }
        if (bestIt) {
          const item = bestIt;
          this.nearbyAction = {
            text:
              item.kind === 'med'
                ? `[E] Tomar ${item.label} (+HP)`
                : item.kind === 'ammo'
                ? `[E] Tomar ${item.label}`
                : `[E] Robar ${item.label} (+$${item.value})`,
            x: intr.cx + item.ox,
            y: intr.cy + item.oy,
            run: () => this.collectInteriorLoot2D(intr, item),
          };
          return;
        }
      }
    }

    // 3. Police & Military HQ facilities
    for (const f of this.world.polFacilities) {
      if (Math.hypot(f.door.x - p.x, f.door.y - p.y) < 28) {
        this.nearbyAction = {
          text: `[E] ${f.name} (Policía)`,
          x: f.door.x,
          y: f.door.y,
          run: () => this.openPolicePanel(),
        };
        return;
      }
    }
    for (const f of this.world.milFacilities) {
      if (Math.hypot(f.door.x - p.x, f.door.y - p.y) < 28) {
        this.nearbyAction = {
          text: `[E] ${f.name} (Ejército)`,
          x: f.door.x,
          y: f.door.y,
          run: () => this.openMilitaryPanel(),
        };
        return;
      }
    }

    // 4. Property lots
    const lot = this.properties.find((l) => Math.hypot((l.x + 2.5) * T - p.x, (l.y + 4) * T - p.y) < 42);
    if (lot) {
      this.nearbyAction = {
        text: `[E] ${lot.name}`,
        x: (lot.x + 2.5) * T,
        y: (lot.y + 2) * T,
        run: () => this.openPropertyPanel(lot),
      };
      return;
    }

    // 5. Shops & venues
    for (const s of this.world.shops) {
      const sx = s.x * T + 8;
      const sy = s.y * T + 8;
      if (Math.hypot(sx - p.x, sy - p.y) < (s.k === 'car' || s.k === 'gas' || s.k === 'aserradero' || s.k === 'yonke' ? 46 : 30)) {
        this.nearbyAction = {
          text: `[E] ${s.n}`,
          x: sx,
          y: sy,
          run: () => this.openShopPanel(s),
        };
        return;
      }
    }

    // 6. Nearby vehicle prompt
    const nearCar = this.findNearestVehicle(36);
    if (nearCar) {
      this.nearbyAction = {
        text: `[F] Subir · ${nearCar.label || CAR_TYPES[nearCar.kind]?.label || 'Auto'}`,
        x: nearCar.x,
        y: nearCar.y,
        run: () => this.toggleVehicle(),
      };
      return;
    }

    // 7. Talk to nearby NPC
    const nearNpc = this.npcs.find((n) => !n.dead && Math.hypot(n.x - p.x, n.y - p.y) < 26);
    if (nearNpc) {
      this.nearbyAction = {
        text: `[E] Hablar · ${nearNpc.nm}`,
        x: nearNpc.x,
        y: nearNpc.y,
        run: () => this.talkToNpc(nearNpc),
      };
    }
  }

  private findNearestVehicle(maxDist: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    return best;
  }

  private toggleVehicle() {
    if (this.player.veh) {
      this.exitVehicle(false);
    } else {
      const v = this.findNearestVehicle(42);
      if (!v) {
        this.toast('No hay vehículo cerca', 'info');
        return;
      }
      this.player.veh = v;
      v.isTraffic = false;
      this.player.crouching = false;
      this.player.sniperMode = false;
      this.aimToggle = false;
      this.rightMouseDown = false;
      this.resize();
      this.audio.playDoor();
      this.toast(`Conduciendo ${v.label || CAR_TYPES[v.kind]?.label}`, 'info');
      if (!v.owned && v.kind !== 'pol' && v.kind !== 'mil' && Math.random() < 0.35 && inCity(v.x / T, v.y / T)) {
        this.raiseWanted(1, 'Robo de vehículo');
      }
      this.pushHud();
    }
  }

  private exitVehicle(forced: boolean) {
    const v = this.player.veh;
    if (!v) return;
    const ox = v.x + Math.cos(v.a - Math.PI / 2) * (v.wid + 6);
    const oy = v.y + Math.sin(v.a - Math.PI / 2) * (v.wid + 6);
    this.player.x = this.isSolidTile(ox, oy, true) ? v.x : ox;
    this.player.y = this.isSolidTile(ox, oy, true) ? v.y : oy;
    this.player.veh = null;
    this.player.swimming = this.world.tt(Math.floor(this.player.x / T), Math.floor(this.player.y / T)) === 6;
    v.siren = 0;
    this.audio.updateEngine(false, 0, 0);
    this.audio.updateSiren(false, 0);
    if (!forced) this.audio.playDoor();
    this.pushHud();
  }

  private honk() {
    if (!this.player.veh) return;
    this.audio.playHorn();
    for (const n of this.npcs) {
      if (!n.dead && Math.hypot(n.x - this.player.x, n.y - this.player.y) < 90) {
        n.say = { t: '¡Fíjese!', l: 1.8 };
      }
    }
  }

  private toggleLights() {
    if (!this.player.veh) return;
    this.player.veh.lights = this.player.veh.lights ? 0 : 1;
    this.audio.playUi();
    this.toast(this.player.veh.lights ? 'Luces encendidas' : 'Luces apagadas', 'info');
  }

  private toggleSiren() {
    const v = this.player.veh;
    if (!v || (v.kind !== 'pol' && v.kind !== 'amb')) return;
    v.siren = v.siren ? 0 : 1;
    this.toast(v.siren ? 'Sirena activada' : 'Sirena apagada', 'info');
  }

  private toggleTransmission() {
    const v = this.player.veh;
    if (!v) return;
    v.trans = v.trans === 'auto' ? 'manual' : 'auto';
    this.toast(`Transmisión: ${v.trans === 'auto' ? 'Automática' : 'Manual (usa [ y ])'}`, 'info');
  }

  private shiftGear(dir: number) {
    const v = this.player.veh;
    if (!v) return;
    v.trans = 'manual';
    v.gear = clamp(v.gear + dir, -1, 5);
    this.audio.playUi();
    this.pushHud();
  }

  public setVehicleGear(gear: number) {
    const v = this.player.veh;
    if (!v) return;
    v.trans = 'manual';
    v.gear = clamp(Math.round(gear), -1, 5);
    this.audio.playUi();
    this.pushHud();
  }

  private cycleRadio() {
    const name = this.audio.cycleStation();
    this.toast(`Radio: ${name}`, 'info');
    this.pushHud();
  }

  private nextRadioSong() {
    if (this.audio.getCustomSongs().length > 0 && this.audio.isCustomStation()) {
      this.audio.nextCustomSong();
      this.toast(`♪ ${this.audio.getStationName()}`, 'info');
      this.pushHud();
    } else {
      this.cycleRadio();
    }
  }

  public openRadioPanel() {
    const songs = this.audio.getCustomSongs();
    const curStation = this.audio.getStationIndex();
    const curSongIdx = this.audio.getCurrentCustomIndex();
    const options: PanelOption[] = [
      {
        label: 'Apagar Radio',
        variant: curStation === 0 ? 'primary' : 'default',
        onClick: () => {
          this.audio.setStation(0);
          this.pushHud();
          this.openRadioPanel();
        },
      },
      ...RADIO_STATIONS.map((st, idx) => ({
        label: st.n,
        sublabel: 'Estación local de Ciudad Madera',
        variant: (curStation === idx + 1 ? 'primary' : 'default') as PanelOption['variant'],
        onClick: () => {
          this.audio.setStation(idx + 1);
          this.pushHud();
          this.openRadioPanel();
        },
      })),
      {
        label: 'Cargar canciones desde tu dispositivo (.mp3 / .m4a / .ogg)',
        sublabel: 'También puedes meter canciones en la carpeta canciones-radio/ antes de compilar el APK',
        variant: 'accent',
        onClick: () => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm';
          input.multiple = true;
          input.onchange = () => {
            if (input.files && input.files.length > 0) {
              this.audio.addCustomSongs(input.files);
              this.toast(`Añadidas ${input.files.length} canción(es) a Tu Radio`, 'good');
              this.pushHud();
              this.openRadioPanel();
            }
          };
          input.click();
        },
      },
      ...songs.map((song, idx) => ({
        label: `♪ ${song.name}`,
        sublabel: 'Tu Radio (canciones-radio)',
        variant: (
          this.audio.isCustomStation() && curSongIdx === idx ? 'primary' : 'default'
        ) as PanelOption['variant'],
        onClick: () => {
          this.audio.playCustomSongAt(idx);
          this.pushHud();
          this.openRadioPanel();
        },
      })),
    ];

    this.openPanel({
      id: 'radio',
      title: 'Radio y Canciones',
      subtitle: `Actual: ${this.audio.getStationName()}`,
      description:
        songs.length > 0
          ? `${songs.length} canción(es) listas en Tu Radio.`
          : 'Mete archivos .mp3/.m4a/.ogg en canciones-radio/ antes de hacer el APK o cárgalos aquí.',
      options,
    });
  }

  private cycleLockTarget() {
    const cands = this.enemies
      .filter(
        (e) =>
          !e.dead &&
          !e.detained &&
          !e.cuffed &&
          !this.isFriendlySecurity(e) &&
          Math.hypot(e.x - this.player.x, e.y - this.player.y) < 220
      )
      .sort((a, b) => {
        const ha = a.faction === 'bandit' || a.faction === 'sierra' ? 0 : 60;
        const hb = b.faction === 'bandit' || b.faction === 'sierra' ? 0 : 60;
        return (
          Math.hypot(a.x - this.player.x, a.y - this.player.y) +
          ha -
          (Math.hypot(b.x - this.player.x, b.y - this.player.y) + hb)
        );
      });
    if (!cands.length) {
      this.lockTarget = null;
      this.toast('Sin objetivos cercanos', 'info');
      return;
    }
    const idx = this.lockTarget ? cands.indexOf(this.lockTarget) : -1;
    this.lockTarget = cands[(idx + 1) % cands.length];
    this.toast(`Objetivo fijado: ${this.lockTarget.name || 'Sospechoso'}`, 'warn');
  }

  private interact() {
    if (this.nearbyAction) {
      this.audio.playUi();
      this.nearbyAction.run();
    }
  }

  private talkToNpc(n: Npc) {
    const line =
      this.dayTimeMin / 60 >= 20 || this.dayTimeMin / 60 <= 5
        ? pick(['Ya es tarde, mejor regreso a casa.', 'Está muy tranquilo esta noche.', 'En Fiesta Disco hay buen ambiente.'])
        : pick([
            `Hola, soy ${n.nm}, trabajo de ${n.job}.`,
            '¿Ya fuiste a ver la Piña Monumental?',
            'En la sierra siempre hay buena madera… y bandidos.',
            'Si buscas chamba, pasa al Aserradero o a la Comandancia.',
            'Dicen que el Casino hoy anda pagando bien.',
          ]);
    n.say = { t: line, l: 4 };
    this.toast(`${n.nm}: "${line}"`, 'info');
  }

  private cuffEnemy(e: Enemy) {
    e.cuffed = true;
    e.say = { t: '¡Está bien, no dispares!', l: 4 };
    this.audio.playCuff();
    this.toast(`Esposaste a ${e.name}. Llévalo a celdas o súbelo a una patrulla.`, 'good');
    this.addXp(30);
    this.pushHud();
  }

  private bookSuspect(e: Enemy, viaPatrol = false) {
    e.detained = true;
    e.dead = 1;
    const isDealer = e.faction === 'dealer';
    const seizedUnits = e.dealerStash ? totalStashUnits(e.dealerStash) : 0;
    const pay = (viaPatrol ? 320 : 280) + (isDealer ? 140 + seizedUnits * 55 : 0);
    this.inv.money += pay;
    this.addXp(isDealer ? 95 : 65);
    if (isDealer) this.mafia.totalDealersArrested += 1;
    this.cases.unshift({
      id: `EXP-${100 + this.cases.length}`,
      suspect: e.name || 'Sospechoso',
      reason: isDealer
        ? `Venta de sustancias (${seizedUnits} ud. decomisadas)`
        : 'Alteración del orden / actividad armada',
      officer: this.player.name,
      day: this.day,
      hour: Math.floor(this.dayTimeMin / 60),
      minute: Math.floor(this.dayTimeMin % 60),
      agency: this.player.role === 'mil' ? 'mil' : 'pol',
      status: viaPatrol ? 'Detenido' : 'En celdas',
      fine: isDealer ? 550 + seizedUnits * 60 : 380,
    });
    this.audio.playCoin();
    this.toast(
      isDealer
        ? `Vendedor ${e.name || ''} remitido · Decomiso: ${seizedUnits} ud. (+$${pay})`
        : viaPatrol
          ? `Patrulla trasladó a ${e.name || 'detenido'} (+$${pay})`
          : `Detenido ingresado a celdas (+$${pay})`,
      'good'
    );
    this.addNews(
      isDealer
        ? `Operativo decomisó ${seizedUnits} sustancias a ${e.name || 'un vendedor'}.`
        : `La corporación arrestó a ${e.name || 'un sospechoso'} y abrió expediente.`
    );
    if (this.activeJob?.kind === 'arrest') this.completeJob();
    this.saveGame(true);
    this.pushHud();
  }

  private arrestPlayer(agency: 'pol' | 'mil' = 'pol') {
    this.arrestProgress = 0;
    const seized = totalStashUnits(this.mafia.substances);
    this.mafia.substances = { alcohol: 0, hierba: 0, polvo: 0 };
    const baseFine = Math.max(150, this.player.wanted * 140 + seized * 45);
    const fine = Math.min(this.inv.money, baseFine);
    this.inv.money -= fine;
    this.player.wanted = 0;
    this.player.veh = null;
    if (agency === 'mil') {
      this.player.x = 109 * T;
      this.player.y = 132 * T;
    } else {
      this.player.x = 73 * T;
      this.player.y = 131 * T;
    }
    this.player.bleeding = false;
    this.cases.unshift({
      id: `EXP-${100 + this.cases.length}`,
      suspect: this.player.name,
      reason: seized > 0 ? `Arresto y decomiso (${seized} sustancias)` : 'Alteración del orden / fuga',
      officer: agency === 'mil' ? 'Patrulla Militar' : 'Policía Municipal',
      day: this.day,
      hour: Math.floor(this.dayTimeMin / 60),
      minute: Math.floor(this.dayTimeMin % 60),
      agency,
      status: 'Liberado',
      fine,
    });
    this.audio.playCuff();
    const who = agency === 'mil' ? 'el Ejército' : 'la Policía';
    this.toast(
      seized > 0
        ? `¡Te arrestó ${who}! Multa: $${fine} · Decomisaron ${seized} sustancia(s).`
        : `¡Te arrestó ${who}! Multa: $${fine}. Liberado tras fianza.`,
      'bad'
    );
    this.addNews(`${agency === 'mil' ? 'Ejército' : 'Policía'} arrestó a ${this.player.name} en Ciudad Madera.`);
    this.saveGame(true);
    this.pushHud();
  }

  private toggleMilGate() {
    if (this.player.role !== 'mil' && !this.milGateOpen) {
      this.toast('Acceso restringido: necesitas ser Militar en servicio.', 'warn');
      return;
    }
    this.milGateOpen = !this.milGateOpen;
    for (let y = 144; y <= 147; y++) {
      this.world.setT(130, y, this.milGateOpen ? 3 : 15);
      this.world.redrawTile(130, y);
    }
    this.audio.playUi();
    this.toast(this.milGateOpen ? 'Retén militar abierto' : 'Retén militar cerrado', 'info');
  }

  public tryQuickArrest() {
    if (!this.player.onDuty) {
      this.player.role = this.player.role === 'mil' ? 'mil' : 'pol';
      this.player.onDuty = true;
      this.toast('Entraste en servicio para realizar arrestos.', 'info');
    }
    const cuffed = this.enemies.find((e) => !e.dead && !e.detained && e.cuffed && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 120);
    if (cuffed) {
      this.bookSuspect(cuffed, true);
      return;
    }
    const target = this.enemies.find(
      (e) =>
        !e.dead &&
        !e.detained &&
        !e.cuffed &&
        !e.radioFollow &&
        (e.faction === 'bandit' || e.faction === 'sierra' || e.faction === 'dealer') &&
        Math.hypot(e.x - this.player.x, e.y - this.player.y) < 76
    );
    if (target) {
      this.cuffEnemy(target);
      return;
    }
    this.toast('Acércate a un sospechoso o vendedor (<76m) para esposarlo.', 'warn');
  }

  public requestBackup(forceAgency?: 'pol' | 'mil') {
    const agency: 'pol' | 'mil' = forceAgency || (this.player.role === 'mil' ? 'mil' : 'pol');
    if (agency === 'pol') this.requestPoliceSupport();
    else this.requestMilitarySupport();
  }

  public requestPoliceSupport() {
    if (this.policeSupportCooldown > 0) {
      this.toast(`Central: espera ${Math.ceil(this.policeSupportCooldown)}s para nuevos refuerzos.`, 'warn');
      return;
    }
    this.policeSupportCooldown = 40;
    this.player.wanted = 0;
    const ang = this.player.ang + Math.PI;
    const vx = this.player.x + Math.cos(ang) * 42;
    const vy = this.player.y + Math.sin(ang) * 42;
    const car = this.spawnVehicle('pol', vx, vy, this.player.ang, false, 'Patrulla de Apoyo');
    car.siren = 1;
    car.lights = 1;
    for (let i = 0; i < 2; i++) {
      const off = this.spawnEnemy('pol', vx + (i === 0 ? -12 : 12), vy + 10, `Agente de Apoyo ${i + 1}`);
      off.radioFollow = true;
      off.radioFaction = 'pol';
      off.radioLife = 240;
      off.say = { t: '¡Central en camino, cubrimos!', l: 4 };
    }
    this.audio.playAlert();
    this.toast('Central: patrulla de apoyo y 2 agentes desplegados.', 'good');
    this.pushHud();
  }

  public requestMilitarySupport() {
    if (this.milSupportCooldown > 0) {
      this.toast(`Mando: espera ${Math.ceil(this.milSupportCooldown)}s para nuevos refuerzos.`, 'warn');
      return;
    }
    this.milSupportCooldown = 50;
    this.player.wanted = 0;
    const ang = this.player.ang + Math.PI;
    const vx = this.player.x + Math.cos(ang) * 48;
    const vy = this.player.y + Math.sin(ang) * 48;
    const humvee = this.spawnVehicle('mil', vx, vy, this.player.ang, false, 'Humvee de Refuerzo');
    humvee.lights = 1;
    for (let i = 0; i < 3; i++) {
      const s = this.spawnEnemy('mil', vx + (i - 1) * 14, vy + 12, `Soldado de Refuerzo ${i + 1}`);
      s.radioFollow = true;
      s.radioFaction = 'mil';
      s.radioLife = 260;
      s.say = { t: '¡Escuadra lista, a la orden!', l: 4 };
    }
    this.audio.playAlert();
    this.toast('Mando: Humvee y 3 soldados de refuerzo en posición.', 'good');
    this.pushHud();
  }

  private tryChopNearbyTree() {
    const px = Math.floor(this.player.x / T);
    const py = Math.floor(this.player.y / T);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (this.world.tt(px + dx, py + dy) === 2) {
          this.world.setT(px + dx, py + dy, 1);
          this.world.redrawTile(px + dx, py + dy);
          this.inv.wood += 2;
          this.addFloating((px + dx) * T + 8, (py + dy) * T, '+2 madera', '#c89756');
          this.audio.tone(140, 0.08, 'triangle', 0.05);
          return;
        }
      }
    }
  }

  private updateActiveJob(dt: number) {
    const j = this.activeJob;
    if (!j) return;
    j.elapsed = (j.elapsed || 0) + dt;
    if (j.timer != null) {
      j.timer -= dt;
      if (j.timer <= 0) {
        this.toast('Se agotó el tiempo de la misión', 'bad');
        this.activeJob = null;
        this.pushHud();
        return;
      }
    }
    if (j.kind === 'clear') {
      const rem = this.enemies.filter(
        (q) => !q.dead && !q.detained && !q.cuffed && q.faction === 'bandit' && Math.hypot(q.x - j.tx, q.y - j.ty) < 220
      );
      if (rem.length === 0) {
        this.completeJob();
        return;
      }
    }
    const d = Math.hypot(this.player.x - j.tx, this.player.y - j.ty);
    const hitRadius = j.missionType === 'race' || j.missionType === 'tour' || j.missionType === 'taxi' || j.missionType === 'delivery' ? 44 : 36;
    if ((j.kind === 'go' || j.kind === 'deliver' || j.kind === 'inspect') && d < hitRadius) {
      if (j.checkpoints && j.checkpoints.length > 1) {
        const nextIdx = (j.stepIndex ?? 0) + 1;
        if (nextIdx < j.checkpoints.length) {
          j.stepIndex = nextIdx;
          const cp = j.checkpoints[nextIdx];
          j.tx = cp.tx * T + 8;
          j.ty = cp.ty * T + 8;
          j.desc = `Siguiente: ${cp.label}`;
          if (j.checkpointBonus && j.checkpointBonus > 0) {
            this.inv.money += j.checkpointBonus;
            this.addFloating(this.player.x, this.player.y - 14, `+$${j.checkpointBonus}`, '#f5b841');
          }
          this.audio.playCoin();
          this.toast(`Punto ${nextIdx}/${j.checkpoints.length}: ${cp.label}`, 'good');
          this.pushHud();
          return;
        }
      }
      this.completeJob();
    }
  }

  private completeJob() {
    const j = this.activeJob;
    if (!j) return;
    if (this.storySession && j.id === this.storySession.chapter.id) {
      const doneCh = this.storySession.chapter;
      const cb = this.storySession.onComplete;
      this.activeJob = null;
      this.audio.playCoin();
      this.toast(`Capítulo completado: ${doneCh.title}`, 'good');
      this.pushHud();
      cb(doneCh);
      return;
    }
    this.inv.money += j.reward;
    this.addXp(j.missionType === 'combat' || j.missionType === 'mafia' ? 85 : 60);
    if (j.missionType === 'mafia') {
      this.mafia.rep += 55;
      this.mafia.totalEarnings += j.reward;
    }
    if (
      j.missionType === 'race' ||
      j.missionType === 'taxi' ||
      j.missionType === 'delivery' ||
      j.missionType === 'combat' ||
      j.missionType === 'treasure' ||
      j.missionType === 'tour'
    ) {
      recordMissionCompletion(
        j.missionType,
        j.reward,
        j.elapsed,
        j.checkpoints?.length ?? 1
      );
    }
    this.audio.playCoin();
    this.addFloating(this.player.x, this.player.y - 14, `+$${j.reward}`, '#38d36e');
    this.toast(
      j.missionType === 'mafia'
        ? `¡Encargo de Mafia completado! (+$${j.reward} · +55 Respeto)`
        : `¡Completado! ${j.title} (+$${j.reward})`,
      'good'
    );
    this.activeJob = null;
    this.saveGame(true);
    this.pushHud();
  }

  private applyOutfit(idx: number) {
    const o = OUTFITS[idx];
    if (!o) return;
    this.player.pc = o.sh;
    this.player.pp = o.pp;
    this.player.ph = o.ph;
  }

  private buy(cost: number, onSuccess: () => void) {
    if (this.inv.money < cost) {
      this.toast(`Necesitas $${cost} (tienes $${this.inv.money})`, 'warn');
      return;
    }
    this.inv.money -= cost;
    this.audio.playCoin();
    onSuccess();
    this.saveGame(true);
    this.pushHud();
  }

  private openPanel(p: PanelState) {
    this.panelOpen = true;
    this.mouseDown = false;
    this.keys.clear();
    this.onPanel(p);
  }

  private interactHomeObject(ho: HomeObject) {
    if (ho.k === 'bed') {
      this.openPanel({
        id: 'generic',
        title: 'Tu Casa · Descansar',
        subtitle: 'Ciudad Madera',
        description: 'Dormir recupera toda tu salud, quita el sangrado y adelanta 6 horas.',
        options: [
          {
            label: 'Dormir 6 horas',
            sublabel: 'Salud 100% + Guardar partida',
            variant: 'primary',
            onClick: () => {
              this.player.hp = this.player.maxHp;
              this.player.bleeding = false;
              this.player.stamina = 100;
              this.dayTimeMin = (this.dayTimeMin + 360) % 1440;
              this.saveGame();
              this.toast('Descansaste y se guardó tu partida', 'good');
              this.closePanel();
            },
          },
          {
            label: 'Guardar partida ahora',
            onClick: () => {
              this.saveGame();
              this.toast('Partida guardada', 'good');
              this.closePanel();
            },
          },
        ],
      });
    } else if (ho.k === 'wd') {
      this.openWardrobePanel();
    } else {
      this.openStashPanel();
    }
  }

  private openStashPanel() {
    this.openPanel({
      id: 'stash',
      title: 'Baúl personal',
      subtitle: `Dinero en mano: $${this.inv.money} · En baúl: $${this.stash.money || 0}`,
      options: [
        {
          label: 'Guardar $200',
          disabled: this.inv.money < 200,
          onClick: () => {
            this.inv.money -= 200;
            this.stash.money = (this.stash.money || 0) + 200;
            this.audio.playUi();
            this.openStashPanel();
          },
        },
        {
          label: 'Retirar $200',
          disabled: (this.stash.money || 0) < 200,
          onClick: () => {
            this.stash.money = (this.stash.money || 0) - 200;
            this.inv.money += 200;
            this.audio.playUi();
            this.openStashPanel();
          },
        },
        {
          label: 'Guardar 1 venda',
          disabled: this.inv.band <= 0,
          onClick: () => {
            this.inv.band--;
            this.stash.band = (this.stash.band || 0) + 1;
            this.openStashPanel();
          },
        },
        {
          label: 'Retirar 1 venda',
          disabled: (this.stash.band || 0) <= 0,
          onClick: () => {
            this.stash.band = (this.stash.band || 0) - 1;
            this.inv.band++;
            this.openStashPanel();
          },
        },
      ],
    });
  }

  private openWardrobePanel() {
    this.openPanel({
      id: 'wardrobe',
      title: 'Boutique Claudia · Atuendos',
      subtitle: `Efectivo: $${this.inv.money}`,
      options: OUTFITS.map((o, idx) => {
        const owned = this.player.ownedOutfits.has(idx);
        return {
          label: owned ? `${o.n} · Equipar` : o.n,
          sublabel: owned ? 'Ya lo tienes en tu ropero' : 'Comprar y equipar',
          price: owned ? undefined : o.p,
          variant: owned ? 'primary' : 'default',
          onClick: () => {
            if (owned) {
              this.applyOutfit(idx);
              this.toast(`Atuendo equipado: ${o.n}`, 'good');
              this.closePanel();
            } else {
              this.buy(o.p, () => {
                this.player.ownedOutfits.add(idx);
                this.applyOutfit(idx);
                this.toast(`Compraste: ${o.n}`, 'good');
                this.closePanel();
              });
            }
          },
        };
      }),
    });
  }

  private openGasPanel(name: string) {
    const v = this.player.veh;
    this.openPanel({
      id: 'shop',
      title: name,
      subtitle: v ? `Combustible: ${Math.round(v.fuel)}%` : 'Estación de servicio',
      options: [
        {
          label: 'Llenar tanque',
          sublabel: 'Recarga gasolina al 100%',
          price: 45,
          variant: 'primary',
          disabled: !v || v.fuel >= 99,
          onClick: () =>
            this.buy(45, () => {
              if (v) v.fuel = 100;
              this.toast('Tanque lleno al 100%', 'good');
              this.closePanel();
            }),
        },
        {
          label: 'Reparación rápida',
          sublabel: 'Aumenta integridad del vehículo +40',
          price: 90,
          disabled: !v || v.hp >= v.mx,
          onClick: () =>
            this.buy(90, () => {
              if (v) v.hp = Math.min(v.mx, v.hp + 40);
              this.toast('Vehículo reparado', 'good');
              this.closePanel();
            }),
        },
      ],
    });
  }

  private openShopPanel(s: { k: string; n: string; x: number; y: number }) {
    if (s.k === 'home') {
      this.openStashPanel();
      return;
    }
    if (s.k === 'gas') {
      this.openGasPanel(s.n);
      return;
    }
    if (s.k === 'ropa') {
      this.openWardrobePanel();
      return;
    }
    if (s.k === 'arm') {
      this.openArmoryPanel(false);
      return;
    }
    if (s.k === 'car') {
      this.openDealershipPanel();
      return;
    }
    if (s.k === 'casino') {
      this.openCasinoPanel();
      return;
    }
    if (s.k === 'disco') {
      this.openDiscoPanel();
      return;
    }
    if (s.k === 'parcela') {
      this.openFarmPanel();
      return;
    }
    if (s.k === 'rancho') {
      this.openRanchPanel();
      return;
    }
    if (s.k === 'ferreteria') {
      this.openHardwarePanel();
      return;
    }
    if (s.k === 'aserradero') {
      this.openSawmillPanel();
      return;
    }
    if (s.k === 'yonke') {
      this.openYonkePanel();
      return;
    }
    if (s.k === 'tal') {
      this.openMechanicPanel();
      return;
    }
    if (s.k === 'hosp') {
      this.openPanel({
        id: 'hospital',
        title: 'Hospital General',
        subtitle: `HP: ${Math.round(this.player.hp)}/${this.player.maxHp}`,
        options: [
          {
            label: 'Atención médica completa',
            sublabel: 'Restaura 100% HP y detiene sangrado',
            price: 110,
            variant: 'primary',
            onClick: () =>
              this.buy(110, () => {
                this.player.hp = 100;
                this.player.bleeding = false;
                this.player.armHp = 100;
                this.player.legHp = 100;
                this.toast('¡Completamente recuperado!', 'good');
                this.closePanel();
              }),
          },
          {
            label: 'Comprar botiquín',
            price: 85,
            onClick: () =>
              this.buy(85, () => {
                this.inv.med++;
                this.toast('+1 botiquín', 'good');
              }),
          },
        ],
      });
      return;
    }
    if (s.k === 'farm') {
      this.openPanel({
        id: 'shop',
        title: 'Farmacia',
        subtitle: `Efectivo: $${this.inv.money}`,
        options: [
          { label: 'Venda (x2)', sublabel: 'Cura +28 HP y frena sangrado', price: 40, onClick: () => this.buy(40, () => { this.inv.band += 2; this.toast('+2 vendas', 'good'); }) },
          { label: 'Botiquín médico', sublabel: 'Cura +65 HP al instante', price: 85, onClick: () => this.buy(85, () => { this.inv.med++; this.toast('+1 botiquín', 'good'); }) },
          { label: 'Chaleco antibalas', sublabel: 'Protección +60%', price: 240, variant: 'accent', onClick: () => this.buy(240, () => { this.player.vest = Math.min(100, this.player.vest + 60); this.toast('Chaleco equipado', 'good'); }) },
        ],
      });
      return;
    }
    // Food / General stores
    this.openPanel({
      id: 'shop',
      title: s.n,
      subtitle: `Efectivo: $${this.inv.money}`,
      options: [
        {
          label: 'Combo del día',
          sublabel: 'Recupera +35 HP y resistencia',
          price: 35,
          variant: 'primary',
          onClick: () =>
            this.buy(35, () => {
              this.player.hp = Math.min(100, this.player.hp + 35);
              this.player.stamina = 100;
              this.toast('¡Qué rico! (+35 HP)', 'good');
            }),
        },
        {
          label: 'Carne seca (x2)',
          sublabel: 'Para llevar en la mochila',
          price: 45,
          onClick: () => this.buy(45, () => { this.inv.meat += 2; this.toast('+2 carne', 'good'); }),
        },
        {
          label: 'Venda de emergencia',
          price: 25,
          onClick: () => this.buy(25, () => { this.inv.band++; this.toast('+1 venda', 'good'); }),
        },
      ],
    });
  }

  private openArmoryPanel(freeForService: boolean) {
    const opts: PanelOption[] = [];
    for (const w of WEAPONS) {
      if (w.id <= 2) continue;
      const owned = this.player.ownedWeapons.has(w.id);
      const price = freeForService ? 0 : w.price || 200;
      opts.push({
        label: owned ? `${w.n} · Equipar` : w.n,
        sublabel: w.desc,
        price: owned ? undefined : price,
        badge: owned ? 'Tuya' : freeForService ? 'Servicio' : undefined,
        variant: owned ? 'primary' : 'default',
        onClick: () => {
          if (owned) {
            this.selectWeapon(w.id);
            this.closePanel();
          } else {
            this.buy(price, () => {
              this.player.ownedWeapons.add(w.id);
              if (w.mag) this.player.mags[w.id] = w.mag;
              if (w.g) this.inv.g += 3;
              this.selectWeapon(w.id);
              this.toast(`Obtuviste: ${w.n}`, 'good');
              this.openArmoryPanel(freeForService);
            });
          }
        },
      });
    }
    const ammoPacks: Array<{ k: AmmoKey; label: string; q: number; p: number }> = [
      { k: 'a9', label: 'Caja 9mm (+45)', q: 45, p: 45 },
      { k: 'a76', label: 'Caja 7.62 AK (+60)', q: 60, p: 90 },
      { k: 'a357', label: 'Caja .357 (+18)', q: 18, p: 75 },
      { k: 'a12', label: 'Cartuchos cal. 12 (+16)', q: 16, p: 65 },
      { k: 'a30', label: 'Balas .30-06 (+12)', q: 12, p: 85 },
    ];
    for (const a of ammoPacks) {
      opts.push({
        label: a.label,
        price: freeForService ? 0 : a.p,
        onClick: () =>
          this.buy(freeForService ? 0 : a.p, () => {
            this.inv[a.k] += a.q;
            this.toast(`+${a.q} munición`, 'good');
          }),
      });
    }
    const curW = WEAPONS[this.player.weaponId];
    if (curW && curW.mag) {
      for (const m of WEAPON_MODS) {
        const installed = (this.player.mods[curW.id] || []).includes(m.id);
        opts.push({
          label: `${m.name} (${curW.n})`,
          sublabel: m.desc,
          badge: installed ? 'Instalado' : undefined,
          price: installed ? undefined : freeForService ? 0 : m.price,
          disabled: installed,
          variant: 'accent',
          onClick: () =>
            this.buy(freeForService ? 0 : m.price, () => {
              const list = this.player.mods[curW.id] || [];
              list.push(m.id);
              this.player.mods[curW.id] = list;
              this.toast(`${m.name} instalado en ${curW.n}`, 'good');
              this.openArmoryPanel(freeForService);
            }),
        });
      }
    }
    this.openPanel({
      id: 'armory',
      title: freeForService ? 'Armería de Corporación' : 'Armería Ciudad Madera',
      subtitle: `Efectivo: $${this.inv.money} · Equipada: ${curW?.n || ''}`,
      options: opts,
    });
  }

  private openDealershipPanel() {
    const agency = this.world.shops.find((s) => s.k === 'car')!;
    const buyable = Object.entries(CAR_TYPES).filter(([, d]) => d.price > 0);
    this.openPanel({
      id: 'garage',
      title: 'Agencia de Autos Madera',
      subtitle: `Efectivo: $${this.inv.money}`,
      options: buyable.map(([k, def]) => ({
        label: def.label,
        sublabel: `Velocidad x${def.mul.toFixed(2)} · Resistencia ${def.hp}`,
        price: def.price,
        variant: k === 'sport' ? 'accent' : 'default',
        onClick: () =>
          this.buy(def.price, () => {
            const v = this.spawnVehicle(k as VehicleKind, (agency.x + rand(-1.5, 1.5)) * T, (agency.y + 3.2) * T, 0, true, def.label);
            this.player.veh = v;
            this.toast(`¡Compraste ${def.label}!`, 'good');
            this.closePanel();
          }),
      })),
    });
  }

  private openMechanicPanel() {
    const v = this.player.veh;
    const colors = ['#d92626', '#1e3a8a', '#166534', '#f5b841', '#18181b', '#f8fafc', '#ea580c'];
    this.openPanel({
      id: 'garage',
      title: 'Taller Mecánico',
      subtitle: v ? `${v.label} · HP ${Math.round(v.hp)}/${v.mx} · Gas ${Math.round(v.fuel)}%` : 'Trae un vehículo cerca',
      options: [
        {
          label: 'Reparación completa + gasolina',
          price: 120,
          variant: 'primary',
          disabled: !v,
          onClick: () =>
            this.buy(120, () => {
              if (v) {
                v.hp = v.mx;
                v.fuel = 100;
                v.nitro = 100;
              }
              this.toast('¡Como nuevo!', 'good');
              this.closePanel();
            }),
        },
        {
          label: 'Blindaje reforzado (+40 HP máx)',
          price: 380,
          disabled: !v,
          variant: 'accent',
          onClick: () =>
            this.buy(380, () => {
              if (v) {
                v.mx += 40;
                v.hp = v.mx;
              }
              this.toast('Blindaje instalado', 'good');
              this.closePanel();
            }),
        },
        {
          label: 'Cambio de pintura aleatoria',
          price: 80,
          disabled: !v,
          onClick: () =>
            this.buy(80, () => {
              if (v) v.c = pick(colors);
              this.toast('Nueva pintura aplicada', 'good');
            }),
        },
      ],
    });
  }

  private openCasinoPanel() {
    this.openPanel({
      id: 'casino',
      title: 'El Casino · Ciudad Madera',
      subtitle: `Efectivo: $${this.inv.money}`,
      description: 'Prueba tu suerte en la ruleta o en las máquinas tragamonedas.',
      options: [
        {
          label: 'Ruleta · Rojo / Negro ($100)',
          sublabel: '48% prob · Paga $200',
          price: 100,
          variant: 'primary',
          onClick: () =>
            this.buy(100, () => {
              if (Math.random() < 0.48) {
                this.inv.money += 200;
                this.toast('¡Ganaste en la ruleta! +$200', 'good');
              } else {
                this.toast('Salió el otro color. Suerte a la próxima.', 'warn');
              }
              this.openCasinoPanel();
            }),
        },
        {
          label: 'Tragamonedas ($50)',
          sublabel: 'Premio mayor hasta $350',
          price: 50,
          variant: 'accent',
          onClick: () =>
            this.buy(50, () => {
              const r = Math.random();
              if (r < 0.08) {
                this.inv.money += 350;
                this.toast('¡JACKPOT 777! +$350', 'good');
              } else if (r < 0.35) {
                this.inv.money += 90;
                this.toast('¡Ganaste $90!', 'good');
              } else {
                this.toast('Sin premio esta tirada.', 'info');
              }
              this.openCasinoPanel();
            }),
        },
      ],
    });
  }

  private openDiscoPanel() {
    this.openPanel({
      id: 'disco',
      title: 'Fiesta Disco',
      subtitle: 'Ambiente nocturno en Ciudad Madera',
      options: [
        {
          label: 'Bailar en la pista',
          sublabel: 'Luces + recupera energía + propinas',
          variant: 'primary',
          onClick: () => {
            this.discoTimer = 14;
            this.player.stamina = 100;
            this.inv.money += 30;
            this.audio.playCoin();
            this.toast('¡Tremendos pasos! (+$30 propinas)', 'good');
            this.closePanel();
          },
        },
      ],
    });
  }

  private openFarmPanel() {
    const desc =
      this.crop.stage === 0
        ? `Parcela vacía. Semillas disponibles: ${this.inv.seeds}`
        : this.crop.stage === 3
        ? '¡Cosecha lista! Recógela para ganar $320 y comida.'
        : `Creciendo... (${Math.ceil(this.crop.timer)}s restantes)`;
    this.openPanel({
      id: 'farm',
      title: 'Parcela de Cultivo',
      description: desc,
      options: [
        {
          label: 'Sembrar parcela',
          disabled: this.crop.stage !== 0 || this.inv.seeds <= 0,
          variant: 'primary',
          onClick: () => {
            this.inv.seeds--;
            this.crop = { stage: 1, timer: 25 };
            this.toast('¡Semillas plantadas!', 'good');
            this.closePanel();
          },
        },
        {
          label: 'Cosechar cultivo (+$320)',
          disabled: this.crop.stage !== 3,
          variant: 'accent',
          onClick: () => {
            this.crop = { stage: 0, timer: 0 };
            this.inv.money += 320;
            this.inv.meat += 2;
            this.audio.playCoin();
            this.toast('¡Cosecha vendida! +$320', 'good');
            this.closePanel();
          },
        },
        {
          label: 'Comprar bolsa de semillas (x2)',
          price: 40,
          onClick: () =>
            this.buy(40, () => {
              this.inv.seeds += 2;
              this.toast('+2 semillas', 'good');
              this.openFarmPanel();
            }),
        },
      ],
    });
  }

  private openRanchPanel() {
    this.openPanel({
      id: 'ranch',
      title: 'Rancho Los Pinos',
      subtitle: `Carne: ${this.inv.meat} · Madera: ${this.inv.wood}`,
      options: [
        {
          label: 'Subastar ganado (+$240)',
          sublabel: 'Vende un lote del corral',
          variant: 'primary',
          onClick: () => {
            this.inv.money += 240;
            this.audio.playCoin();
            this.toast('Ganado vendido en subasta (+$240)', 'good');
            this.closePanel();
          },
        },
        {
          label: 'Descansar en casa del rancho',
          onClick: () => {
            this.player.hp = 100;
            this.player.bleeding = false;
            this.dayTimeMin = (this.dayTimeMin + 240) % 1440;
            this.toast('Salud recuperada en el rancho', 'good');
            this.closePanel();
          },
        },
      ],
    });
  }

  private openHardwarePanel() {
    this.openPanel({
      id: 'shop',
      title: 'Ferretería El Constructor',
      subtitle: `Madera:${this.inv.wood} · Cemento:${this.inv.cement} · Acero:${this.inv.steel} · Vidrio:${this.inv.glass}`,
      options: [
        { label: 'Paquete madera (x6)', price: 90, onClick: () => this.buy(90, () => { this.inv.wood += 6; this.openHardwarePanel(); }) },
        { label: 'Bultos cemento (x5)', price: 110, onClick: () => this.buy(110, () => { this.inv.cement += 5; this.openHardwarePanel(); }) },
        { label: 'Varilla acero (x3)', price: 130, onClick: () => this.buy(130, () => { this.inv.steel += 3; this.openHardwarePanel(); }) },
        { label: 'Vidrio templado (x2)', price: 100, onClick: () => this.buy(100, () => { this.inv.glass += 2; this.openHardwarePanel(); }) },
        { label: 'Semillas de siembra (x3)', price: 55, onClick: () => this.buy(55, () => { this.inv.seeds += 3; this.openHardwarePanel(); }) },
      ],
    });
  }

  private openSawmillPanel() {
    this.openPanel({
      id: 'generic',
      title: 'Aserradero Don Chuy',
      subtitle: `Madera en mochila: ${this.inv.wood}`,
      options: [
        {
          label: 'Vender toda tu madera ($35 c/u)',
          disabled: this.inv.wood <= 0,
          variant: 'primary',
          onClick: () => {
            const gain = this.inv.wood * 35;
            this.inv.wood = 0;
            this.inv.money += gain;
            this.audio.playCoin();
            this.toast(`Madera vendida (+$${gain})`, 'good');
            this.closePanel();
          },
        },
      ],
    });
  }

  private openYonkePanel() {
    this.openPanel({
      id: 'yonke',
      title: 'Yonke La Chatarra',
      subtitle: `Efectivo: $${this.inv.money}`,
      options: [
        {
          label: 'Vender chatarra de vehículo cercano (+$180)',
          disabled: !this.findNearestVehicle(55) || this.findNearestVehicle(55)?.owned,
          variant: 'danger',
          onClick: () => {
            const v = this.findNearestVehicle(55);
            if (!v || v.owned) return;
            this.vehicles = this.vehicles.filter((x) => x !== v);
            this.inv.money += 180;
            this.audio.playCoin();
            this.toast('Vehículo vendido por chatarra (+$180)', 'good');
            this.closePanel();
          },
        },
      ],
    });
  }

  private openPropertyPanel(lot: PropertyLot) {
    if (!lot.owned) {
      this.openPanel({
        id: 'properties',
        title: lot.name,
        subtitle: `Terreno en venta · $${lot.price}`,
        description: `Compra este terreno para construir tu propia casa. Costo de obra: ${BUILD_COST.wood} madera, ${BUILD_COST.cement} cemento, ${BUILD_COST.steel} acero, ${BUILD_COST.glass} vidrio.`,
        options: [
          {
            label: 'Comprar terreno',
            price: lot.price,
            variant: 'primary',
            onClick: () =>
              this.buy(lot.price, () => {
                lot.owned = true;
                this.toast(`¡Compraste ${lot.name}!`, 'good');
                this.closePanel();
              }),
          },
        ],
      });
      return;
    }
    if (!lot.built) {
      const canBuild =
        this.inv.wood >= BUILD_COST.wood &&
        this.inv.cement >= BUILD_COST.cement &&
        this.inv.steel >= BUILD_COST.steel &&
        this.inv.glass >= BUILD_COST.glass;
      this.openPanel({
        id: 'properties',
        title: `${lot.name} · En construcción`,
        subtitle: `Tienes: ${this.inv.wood}/${BUILD_COST.wood} mad · ${this.inv.cement}/${BUILD_COST.cement} cem · ${this.inv.steel}/${BUILD_COST.steel} ace · ${this.inv.glass}/${BUILD_COST.glass} vid`,
        options: [
          {
            label: 'Construir casa',
            disabled: !canBuild,
            variant: 'primary',
            onClick: () => {
              this.inv.wood -= BUILD_COST.wood;
              this.inv.cement -= BUILD_COST.cement;
              this.inv.steel -= BUILD_COST.steel;
              this.inv.glass -= BUILD_COST.glass;
              lot.built = true;
              this.audio.playCoin();
              this.toast(`¡Tu casa en ${lot.name} está lista!`, 'good');
              this.closePanel();
            },
          },
        ],
      });
      return;
    }
    this.openPanel({
      id: 'properties',
      title: `${lot.name} · Mi Propiedad`,
      options: [
        {
          label: 'Descansar (Salud 100%)',
          variant: 'primary',
          onClick: () => {
            this.player.hp = 100;
            this.player.bleeding = false;
            this.toast('Salud al 100%', 'good');
            this.closePanel();
          },
        },
      ],
    });
  }

  private openPolicePanel() {
    const rankName = POLICE_RANKS[this.player.polRank] || 'Cadete';
    const isPol = this.player.role === 'pol';
    this.openPanel({
      id: 'police',
      title: 'Comandancia Municipal',
      subtitle: isPol ? `Rango: ${rankName} · XP: ${this.player.xp}` : 'Policía Municipal de Ciudad Madera',
      options: [
        {
          label: isPol ? (this.player.onDuty ? 'Salir de servicio' : 'Entrar en servicio') : 'Ingresar a la Policía',
          variant: 'primary',
          onClick: () => {
            this.player.role = 'pol';
            this.player.onDuty = isPol ? !this.player.onDuty : true;
            if (this.player.onDuty) {
              this.player.pc = '#1f4e8c';
              this.player.pp = '#0f172a';
              this.player.ph = '#172554';
              this.player.wanted = 0;
              this.toast(`En servicio como ${POLICE_RANKS[this.player.polRank]}`, 'good');
            } else {
              this.toast('Fuera de servicio', 'info');
            }
            this.closePanel();
          },
        },
        ...(isPol
          ? [
              {
                label:
                  this.policeSupportCooldown > 0
                    ? `Refuerzos policiales (${Math.ceil(this.policeSupportCooldown)}s)`
                    : 'Solicitar refuerzos · patrulla + 2 agentes',
                sublabel: 'Acuden a cubrirte y combatir hostiles',
                disabled: this.policeSupportCooldown > 0,
                variant: 'accent' as const,
                onClick: () => {
                  this.requestPoliceSupport();
                  this.closePanel();
                },
              },
              {
                label: 'Pedir llamada de radio',
                sublabel: 'Misión policial con recompensa',
                onClick: () => {
                  this.dispatchRadioCallout('pol');
                  this.closePanel();
                },
              },
              {
                label: 'Solicitar Patrulla Municipal',
                onClick: () => {
                  const v = this.spawnVehicle('pol', 76 * T, 134 * T, -Math.PI / 2, true, 'Patrulla Asignada');
                  this.player.veh = v;
                  this.toast('Patrulla lista', 'good');
                  this.closePanel();
                },
              },
              {
                label: 'Armería Policial (Gratis)',
                onClick: () => this.openArmoryPanel(true),
              },
            ]
          : []),
        {
          label: `Expedientes de detención (${this.cases.length})`,
          onClick: () => this.openCasesPanel(),
        },
      ],
    });
  }

  private openMilitaryPanel() {
    const rankName = MIL_RANKS[this.player.milRank] || 'Recluta';
    const isMil = this.player.role === 'mil';
    this.openPanel({
      id: 'military',
      title: 'Cuartel Militar',
      subtitle: isMil ? `Rango: ${rankName} · XP: ${this.player.xp}` : 'Ejército en Ciudad Madera',
      options: [
        {
          label: isMil ? (this.player.onDuty ? 'Salir de servicio' : 'Entrar en servicio') : 'Enlistarse al Ejército',
          variant: 'primary',
          onClick: () => {
            this.player.role = 'mil';
            this.player.onDuty = isMil ? !this.player.onDuty : true;
            if (this.player.onDuty) {
              this.player.pc = '#4a5a3a';
              this.player.pp = '#2f3d23';
              this.player.ph = '#364528';
              this.player.wanted = 0;
              this.toast(`En servicio militar como ${MIL_RANKS[this.player.milRank]}`, 'good');
            }
            this.closePanel();
          },
        },
        ...(isMil
          ? [
              {
                label:
                  this.milSupportCooldown > 0
                    ? `Refuerzos militares (${Math.ceil(this.milSupportCooldown)}s)`
                    : 'Solicitar refuerzos · Humvee + 3 soldados',
                sublabel: 'Escuadra táctica de apoyo',
                disabled: this.milSupportCooldown > 0,
                variant: 'accent' as const,
                onClick: () => {
                  this.requestMilitarySupport();
                  this.closePanel();
                },
              },
              {
                label: 'Operación por radio',
                sublabel: 'Desplegar misión en la sierra',
                onClick: () => {
                  this.dispatchRadioCallout('mil');
                  this.closePanel();
                },
              },
              {
                label: 'Desplegar Humvee con torreta',
                onClick: () => {
                  const v = this.spawnVehicle('mil', 102 * T, 144 * T, -Math.PI / 2, true, 'Humvee Táctico');
                  this.player.veh = v;
                  this.toast('Humvee listo para operativo', 'good');
                  this.closePanel();
                },
              },
              {
                label: 'Armería Militar (Gratis)',
                onClick: () => this.openArmoryPanel(true),
              },
            ]
          : []),
      ],
    });
  }

  public openWalkiePanel() {
    const isPol = this.player.role === 'pol' && this.player.onDuty;
    const isMil = this.player.role === 'mil' && this.player.onDuty;
    const nearSuspect = this.enemies.find(
      (e) =>
        !e.dead &&
        !e.detained &&
        (e.faction === 'bandit' || e.faction === 'sierra') &&
        Math.hypot(e.x - this.player.x, e.y - this.player.y) < 120
    );
    this.openPanel({
      id: 'police',
      title: 'Walkie-Talkie · Central Táctica',
      subtitle: isMil
        ? `Ejército · ${MIL_RANKS[this.player.milRank] || 'Recluta'}`
        : isPol
        ? `Policía · ${POLICE_RANKS[this.player.polRank] || 'Cadete'}`
        : 'Canal de emergencia Ciudad Madera',
      options: [
        {
          label:
            this.policeSupportCooldown > 0
              ? `Refuerzos policiales (${Math.ceil(this.policeSupportCooldown)}s)`
              : 'Llamar refuerzos policiales',
          sublabel: 'Patrulla con sirena + 2 agentes aliados',
          disabled: this.policeSupportCooldown > 0,
          variant: 'primary',
          onClick: () => {
            this.requestPoliceSupport();
            this.closePanel();
          },
        },
        {
          label:
            this.milSupportCooldown > 0
              ? `Refuerzos militares (${Math.ceil(this.milSupportCooldown)}s)`
              : 'Llamar refuerzos militares',
          sublabel: 'Humvee + 3 soldados tácticos aliados',
          disabled: this.milSupportCooldown > 0,
          variant: 'accent',
          onClick: () => {
            this.requestMilitarySupport();
            this.closePanel();
          },
        },
        {
          label: nearSuspect
            ? nearSuspect.cuffed
              ? `Trasladar detenido: ${nearSuspect.name}`
              : `Esposar sospechoso: ${nearSuspect.name}`
            : 'Arrestar / Esposar sospechoso',
          sublabel: nearSuspect ? 'Operación inmediata' : 'Acércate a un sospechoso',
          disabled: !nearSuspect,
          onClick: () => {
            this.tryQuickArrest();
            this.closePanel();
          },
        },
        {
          label: 'Solicitar llamada de radio (Misión)',
          sublabel: isMil
            ? 'Operativo militar en la sierra'
            : isPol
              ? 'Servicio policial en la ciudad'
              : 'Solo disponible en servicio policial o militar',
          disabled: !isPol && !isMil,
          onClick: () => {
            this.dispatchRadioCallout(isMil ? 'mil' : 'pol');
            this.closePanel();
          },
        },
        {
          label: isPol ? 'Salir de servicio policial' : 'Entrar en servicio policial',
          onClick: () => {
            this.player.role = 'pol';
            this.player.onDuty = !isPol;
            if (this.player.onDuty) {
              this.player.pc = '#1f4e8c';
              this.player.pp = '#0f172a';
              this.player.ph = '#172554';
              this.player.wanted = 0;
              this.toast('En servicio como Policía Municipal', 'good');
            } else {
              this.toast('Fuera de servicio', 'info');
            }
            this.closePanel();
          },
        },
        {
          label: isMil ? 'Salir de servicio militar' : 'Entrar en servicio militar',
          onClick: () => {
            this.player.role = 'mil';
            this.player.onDuty = !isMil;
            if (this.player.onDuty) {
              this.player.pc = '#4a5a3a';
              this.player.pp = '#2f3d23';
              this.player.ph = '#364528';
              this.player.wanted = 0;
              this.toast('En servicio Militar', 'good');
            } else {
              this.toast('Fuera de servicio', 'info');
            }
            this.closePanel();
          },
        },
        {
          label: `Expedientes de detención (${this.cases.length})`,
          onClick: () => this.openCasesPanel(),
        },
      ],
    });
  }

  public openDealerPanel(dealer: Enemy) {
    const prices = getMafiaMarketPrices(this.day, this.mafia.rep);
    const options: PanelOption[] = [];

    for (const def of SUBSTANCE_LIST) {
      const mp = prices[def.id];
      const own = this.mafia.substances[def.id];
      const streetSell = Math.round(mp.sell * 1.12); // direct street buyer pays a +12% bonus
      options.push({
        label: `Vender ${def.icon} ${def.name} (tienes ${own})`,
        sublabel: `Te paga $${streetSell} c/u · Riesgo ${def.heat}★`,
        price: streetSell,
        disabled: own <= 0,
        variant: 'primary',
        onClick: () => {
          if (this.mafia.substances[def.id] <= 0) return;
          this.mafia.substances[def.id] -= 1;
          this.inv.money += streetSell;
          this.mafia.totalSales += 1;
          this.mafia.totalEarnings += streetSell;
          this.mafia.rep += def.id === 'polvo' ? 28 : def.id === 'hierba' ? 16 : 10;
          this.addXp(def.id === 'polvo' ? 30 : 18);
          this.audio.playCoin();
          this.addFloating(dealer.x, dealer.y - 12, `+$${streetSell}`, '#38d36e');
          dealer.say = { t: 'Trato hecho, cuídate de las patrullas.', l: 3 };
          if (Math.random() < (def.heat === 3 ? 0.42 : def.heat === 2 ? 0.25 : 0.14)) {
            this.raiseWanted(def.heat === 3 ? 2 : 1, `Venta clandestina de ${def.shortName}`);
          }
          this.toast(`Vendiste 1 ${def.name} por $${streetSell}`, 'good');
          this.saveGame(true);
          this.openDealerPanel(dealer);
        },
      });
    }

    for (const def of SUBSTANCE_LIST) {
      const mp = prices[def.id];
      const buyPrice = Math.round(mp.buy * 1.05);
      options.push({
        label: `Comprar ${def.icon} ${def.name}`,
        sublabel: `${def.desc}`,
        price: buyPrice,
        disabled: this.inv.money < buyPrice,
        onClick: () => {
          if (this.inv.money < buyPrice) return;
          this.inv.money -= buyPrice;
          this.mafia.substances[def.id] += 1;
          this.mafia.rep += 4;
          this.audio.playCoin();
          this.toast(`Compraste 1 ${def.name}`, 'info');
          this.saveGame(true);
          this.openDealerPanel(dealer);
        },
      });
    }

    options.push({
      label: 'Abrir Red completa de la Mafia',
      sublabel: 'Plazas, encargos, sobornos, escoltas y mayoreo',
      variant: 'accent',
      onClick: () => this.openMafiaPanel(),
    });

    this.openPanel({
      id: 'mafia',
      title: `Trato con ${dealer.name || 'Vendedor'}`,
      subtitle: `Rango Mafia: ${getMafiaRank(this.mafia.rep).name} · Efectivo: $${this.inv.money}`,
      description: 'Compra o vende alcohol clandestino, sustancia hierbosa o polvo blanco. Cuidado con la policía y el ejército.',
      options,
    });
  }

  public openMafiaPanel() {
    const rank = getMafiaRank(this.mafia.rep);
    const nextRank = MAFIA_RANKS.find((r) => r.minRep > this.mafia.rep);
    const prices = getMafiaMarketPrices(this.day, this.mafia.rep);
    const options: PanelOption[] = [];

    // Daily tribute collection from controlled plazas
    if (this.mafia.controlledPlazas.length > 0) {
      const dailyTribute = MAFIA_PLAZAS.filter((pl) => this.mafia.controlledPlazas.includes(pl.id)).reduce(
        (sum, pl) => sum + pl.tribute,
        0
      );
      const ready = this.mafia.lastTributeDay < this.day;
      options.push({
        label: ready ? `Cobrar tributo de tus plazas (+$${dailyTribute})` : 'Tributo diario ya cobrado',
        sublabel: `${this.mafia.controlledPlazas.length}/${MAFIA_PLAZAS.length} plazas bajo tu control`,
        variant: 'primary',
        disabled: !ready,
        onClick: () => {
          if (this.mafia.lastTributeDay >= this.day) return;
          this.mafia.lastTributeDay = this.day;
          this.inv.money += dailyTribute;
          this.mafia.totalEarnings += dailyTribute;
          this.mafia.rep += 25;
          this.audio.playCoin();
          this.toast(`Cobraste $${dailyTribute} de tributo de tus plazas`, 'good');
          this.saveGame(true);
          this.openMafiaPanel();
        },
      });
    }

    // Wholesale buy & street sell for all 3 substances
    for (const def of SUBSTANCE_LIST) {
      const mp = prices[def.id];
      const own = this.mafia.substances[def.id];
      const trendLabel = mp.trend === 'alza' ? '▲ Alza' : mp.trend === 'baja' ? '▼ Baja' : '• Estable';
      options.push({
        label: `Mayoreo: ${def.icon} ${def.name} (x3)`,
        sublabel: `Compra $${mp.buy} c/u · Venta $${mp.sell} c/u · ${trendLabel}`,
        price: mp.buy * 3,
        disabled: this.inv.money < mp.buy * 3,
        onClick: () => {
          const cost = mp.buy * 3;
          if (this.inv.money < cost) return;
          this.inv.money -= cost;
          this.mafia.substances[def.id] += 3;
          this.mafia.rep += 10;
          this.audio.playCoin();
          this.toast(`Compraste 3 ${def.name} al mayoreo`, 'good');
          this.saveGame(true);
          this.openMafiaPanel();
        },
      });
      options.push({
        label: `Vender todo: ${def.icon} ${def.shortName} (${own})`,
        sublabel: `Precio actual $${mp.sell} c/u (+${Math.round(rank.sellBonus * 100)}% rango)`,
        price: mp.sell * own,
        disabled: own <= 0,
        variant: 'accent',
        onClick: () => {
          if (own <= 0) return;
          const total = mp.sell * own;
          this.mafia.substances[def.id] = 0;
          this.inv.money += total;
          this.mafia.totalSales += own;
          this.mafia.totalEarnings += total;
          this.mafia.rep += own * (def.id === 'polvo' ? 24 : def.id === 'hierba' ? 14 : 8);
          this.addXp(own * 16);
          this.audio.playCoin();
          if (!this.isSecurityForcePlayer()) {
            const chance = Math.min(0.85, (def.heat * 0.16) + own * 0.05);
            if (Math.random() < chance) {
              this.raiseWanted(def.heat >= 3 ? 2 : 1, `Redada reportada: venta de ${def.shortName}`);
            }
          }
          this.toast(`Vendiste ${own} ${def.name} por $${total}`, 'good');
          this.saveGame(true);
          this.openMafiaPanel();
        },
      });
    }

    // Mafia contracts / missions
    options.push({
      label: 'Encargo: Entrega exprés del Sindicato',
      sublabel: 'Lleva el paquete al punto marcado · +$650 y +55 respeto',
      variant: 'primary',
      onClick: () => this.startMafiaContract('deliver'),
    });
    options.push({
      label: 'Encargo: Limpiar vendedor rival',
      sublabel: 'Elimina rivales que invaden la plaza · +$850 y +55 respeto',
      variant: 'danger',
      onClick: () => this.startMafiaContract('clear'),
    });

    // Hire armed mafia bodyguards
    const bribeCost = Math.max(200, this.player.wanted * 260);
    options.push({
      label: 'Pedir 2 escoltas / sicarios de la Mafia',
      sublabel: 'Te siguen y atacan enemigos armados en Ciudad Madera',
      price: 350,
      disabled: this.inv.money < 350 || this.mafiaEscortCooldown > 0,
      onClick: () => this.spawnMafiaEscort(),
    });

    // Bribe crooked contact to clear wanted stars
    options.push({
      label: this.player.wanted > 0 ? `Sobornar contacto (limpiar ${this.player.wanted}★)` : 'Sobornar contacto (sin búsqueda)',
      sublabel: 'Borra tu nivel de búsqueda policial y militar al instante',
      price: bribeCost,
      disabled: this.player.wanted === 0 || this.inv.money < bribeCost,
      variant: 'danger',
      onClick: () => {
        if (this.player.wanted === 0 || this.inv.money < bribeCost) return;
        this.inv.money -= bribeCost;
        this.player.wanted = 0;
        this.arrestProgress = 0;
        this.audio.playCoin();
        this.toast(`Contacto sobornado (-$${bribeCost}). Búsqueda limpia.`, 'good');
        this.saveGame(true);
        this.openMafiaPanel();
      },
    });

    // Control plazas
    for (const pl of MAFIA_PLAZAS) {
      const owned = this.mafia.controlledPlazas.includes(pl.id);
      const locked = this.mafia.rep < pl.minRep;
      options.push({
        label: owned ? `✅ ${pl.name} (Controlada)` : `Tomar plaza: ${pl.name}`,
        sublabel: owned
          ? `Tributo $${pl.tribute}/día · Clic para marcar GPS`
          : locked
            ? `Requiere ${pl.minRep} respeto · Tributo $${pl.tribute}/día`
            : `${pl.desc} · Tributo $${pl.tribute}/día`,
        price: owned ? undefined : pl.claimCost,
        disabled: !owned && (locked || this.inv.money < pl.claimCost),
        variant: owned ? 'accent' : 'default',
        onClick: () => {
          if (owned) {
            this.setWaypoint(pl.tx * T, pl.ty * T, pl.name);
            this.closePanel();
            return;
          }
          if (this.inv.money < pl.claimCost || this.mafia.rep < pl.minRep) return;
          this.inv.money -= pl.claimCost;
          this.mafia.controlledPlazas.push(pl.id);
          this.mafia.rep += 85;
          this.audio.playCoin();
          this.toast(`¡Tomaste el control de ${pl.name}! (+85 respeto)`, 'good');
          this.addNews(`El sindicato tomó control territorial de ${pl.name}.`);
          this.setWaypoint(pl.tx * T, pl.ty * T, pl.name);
          this.saveGame(true);
          this.openMafiaPanel();
        },
      });
    }

    const stashLabel = `${SUBSTANCES.alcohol.icon} ${this.mafia.substances.alcohol}  ${SUBSTANCES.hierba.icon} ${this.mafia.substances.hierba}  ${SUBSTANCES.polvo.icon} ${this.mafia.substances.polvo}`;
    this.openPanel({
      id: 'mafia',
      title: `Sindicato · ${rank.name}`,
      subtitle: `Respeto: ${this.mafia.rep}${nextRank ? `/${nextRank.minRep}` : ' (MÁX)'} · Ventas: ${this.mafia.totalSales}`,
      description: `Tu mercancía: ${stashLabel} · Plazas: ${this.mafia.controlledPlazas.length}/${MAFIA_PLAZAS.length} · Efectivo: $${this.inv.money}`,
      options,
    });
  }

  private startMafiaContract(kind: 'deliver' | 'clear') {
    const pt = pick(DEALER_SPAWN_POINTS);
    const tx = pt.tx * T;
    const ty = pt.ty * T;
    if (kind === 'clear') {
      for (let i = 0; i < 3; i++) {
        this.spawnDealer(tx + rand(-24, 24), ty + rand(-24, 24), `Rival ${pick(DEALER_NAMES)}`);
      }
      this.activeJob = {
        id: `maf_${Date.now()}`,
        title: `Limpiar plaza: ${pt.label}`,
        desc: 'Elimina o ahuyenta a los 3 vendedores rivales en la zona marcada.',
        tx,
        ty,
        reward: 850,
        kind: 'clear',
        missionType: 'mafia',
      };
    } else {
      this.activeJob = {
        id: `maf_${Date.now()}`,
        title: `Entrega clandestina: ${pt.label}`,
        desc: 'Lleva el paquete a tiempo sin ser arrestado por patrullas.',
        tx,
        ty,
        reward: 650,
        kind: 'deliver',
        missionType: 'mafia',
        timer: 95,
      };
    }
    this.setWaypoint(tx, ty, pt.label);
    this.closePanel();
    this.toast(`Encargo iniciado: ${this.activeJob.title}`, 'warn');
    this.pushHud();
  }

  private spawnMafiaEscort() {
    if (this.inv.money < 350 || this.mafiaEscortCooldown > 0) return;
    this.inv.money -= 350;
    this.mafiaEscortCooldown = 25;
    for (let i = 0; i < 2; i++) {
      const a = this.player.ang + Math.PI + (i === 0 ? 0.8 : -0.8);
      const sx = this.player.x + Math.cos(a) * 26;
      const sy = this.player.y + Math.sin(a) * 26;
      const g = this.spawnEnemy('bandit', sx, sy, `Escolta ${i + 1}`);
      g.shirt = '#18181b';
      g.pants = '#09090b';
      g.hat = '#dc2626';
      g.w = 3;
      g.hp = 110;
      g.mx = 110;
      g.radioFollow = true;
      g.radioFaction = 'mafia';
      g.radioLife = 150;
      g.say = { t: 'A tus órdenes, patrón.', l: 3 };
    }
    this.audio.playCoin();
    this.toast('2 escoltas armados de la Mafia llegaron a cubrirte', 'good');
    this.closePanel();
    this.pushHud();
  }

  private dispatchRadioCallout(agency: 'pol' | 'mil') {
    const def = pick(RADIO_CALLS[agency]);
    const tx = agency === 'mil' ? rand(24, 58) * T : (CX0 + rand(5, PT * NCX - 5)) * T;
    const ty = agency === 'mil' ? rand(30, 95) * T : (CY0 + rand(5, PT * NCY - 5)) * T;
    if (def.kind === 'arrest' || def.kind === 'clear') {
      const count = def.kind === 'clear' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        this.spawnEnemy('bandit', tx + rand(-24, 24), ty + rand(-24, 24), agency === 'mil' ? 'Insurgente' : 'Sospechoso armado');
      }
    }
    this.activeJob = {
      id: `rad_${Date.now()}`,
      title: def.name,
      desc: def.desc,
      tx,
      ty,
      reward: agency === 'mil' ? 420 : 300,
      kind: def.kind,
      agency,
      timer: 150,
    };
    this.audio.playAlert();
    this.toast(`Radio: ${def.name}`, 'warn');
  }

  private openCasesPanel() {
    this.openPanel({
      id: 'cases',
      title: 'Expedientes de detención',
      subtitle: `${this.cases.length} registros`,
      options: this.cases.length
        ? this.cases.map((c) => ({
            label: `${c.id} · ${c.suspect}`,
            sublabel: `${c.status} · Multa $${c.fine} · Día ${c.day}`,
            onClick: () => {},
          }))
        : [{ label: 'Sin detenciones registradas aún', disabled: true, onClick: () => {} }],
    });
  }

  public openPhonePanel() {
    this.unreadSocial = 0;
    this.openPanel({
      id: 'phone',
      title: 'Celular · MaderaNet',
      subtitle: `${this.posts.length} publicaciones · ${this.world.zoneNameAt(this.player.x, this.player.y)}`,
      options: [
        {
          label: 'Misiones y Tiempo Libre',
          sublabel: 'Carreras, taxi, repartos, pesca, dados y retos',
          variant: 'primary',
          onClick: () => {
            this.closePanel();
            this.onOpenFreeRoam?.();
          },
        },
        {
          label: `Red de la Mafia · ${getMafiaRank(this.mafia.rep).name}`,
          sublabel: `Alcohol: ${this.mafia.substances.alcohol} · Hierba: ${this.mafia.substances.hierba} · Polvo: ${this.mafia.substances.polvo}`,
          variant: 'danger',
          onClick: () => this.openMafiaPanel(),
        },
        {
          label: 'Walkie-Talkie · Refuerzos y Arrestos',
          sublabel: 'Pedir patrulla, soldados o misiones oficiales',
          variant: 'accent',
          onClick: () => this.openWalkiePanel(),
        },
        {
          label: 'GPS: Casa',
          onClick: () => {
            const h = this.world.shops.find((s) => s.k === 'home')!;
            this.setWaypoint(h.x * T, h.y * T, 'Casa');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Comandancia Municipal',
          onClick: () => {
            this.setWaypoint(73 * T, 128 * T, 'Comandancia');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Cuartel Militar',
          onClick: () => {
            this.setWaypoint(109 * T, 130 * T, 'Cuartel Militar');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Rancho Los Pinos',
          onClick: () => {
            this.setWaypoint(RANCH_HOUSE_X * T, RANCH_HOUSE_Y * T, 'Rancho');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Parcela de Cultivo',
          onClick: () => {
            this.setWaypoint(FARM_PLOT.gateX * T, FARM_PLOT.gateY * T, 'Parcela');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Presón de Golondrinas',
          onClick: () => {
            this.setWaypoint(217 * T, -52 * T, 'Presón de Golondrinas');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Tres Ojitos',
          onClick: () => {
            this.setWaypoint(52 * T, -46 * T, 'Tres Ojitos');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Nahuerachi',
          onClick: () => {
            this.setWaypoint(-40 * T, -10 * T, 'Nahuerachi');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Presa Peñitas',
          onClick: () => {
            this.setWaypoint(39 * T, 134 * T, 'Presa Peñitas');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Río Huápoca',
          onClick: () => {
            this.setWaypoint(-44 * T, 40 * T, 'Río Huápoca');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Río Sirupa',
          onClick: () => {
            this.setWaypoint(78 * T, 180 * T, 'Río Sirupa');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Aeródromo Sierra Madre',
          onClick: () => {
            this.setWaypoint(186 * T, 144 * T, 'Aeródromo');
            this.closePanel();
          },
        },
        {
          label: 'GPS: Zona Industrial Este',
          onClick: () => {
            this.setWaypoint(208 * T, 68 * T, 'Zona Industrial');
            this.closePanel();
          },
        },
        {
          label: 'Cambiar de personaje',
          sublabel: this.storySession ? 'No disponible durante Modo Historia' : 'Tu personaje creado de Modo Libre',
          disabled: Boolean(this.storySession),
          variant: 'accent',
          onClick: () => this.openCharactersPanel(),
        },
        ...this.posts.slice(0, 6).map((post) => ({
          label: `${post.author} · ${post.time}`,
          sublabel: post.text,
          onClick: () => {
            post.likes++;
            this.openPhonePanel();
          },
        })),
      ],
    });
  }

  public openInventoryPanel() {
    const ownedW = Array.from(this.player.ownedWeapons).sort((a, b) => a - b);
    this.openPanel({
      id: 'inventory',
      title: 'Mochila',
      subtitle: `Efectivo: $${this.inv.money} · Madera: ${this.inv.wood} · Semillas: ${this.inv.seeds}`,
      options: [
        {
          label: `Usar venda (${this.inv.band})`,
          sublabel: 'Recupera +28 HP',
          disabled: this.inv.band <= 0,
          variant: 'primary',
          onClick: () => {
            this.inv.band--;
            this.player.hp = Math.min(100, this.player.hp + 28);
            this.player.bleeding = false;
            this.toast('+28 HP', 'good');
            this.openInventoryPanel();
          },
        },
        {
          label: `Usar botiquín (${this.inv.med})`,
          sublabel: 'Recupera +65 HP',
          disabled: this.inv.med <= 0,
          variant: 'primary',
          onClick: () => {
            this.inv.med--;
            this.player.hp = Math.min(100, this.player.hp + 65);
            this.player.bleeding = false;
            this.toast('+65 HP', 'good');
            this.openInventoryPanel();
          },
        },
        {
          label: `Comer carne (${this.inv.meat})`,
          sublabel: 'Recupera +25 HP y resistencia',
          disabled: this.inv.meat <= 0,
          onClick: () => {
            this.inv.meat--;
            this.player.hp = Math.min(100, this.player.hp + 25);
            this.player.stamina = 100;
            this.toast('+25 HP', 'good');
            this.openInventoryPanel();
          },
        },
        ...ownedW.map((id) => {
          const w = WEAPONS[id];
          return {
            label: `${this.player.weaponId === id ? '✓ ' : ''}${w.n}`,
            sublabel: w.a ? `Munición reserva: ${this.inv[w.a]}` : w.desc,
            variant: this.player.weaponId === id ? 'accent' as const : 'default' as const,
            onClick: () => {
              this.selectWeapon(id);
              this.openInventoryPanel();
            },
          };
        }),
      ],
    });
  }

  private openCharactersPanel() {
    if (this.storySession) {
      this.toast('El personaje creado no participa en Modo Historia', 'info');
      return;
    }
    this.openPanel({
      id: 'characters',
      title: 'Personajes guardados',
      options: [
        ...this.characters.map((c) => ({
          label: c.name,
          sublabel: `Rol: ${c.role} · $${c.money}`,
          variant: c.name === this.player.name ? 'primary' as const : 'default' as const,
          onClick: () => {
            this.player.name = c.name;
            this.toast(`Activo: ${c.name}`, 'info');
            this.closePanel();
          },
        })),
        {
          label: 'Crear nuevo ciudadano',
          onClick: () => {
            const nm = `${pick(NPC_FIRST_NAMES)} ${pick(NPC_LAST_NAMES)}`;
            this.characters.push({
              id: `char_${Date.now()}`,
              name: nm,
              role: 'civil',
              rank: 0,
              xp: 0,
              money: 450,
              x: this.player.x,
              y: this.player.y,
              pc: '#2f6fb5',
              pp: '#2b2b3a',
              ph: '',
              skin: '#d9ab86',
              hp: 100,
              vest: 0,
            });
            this.toast(`Creado: ${nm}`, 'good');
            this.openCharactersPanel();
          },
        },
      ],
    });
  }

  public openSettingsPanel() {
    this.openPanel({
      id: 'settings',
      title: 'Ajustes y Audio',
      subtitle: 'Ciudad Madera',
      options: [
        {
          label: `Clima: ${this.cfg.weather}`,
          sublabel: 'Alterna entre despejado, lluvia y sierra',
          onClick: () => {
            const order: WeatherKind[] = ['despejado', 'lluvia', 'sierra'];
            const next = order[(order.indexOf(this.cfg.weather) + 1) % order.length];
            this.updateConfig({ weather: next });
            this.openSettingsPanel();
          },
        },
        {
          label: `Zoom de cámara: ${this.cfg.zm.toFixed(1)}x`,
          onClick: () => {
            const next = this.cfg.zm >= 1.4 ? 0.8 : Number((this.cfg.zm + 0.2).toFixed(1));
            this.updateConfig({ zm: next });
            this.openSettingsPanel();
          },
        },
        {
          label: `Efectos SFX: ${this.cfg.sfx ? 'Activados' : 'Silenciados'}`,
          onClick: () => {
            this.updateConfig({ sfx: this.cfg.sfx ? 0 : 1 });
            this.openSettingsPanel();
          },
        },
        {
          label: `Música / Radio: ${this.cfg.music ? 'Activada' : 'Silenciada'}`,
          onClick: () => {
            this.updateConfig({ music: this.cfg.music ? 0 : 1 });
            this.openSettingsPanel();
          },
        },
        {
          label: `Emisoras y Tu Radio (${this.audio.getCustomSongs().length} canciones)`,
          sublabel: `Escuchando: ${this.audio.getStationName()}`,
          variant: 'accent',
          onClick: () => this.openRadioPanel(),
        },
        {
          label: `Controles táctiles: ${this.cfg.showTouch}`,
          onClick: () => {
            const order: GameConfig['showTouch'][] = ['auto', 'si', 'no'];
            this.updateConfig({ showTouch: order[(order.indexOf(this.cfg.showTouch) + 1) % order.length] });
            this.openSettingsPanel();
          },
        },
        {
          label: 'Actualizaciones del juego y APK',
          sublabel: 'Busca nueva versión web o descarga el último APK',
          variant: 'accent',
          onClick: () => {
            this.closePanel();
            this.onOpenUpdate?.();
          },
        },
        {
          label: 'Guardar partida',
          variant: 'primary',
          onClick: () => {
            this.saveGame();
            this.toast('Partida guardada correctamente', 'good');
            this.closePanel();
          },
        },
        {
          label: 'Reiniciar nueva partida',
          variant: 'danger',
          onClick: () => {
            try {
              localStorage.removeItem(SAVE_KEY);
            } catch {
              // ignore
            }
            this.startNewGame();
          },
        },
      ],
    });
  }

  public saveGame(silent = false) {
    if (this.storySession) return;
    try {
      const payload = {
        v: 2,
        day: this.day,
        dayTimeMin: this.dayTimeMin,
        inv: this.inv,
        stash: this.stash,
        crop: this.crop,
        properties: this.properties,
        cases: this.cases,
        mafia: this.mafia,
        player: {
          name: this.player.name,
          x: this.player.x,
          y: this.player.y,
          hp: this.player.hp,
          vest: this.player.vest,
          pc: this.player.pc,
          pp: this.player.pp,
          ph: this.player.ph,
          role: this.player.role,
          polRank: this.player.polRank,
          milRank: this.player.milRank,
          xp: this.player.xp,
          weaponId: this.player.weaponId,
          ownedWeapons: Array.from(this.player.ownedWeapons),
          ownedOutfits: Array.from(this.player.ownedOutfits),
          mags: this.player.mags,
          mods: this.player.mods,
        },
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      if (!silent) this.toast('Partida guardada', 'good');
    } catch {
      if (!silent) this.toast('No se pudo guardar la partida', 'bad');
    }
  }

  private loadGame(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      this.resetWorldState(true);
      this.day = Number.isFinite(d.day) ? d.day : 1;
      this.dayTimeMin = typeof d.dayTimeMin === 'number' && Number.isFinite(d.dayTimeMin) ? d.dayTimeMin : 570;
      this.inv = { ...DEFAULT_INV(), ...(d.inv || {}) };
      this.stash = d.stash || this.stash;
      this.crop = d.crop || this.crop;
      if (Array.isArray(d.properties)) this.properties = d.properties;
      if (Array.isArray(d.cases)) this.cases = d.cases;
      if (d.mafia && typeof d.mafia === 'object') {
        const dm = d.mafia;
        this.mafia = {
          ...DEFAULT_MAFIA_STATE(),
          ...dm,
          substances: {
            alcohol: Number(dm.substances?.alcohol) || 0,
            hierba: Number(dm.substances?.hierba) || 0,
            polvo: Number(dm.substances?.polvo) || 0,
          },
          controlledPlazas: Array.isArray(dm.controlledPlazas) ? dm.controlledPlazas : [],
        };
      }
      if (d.player) {
        this.player.name = d.player.name || 'Carlos Madera';
        if (typeof d.player.x === 'number' && Number.isFinite(d.player.x)) {
          this.player.x = clamp(d.player.x, (-DX + 3) * T, (TW - DX - 3) * T);
        }
        if (typeof d.player.y === 'number' && Number.isFinite(d.player.y)) {
          this.player.y = clamp(d.player.y, (-DY + 3) * T, (TH - DY - 3) * T);
        }
        this.player.hp = Number.isFinite(d.player.hp) ? d.player.hp : 100;
        this.player.vest = Number.isFinite(d.player.vest) ? d.player.vest : 0;
        this.player.pc = d.player.pc || this.player.pc;
        this.player.pp = d.player.pp || this.player.pp;
        this.player.ph = d.player.ph || '';
        this.player.role = d.player.role || 'civil';
        this.player.polRank = d.player.polRank || 0;
        this.player.milRank = d.player.milRank || 0;
        this.player.xp = d.player.xp || 0;
        this.player.weaponId = d.player.weaponId ?? 2;
        this.player.ownedWeapons = new Set(d.player.ownedWeapons || [0, 1, 2]);
        this.player.ownedOutfits = new Set(d.player.ownedOutfits || [0]);
        this.player.mags = { ...this.player.mags, ...(d.player.mags || {}) };
        this.player.mods = d.player.mods || {};
      }
      return true;
    } catch {
      return false;
    }
  }

  private pushHud() {
    const p = this.player;
    const w = WEAPONS[p.weaponId] || WEAPONS[0];
    const v = p.veh;
    const jobDist = this.activeJob ? Math.round(Math.hypot(this.activeJob.tx - p.x, this.activeJob.ty - p.y) * 0.45) : 0;
    const wpDist = this.waypoint ? Math.round(Math.hypot(this.waypoint.x - p.x, this.waypoint.y - p.y) * 0.45) : 0;

    this.onHud({
      mode: this.mode,
      hasSave: this.hasSave(),
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      vest: Math.round(p.vest),
      maxVest: p.maxVest,
      bleeding: p.bleeding,
      armHp: p.armHp,
      legHp: p.legHp,
      stamina: Math.round(p.stamina),
      inCover: p.inCover,
      swimming: p.swimming,
      crouching: p.crouching,
      aiming: this.isAiming(),
      sniperMode: p.sniperMode,
      money: this.inv.money,
      wanted: p.wanted,
      day: this.day,
      hour: Math.floor(this.dayTimeMin / 60),
      minute: Math.floor(this.dayTimeMin % 60),
      street: this.world.streetNameAt(p.x, p.y),
      zone: this.world.zoneNameAt(p.x, p.y),
      weaponId: w.id,
      weaponName: w.n,
      weaponIsMelee: Boolean(w.m),
      weaponIsGrenade: Boolean(w.g),
      ammoInMag: w.g ? this.inv.g : p.mags[w.id] || 0,
      magCap: w.g ? 99 : this.getWeaponMagCap(w.id),
      reserveAmmo: w.a ? this.inv[w.a] || 0 : 0,
      reloading: p.reloadT > 0,
      radioName: this.audio.getStationName(),
      radioPlaying: this.audio.isPlaying(),
      role: p.role,
      onDuty: p.onDuty,
      rankName: p.role === 'pol' ? POLICE_RANKS[p.polRank] : p.role === 'mil' ? MIL_RANKS[p.milRank] : 'Ciudadano',
      inHome: p.inHome,
      veh: v
        ? {
            name: v.label || CAR_TYPES[v.kind]?.label || 'Auto',
            speedKmh: Math.round(Math.abs(v.v) * 0.62),
            fuel: Math.round(v.fuel),
            maxFuel: v.maxFuel,
            hp: Math.round(v.hp),
            maxHp: v.mx,
            gear: v.gear,
            trans: v.trans,
            rpm: Math.round(v.rpm),
            lights: Boolean(v.lights),
            siren: Boolean(v.siren),
            nitro: Math.round(v.nitro),
            isEmergency: v.kind === 'pol' || v.kind === 'amb',
            isTurret: v.kind === 'mil',
            odo: Number(v.odo.toFixed(1)),
          }
        : null,
      prompt: this.nearbyAction?.text || null,
      job: this.activeJob
        ? {
            title: this.activeJob.title,
            desc: this.activeJob.desc,
            distM: jobDist,
            reward: this.activeJob.reward,
            timer: this.activeJob.timer != null ? Math.ceil(this.activeJob.timer) : undefined,
            step:
              this.activeJob.checkpoints && this.activeJob.checkpoints.length > 1
                ? `${(this.activeJob.stepIndex ?? 0) + 1}/${this.activeJob.checkpoints.length}`
                : undefined,
            missionType: this.activeJob.missionType,
          }
        : null,
      waypoint: this.waypoint ? { x: this.waypoint.x, y: this.waypoint.y, distM: wpDist } : null,
      arrestTarget: (() => {
        if (!this.isSecurityForcePlayer()) return null;
        const cand = this.enemies
          .filter(
            (e) =>
              !e.dead &&
              !e.detained &&
              !e.radioFollow &&
              (e.faction === 'bandit' || e.faction === 'sierra' || e.faction === 'dealer') &&
              Math.hypot(e.x - p.x, e.y - p.y) < 120
          )
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (!cand) return null;
        return {
          name: cand.name || 'Sospechoso',
          distM: Math.round(Math.hypot(cand.x - p.x, cand.y - p.y) / 4),
          cuffed: Boolean(cand.cuffed),
          detained: Boolean(cand.detained),
          isDealer: cand.faction === 'dealer',
        };
      })(),
      arrestProgress: this.arrestProgress > 0 ? Math.min(1, this.arrestProgress / 1.6) : 0,
      arrestAgency: this.arrestAgency,
      mafiaRank: getMafiaRank(this.mafia.rep).name,
      substancesTotal: totalStashUnits(this.mafia.substances),
      weather: this.cfg.weather,
      playerX: p.x,
      playerY: p.y,
      playerAng: p.ang,
      playerName: p.name,
      lockTargetName: this.lockTarget?.name || null,
      toasts: this.toasts,
      unreadSocial: this.unreadSocial,
    });
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.pausedFor3D) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (e.code === 'Escape') {
      if (this.panelOpen) {
        this.closePanel();
        this.onCloseAllOverlays?.();
      } else if (this.mode === 'playing') this.openSettingsPanel();
      return;
    }

    if (this.mode !== 'playing' || this.panelOpen) return;

    this.keys.add(e.code);

    // Classic YXBA cheat
    const ch = e.key.toLowerCase();
    if ('yxba'.includes(ch) && ch.length === 1) {
      this.cheatBuf = (this.cheatBuf + ch).slice(-4);
      if (this.cheatBuf === 'yxba') {
        this.cheatBuf = '';
        for (const w of WEAPONS) {
          this.player.ownedWeapons.add(w.id);
          if (w.mag) this.player.mags[w.id] = w.mag;
        }
        this.inv.a9 = Math.max(this.inv.a9, 300);
        this.inv.a76 = Math.max(this.inv.a76, 300);
        this.inv.a357 = Math.max(this.inv.a357, 120);
        this.inv.a12 = Math.max(this.inv.a12, 60);
        this.inv.a30 = Math.max(this.inv.a30, 60);
        this.inv.g = Math.max(this.inv.g, 15);
        this.selectWeapon(3);
        this.toast('TRUCO YXBA: todas las armas y munición', 'good');
        this.audio.playCoin();
      }
    }

    if (e.repeat) return;

    if (e.code === this.cfg.keys.use) this.interact();
    else if (e.code === this.cfg.keys.car) this.toggleVehicle();
    else if (e.code === this.cfg.keys.reload) this.startReload();
    else if (e.code === this.cfg.keys.heal) this.quickHeal();
    else if (e.code === this.cfg.keys.crouch) this.triggerAction('crouch');
    else if (e.code === this.cfg.keys.horn) this.honk();
    else if (e.code === this.cfg.keys.lights) this.toggleLights();
    else if (e.code === this.cfg.keys.siren) this.toggleSiren();
    else if (e.code === this.cfg.keys.map) this.onOpenFullMap();
    else if (e.code === this.cfg.keys.phone) this.openPhonePanel();
    else if (e.code === this.cfg.keys.inv) this.openInventoryPanel();
    else if (e.code === this.cfg.keys.radio) this.cycleRadio();
    else if (e.code === this.cfg.keys.lock) this.cycleLockTarget();
    else if (e.code === this.cfg.keys.sniper) this.toggleSniperMode();
    else if (e.code === this.cfg.keys.trans) this.toggleTransmission();
    else if (e.code === 'KeyK') this.openWalkiePanel();
    else if (e.key === ']' || e.key === '+') this.shiftGear(1);
    else if (e.key === '[' || e.key === '-') this.shiftGear(-1);
    else if (e.code === 'Digit1') this.selectWeapon(0);
    else if (e.code === 'Digit2') this.selectWeapon(1);
    else if (e.code === 'Digit3') this.selectWeapon(2);
    else if (e.code === 'Digit4') this.selectWeapon(3);
    else if (e.code === 'Digit5') this.selectWeapon(4);
    else if (e.code === 'Digit6') this.selectWeapon(5);
    else if (e.code === 'Digit7') this.selectWeapon(6);
    else if (e.code === 'Digit8') this.selectWeapon(7);
    else if (e.code === 'Digit9') this.selectWeapon(8);
    else if (e.code === 'Digit0') this.selectWeapon(9);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
    this.mouseAimActive = true;
  }

  private handleMouseDown(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    if (this.panelOpen || this.mode !== 'playing') return;
    this.audio.unlock();
    this.mouseAimActive = true;
    if (e.button === 0) {
      this.mouseDown = true;
    } else if (e.button === 2 && !this.player.veh) {
      this.rightMouseDown = true;
      this.resize();
      this.pushHud();
    }
  }

  private dispatchAmbulance2D(corpse: Corpse) {
    if (corpse.emsClaimed || this.emsUnits.length >= 3) return;
    corpse.emsClaimed = true;
    corpse.emsProgress = 0;
    const ang = rand(0, Math.PI * 2);
    const sx = corpse.x + Math.cos(ang) * 180;
    const sy = corpse.y + Math.sin(ang) * 180;
    const amb = this.spawnVehicle('amb', sx, sy, ang + Math.PI, false, 'Ambulancia EMS');
    if (amb) {
      amb.siren = 1;
      amb.lights = 1;
      amb.isTraffic = false;
      this.emsUnits.push({ veh: amb, target: corpse, state: 'toScene', toastSent: false });
      this.toast('Central Médica: Ambulancia en camino', 'warn');
    }
  }

  private updateEmsUnits(dt: number) {
    const hospX = 109 * T;
    const hospY = 60 * T;
    for (let i = this.emsUnits.length - 1; i >= 0; i--) {
      const u = this.emsUnits[i];
      if (!u.veh || this.player.veh === u.veh) {
        this.emsUnits.splice(i, 1);
        continue;
      }
      const v = u.veh;
      if (u.state === 'toScene') {
        if (!this.corpses.includes(u.target)) {
          u.state = 'return';
          continue;
        }
        const dx = u.target.x - v.x;
        const dy = u.target.y - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 38) {
          v.v = 0;
          u.state = 'loading';
          u.target.emsProgress = 0.05;
          if (!u.toastSent) {
            u.toastSent = true;
            this.toast(`Paramédicos recogiendo a ${u.target.name || 'la víctima'}`, 'info');
          }
        } else {
          v.a = Math.atan2(dy, dx);
          v.v = 84;
          v.x += (dx / dist) * v.v * dt;
          v.y += (dy / dist) * v.v * dt;
        }
      } else if (u.state === 'loading') {
        v.v = 0;
        u.target.emsProgress = Math.min(1, (u.target.emsProgress || 0) + dt / 4.2);
        if (u.target.emsProgress >= 1) {
          const ci = this.corpses.indexOf(u.target);
          if (ci >= 0) this.corpses.splice(ci, 1);
          u.state = 'return';
          this.toast('EMS: Cuerpo trasladado al Hospital General', 'good');
        }
      } else {
        const dx = hospX - v.x;
        const dy = hospY - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 40) {
          const vi = this.vehicles.indexOf(v);
          if (vi >= 0) this.vehicles.splice(vi, 1);
          this.emsUnits.splice(i, 1);
        } else {
          v.a = Math.atan2(dy, dx);
          v.v = 88;
          v.x += (dx / dist) * v.v * dt;
          v.y += (dy / dist) * v.v * dt;
        }
      }
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.mode !== 'playing' || this.panelOpen || this.player.veh) return;
    this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }

  private pushActorOutOfVehicles(actor: { x: number; y: number }, r: number) {
    for (const v of this.vehicles) {
      const dx = actor.x - v.x;
      const dy = actor.y - v.y;
      const ca = Math.cos(v.a);
      const sa = Math.sin(v.a);
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      const hl = v.len * 0.52 + r;
      const hw = v.wid * 0.54 + r;
      if (Math.abs(lx) < hl && Math.abs(ly) < hw) {
        const px = hl - Math.abs(lx);
        const py = hw - Math.abs(ly);
        let nlx = lx;
        let nly = ly;
        if (px < py) nlx = (lx >= 0 ? 1 : -1) * hl;
        else nly = (ly >= 0 ? 1 : -1) * hw;
        const wx = v.x + nlx * ca - nly * sa;
        const wy = v.y + nlx * sa + nly * ca;
        if (!this.isSolidTile(wx, wy)) {
          actor.x = wx;
          actor.y = wy;
        }
      }
    }
  }

  private resolveVehicleCollisions(v: Vehicle): boolean {
    let hit = false;
    const vCa = Math.cos(v.a);
    const vSa = Math.sin(v.a);
    const vOff = Math.max(0, v.len * 0.26);
    const vr = v.wid * 0.48;
    for (const o of this.vehicles) {
      if (o === v) continue;
      if (Math.hypot(o.x - v.x, o.y - v.y) > (v.len + o.len) * 0.65) continue;
      const oCa = Math.cos(o.a);
      const oSa = Math.sin(o.a);
      const oOff = Math.max(0, o.len * 0.26);
      const or = o.wid * 0.48;
      const minD = vr + or;
      for (const s1 of [-1, 1]) {
        const ax = v.x + vCa * vOff * s1;
        const ay = v.y + vSa * vOff * s1;
        for (const s2 of [-1, 1]) {
          const bx = o.x + oCa * oOff * s2;
          const by = o.y + oSa * oOff * s2;
          const dx = ax - bx;
          const dy = ay - by;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.001 && dist < minD) {
            const ov = minD - dist;
            const nx = dx / dist;
            const ny = dy / dist;
            const mx = nx * ov * 0.55;
            const my = ny * ov * 0.55;
            if (!this.isSolidTile(v.x + mx, v.y + my)) {
              v.x += mx;
              v.y += my;
            }
            if (!this.isSolidTile(o.x - nx * ov * 0.45, o.y - ny * ov * 0.45)) {
              o.x -= nx * ov * 0.45;
              o.y -= ny * ov * 0.45;
            }
            hit = true;
          }
        }
      }
    }
    return hit;
  }

  private collectInteriorLoot2D(intr: BuildingInterior, item: InteriorLootDef) {
    this.collectedLootIds.add(item.id);
    this.audio.playCoin();
    const wx = intr.cx + item.ox;
    const wy = intr.cy + item.oy;
    if (item.kind === 'med') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
      this.player.vest = Math.min(this.player.maxVest, this.player.vest + 25);
      this.addFloating(wx, wy, '+50 HP', '#38d36e');
      this.toast(`Tomaste ${item.label} (+50 HP · +25 Chaleco)`, 'good');
    } else if (item.kind === 'ammo') {
      this.inv.a9 += 15;
      this.addFloating(wx, wy, '+15 Balas', '#f5b841');
      this.toast(`Tomaste ${item.label} (+15 balas 9mm)`, 'good');
    } else {
      this.inv.money += item.value;
      this.addXp(25);
      this.addFloating(wx, wy, `+$${item.value}`, '#38d36e');
      this.toast(`Robaste ${item.label} (+$${item.value})`, 'warn');
      if (intr.category === 'shop' || intr.category === 'gov' || item.kind === 'safe') {
        this.raiseWanted(1, `Robo en ${intr.name}`);
      }
    }
    this.pushHud();
  }
}
