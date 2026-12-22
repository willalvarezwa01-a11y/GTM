import { DX, DY, FARM_PLOT, RW, T, TH, TW, WH, WW } from './data';
import {
  ActiveJob,
  Bullet,
  Corpse,
  Enemy,
  Fauna,
  Grenade,
  HomeObject,
  Npc,
  Particle,
  PropertyLot,
  SkidMark,
  Vehicle,
  WeatherKind,
  WorldItem,
} from './types';
import { BuildingInterior, getTrafficLightPhase } from './interiors';
import { WorldData } from './worldGen';

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface CropState {
  stage: number; // 0 empty, 1 planted, 2 growing, 3 ready
  timer: number;
}

export interface RenderState {
  world: WorldData;
  time: number;
  dayTimeMin: number; // 0..1440
  weather: WeatherKind;
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  shakeX: number;
  shakeY: number;
  player: {
    x: number;
    y: number;
    ang: number;
    walk: number;
    moving: boolean;
    crouching: boolean;
    aiming: boolean;
    inCover: boolean;
    swimming: boolean;
    sniperMode: boolean;
    inHome: boolean;
    insideBuildingId: number;
    pc: string;
    pp: string;
    ph: string;
    skin: string;
    weaponId: number;
    veh: Vehicle | null;
    flash: number;
    muzzle: number;
    dead: boolean;
    onDuty: boolean;
    role: 'civil' | 'pol' | 'mil';
    mouseWorldX: number;
    mouseWorldY: number;
  };
  vehicles: Vehicle[];
  enemies: Enemy[];
  npcs: Npc[];
  fauna: Fauna[];
  bullets: Bullet[];
  grenades: Grenade[];
  particles: Particle[];
  skidMarks: SkidMark[];
  corpses: Corpse[];
  worldItems: WorldItem[];
  floatingTexts: FloatingText[];
  homeObjects: HomeObject[];
  currentInterior: BuildingInterior | null;
  collectedLootIds: Set<string>;
  properties: PropertyLot[];
  crop: CropState;
  activeJob: ActiveJob | null;
  waypoint: { x: number; y: number } | null;
  lockTarget: { x: number; y: number; name?: string } | null;
  arrestProgress?: number;
  promptWorld: { x: number; y: number; text: string } | null;
  discoActive: boolean;
}

export class GameRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private rainDrops: Array<{ x: number; y: number; len: number; sp: number }> = [];

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 640;
    this.lightCanvas.height = 360;
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    for (let i = 0; i < 110; i++) {
      this.rainDrops.push({
        x: Math.random(),
        y: Math.random(),
        len: 10 + Math.random() * 14,
        sp: 0.75 + Math.random() * 0.55,
      });
    }
  }

  public getNightFactor(dayTimeMin: number): number {
    const h = dayTimeMin / 60;
    if (h >= 7.5 && h <= 17.5) return 0;
    if (h > 17.5 && h < 20.5) return (h - 17.5) / 3;
    if (h >= 20.5 || h <= 4.5) return 1;
    return Math.max(0, 1 - (h - 4.5) / 3);
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, s: RenderState) {
    if (
      !Number.isFinite(w) ||
      !Number.isFinite(h) ||
      w <= 0 ||
      h <= 0 ||
      !Number.isFinite(s.viewW) ||
      !Number.isFinite(s.viewH) ||
      s.viewW <= 0 ||
      s.viewH <= 0
    ) {
      return;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0e1613';
    ctx.fillRect(0, 0, w, h);

    const scaleX = w / s.viewW;
    const scaleY = h / s.viewH;
    const cx = (Number.isFinite(s.camX) ? s.camX : 0) + (Number.isFinite(s.shakeX) ? s.shakeX : 0);
    const cy = (Number.isFinite(s.camY) ? s.camY : 0) + (Number.isFinite(s.shakeY) ? s.shakeY : 0);

    ctx.scale(scaleX, scaleY);
    ctx.translate(-cx, -cy);

    // 1. Base terrain slice (clipped for peak 60fps performance)
    const sx = Math.max(0, Math.floor(cx + DX * T - 2));
    const sy = Math.max(0, Math.floor(cy + DY * T - 2));
    const sw = Math.min(WW - sx, Math.ceil(s.viewW + 4));
    const sh = Math.min(WH - sy, Math.ceil(s.viewH + 4));
    if (sw > 0 && sh > 0) {
      ctx.drawImage(
        s.world.baseCanvas,
        sx,
        sy,
        sw,
        sh,
        sx - DX * T,
        sy - DY * T,
        sw,
        sh
      );
    }

    // 2. Animated water shimmer, parked airfield plane, dynamic farm crops, property lots, street labels & disco lights
    this.drawWaterShimmer(ctx, s, cx, cy);
    this.drawAirfieldPlane(ctx, s.time);
    this.drawFarmCrops(ctx, s.crop, s.time);
    this.drawProperties(ctx, s.properties);
    if (s.discoActive) this.drawDiscoFloor(ctx, s);
    this.drawStreetLabels(ctx, s);

    // 3. Building interior furniture & lootable items (visible when inside home or any enterable house/shop!)
    if (s.player.insideBuildingId >= 0) {
      if (s.currentInterior) {
        this.drawBuildingInterior(ctx, s.currentInterior, s.collectedLootIds, s.time);
      }
      if (s.player.insideBuildingId === s.world.homeBuildingId) {
        this.drawHomeObjects(ctx, s.homeObjects);
      }
    }

    // 4. Tire skidmarks
    for (const sk of s.skidMarks) {
      if (sk.x1 < cx - 40 || sk.x1 > cx + s.viewW + 40 || sk.y1 < cy - 40 || sk.y1 > cy + s.viewH + 40) continue;
      ctx.strokeStyle = `rgba(18, 18, 22, ${sk.alpha * 0.55})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sk.x1, sk.y1);
      ctx.lineTo(sk.x2, sk.y2);
      ctx.stroke();
    }

    // 5. Mission / waypoint ground rings
    if (s.activeJob) {
      const pulse = 1 + Math.sin(s.time * 5) * 0.14;
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 184, 65, 0.92)';
      ctx.fillStyle = 'rgba(245, 184, 65, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.activeJob.tx, s.activeJob.ty, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (s.waypoint) {
      const pulse = 1 + Math.sin(s.time * 4) * 0.12;
      ctx.save();
      ctx.strokeStyle = 'rgba(72, 198, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(s.waypoint.x, s.waypoint.y, 12 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Corpses & world loot items (with live EMS ambulance pickup visualization)
    for (const c of s.corpses) {
      if (Math.abs(c.x - cx - s.viewW / 2) > s.viewW * 0.65 || Math.abs(c.y - cy - s.viewH / 2) > s.viewH * 0.65) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.ang);
      ctx.fillStyle = 'rgba(120, 18, 18, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (c.emsProgress && c.emsProgress > 0) {
        // White medical stretcher underneath body
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1;
        ctx.fillRect(-10, -4.5, 20, 9);
        ctx.strokeRect(-10, -4.5, 20, 9);
      }
      ctx.fillStyle = c.pants;
      ctx.fillRect(-6, -3, 6, 6);
      ctx.fillStyle = c.col;
      ctx.fillRect(0, -3.5, 6, 7);
      ctx.fillStyle = '#e0b896';
      ctx.beginPath();
      ctx.arc(7, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (c.emsProgress && c.emsProgress > 0) {
        // Paramedic attending body + circular pickup progress ring
        ctx.save();
        ctx.translate(c.x, c.y);
        for (const side of [-1, 1]) {
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.arc(side * 10, -6, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(side * 10 - 1.2, -7.2, 2.4, 2.4);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -14, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#38d36e';
        ctx.beginPath();
        ctx.arc(0, -14, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, c.emsProgress));
        ctx.stroke();
        ctx.fillStyle = '#eef2f5';
        ctx.font = 'bold 6px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('EMS', 0, -12);
        ctx.restore();
      }
    }

    for (const it of s.worldItems) {
      if (Math.abs(it.x - cx - s.viewW / 2) > s.viewW * 0.6 || Math.abs(it.y - cy - s.viewH / 2) > s.viewH * 0.6) continue;
      const bob = Math.sin(s.time * 4 + it.x) * 1.4;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 4, 4.5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      const col =
        it.k === 'money' ? '#38d36e' :
        it.k === 'med' ? '#ff595e' :
        it.k === 'band' ? '#f8f9fa' :
        it.k === 'g' ? '#4f6d42' :
        it.k === 'meat' ? '#c0503e' : '#f5b841';
      ctx.fillStyle = col;
      ctx.fillRect(it.x - 3.5, it.y - 3.5 + bob, 7, 7);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(it.x - 3.5, it.y - 3.5 + bob, 7, 7);
    }

    // 7. Ground fauna (excluding flying birds)
    for (const a of s.fauna) {
      if (a.kind === 'bird') continue;
      if (Math.abs(a.x - cx - s.viewW / 2) > s.viewW * 0.65 || Math.abs(a.y - cy - s.viewH / 2) > s.viewH * 0.65) continue;
      this.drawFauna(ctx, a, s.time);
    }

    // 8. NPCs & Enemies
    for (const n of s.npcs) {
      if (n.dead) continue;
      if (Math.abs(n.x - cx - s.viewW / 2) > s.viewW * 0.65 || Math.abs(n.y - cy - s.viewH / 2) > s.viewH * 0.65) continue;
      this.drawHuman(ctx, n.x, n.y, n.ang, n.walk, n.col, n.pants, n.hat, n.skin, -1, false, Boolean(n.cuffed), 0);
      if (n.say && n.say.l > 0) this.drawSpeech(ctx, n.x, n.y - 14, n.say.t);
    }

    for (const e of s.enemies) {
      if (e.dead || e.detained) continue;
      if (Math.abs(e.x - cx - s.viewW / 2) > s.viewW * 0.65 || Math.abs(e.y - cy - s.viewH / 2) > s.viewH * 0.65) continue;
      this.drawHuman(ctx, e.x, e.y, e.ang, e.walk, e.shirt, e.pants, e.hat, '#d9ab86', e.w, false, Boolean(e.cuffed), e.flash);
      // Street dealer marker badge (purple/gold $)
      if (e.faction === 'dealer' && !e.cuffed) {
        ctx.save();
        ctx.fillStyle = '#581c87';
        ctx.strokeStyle = '#f5b841';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(e.x, e.y - 16, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', e.x, e.y - 15.6);
        ctx.restore();
      }
      // Overhead HP bar for damaged or alerted hostiles
      if (e.hp < e.mx || e.alert > 0 || e.cuffed) {
        const bw = 14;
        const pct = Math.max(0, Math.min(1, e.hp / e.mx));
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(e.x - bw / 2, e.y - 12, bw, 2.5);
        ctx.fillStyle = e.cuffed ? '#48c6ff' : e.faction === 'pol' ? '#3d8bfd' : e.faction === 'mil' ? '#70b35e' : e.faction === 'dealer' ? '#c084fc' : '#ff595e';
        ctx.fillRect(e.x - bw / 2, e.y - 12, bw * pct, 2.5);
      }
      if (e.say && e.say.l > 0) this.drawSpeech(ctx, e.x, e.y - 21, e.say.t);
    }

    // 9. Vehicles
    for (const v of s.vehicles) {
      if (Math.abs(v.x - cx - s.viewW / 2) > s.viewW * 0.7 || Math.abs(v.y - cy - s.viewH / 2) > s.viewH * 0.7) continue;
      this.drawVehicle(ctx, v, s.time);
    }

    // 10. Player (when on foot)
    if (!s.player.veh && !s.player.dead) {
      const p = s.player;
      this.drawHuman(ctx, p.x, p.y, p.ang, p.walk, p.pc, p.pp, p.ph, p.skin, p.weaponId, p.crouching || p.inCover, false, p.flash, p.swimming);
      if (p.muzzle > 0) {
        const mx = p.x + Math.cos(p.ang) * 11;
        const my = p.y + Math.sin(p.ang) * 11;
        ctx.save();
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 175, 45, 0.55)';
        ctx.beginPath();
        ctx.arc(mx, my, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 11. Tactical Aim Sight & Lock-on reticle
    if (!s.player.veh && !s.player.dead && s.player.aiming) {
      const p = s.player;
      const maxLen = s.lockTarget ? Math.min(145, Math.hypot(s.lockTarget.x - p.x, s.lockTarget.y - p.y)) : 120;
      const ax = p.x + Math.cos(p.ang) * maxLen;
      const ay = p.y + Math.sin(p.ang) * maxLen;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = s.lockTarget ? 'rgba(255, 89, 94, 0.85)' : 'rgba(56, 211, 110, 0.78)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.ang) * 9, p.y + Math.sin(p.ang) * 9);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = s.lockTarget ? '#ff595e' : '#38d36e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ax, ay, 5, 0, Math.PI * 2);
      ctx.moveTo(ax - 7.5, ay);
      ctx.lineTo(ax - 3, ay);
      ctx.moveTo(ax + 3, ay);
      ctx.lineTo(ax + 7.5, ay);
      ctx.moveTo(ax, ay - 7.5);
      ctx.lineTo(ax, ay - 3);
      ctx.moveTo(ax, ay + 3);
      ctx.lineTo(ax, ay + 7.5);
      ctx.stroke();
      ctx.restore();
    }
    if (s.lockTarget) {
      const r = 10 + Math.sin(s.time * 9) * 1.5;
      ctx.save();
      ctx.strokeStyle = '#ff595e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(s.lockTarget.x, s.lockTarget.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if ((s.arrestProgress ?? 0) > 0 && !s.player.dead) {
      const pct = Math.max(0, Math.min(1, s.arrestProgress ?? 0));
      const flashBlue = Math.sin(s.time * 18) > 0;
      ctx.save();
      ctx.strokeStyle = flashBlue ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(s.player.x, s.player.y, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
      ctx.restore();
    }

    // 12. Bullets & grenades
    for (const b of s.bullets) {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.strokeStyle = b.col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(ang) * 7, b.y - Math.sin(ang) * 7);
      ctx.stroke();
      ctx.restore();
    }
    for (const g of s.grenades) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(g.x, g.y + 2, 3.5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = g.t < 0.4 && Math.floor(s.time * 20) % 2 === 0 ? '#ff595e' : '#4a6b3e';
      ctx.beginPath();
      ctx.arc(g.x, g.y - g.z, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 13. Roofs layer (smoothly hidden when player stands inside that building!)
    if (sw > 0 && sh > 0) {
      if (s.player.insideBuildingId >= 0) {
        const b = s.world.buildings[s.player.insideBuildingId];
        if (b) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(cx - 10, cy - 10, s.viewW + 20, s.viewH + 20);
          ctx.rect(b.x * T, b.y * T, b.w * T, b.h * T);
          ctx.clip('evenodd');
          ctx.drawImage(s.world.roofCanvas, sx, sy, sw, sh, sx - DX * T, sy - DY * T, sw, sh);
          ctx.restore();
        } else {
          ctx.drawImage(s.world.roofCanvas, sx, sy, sw, sh, sx - DX * T, sy - DY * T, sw, sh);
        }
      } else {
        ctx.drawImage(s.world.roofCanvas, sx, sy, sw, sh, sx - DX * T, sy - DY * T, sw, sh);
      }
    }

    // 14. Authentic monument sprites, streetlamp posts, traffic lights & world labels
    this.drawLampPosts(ctx, s, cx, cy);
    this.drawTrafficLights(ctx, s, cx, cy);
    this.drawMonumentsAndLabels(ctx, s);

    // 15. Particles
    for (const pt of s.particles) {
      const a = Math.max(0, pt.t / pt.mt);
      ctx.globalAlpha = pt.kind === 'smoke' ? a * 0.55 : a;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.c;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.s * (1 - a * 0.7), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.c;
        ctx.fillRect(pt.x - pt.s / 2, pt.y - pt.s / 2, pt.s, pt.s);
      }
    }
    ctx.globalAlpha = 1;

    // 16. Flying birds above roofs
    for (const a of s.fauna) {
      if (a.kind !== 'bird') continue;
      if (Math.abs(a.x - cx - s.viewW / 2) > s.viewW * 0.7 || Math.abs(a.y - cy - s.viewH / 2) > s.viewH * 0.7) continue;
      this.drawBird(ctx, a, s.time);
    }

    // 17. Diegetic world prompt badge & floating damage/cash popups
    if (s.promptWorld) {
      ctx.save();
      ctx.font = 'bold 7px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(s.promptWorld.text).width + 10;
      const px = s.promptWorld.x;
      const py = s.promptWorld.y - 20 + Math.sin(s.time * 5) * 1.4;
      ctx.fillStyle = 'rgba(11, 16, 20, 0.88)';
      ctx.fillRect(px - tw / 2, py - 6, tw, 12);
      ctx.strokeStyle = 'rgba(245, 184, 65, 0.9)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(px - tw / 2, py - 6, tw, 12);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.promptWorld.text, px, py);
      ctx.restore();
    }

    for (const ft of s.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(ft.text, ft.x + 0.8, ft.y + 0.8);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 18. Directional GPS beacon orbiting player when target is offscreen
    const target = s.activeJob
      ? { x: s.activeJob.tx, y: s.activeJob.ty, col: '#f5b841' }
      : s.waypoint
      ? { x: s.waypoint.x, y: s.waypoint.y, col: '#48c6ff' }
      : null;
    if (target) {
      const dx = target.x - s.player.x;
      const dy = target.y - s.player.y;
      if (Math.hypot(dx, dy) > 85) {
        const ang = Math.atan2(dy, dx);
        const ax = s.player.x + Math.cos(ang) * 30;
        const ay = s.player.y + Math.sin(ang) * 30;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = target.col;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();

    // 19. Screen-space lighting pass (sunset tint + night lamps & headlights)
    this.drawAtmosphereAndLighting(ctx, w, h, s, cx, cy);

    // 20. Weather overlay (rain / sierra mist)
    if (s.weather === 'lluvia') {
      this.drawRain(ctx, w, h, s.time);
    } else if (s.weather === 'sierra') {
      this.drawSierraMist(ctx, w, h, s.time);
    }

    // 21. Sniper scope overlay
    if (s.player.sniperMode && s.player.weaponId === 10 && !s.player.veh) {
      this.drawSniperScope(ctx, w, h);
    }
  }

  private drawWaterShimmer(ctx: CanvasRenderingContext2D, s: RenderState, cx: number, cy: number) {
    const startX = Math.floor(cx / T) - 1;
    const endX = Math.ceil((cx + s.viewW) / T) + 1;
    const startY = Math.floor(cy / T) - 1;
    const endY = Math.ceil((cy + s.viewH) / T) + 1;
    ctx.save();
    ctx.fillStyle = 'rgba(205, 238, 255, 0.24)';
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        if (s.world.tt(tx, ty) !== 6) continue;
        const phase = Math.sin(s.time * 2.1 + tx * 0.9 + ty * 1.1);
        if (phase > 0.35) {
          const rx = tx * T + 2 + ((tx * 7 + ty * 13) & 7);
          const ry = ty * T + 4 + ((tx * 3 + ty * 5) & 7);
          ctx.fillRect(rx, ry, 5 + phase * 3, 1.2);
        }
      }
    }
    ctx.restore();
  }

  private drawAirfieldPlane(ctx: CanvasRenderingContext2D, time: number) {
    const px = 186 * T;
    const py = 136 * T;
    ctx.save();
    ctx.translate(px, py);
    // Drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-10, -2, 26, 6);
    ctx.fillRect(-1, -18, 7, 38);
    // Fuselage
    ctx.fillStyle = '#edf2f7';
    ctx.fillRect(-14, -3, 28, 6);
    ctx.fillStyle = '#c53030';
    ctx.fillRect(-14, -1.2, 28, 2.4);
    // Wings
    ctx.fillStyle = '#f7fafc';
    ctx.fillRect(-2, -20, 8, 40);
    ctx.fillStyle = '#1f3f72';
    ctx.fillRect(1, -20, 2, 40);
    // Tail stabilizer
    ctx.fillStyle = '#edf2f7';
    ctx.fillRect(-14, -8, 4, 16);
    // Spinning subtle prop
    ctx.fillStyle = Math.floor(time * 24) % 2 === 0 ? 'rgba(30,30,35,0.65)' : 'rgba(180,190,200,0.35)';
    ctx.fillRect(14, -6, 1.5, 12);
    ctx.restore();
  }

  private drawLampPosts(ctx: CanvasRenderingContext2D, s: RenderState, cx: number, cy: number) {
    const night = this.getNightFactor(s.dayTimeMin);
    ctx.save();
    for (const lamp of s.world.lamps) {
      if (lamp.x < cx - 24 || lamp.x > cx + s.viewW + 24 || lamp.y < cy - 24 || lamp.y > cy + s.viewH + 24) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(lamp.x + 1, lamp.y + 1, 3.5, 2.2);
      // Mast pole + overhanging street arm
      ctx.fillStyle = '#334155';
      ctx.fillRect(lamp.x - 1, lamp.y - 8, 2, 9);
      ctx.fillRect(lamp.x - 1, lamp.y - 8.5, 5, 1.5);
      // Lantern bulb head
      ctx.fillStyle = night > 0.2 ? '#ffe599' : '#e2e8f0';
      ctx.fillRect(lamp.x + 2.5, lamp.y - 8, 2.6, 1.8);
    }
    ctx.restore();
  }

  private drawTrafficLights(ctx: CanvasRenderingContext2D, s: RenderState, cx: number, cy: number) {
    ctx.save();
    const span = RW * T * 0.56;
    for (const tl of s.world.trafficLights) {
      if (tl.x < cx - 50 || tl.x > cx + s.viewW + 50 || tl.y < cy - 50 || tl.y > cy + s.viewH + 50) continue;
      const phase = getTrafficLightPhase(tl.col, tl.row, s.time);
      const nsCol = phase === 'ns_green' ? '#22c55e' : phase === 'ns_yellow' ? '#facc15' : '#ef4444';
      const ewCol = phase === 'ew_green' ? '#22c55e' : phase === 'ew_yellow' ? '#facc15' : '#ef4444';

      // Corner poles + overhead steel span cables
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tl.x - span, tl.y - span);
      ctx.lineTo(tl.x + span, tl.y - span);
      ctx.moveTo(tl.x - span, tl.y + span);
      ctx.lineTo(tl.x + span, tl.y + span);
      ctx.stroke();

      // N-S signal heads (facing vertical traffic)
      for (const sy of [tl.y - span, tl.y + span]) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(tl.x - 4.5, sy - 2, 9, 4);
        ctx.fillStyle = nsCol;
        ctx.beginPath();
        ctx.arc(tl.x, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // E-W signal heads (facing horizontal traffic)
      for (const sx of [tl.x - span, tl.x + span]) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(sx - 2, tl.y - 4.5, 4, 9);
        ctx.fillStyle = ewCol;
        ctx.beginPath();
        ctx.arc(sx, tl.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFarmCrops(ctx: CanvasRenderingContext2D, crop: CropState, time: number) {
    if (crop.stage === 0) return;
    for (let y = FARM_PLOT.y + 2; y < FARM_PLOT.y + FARM_PLOT.h - 2; y += 2) {
      for (let x = FARM_PLOT.x + 2; x < FARM_PLOT.x + FARM_PLOT.w - 2; x += 2) {
        const px = x * T + 8;
        const py = y * T + 8;
        if (crop.stage === 1) {
          ctx.fillStyle = '#4f3820';
          ctx.fillRect(px - 3, py - 1, 6, 3);
        } else if (crop.stage === 2) {
          ctx.fillStyle = '#49913b';
          ctx.fillRect(px - 4, py - 2, 8, 5);
        } else {
          const sway = Math.sin(time * 3 + x) * 1;
          ctx.fillStyle = '#3f8a33';
          ctx.fillRect(px - 5, py - 3, 10, 7);
          ctx.fillStyle = '#f5c542';
          ctx.fillRect(px - 2 + sway, py - 2, 4, 4);
        }
      }
    }
  }

  private drawProperties(ctx: CanvasRenderingContext2D, properties: PropertyLot[]) {
    for (const lot of properties) {
      const lx = lot.x * T;
      const ly = lot.y * T;
      ctx.save();
      if (lot.built) {
        ctx.fillStyle = '#8b6f47';
        ctx.fillRect(lx, ly, 5 * T, 5 * T);
        ctx.fillStyle = '#6f5133';
        ctx.fillRect(lx + 2 * T, ly + 4 * T, T, T);
        ctx.fillStyle = '#f5e6c8';
        ctx.font = 'bold 6px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Mi Casa', lx + 2.5 * T, ly + 2.5 * T);
      } else {
        ctx.strokeStyle = lot.owned ? '#38d36e' : 'rgba(245, 184, 65, 0.78)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.4;
        ctx.strokeRect(lx + 2, ly + 2, 5 * T - 4, 5 * T - 4);
        ctx.setLineDash([]);
        ctx.fillStyle = lot.owned ? 'rgba(56, 211, 110, 0.14)' : 'rgba(245, 184, 65, 0.08)';
        ctx.fillRect(lx + 2, ly + 2, 5 * T - 4, 5 * T - 4);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 6px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lot.owned ? 'EN OBRA' : `$${lot.price}`, lx + 2.5 * T, ly + 2.5 * T);
      }
      ctx.restore();
    }
  }

  private drawDiscoFloor(ctx: CanvasRenderingContext2D, s: RenderState) {
    const disco = s.world.shops.find((q) => q.k === 'disco');
    if (!disco || disco.bx == null || disco.by == null) return;
    const cols = ['#ff4d8d', '#4cc9f0', '#f5b841', '#9b5de5', '#00f5d4'];
    const cx = (disco.bx + 3) * T;
    const cy = (disco.by + 3) * T;
    const pulse = 0.22 + 0.12 * Math.sin(s.time * 8);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = cols[Math.floor(s.time * 3) % cols.length];
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBuildingInterior(
    ctx: CanvasRenderingContext2D,
    intr: BuildingInterior,
    collected: Set<string>,
    time: number
  ) {
    ctx.save();
    const ix = intr.cx - intr.wPx / 2 + T * 0.85;
    const iy = intr.cy - intr.hPx / 2 + T * 0.85;
    const iw = Math.max(24, intr.wPx - T * 1.7);
    const ih = Math.max(24, intr.hPx - T * 1.7);

    // Interior floor base + plank/tile pattern
    ctx.fillStyle = intr.floorColor;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = intr.category === 'home' ? 'rgba(42,24,12,0.22)' : 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 0.6;
    const step = intr.category === 'home' ? 6 : 8;
    for (let y = iy + step; y < iy + ih; y += step) {
      ctx.beginPath();
      ctx.moveTo(ix, y);
      ctx.lineTo(ix + iw, y);
      ctx.stroke();
    }
    if (intr.category === 'shop' || intr.category === 'gov') {
      for (let x = ix + step; x < ix + iw; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, iy);
        ctx.lineTo(x, iy + ih);
        ctx.stroke();
      }
    }

    // Inner baseboard frame
    ctx.strokeStyle = intr.wallColor;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);

    // Furniture props
    for (const f of intr.furniture) {
      const fx = intr.cx + f.ox - f.w / 2;
      const fy = intr.cy + f.oy - f.h / 2;
      if (f.solid) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(fx + 1.2, fy + 1.4, f.w, f.h);
      }
      ctx.fillStyle = f.color;
      ctx.fillRect(fx, fy, f.w, f.h);
      if (f.kind === 'bed') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx + 2, fy + 2, f.w - 4, 4);
      } else if (f.kind === 'tv') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(fx + 1, fy + 0.4, f.w - 2, Math.max(1.2, f.h - 0.8));
      } else if (f.kind === 'safe') {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(fx + 1.5, fy + 1.5, f.w - 3, f.h - 3);
      } else if (f.kind === 'plant') {
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.arc(intr.cx + f.ox, intr.cy + f.oy, f.w * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      if (f.solid) {
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(fx, fy, f.w, f.h);
      }
    }

    // Lootable glowing items
    for (const it of intr.loot) {
      if (collected.has(it.id)) continue;
      const lx = intr.cx + it.ox;
      const ly = intr.cy + it.oy;
      const pulse = 1 + Math.sin(time * 5 + lx) * 0.2;
      const col =
        it.kind === 'money' || it.kind === 'safe'
          ? '#38d36e'
          : it.kind === 'jewelry'
          ? '#f5c542'
          : it.kind === 'laptop'
          ? '#48c6ff'
          : it.kind === 'med'
          ? '#ff595e'
          : '#f97316';
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.26;
      ctx.beginPath();
      ctx.arc(lx, ly, 6 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0b1014';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Room title watermark
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = 'bold 5.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(intr.name, intr.cx, iy + 7);
    ctx.restore();
  }

  private drawHomeObjects(ctx: CanvasRenderingContext2D, objs: HomeObject[]) {
    for (const o of objs) {
      ctx.fillStyle = o.c;
      ctx.fillRect(o.x - 7, o.y - 5, 14, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(o.x - 7, o.y - 5, 14, 10);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(o.l, o.x, o.y + 11);
    }
  }

  private drawStreetLabels(ctx: CanvasRenderingContext2D, s: RenderState) {
    ctx.save();
    ctx.font = '600 6px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(238, 242, 245, 0.34)';
    const cx = s.camX;
    const cy = s.camY;
    for (const l of s.world.streetLabels) {
      if (l.x < cx - 60 || l.x > cx + s.viewW + 60 || l.y < cy - 60 || l.y > cy + s.viewH + 60) continue;
      ctx.save();
      ctx.translate(l.x, l.y);
      if (l.rot) ctx.rotate(-Math.PI / 2);
      ctx.fillText(l.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawMonumentsAndLabels(ctx: CanvasRenderingContext2D, s: RenderState) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const p of s.world.placeLabels) {
      if (Math.abs(p.x - s.camX - s.viewW / 2) > s.viewW * 0.75 || Math.abs(p.y - s.camY - s.viewH / 2) > s.viewH * 0.75) continue;
      if (p.kind === 'lbl') {
        ctx.font = 'bold 7px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(p.label, p.x + 1, p.y + 1);
        ctx.fillStyle = 'rgba(255, 240, 195, 0.92)';
        ctx.fillText(p.label, p.x, p.y);
      }
    }
    ctx.restore();
  }

  private drawHuman(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    ang: number,
    walk: number,
    shirt: string,
    pants: string,
    hat: string | undefined,
    skin: string,
    weaponId: number,
    crouching: boolean,
    cuffed: boolean,
    flash: number,
    swimming = false
  ) {
    ctx.save();
    ctx.translate(x, y);
    if (swimming) {
      // Water ripples around swimmer
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.2 + Math.sin(walk * 4) * 1.1, 5.4 + Math.cos(walk * 4) * 0.9, ang, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(1, 3, crouching ? 5.2 : 5.6, crouching ? 3.2 : 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(ang);
    const stride = Math.sin(walk * 10) * 2.2;
    const scale = crouching ? 0.88 : 1;
    ctx.scale(scale, scale);

    if (swimming) {
      // Submerged shoulders + freestyle alternating swimming arms
      const stroke = Math.sin(walk * 11) * 3.4;
      ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-1, 0, 5.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash > 0 ? '#ffffff' : shirt;
      ctx.fillRect(-2, -4.4, 4.5, 8.8);
      ctx.fillStyle = skin;
      ctx.fillRect(1 + stroke, -5.8, 4.2, 2.1);
      ctx.fillRect(1 - stroke, 3.7, 4.2, 2.1);
    } else {
      // Legs
      ctx.fillStyle = pants;
      ctx.fillRect(-3 + stride * 0.6, -3.5, 3, 2.5);
      ctx.fillRect(-3 - stride * 0.6, 1, 3, 2.5);

      // Torso / Shoulders
      ctx.fillStyle = flash > 0 ? '#ffffff' : shirt;
      ctx.fillRect(-2.5, -5, 5.5, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(-2.5, -5, 5.5, 10);
    }

    // Arms & weapon
    if (swimming) {
      // Arms already drawn in freestyle stroke
    } else if (cuffed) {
      ctx.fillStyle = skin;
      ctx.fillRect(-4.5, -2.5, 2.5, 5);
      ctx.fillStyle = '#c0c8d0';
      ctx.fillRect(-5, -1.5, 1.5, 3);
    } else if (weaponId >= 2 && weaponId !== 5) {
      // Aiming arms
      ctx.fillStyle = skin;
      ctx.fillRect(2, 1.5, 4, 2.2);
      ctx.fillRect(2, -3.2, 3.5, 2);
      ctx.fillStyle = weaponId === 10 ? '#5c4028' : '#21262c';
      const wLen = weaponId === 3 || weaponId === 9 || weaponId === 10 ? 10 : weaponId === 8 ? 7 : 6;
      ctx.fillRect(3.5, -1, wLen, weaponId === 9 ? 2.4 : 1.7);
    } else {
      ctx.fillStyle = skin;
      ctx.fillRect(1 - stride * 0.4, -5.8, 3, 2);
      ctx.fillRect(1 + stride * 0.4, 3.8, 3, 2);
      if (weaponId === 1 || weaponId === 6 || weaponId === 7) {
        ctx.fillStyle = weaponId === 6 ? '#c89b5a' : '#cfd6dd';
        ctx.fillRect(3.5, 3, weaponId === 6 ? 7 : 6, 1.4);
      }
    }

    // Head
    ctx.fillStyle = flash > 0 ? '#ffd0d0' : skin;
    ctx.beginPath();
    ctx.arc(0.5, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Hat / hair
    if (hat) {
      ctx.fillStyle = hat;
      ctx.beginPath();
      ctx.arc(0.2, 0, 3.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0.2, -3.2, 4.4, 6.4);
    } else {
      ctx.fillStyle = '#2b2018';
      ctx.beginPath();
      ctx.arc(-0.4, 0, 3.1, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, time: number) {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.a);
    const hl = v.len / 2;
    const hw = v.wid / 2;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(-hl + 2, -hw + 2.5, v.len, v.wid);

    // Wheels
    ctx.fillStyle = '#181a1f';
    const steer = (v.steer || 0) * 0.35;
    for (const [wx, wy, front] of [
      [-hl + 4, -hw - 0.8, false],
      [-hl + 4, hw - 1.2, false],
      [hl - 7, -hw - 0.8, true],
      [hl - 7, hw - 1.2, true],
    ] as const) {
      ctx.save();
      ctx.translate(wx + 2, wy + 1);
      if (front) ctx.rotate(steer);
      ctx.fillRect(-2.5, -1.1, 5, 2.2);
      ctx.restore();
    }

    if (v.kind === 'moto') {
      ctx.fillStyle = v.c;
      ctx.fillRect(-hl, -hw + 1, v.len, v.wid - 2);
      ctx.fillStyle = '#20242a';
      ctx.fillRect(-3, -hw + 1.5, 5, v.wid - 3);
      ctx.fillStyle = '#d9dee2';
      ctx.fillRect(hl - 4, -hw, 1.5, v.wid);
      ctx.restore();
      return;
    }

    // Chassis body
    ctx.fillStyle = v.c;
    ctx.fillRect(-hl, -hw, v.len, v.wid);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-hl, -hw, v.len, v.wid);

    // Special paint stripes
    if (v.kind === 'pol') {
      ctx.fillStyle = '#eef2f5';
      ctx.fillRect(-hl * 0.35, -hw + 0.5, hl * 0.7, v.wid - 1);
    } else if (v.kind === 'amb') {
      ctx.fillStyle = '#d62828';
      ctx.fillRect(-hl, -1.3, v.len, 2.6);
      ctx.fillRect(-1.5, -4, 3, 8);
    } else if (v.kind === 'taxi') {
      ctx.fillStyle = '#1b1f23';
      ctx.fillRect(-2, -hw, 2, v.wid);
    } else if (v.kind === 'pickup' || v.kind === 'truck') {
      // Cargo bed
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(-hl + 1.5, -hw + 1.5, v.len * 0.44, v.wid - 3);
    }

    // Cabin windshield & rear glass
    ctx.fillStyle = '#1d3247';
    ctx.fillRect(hl * 0.12, -hw + 1.6, hl * 0.38, v.wid - 3.2);
    ctx.fillRect(-hl * 0.46, -hw + 1.8, hl * 0.24, v.wid - 3.6);
    // Roof highlight
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-hl * 0.24, -hw + 1.8, hl * 0.38, v.wid - 3.6);

    // Headlights
    ctx.fillStyle = v.lights ? '#fff5c4' : '#cbd5e1';
    ctx.fillRect(hl - 1.4, -hw + 1.2, 1.5, 2.6);
    ctx.fillRect(hl - 1.4, hw - 3.8, 1.5, 2.6);

    // Brake / tail lights
    ctx.fillStyle = v.brake || v.v < -5 ? '#ff2a2a' : '#851818';
    ctx.fillRect(-hl, -hw + 1.2, 1.3, 2.6);
    ctx.fillRect(-hl, hw - 3.8, 1.3, 2.6);

    // Siren lightbar
    if (v.kind === 'pol' || v.kind === 'amb') {
      const flash = Math.floor(time * 9) % 2 === 0;
      ctx.fillStyle = v.siren ? (flash ? '#ff3b3b' : '#2f7eff') : '#7f1d1d';
      ctx.fillRect(-1, -hw + 1.8, 2.5, (v.wid - 3.6) / 2);
      ctx.fillStyle = v.siren ? (flash ? '#2f7eff' : '#ff3b3b') : '#1e3a8a';
      ctx.fillRect(-1, 0, 2.5, (v.wid - 3.6) / 2);
    }

    // Military turret
    if (v.kind === 'mil') {
      ctx.save();
      ctx.rotate((v.turretAng ?? v.a) - v.a);
      ctx.fillStyle = '#334029';
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f2619';
      ctx.fillRect(0, -1, 10, 2);
      ctx.restore();
    }

    // Sport racing stripe
    if (v.kind === 'sport') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(-hl, -1.1, v.len, 2.2);
    }

    ctx.restore();
  }

  private drawFauna(ctx: CanvasRenderingContext2D, a: Fauna, time: number) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.ang);
    const sway = Math.sin(time * 6 + a.id) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (a.kind === 'deer') {
      ctx.fillStyle = '#9c6f44';
      ctx.fillRect(-5, -2.5, 9, 5);
      ctx.fillStyle = '#b9895b';
      ctx.beginPath();
      ctx.arc(5, sway * 0.3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#efe5d1';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(5.5, -1.5);
      ctx.lineTo(8, -4);
      ctx.moveTo(5.5, 1.5);
      ctx.lineTo(8, 4);
      ctx.stroke();
    } else if (a.kind === 'cow' || a.kind === 'bull') {
      ctx.fillStyle = a.kind === 'bull' ? '#3d2a1e' : '#f2ede4';
      ctx.fillRect(-6, -3.5, 12, 7);
      if (a.kind === 'cow') {
        ctx.fillStyle = '#2d2926';
        ctx.fillRect(-3, -3, 4, 3);
        ctx.fillRect(1, 0, 3, 3);
      }
      ctx.fillStyle = a.kind === 'bull' ? '#241810' : '#d8cfc2';
      ctx.fillRect(5, -2.5, 4, 5);
    } else if (a.kind === 'duck') {
      ctx.strokeStyle = 'rgba(224,242,254,0.6)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, 4.6, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
      ctx.fillStyle = '#6b4f35';
      ctx.beginPath();
      ctx.ellipse(-0.5, 0, 3.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b5e3a';
      ctx.beginPath();
      ctx.arc(3.2, sway * 0.25, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(4.4, -0.7, 1.8, 1.4);
    } else if (a.kind === 'fish') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.beginPath();
      ctx.moveTo(-3.2, 0);
      ctx.lineTo(-5.2, -1.5 + sway * 0.5);
      ctx.lineTo(-5.2, 1.5 + sway * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (a.kind === 'rabbit') {
      ctx.fillStyle = '#a89f91';
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.8, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(-2.7, 0, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8c8375';
      ctx.fillRect(1.5, -1.6, 2.2, 1.1);
      ctx.fillRect(1.5, 0.5, 2.2, 1.1);
    } else if (a.kind === 'coyote') {
      ctx.fillStyle = '#9b8164';
      ctx.fillRect(-4.5, -2.2, 8.5, 4.4);
      ctx.fillStyle = '#b49b7d';
      ctx.fillRect(3.2, -1.7, 3.4, 3.4);
      ctx.fillStyle = '#6b533b';
      ctx.fillRect(-7, -0.9 + sway * 0.4, 3, 1.8);
    } else {
      ctx.fillStyle = a.kind === 'dog' ? '#b07b4f' : '#808891';
      ctx.fillRect(-3.5, -2, 7, 4);
      ctx.fillRect(3, -1.5, 2.5, 3);
    }
    ctx.restore();
  }

  private drawBird(ctx: CanvasRenderingContext2D, a: Fauna, time: number) {
    const flap = Math.sin(time * 12 + a.id) * 3;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(a.x + 8, a.y + 16, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.ang);
    ctx.strokeStyle = '#1f2933';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, -4 + flap);
    ctx.lineTo(1, 0);
    ctx.lineTo(-2, 4 - flap);
    ctx.stroke();
    ctx.restore();
  }

  private drawSpeech(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
    ctx.save();
    ctx.font = '600 6px "Plus Jakarta Sans", sans-serif';
    const short = text.length > 34 ? `${text.slice(0, 33)}…` : text;
    const w = ctx.measureText(short).width + 8;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fillRect(x - w / 2, y - 6, w, 10);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(x - w / 2, y - 6, w, 10);
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(short, x, y - 1);
    ctx.restore();
  }

  private drawAtmosphereAndLighting(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: RenderState,
    cx: number,
    cy: number
  ) {
    if (
      !Number.isFinite(s.dayTimeMin) ||
      !Number.isFinite(s.viewW) ||
      !Number.isFinite(s.viewH) ||
      s.viewW <= 0 ||
      s.viewH <= 0 ||
      !Number.isFinite(cx) ||
      !Number.isFinite(cy)
    ) {
      return;
    }

    const hr = s.dayTimeMin / 60;
    const night = this.getNightFactor(s.dayTimeMin);

    // Golden sunrise / sunset wash
    if ((hr >= 5.5 && hr <= 8.2) || (hr >= 17 && hr <= 19.6)) {
      const peak = hr < 12 ? 1 - Math.abs(hr - 6.8) / 1.4 : 1 - Math.abs(hr - 18.3) / 1.4;
      if (peak > 0 && Number.isFinite(peak)) {
        ctx.fillStyle = `rgba(255, 148, 66, ${peak * 0.14})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // Subtle drifting cloud shadows for daytime depth
    if (night < 0.35 && s.weather !== 'lluvia') {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 22, 18, 0.045)';
      for (let i = 0; i < 3; i++) {
        const bx = (((s.time * (9 + i * 3) + i * 360) % (w + 420)) - 210);
        const by = (((i * 210 + 90) % h));
        ctx.beginPath();
        ctx.ellipse(bx, by, 140 + i * 30, 58 + i * 12, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (night <= 0.02) return;

    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    if (lw <= 0 || lh <= 0) return;

    const lc = this.lightCtx;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, lw, lh);
    lc.fillStyle = `rgba(8, 14, 30, ${night * 0.62})`;
    lc.fillRect(0, 0, lw, lh);

    const toLX = (wx: number) => ((wx - cx) / s.viewW) * lw;
    const toLY = (wy: number) => ((wy - cy) / s.viewH) * lh;

    lc.globalCompositeOperation = 'destination-out';

    // Ambient halo around player
    const px = toLX(s.player.x);
    const py = toLY(s.player.y);
    const playerValid = Number.isFinite(px) && Number.isFinite(py);
    if (playerValid) {
      const pg = lc.createRadialGradient(px, py, 8, px, py, 76);
      pg.addColorStop(0, 'rgba(0,0,0,0.92)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = pg;
      lc.beginPath();
      lc.arc(px, py, 76, 0, Math.PI * 2);
      lc.fill();
    }

    // Streetlamps
    for (const lamp of s.world.lamps) {
      if (lamp.x < cx - 80 || lamp.x > cx + s.viewW + 80 || lamp.y < cy - 80 || lamp.y > cy + s.viewH + 80) continue;
      const lx = toLX(lamp.x);
      const ly = toLY(lamp.y);
      if (!Number.isFinite(lx) || !Number.isFinite(ly)) continue;
      const g = lc.createRadialGradient(lx, ly, 4, lx, ly, 68);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(lx, ly, 68, 0, Math.PI * 2);
      lc.fill();
    }

    // Vehicle headlight cones
    for (const v of s.vehicles) {
      if (!v.lights) continue;
      if (v.x < cx - 120 || v.x > cx + s.viewW + 120 || v.y < cy - 120 || v.y > cy + s.viewH + 120) continue;
      const vx = toLX(v.x + Math.cos(v.a) * (v.len / 2));
      const vy = toLY(v.y + Math.sin(v.a) * (v.len / 2));
      if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(v.a)) continue;
      lc.save();
      lc.translate(vx, vy);
      lc.rotate(v.a);
      const cone = lc.createLinearGradient(0, 0, 125, 0);
      cone.addColorStop(0, 'rgba(0,0,0,0.95)');
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = cone;
      lc.beginPath();
      lc.moveTo(0, -6);
      lc.lineTo(125, -42);
      lc.lineTo(125, 42);
      lc.lineTo(0, 6);
      lc.closePath();
      lc.fill();
      lc.restore();
    }

    // Muzzle flash illumination
    if (s.player.muzzle > 0 && playerValid) {
      const mg = lc.createRadialGradient(px, py, 4, px, py, 90);
      mg.addColorStop(0, 'rgba(0,0,0,1)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = mg;
      lc.beginPath();
      lc.arc(px, py, 90, 0, Math.PI * 2);
      lc.fill();
    }

    ctx.drawImage(this.lightCanvas, 0, 0, w, h);

    // Subtle warm lamp glow + vehicle siren/taillight additive pass
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const lamp of s.world.lamps) {
      if (lamp.x < cx - 60 || lamp.x > cx + s.viewW + 60 || lamp.y < cy - 60 || lamp.y > cy + s.viewH + 60) continue;
      const sx = ((lamp.x - cx) / s.viewW) * w;
      const sy = ((lamp.y - cy) / s.viewH) * h;
      ctx.fillStyle = `rgba(255, 200, 105, ${night * 0.1})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const v of s.vehicles) {
      if (v.x < cx - 80 || v.x > cx + s.viewW + 80 || v.y < cy - 80 || v.y > cy + s.viewH + 80) continue;
      if (v.siren) {
        const sx = ((v.x - cx) / s.viewW) * w;
        const sy = ((v.y - cy) / s.viewH) * h;
        const red = Math.floor(s.time * 9) % 2 === 0;
        ctx.fillStyle = red ? 'rgba(255, 50, 50, 0.22)' : 'rgba(50, 130, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(sx, sy, 44, 0, Math.PI * 2);
        ctx.fill();
      }
      if (v.lights) {
        const tx = ((v.x - Math.cos(v.a) * (v.len * 0.55) - cx) / s.viewW) * w;
        const ty = ((v.y - Math.sin(v.a) * (v.len * 0.55) - cy) / s.viewH) * h;
        ctx.fillStyle = `rgba(255, 45, 45, ${night * (v.brake ? 0.28 : 0.12)})`;
        ctx.beginPath();
        ctx.arc(tx, ty, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawRain(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
    ctx.save();
    ctx.strokeStyle = 'rgba(180, 215, 250, 0.34)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const d of this.rainDrops) {
      const x = ((d.x * w + time * 140 * d.sp) % (w + 40)) - 20;
      const y = ((d.y * h + time * 640 * d.sp) % (h + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y + d.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawSierraMist(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, w, h);
    const pulse = 0.08 + Math.sin(time * 0.4) * 0.03;
    grad.addColorStop(0, `rgba(215, 228, 224, ${pulse + 0.08})`);
    grad.addColorStop(0.5, `rgba(195, 212, 206, ${pulse})`);
    grad.addColorStop(1, `rgba(215, 228, 224, ${pulse + 0.06})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  private drawSniperScope(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const r = Math.min(w, h) * 0.38;
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 10, 0.86)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  public drawMinimap(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: RenderState,
    fullMap: boolean
  ) {
    ctx.save();
    ctx.fillStyle = '#18241d';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    if (fullMap) {
      const scale = Math.min(w / TW, h / TH);
      const ox = (w - TW * scale) / 2;
      const oy = (h - TH * scale) / 2;
      ctx.drawImage(s.world.minimapCanvas, ox, oy, TW * scale, TH * scale);
      const toX = (wx: number) => ox + (wx / T + DX) * scale;
      const toY = (wy: number) => oy + (wy / T + DY) * scale;

      // Shops & key landmarks
      for (const sh of s.world.shops) {
        const sx = toX(sh.x * T);
        const sy = toY(sh.y * T);
        ctx.fillStyle =
          sh.k === 'home' ? '#38d36e' :
          sh.k === 'arm' ? '#ff595e' :
          sh.k === 'hosp' ? '#58a6ff' :
          sh.k === 'gas' ? '#ff9f1c' :
          sh.k === 'car' ? '#f5b841' :
          sh.k === 'rancho' || sh.k === 'parcela' ? '#9be564' : '#e2e8f0';
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
      }

      // Geographic labels (rivers, dams, valleys, sierra landmarks)
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lbl of s.world.placeLabels) {
        const lx = toX(lbl.x);
        const ly = toY(lbl.y);
        if (lx < 16 || lx > w - 16 || ly < 10 || ly > h - 10) continue;
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(8, 12, 16, 0.88)';
        ctx.strokeText(lbl.label, lx, ly);
        ctx.fillStyle = lbl.label.includes('Río') || lbl.label.includes('Arroyo') || lbl.label.includes('Presa') || lbl.label.includes('Presón') || lbl.label.includes('Ojitos')
          ? '#7dd3fc'
          : '#f8fafc';
        ctx.fillText(lbl.label, lx, ly);
      }

      // Active job
      if (s.activeJob) {
        ctx.fillStyle = '#f5b841';
        ctx.beginPath();
        ctx.arc(toX(s.activeJob.tx), toY(s.activeJob.ty), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Waypoint
      if (s.waypoint) {
        ctx.strokeStyle = '#48c6ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(toX(s.waypoint.x), toY(s.waypoint.y), 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Player triangle
      const px = toX(s.player.x);
      const py = toY(s.player.y);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s.player.ang);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -4.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    } else {
      // Radar centered on player
      const zoom = 2.05;
      const ptx = s.player.x / T + DX;
      const pty = s.player.y / T + DY;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.drawImage(
        s.world.minimapCanvas,
        -ptx * zoom,
        -pty * zoom,
        TW * zoom,
        TH * zoom
      );

      const toRX = (wx: number) => (wx / T + DX - ptx) * zoom;
      const toRY = (wy: number) => (wy / T + DY - pty) * zoom;

      // Nearby shops
      for (const sh of s.world.shops) {
        const rx = toRX(sh.x * T);
        const ry = toRY(sh.y * T);
        if (Math.abs(rx) > w / 2 + 6 || Math.abs(ry) > h / 2 + 6) continue;
        ctx.fillStyle =
          sh.k === 'home' ? '#38d36e' :
          sh.k === 'arm' ? '#ff595e' :
          sh.k === 'hosp' ? '#58a6ff' :
          sh.k === 'gas' ? '#ff9f1c' : '#f5b841';
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
      }

      // Enemies on radar
      for (const e of s.enemies) {
        if (e.dead || e.detained) continue;
        const rx = toRX(e.x);
        const ry = toRY(e.y);
        if (Math.abs(rx) > w / 2 || Math.abs(ry) > h / 2) continue;
        ctx.fillStyle = e.faction === 'pol' ? '#3d8bfd' : e.faction === 'mil' ? '#70b35e' : '#ff4d4d';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mission beacon clamped to radar edge
      const target = s.activeJob
        ? { x: s.activeJob.tx, y: s.activeJob.ty, col: '#f5b841' }
        : s.waypoint
        ? { x: s.waypoint.x, y: s.waypoint.y, col: '#48c6ff' }
        : null;
      if (target) {
        let rx = toRX(target.x);
        let ry = toRY(target.y);
        const maxR = Math.min(w, h) * 0.44;
        const dist = Math.hypot(rx, ry);
        if (dist > maxR) {
          rx = (rx / dist) * maxR;
          ry = (ry / dist) * maxR;
        }
        ctx.fillStyle = target.col;
        ctx.beginPath();
        ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Player heading arrow
      ctx.rotate(s.player.ang);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(5.5, 0);
      ctx.lineTo(-3.5, -3.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-3.5, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0b1014';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
