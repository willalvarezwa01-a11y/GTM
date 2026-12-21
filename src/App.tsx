import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { FullMapModal } from './components/FullMapModal';
import { Engine3DInitData, Game3DView } from './components/Game3DView';
import { GameHud } from './components/GameHud';
import { GamePanelModal } from './components/GamePanelModal';
import {
  LayoutConfig,
  LayoutSettingsModal,
  loadLayoutConfig,
  saveLayoutConfig,
} from './components/LayoutSettingsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/engine';
import { HudSnapshot, PanelState } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [fullMapOpen, setFullMapOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [init3D, setInit3D] = useState<Engine3DInitData | null>(null);
  const [layout, setLayout] = useState<LayoutConfig>(() => loadLayoutConfig());
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const updateLayout = (next: LayoutConfig) => {
    setLayout(next);
    saveLayoutConfig(next);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // ignore if browser/iframe blocks fullscreen
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, {
      onHud: (snapshot) => setHud(snapshot),
      onPanel: (nextPanel) => setPanel(nextPanel),
      onOpenFullMap: () => {
        setFullMapOpen((prev) => {
          const next = !prev;
          engine.setPanelOpen(next);
          return next;
        });
      },
      onCloseAllOverlays: () => {
        setFullMapOpen(false);
        setPanel(null);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const closeFullMap = () => {
    setFullMapOpen(false);
    engineRef.current?.setPanelOpen(false);
  };

  const closePanel = () => {
    engineRef.current?.closePanel();
  };

  const enter3DMode = (ensureStarted: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (ensureStarted && hud?.mode === 'title') {
      if (hud.hasSave) engine.continueGame();
      else engine.startNewGame();
    }
    engine.closePanel();
    setFullMapOpen(false);
    setInit3D(engine.getEngine3DSnapshot());
    engine.setPausedFor3D(true);
    setViewMode('3d');
  };

  const exit3DMode = (sync: {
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
  }) => {
    const engine = engineRef.current;
    setViewMode('2d');
    if (engine) {
      engine.syncFrom3D(sync.wx, sync.wy, sync.ang, sync.dayTimeMin, sync.stats);
      engine.setPausedFor3D(false);
    }
  };

  const handleHudAction = (action: string) => {
    if (action === 'toggle3d') {
      enter3DMode(false);
      return;
    }
    engineRef.current?.triggerAction(action);
  };

  const showTouch =
    viewMode === '2d' &&
    hud?.mode === 'playing' &&
    !panel &&
    !fullMapOpen &&
    !layoutOpen &&
    (layout.touchMode === 'always' || (layout.touchMode === 'auto' && isTouchDevice));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1014]">
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixel-canvas cursor-crosshair"
        aria-label="Grand Theft Madera - Lienzo de juego"
      />

      {viewMode === '2d' && hud?.mode === 'title' && (
        <TitleScreen
          hasSave={hud.hasSave}
          onContinue={() => engineRef.current?.continueGame()}
          onNewGame={() => engineRef.current?.startNewGame()}
          onPlay3D={() => enter3DMode(true)}
        />
      )}

      {viewMode === '2d' && hud?.mode === 'playing' && (
        <GameHud
          hud={hud}
          engine={engineRef.current}
          layout={layout}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenLayout={() => setLayoutOpen(true)}
          onAction={handleHudAction}
        />
      )}

      {showTouch && engineRef.current && (
        <TouchControls
          inVehicle={Boolean(hud?.veh)}
          aiming={Boolean(hud?.aiming)}
          layout={layout}
          onInput={(move, fire, brake) => engineRef.current?.setTouchInput(move, fire, brake)}
          onAction={handleHudAction}
        />
      )}

      {viewMode === '3d' && init3D && engineRef.current && (
        <Game3DView
          world={engineRef.current.world}
          initData={init3D}
          layout={layout}
          isTouchDevice={isTouchDevice}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenLayout={() => setLayoutOpen(true)}
          onExitTo2D={exit3DMode}
        />
      )}

      {layoutOpen && (
        <LayoutSettingsModal
          layout={layout}
          isFullscreen={isFullscreen}
          onChange={updateLayout}
          onToggleFullscreen={toggleFullscreen}
          onClose={() => setLayoutOpen(false)}
        />
      )}

      {panel && <GamePanelModal panel={panel} onClose={closePanel} />}

      {fullMapOpen && engineRef.current && (
        <FullMapModal
          engine={engineRef.current}
          hasWaypoint={Boolean(hud?.waypoint)}
          onClose={closeFullMap}
        />
      )}

      {hud?.mode === 'dead' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080a0c]/82 backdrop-blur-sm p-6 text-center">
          <p className="text-xs font-mono tracking-[0.22em] text-[#ff595e] mb-2">
            CAÍDO EN CIUDAD MADERA
          </p>
          <h2 className="font-display text-5xl sm:text-6xl font-extrabold text-[#eef2f5]">
            Hospitalizado
          </h2>
          <p className="mt-3 text-sm text-[#eef2f5]/75 max-w-sm">
            {engineRef.current?.getDeathCause() || 'Heridas graves en Ciudad Madera'}
          </p>
          <button
            type="button"
            onClick={() => engineRef.current?.respawnAtHospital()}
            className="mt-7 flex items-center gap-2 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-sm px-6 py-3 rounded-md transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reaparecer en Hospital General
          </button>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
