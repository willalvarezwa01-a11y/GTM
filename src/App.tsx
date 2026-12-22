import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { FullMapModal } from './components/FullMapModal';
import { Engine3DInitData, Game3DView, Sync3DResult } from './components/Game3DView';
import { GameHud, StoryHudState } from './components/GameHud';
import { GamePanelModal } from './components/GamePanelModal';
import {
  LayoutConfig,
  LayoutSettingsModal,
  loadLayoutConfig,
  saveLayoutConfig,
} from './components/LayoutSettingsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { StoryCompleteModal, StoryModeHubModal } from './components/StoryModeModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/engine';
import {
  loadStorySave,
  saveStoryProgress,
  STORY_CHAPTERS,
  StoryChapter,
  StoryProtagonistId,
  StorySaveData,
} from './game/story';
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

  const [storySave, setStorySave] = useState<StorySaveData>(() => loadStorySave());
  const [storyHubOpen, setStoryHubOpen] = useState(false);
  const [activeStory, setActiveStory] = useState<{
    chapter: StoryChapter;
    protagonistId: StoryProtagonistId;
    mode: '2d' | '3d';
  } | null>(null);
  const [completedStoryChapter, setCompletedStoryChapter] = useState<StoryChapter | null>(null);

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

  useEffect(() => {
    if (viewMode !== '3d') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      if (layoutOpen) {
        setLayoutOpen(false);
      } else if (fullMapOpen) {
        setFullMapOpen(false);
        engineRef.current?.setPanelOpen(false);
      } else if (panel) {
        engineRef.current?.closePanel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, layoutOpen, fullMapOpen, panel]);

  const handleStoryChapterComplete = useCallback((ch: StoryChapter) => {
    setStorySave((prev) => {
      const completedSet = new Set(prev.completedIds);
      completedSet.add(ch.id);
      const curIdx = STORY_CHAPTERS.findIndex((c) => c.id === ch.id);
      const nextCh =
        curIdx >= 0 && curIdx + 1 < STORY_CHAPTERS.length
          ? STORY_CHAPTERS[curIdx + 1]
          : ch;
      const updated: StorySaveData = {
        completedIds: Array.from(completedSet),
        activeChapterId: nextCh.id,
        activeProtagonistId: nextCh.protagonistId,
      };
      saveStoryProgress(updated);
      return updated;
    });
    setViewMode('2d');
    setInit3D(null);
    engineRef.current?.setPausedFor3D(true);
    setCompletedStoryChapter(ch);
  }, []);

  const startStoryChapter = useCallback(
    (chapter: StoryChapter, mode: '2d' | '3d', protagonistId: StoryProtagonistId) => {
      const engine = engineRef.current;
      if (!engine) return;
      const resolvedProtagonist = chapter.availableSwitchIds.includes(protagonistId)
        ? protagonistId
        : chapter.protagonistId;

      setStorySave((prev) => {
        const updated: StorySaveData = {
          ...prev,
          activeChapterId: chapter.id,
          activeProtagonistId: resolvedProtagonist,
        };
        saveStoryProgress(updated);
        return updated;
      });

      setStoryHubOpen(false);
      setCompletedStoryChapter(null);
      setFullMapOpen(false);
      engine.closePanel();
      setActiveStory({ chapter, protagonistId: resolvedProtagonist, mode });

      if (mode === '3d') {
        const snap = engine.getEngine3DSnapshot();
        setInit3D({
          ...snap,
          story: {
            chapter,
            protagonistId: resolvedProtagonist,
            onComplete: handleStoryChapterComplete,
          },
        });
        engine.setPausedFor3D(true);
        setViewMode('3d');
      } else {
        engine.setPausedFor3D(false);
        engine.startStoryChapter(chapter, resolvedProtagonist, handleStoryChapterComplete);
        setInit3D(null);
        setViewMode('2d');
      }
    },
    [handleStoryChapterComplete]
  );

  const handleSelectStoryProtagonist = useCallback(
    (id: StoryProtagonistId) => {
      setStorySave((prev) => {
        const updated: StorySaveData = { ...prev, activeProtagonistId: id };
        saveStoryProgress(updated);
        return updated;
      });
      if (activeStory && activeStory.chapter.availableSwitchIds.includes(id)) {
        setActiveStory((prev) => (prev ? { ...prev, protagonistId: id } : prev));
        engineRef.current?.switchStoryProtagonist(id);
      }
    },
    [activeStory]
  );

  const handleExitStory = useCallback((target: 'title' | 'playing' = 'title') => {
    setActiveStory(null);
    setCompletedStoryChapter(null);
    setInit3D(null);
    setViewMode('2d');
    const engine = engineRef.current;
    if (engine) {
      engine.setPausedFor3D(false);
      engine.exitStoryToFreePlay(target);
    }
  }, []);

  const enter3DMode = (ensureStarted: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (ensureStarted && hud?.mode === 'title') {
      if (hud.hasSave) engine.continueGame();
      else engine.startNewGame();
    }
    engine.closePanel();
    setFullMapOpen(false);
    const snap = engine.getEngine3DSnapshot();
    if (activeStory) {
      setActiveStory((prev) => (prev ? { ...prev, mode: '3d' } : prev));
      setInit3D({
        ...snap,
        story: {
          chapter: activeStory.chapter,
          protagonistId: activeStory.protagonistId,
          onComplete: handleStoryChapterComplete,
        },
      });
    } else {
      setInit3D(snap);
    }
    engine.setPausedFor3D(true);
    setViewMode('3d');
  };

  const exit3DMode = (sync: Sync3DResult) => {
    const engine = engineRef.current;
    setViewMode('2d');
    if (engine) {
      if (activeStory) {
        setActiveStory((prev) => (prev ? { ...prev, mode: '2d' } : prev));
        engine.setPausedFor3D(false);
        if (!engine.isStoryActive()) {
          engine.startStoryChapter(
            activeStory.chapter,
            activeStory.protagonistId,
            handleStoryChapterComplete
          );
        }
        engine.syncFrom3D(sync.wx, sync.wy, sync.ang, sync.dayTimeMin, sync.stats);
      } else {
        engine.syncFrom3D(sync.wx, sync.wy, sync.ang, sync.dayTimeMin, sync.stats);
        engine.setPausedFor3D(false);
      }
    }
  };

  const handleHudAction = (action: string) => {
    if (action === 'toggle3d') {
      enter3DMode(false);
      return;
    }
    engineRef.current?.triggerAction(action);
  };

  const handleOpenPhoneFrom3D = useCallback((sync: Sync3DResult) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.syncFrom3D(sync.wx, sync.wy, sync.ang, sync.dayTimeMin, sync.stats);
    setFullMapOpen(false);
    engine.openPhonePanel();
  }, []);

  const handleOpenMapFrom3D = useCallback((sync: Sync3DResult) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.syncFrom3D(sync.wx, sync.wy, sync.ang, sync.dayTimeMin, sync.stats);
    engine.closePanel();
    engine.setPanelOpen(true);
    setFullMapOpen(true);
  }, []);

  const storyHudState: StoryHudState | null = activeStory
    ? {
        protagonistId: activeStory.protagonistId,
        availableSwitchIds: activeStory.chapter.availableSwitchIds,
        onSwitchProtagonist: handleSelectStoryProtagonist,
        onExitStory: () => handleExitStory('title'),
      }
    : null;

  const completedIdx = completedStoryChapter
    ? STORY_CHAPTERS.findIndex((c) => c.id === completedStoryChapter.id)
    : -1;
  const nextStoryChapter =
    completedIdx >= 0 && completedIdx + 1 < STORY_CHAPTERS.length
      ? STORY_CHAPTERS[completedIdx + 1]
      : null;

  const showTouch =
    viewMode === '2d' &&
    hud?.mode === 'playing' &&
    !panel &&
    !fullMapOpen &&
    !layoutOpen &&
    !storyHubOpen &&
    !completedStoryChapter &&
    (layout.touchMode === 'always' || (layout.touchMode === 'auto' && isTouchDevice));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1014]">
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixel-canvas cursor-crosshair"
        aria-label="Grand Theft Madera - Lienzo de juego"
      />

      {viewMode === '2d' && hud?.mode === 'title' && !activeStory && (
        <TitleScreen
          hasSave={hud.hasSave}
          onContinue2D={() => {
            setActiveStory(null);
            engineRef.current?.continueGame();
          }}
          onContinue3D={() => {
            setActiveStory(null);
            enter3DMode(true);
          }}
          onNewGame2D={() => {
            setActiveStory(null);
            engineRef.current?.startNewGame();
          }}
          onNewGame3D={() => {
            setActiveStory(null);
            engineRef.current?.startNewGame();
            enter3DMode(false);
          }}
          onOpenStoryMode={() => setStoryHubOpen(true)}
        />
      )}

      {viewMode === '2d' && hud?.mode === 'playing' && (
        <GameHud
          hud={hud}
          engine={engineRef.current}
          layout={layout}
          isFullscreen={isFullscreen}
          touchControlsVisible={showTouch}
          storySession={storyHudState}
          onToggleFullscreen={toggleFullscreen}
          onOpenLayout={() => setLayoutOpen(true)}
          onAction={handleHudAction}
        />
      )}

      {showTouch && engineRef.current && (
        <TouchControls
          inVehicle={Boolean(hud?.veh)}
          aiming={Boolean(hud?.aiming)}
          hasPrompt={Boolean(hud?.prompt)}
          layout={layout}
          onInput={(move, fire, brake, aim, sprint) =>
            engineRef.current?.setTouchInput(move, fire, brake, aim, sprint)
          }
          onAction={handleHudAction}
        />
      )}

      {viewMode === '3d' && init3D && engineRef.current && (
        <Game3DView
          world={engineRef.current.world}
          initData={init3D}
          audio={engineRef.current.getAudio()}
          layout={layout}
          isTouchDevice={isTouchDevice}
          isFullscreen={isFullscreen}
          unreadSocial={hud?.unreadSocial ?? 0}
          waypoint={hud?.waypoint ? { x: hud.waypoint.x, y: hud.waypoint.y } : null}
          onToggleFullscreen={toggleFullscreen}
          onOpenLayout={() => setLayoutOpen(true)}
          onOpenPhone={handleOpenPhoneFrom3D}
          onOpenMap={handleOpenMapFrom3D}
          onClearWaypoint={() => engineRef.current?.clearWaypoint()}
          onExitTo2D={exit3DMode}
          onExitStory={activeStory ? () => handleExitStory('title') : undefined}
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

      {storyHubOpen && (
        <StoryModeHubModal
          save={storySave}
          onSelectProtagonist={handleSelectStoryProtagonist}
          onStartChapter={startStoryChapter}
          onResetStory={() => {
            const fresh: StorySaveData = {
              completedIds: [],
              activeChapterId: STORY_CHAPTERS[0].id,
              activeProtagonistId: STORY_CHAPTERS[0].protagonistId,
            };
            saveStoryProgress(fresh);
            setStorySave(fresh);
          }}
          onClose={() => setStoryHubOpen(false)}
        />
      )}

      {completedStoryChapter && (
        <StoryCompleteModal
          chapter={completedStoryChapter}
          hasNextChapter={Boolean(nextStoryChapter)}
          onNextChapter={() => {
            if (!nextStoryChapter) return;
            startStoryChapter(
              nextStoryChapter,
              activeStory?.mode || '3d',
              nextStoryChapter.protagonistId
            );
          }}
          onOpenStoryHub={() => {
            setCompletedStoryChapter(null);
            setStoryHubOpen(true);
          }}
          onExitToFreePlay={() => handleExitStory('playing')}
        />
      )}

      {hud?.mode === 'dead' && !completedStoryChapter && (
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
            {activeStory ? 'Reintentar capítulo' : 'Reaparecer en Hospital General'}
          </button>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
