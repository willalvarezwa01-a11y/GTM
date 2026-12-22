import { useEffect, useRef } from 'react';
import {
  Backpack,
  Box,
  Briefcase,
  Car,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Fuel,
  Hand,
  Heart,
  Map as MapIcon,
  Radio,
  RotateCw,
  Settings,
  Shield,
  Smartphone,
  Star,
  Sun,
  CloudRain,
  Mountain,
  Lightbulb,
  Siren,
  Users,
  Volume2,
  ArrowDownToLine,
  Bandage,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  LogOut,
  Trophy,
} from 'lucide-react';
import { GameEngine } from '../game/engine';
import { STORY_PROTAGONISTS, StoryProtagonistId } from '../game/story';
import { HudSnapshot } from '../game/types';
import { getElementLayout, LayoutConfig, placedStyle } from '../game/layout';

export interface StoryHudState {
  protagonistId: StoryProtagonistId;
  availableSwitchIds: StoryProtagonistId[];
  onSwitchProtagonist: (id: StoryProtagonistId) => void;
  onExitStory: () => void;
}

interface GameHudProps {
  hud: HudSnapshot;
  engine: GameEngine | null;
  layout: LayoutConfig;
  isFullscreen: boolean;
  touchControlsVisible?: boolean;
  storySession?: StoryHudState | null;
  onToggleFullscreen: () => void;
  onOpenLayout: () => void;
  onOpenFreeRoam: () => void;
  onAction: (action: string) => void;
}

const WEATHER_ICON = {
  despejado: Sun,
  lluvia: CloudRain,
  sierra: Mountain,
};

export function GameHud({
  hud,
  engine,
  layout,
  isFullscreen,
  storySession,
  onToggleFullscreen,
  onOpenLayout,
  onOpenFreeRoam,
  onAction,
}: GameHudProps) {
  const radarRef = useRef<HTMLCanvasElement | null>(null);
  const radarClass =
    layout.radarSize === 'sm'
      ? 'w-[110px] h-[82px]'
      : layout.radarSize === 'lg'
      ? 'w-[172px] h-[126px] sm:w-[196px] sm:h-[144px]'
      : 'w-[132px] h-[98px] sm:w-[152px] sm:h-[112px]';
  const vitalsW =
    layout.radarSize === 'sm'
      ? 'w-[110px]'
      : layout.radarSize === 'lg'
      ? 'w-[172px] sm:w-[196px]'
      : 'w-[132px] sm:w-[152px]';

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = radarRef.current;
      if (c && engine && hud.mode === 'playing') {
        const ctx = c.getContext('2d');
        if (ctx) engine.drawMinimap(ctx, c.width, c.height, false);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine, hud.mode]);

  const hh = String(hud.hour).padStart(2, '0');
  const mm = String(hud.minute).padStart(2, '0');
  const WeatherIcon = WEATHER_ICON[hud.weather];

  const infoPos = getElementLayout(layout, '2d', 'info');
  const moneyPos = getElementLayout(layout, '2d', 'money');
  const topActionsPos = getElementLayout(layout, '2d', 'topActions');
  const missionToastPos = getElementLayout(layout, '2d', 'missionToast');
  const contextBannerPos = getElementLayout(layout, '2d', 'contextBanner');
  const radarPos = getElementLayout(layout, '2d', 'radar');
  const vitalsPos = getElementLayout(layout, '2d', 'vitals');
  const quickBarPos = getElementLayout(layout, '2d', 'quickBar');
  const readoutPos = getElementLayout(layout, '2d', 'statusReadout');

  const hs = layout.hudScale;
  const ho = layout.hudOpacity;

  return (
    <div className="fixed inset-2.5 sm:inset-3.5 z-10 pointer-events-none">
      {/* Info: Location, Clock, Weather, Rank */}
      {!infoPos.hidden && (
        <div
          style={placedStyle(infoPos, hs, ho, 14)}
          className="hud-surface px-3 py-2 max-w-[260px] pointer-events-auto"
        >
          <div className="flex items-center gap-2 text-xs text-[#eef2f5]/75">
            <span className="truncate font-medium text-[#eef2f5]">{hud.street}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#eef2f5]/65 font-mono tabular-nums">
            <span>DÍA {hud.day}</span>
            <span aria-hidden="true">·</span>
            <span>{hh}:{mm}</span>
            <span aria-hidden="true">·</span>
            <WeatherIcon className="w-3.5 h-3.5 gtm-accent-text" />
            {hud.onDuty && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#48c6ff] font-sans font-semibold">{hud.rankName}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Money & Wanted Stars */}
      {!moneyPos.hidden && (
        <div
          style={placedStyle(moneyPos, hs, ho, 14)}
          className="hud-surface px-3 py-1.5 flex items-center justify-between gap-3 pointer-events-auto"
        >
          <span className="font-mono tabular-nums font-bold text-base text-[#38d36e]">
            ${hud.money.toLocaleString('es-MX')}
          </span>
          {hud.wanted > 0 && (
            <div className="flex items-center gap-0.5" aria-label={`Nivel de búsqueda ${hud.wanted}`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    i < hud.wanted
                      ? 'gtm-accent-text fill-current'
                      : 'text-white/20'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mission tracker, Story switcher & Toasts */}
      {!missionToastPos.hidden && (hud.job || (storySession && storySession.availableSwitchIds.length > 1) || hud.toasts.length > 0) && (
        <div
          style={placedStyle(missionToastPos, hs, ho, 15)}
          className="flex flex-col items-center gap-1.5 max-w-[60vw] sm:max-w-sm pointer-events-none"
        >
          {hud.job && (
            <div className="hud-surface px-3 py-1.5 text-center border gtm-accent-border">
              <div className="flex items-center justify-center gap-2 text-[11px] sm:text-xs font-bold gtm-accent-text">
                <span className="truncate">{hud.job.title}</span>
                {hud.job.step && (
                  <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-white/10 text-white shrink-0">
                    {hud.job.step}
                  </span>
                )}
                <span className="font-mono tabular-nums text-[#eef2f5] shrink-0">{hud.job.distM}m</span>
                <span className="font-mono tabular-nums text-[#38d36e] shrink-0">+${hud.job.reward}</span>
                {hud.job.timer != null && (
                  <span className="font-mono tabular-nums text-[#ff6b6b] shrink-0">{hud.job.timer}s</span>
                )}
              </div>
              <p className="hidden sm:block text-[11px] text-[#eef2f5]/75 mt-0.5">{hud.job.desc}</p>
            </div>
          )}
          {storySession && storySession.availableSwitchIds.length > 1 && (
            <div className="pointer-events-auto flex items-center gap-1 hud-surface p-1 border border-white/15">
              {storySession.availableSwitchIds.map((pid) => {
                const pDef = STORY_PROTAGONISTS[pid];
                const active = storySession.protagonistId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => storySession.onSwitchProtagonist(pid)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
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
          <div className="flex flex-col items-center gap-1">
            {hud.toasts.map((t) => (
              <div
                key={t.id}
                className={`animate-fade-up hud-surface px-2.5 py-1 text-[11px] sm:text-xs font-medium text-center ${
                  t.tone === 'good'
                    ? 'text-[#38d36e]'
                    : t.tone === 'warn'
                    ? 'gtm-accent-text'
                    : t.tone === 'bad'
                    ? 'text-[#ff6b6b]'
                    : 'text-[#eef2f5]'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top utility controls */}
      {!topActionsPos.hidden && (
        <div
          style={placedStyle(topActionsPos, hs, ho, 16)}
          className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 max-w-[64vw] sm:max-w-none pointer-events-auto"
        >
        {storySession && (
          <button
            type="button"
            onClick={storySession.onExitStory}
            title="Salir de Modo Historia"
            className="hud-surface hover:bg-[#3e1d22] rounded-md px-2 sm:px-2.5 py-1.5 sm:py-2 text-[#fca5a5] border border-[#ff595e]/45 transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salir Historia</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenFreeRoam}
          title="Misiones y Tiempo Libre (Carreras, Taxi, Pesca, Dados)"
          className="hud-surface hover:bg-[#38d36e] hover:text-[#0b1014] rounded-md px-2 sm:px-2.5 py-1.5 sm:py-2 text-[#38d36e] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
        >
          <Trophy className="w-4 h-4" />
          <span className="hidden sm:inline">Misiones</span>
        </button>
        <button
          type="button"
          onClick={() => onAction('toggle3d')}
          title="Cambiar a modo 3D (sincronizado)"
          className="hud-surface hover:bg-[#f5b841] hover:text-[#0b1014] rounded-md px-2 sm:px-2.5 py-1.5 sm:py-2 text-[#f5b841] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
        >
          <Box className="w-4 h-4" />
          <span className="hidden sm:inline">3D</span>
        </button>
        <button
          type="button"
          onClick={() => onAction('walkie')}
          title="Walkie-Talkie · Refuerzos y Arrestos (K)"
          className={`hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 transition-colors cursor-pointer ${
            hud.onDuty ? 'text-[#48c6ff]' : 'text-[#eef2f5]'
          }`}
        >
          <Shield className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onAction('map')}
          title="Mapa (M)"
          className="hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 text-[#eef2f5] transition-colors cursor-pointer"
        >
          <MapIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onAction('phone')}
          title="Celular (P)"
          className="relative hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 text-[#eef2f5] transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4" />
          {hud.unreadSocial > 0 && (
            <span className="absolute -top-1 -right-1 bg-[#ff595e] text-white font-mono text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
              {Math.min(9, hud.unreadSocial)}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onAction('inv')}
          title="Mochila (I)"
          className="hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 text-[#eef2f5] transition-colors cursor-pointer"
        >
          <Backpack className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onAction('radio')}
          title={`Radio: ${hud.radioName} (N)`}
          className={`hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 transition-colors cursor-pointer ${
            hud.radioPlaying ? 'text-[#f5b841]' : 'text-[#eef2f5]'
          }`}
        >
          <Radio className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenLayout}
          title="Personalizar Layout y controles"
          className="hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 text-[#eef2f5] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          className="hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 text-[#eef2f5] transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => onAction('settings')}
          title="Ajustes (Esc)"
          className="hud-surface hover:bg-white/15 rounded-md p-1.5 sm:p-2 text-[#eef2f5] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
      )}

      {/* Minimap Radar */}
      {!radarPos.hidden && (
        <button
          type="button"
          style={placedStyle(radarPos, hs, ho, 12)}
          onClick={() => onAction('map')}
          className="pointer-events-auto overflow-hidden hud-surface shadow-lg hover:border-[#f5b841]/70 transition-colors cursor-pointer"
          title="Abrir mapa completo (M)"
        >
            <canvas ref={radarRef} width={196} height={144} className={`block ${radarClass} pixel-canvas`} />
            <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[10px] font-mono text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <span className="truncate">{hud.zone.split('·')[0].trim()}</span>
              {hud.waypoint && <span className="text-[#48c6ff]">{hud.waypoint.distM}m</span>}
            </div>
          </button>
      )}

      {/* Vitals */}
      {!vitalsPos.hidden && (
        <div
          style={placedStyle(vitalsPos, hs, ho, 13)}
          className={`pointer-events-auto hud-surface px-2.5 py-2 flex flex-col gap-1.5 ${vitalsW}`}
        >
            <div className="flex items-center gap-1.5">
              <Heart className="w-3 h-3 text-[#38d36e] shrink-0" />
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${hud.hp < 30 ? 'bg-[#ff595e]' : 'bg-[#38d36e]'}`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-[#eef2f5]/85 w-6 text-right">{hud.hp}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-[#48c6ff] shrink-0" />
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#48c6ff] transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.vest / hud.maxVest) * 100))}%` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-[#eef2f5]/85 w-6 text-right">{hud.vest}</span>
            </div>
            <div className="h-1 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#f5b841] transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
              />
            </div>
            {(hud.swimming || hud.bleeding || hud.inCover || hud.crouching) && (
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                {hud.swimming && <span className="text-[#38bdf8]">Nadando</span>}
                {hud.bleeding && <span className="text-[#ff595e]">Sangrado</span>}
                {hud.inCover && <span className="text-[#48c6ff]">Cobertura</span>}
                {!hud.inCover && hud.crouching && <span className="text-[#eef2f5]/75">Agachado</span>}
              </div>
            )}
          </div>
      )}

      {/* Context prompt + arrest target banner + player busted warning */}
      {!contextBannerPos.hidden && (hud.prompt || hud.arrestTarget || (hud.arrestProgress ?? 0) > 0) && (
        <div
          style={placedStyle(contextBannerPos, hs, ho, 15)}
          className="flex flex-col items-center gap-1.5 pointer-events-none max-w-[72vw]"
        >
          {(hud.arrestProgress ?? 0) > 0 && (
            <div className="hud-surface px-3.5 py-2 border border-[#ff595e] shadow-xl flex flex-col items-center gap-1 min-w-[200px]">
              <div className="text-[11px] font-extrabold tracking-wide text-[#ff6b6b] uppercase animate-pulse">
                {hud.arrestAgency === 'mil'
                  ? '¡ALTO! Ejército arrestándote'
                  : '¡ALTO! Policía arrestándote'}
              </div>
              <div className="w-full h-2 rounded-full bg-black/55 overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-r from-[#38bdf8] via-[#f5b841] to-[#ff595e] transition-all duration-75"
                  style={{ width: `${Math.round((hud.arrestProgress ?? 0) * 100)}%` }}
                />
              </div>
              <div className="text-[9px] text-[#eef2f5]/75">¡Escapa antes de que te esposen!</div>
            </div>
          )}
          {hud.prompt && (
            <button
              type="button"
              onClick={() => onAction('use')}
              className="pointer-events-auto flex items-center gap-1.5 hud-surface hover:bg-[#f5b841]/25 px-3.5 py-1.5 text-xs font-semibold text-[#eef2f5] border gtm-accent-border cursor-pointer"
            >
              <Hand className="w-3.5 h-3.5 gtm-accent-text shrink-0" />
              <span className="truncate">{hud.prompt}</span>
            </button>
          )}
          {hud.arrestTarget && (
            <button
              type="button"
              onClick={() => onAction('arrest')}
              className={`pointer-events-auto flex items-center gap-1.5 hud-surface px-3 py-1.5 text-xs font-bold border cursor-pointer shadow-lg ${
                hud.arrestTarget.isDealer
                  ? 'hover:bg-[#a855f7]/25 text-[#e9d5ff] border-[#c084fc]/70'
                  : 'hover:bg-[#48c6ff]/25 text-[#7dd3fc] border-[#48c6ff]/65'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              {hud.arrestTarget.cuffed
                ? `Trasladar: ${hud.arrestTarget.name}`
                : hud.arrestTarget.isDealer
                  ? `Arrestar vendedor: ${hud.arrestTarget.name}`
                  : `Arrestar: ${hud.arrestTarget.name}`}
              <span className="font-mono text-[10px] text-[#eef2f5]/80">
                {hud.arrestTarget.distM}m
              </span>
            </button>
          )}
        </div>
      )}

      {/* Quick Bar */}
      {!quickBarPos.hidden && (
        <div
          style={placedStyle(quickBarPos, hs, ho, 14)}
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-[90vw]"
        >
            <button
              type="button"
              onClick={() => onAction('backup')}
              className="flex items-center gap-1 hud-surface hover:bg-[#f5b841]/25 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-[#f5b841] border border-[#f5b841]/35 cursor-pointer"
              title="Solicitar refuerzos aliados (K)"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refuerzos</span>
            </button>
            <button
              type="button"
              onClick={() => onAction('mafia')}
              className="flex items-center gap-1 hud-surface hover:bg-[#a855f7]/25 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-[#e9d5ff] border border-[#c084fc]/45 cursor-pointer"
              title="Red de la Mafia: alcohol, hierba, polvo, plazas y encargos"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#c084fc]" />
              <span>Mafia</span>
              {(hud.substancesTotal ?? 0) > 0 && (
                <span className="px-1 rounded bg-[#a855f7]/55 text-[9px] font-mono text-white">
                  {hud.substancesTotal}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onAction('car')}
              className="flex items-center gap-1 hud-surface hover:bg-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-[#eef2f5] border border-[#f5b841]/45 cursor-pointer"
              title={hud.veh ? 'Salir del vehículo (F)' : 'Subir al vehículo cercano (F)'}
            >
              <Car className="w-3.5 h-3.5 text-[#f5b841]" />
              <span>{hud.veh ? 'Bajar' : 'Subir'}</span>
            </button>
            {hud.veh?.isEmergency && (
              <button
                type="button"
                onClick={() => onAction('siren')}
                className={`flex items-center gap-1 hud-surface rounded-md px-2.5 py-1.5 text-[11px] font-bold border cursor-pointer ${
                  hud.veh.siren
                    ? 'bg-[#ff595e] border-white text-white'
                    : 'text-[#eef2f5] border-white/20'
                }`}
                title="Sirena de patrulla (J)"
              >
                <Siren className="w-3.5 h-3.5" />
                <span>Sirena</span>
              </button>
            )}
            {!hud.veh && (
              <>
                <button
                  type="button"
                  onClick={() => onAction('aim')}
                  className={`flex items-center gap-1 hud-surface hover:bg-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    hud.aiming ? 'text-[#38d36e] border border-[#38d36e]/65 bg-[#122620]/90' : 'text-[#eef2f5]'
                  }`}
                  title="Apuntar (Click derecho)"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{hud.aiming ? 'Apuntando' : 'Apuntar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAction('reload')}
                  className="flex items-center gap-1 hud-surface hover:bg-white/15 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#eef2f5] cursor-pointer"
                  title="Recargar arma (R)"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#48c6ff]" />
                  <span className="hidden lg:inline">R</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAction('heal')}
                  className="flex items-center gap-1 hud-surface hover:bg-white/15 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#eef2f5] cursor-pointer"
                  title="Curar rápido (Q)"
                >
                  <Bandage className="w-3.5 h-3.5 text-[#38d36e]" />
                  <span className="hidden lg:inline">Q</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAction('crouch')}
                  className={`flex items-center gap-1 hud-surface hover:bg-white/15 rounded-md px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    hud.crouching ? 'text-[#48c6ff] border border-[#48c6ff]/45' : 'text-[#eef2f5]'
                  }`}
                  title="Agacharse / Cobertura (C)"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">C</span>
                </button>
              </>
            )}
        </div>
      )}

      {/* Vehicle dashboard OR Weapon readout */}
      {!readoutPos.hidden && (
        <div
          style={placedStyle(readoutPos, hs, ho, 14)}
          className="pointer-events-auto"
        >
          {hud.veh ? (
            <div className="hud-surface rounded-md px-3.5 py-2.5 min-w-[188px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#eef2f5] truncate max-w-[125px]">{hud.veh.name}</span>
                <span className="text-[11px] font-mono text-[#f5b841] font-bold">
                  {hud.veh.gear === -1 ? 'R' : hud.veh.gear === 0 ? 'N' : `G${hud.veh.gear}`}
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-display font-bold text-3xl leading-none tabular-nums text-[#eef2f5]">
                  {hud.veh.speedKmh}
                </span>
                <span className="text-[10px] text-[#eef2f5]/60 font-mono">km/h</span>
                <button
                  type="button"
                  onClick={() => onAction('trans')}
                  className="ml-auto text-[10px] text-[#f5b841] hover:text-white font-mono uppercase cursor-pointer px-1.5 py-0.5 rounded bg-white/10"
                  title="Cambiar transmisión Automática / Manual (T)"
                >
                  {hud.veh.trans}
                </button>
              </div>
              {/* RPM Bar */}
              <div className="mt-1.5 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${hud.veh.rpm > 6200 ? 'bg-[#ff595e]' : 'bg-[#f5b841]'}`}
                  style={{ width: `${Math.min(100, (hud.veh.rpm / 7400) * 100)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] font-mono tabular-nums text-[#eef2f5]/75">
                <span className="flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-[#f5b841]" />
                  {hud.veh.fuel}%
                </span>
                <span>HP {Math.round((hud.veh.hp / hud.veh.maxHp) * 100)}%</span>
                {hud.veh.trans === 'manual' && (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => onAction('gearDown')} className="px-1 bg-white/10 rounded hover:bg-white/20 cursor-pointer">-</button>
                    <button type="button" onClick={() => onAction('gearUp')} className="px-1 bg-white/10 rounded hover:bg-white/20 cursor-pointer">+</button>
                  </div>
                )}
              </div>
              {/* Interactive vehicle buttons */}
              <div className="mt-2 flex items-center gap-1 pt-1.5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onAction('lights')}
                  title="Luces (L)"
                  className={`flex-1 flex items-center justify-center rounded py-1 text-[10px] font-semibold cursor-pointer ${
                    hud.veh.lights ? 'bg-[#ffe066] text-[#0b1014]' : 'bg-white/10 text-[#eef2f5]/80 hover:bg-white/20'
                  }`}
                >
                  <Lightbulb className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onAction('horn')}
                  title="Claxon (H)"
                  className="flex-1 flex items-center justify-center rounded py-1 text-[10px] font-semibold bg-white/10 text-[#eef2f5]/80 hover:bg-white/20 cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" />
                </button>
                {hud.veh.isEmergency && (
                  <button
                    type="button"
                    onClick={() => onAction('siren')}
                    title="Sirena (J)"
                    className={`flex-1 flex items-center justify-center rounded py-1 text-[10px] font-semibold cursor-pointer ${
                      hud.veh.siren ? 'bg-[#ff595e] text-white' : 'bg-white/10 text-[#eef2f5]/80 hover:bg-white/20'
                    }`}
                  >
                    <Siren className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAction('car')}
                  title="Salir del vehículo (F)"
                  className="flex-1 flex items-center justify-center rounded py-1 text-[10px] font-mono font-bold bg-[#f5b841]/20 text-[#f5b841] hover:bg-[#f5b841]/35 cursor-pointer"
                >
                  F
                </button>
              </div>
              {hud.radioPlaying && (
                <button
                  type="button"
                  onClick={() => onAction(hud.radioName.startsWith('Tu Radio') ? 'nextSong' : 'radio')}
                  title="Toca para cambiar canción o estación"
                  className="mt-1.5 w-full text-left text-[10px] text-[#f5b841]/95 hover:text-white truncate border-t border-white/10 pt-1 cursor-pointer"
                >
                  ♪ {hud.radioName}
                </button>
              )}
            </div>
          ) : (
            <div className="hud-surface rounded-md px-3.5 py-2.5 min-w-[160px]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onAction('weaponPrev')}
                  className="text-white/60 hover:text-white cursor-pointer"
                  aria-label="Arma anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-[#eef2f5] truncate">{hud.weaponName}</span>
                <button
                  type="button"
                  onClick={() => onAction('weaponNext')}
                  className="text-white/60 hover:text-white cursor-pointer"
                  aria-label="Siguiente arma"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-[#f5b841]" />
                  {hud.weaponIsMelee ? (
                    <span className="text-xs text-[#eef2f5]/70">Cuerpo a cuerpo</span>
                  ) : hud.weaponIsGrenade ? (
                    <span className="font-mono tabular-nums font-bold text-lg text-[#eef2f5]">x{hud.ammoInMag}</span>
                  ) : hud.reloading ? (
                    <span className="text-xs font-mono text-[#f5b841]">Recargando…</span>
                  ) : (
                    <span className="font-mono tabular-nums text-lg font-bold text-[#eef2f5]">
                      {hud.ammoInMag}
                      <span className="text-xs font-normal text-[#eef2f5]/55"> / {hud.reserveAmmo}</span>
                    </span>
                  )}
                </div>
              </div>
              {hud.lockTargetName && (
                <div className="mt-1 text-[10px] text-[#ff6b6b] font-semibold truncate">
                  Fijado: {hud.lockTargetName}
                </div>
              )}
              {hud.radioPlaying && (
                <button
                  type="button"
                  onClick={() => onAction(hud.radioName.startsWith('Tu Radio') ? 'nextSong' : 'radio')}
                  title="Toca para cambiar canción o estación"
                  className="mt-1 w-full text-left text-[10px] text-[#f5b841]/95 hover:text-white truncate border-t border-white/10 pt-1 cursor-pointer"
                >
                  ♪ {hud.radioName}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
