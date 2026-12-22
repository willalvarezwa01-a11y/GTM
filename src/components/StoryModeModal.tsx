import { useState } from 'react';
import {
  Box,
  CheckCircle2,
  ChevronRight,
  Film,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  STORY_CHAPTERS,
  STORY_PROTAGONIST_LIST,
  STORY_PROTAGONISTS,
  StoryChapter,
  StoryProtagonistId,
  StorySaveData,
} from '../game/story';

interface StoryModeHubModalProps {
  save: StorySaveData;
  onSelectProtagonist: (id: StoryProtagonistId) => void;
  onStartChapter: (chapter: StoryChapter, mode: '2d' | '3d', protagonistId: StoryProtagonistId) => void;
  onResetStory: () => void;
  onClose: () => void;
}

export function StoryModeHubModal({
  save,
  onSelectProtagonist,
  onStartChapter,
  onResetStory,
  onClose,
}: StoryModeHubModalProps) {
  const [selectedChapter, setSelectedChapter] = useState<StoryChapter>(
    () => STORY_CHAPTERS.find((c) => c.id === save.activeChapterId) || STORY_CHAPTERS[0]
  );
  const [cutsceneIdx, setCutsceneIdx] = useState<number | null>(null);
  const [pendingMode, setPendingMode] = useState<'2d' | '3d'>('3d');

  const completedSet = new Set(save.completedIds);
  const highestUnlockedIdx = Math.min(
    STORY_CHAPTERS.length - 1,
    STORY_CHAPTERS.filter((c) => completedSet.has(c.id)).length
  );

  const launchCutscene = (mode: '2d' | '3d') => {
    setPendingMode(mode);
    setCutsceneIdx(0);
  };

  if (cutsceneIdx !== null) {
    const line = selectedChapter.cutscene[cutsceneIdx];
    const isLast = cutsceneIdx >= selectedChapter.cutscene.length - 1;
    return (
      <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/82 p-3 sm:p-6 [@media(max-height:520px)]:p-2.5 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl rounded-xl border border-white/15 bg-[#0b1014] p-4 sm:p-6 [@media(max-height:520px)]:p-3.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#f5b841]">
              <Film className="w-4 h-4" />
              <span>
                Cap. {selectedChapter.number} · {selectedChapter.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCutsceneIdx(null);
                onStartChapter(
                  selectedChapter,
                  pendingMode,
                  selectedChapter.availableSwitchIds.includes(save.activeProtagonistId)
                    ? save.activeProtagonistId
                    : selectedChapter.protagonistId
                );
              }}
              className="text-[11px] font-semibold text-[#eef2f5]/70 hover:text-white cursor-pointer"
            >
              Saltar escena
            </button>
          </div>

          {line && (
            <div className="py-4 [@media(max-height:520px)]:py-2.5">
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: line.color }}
                />
                <span className="text-sm font-bold" style={{ color: line.color }}>
                  {line.speaker}
                </span>
              </div>
              <p className="text-sm sm:text-lg [@media(max-height:520px)]:text-sm leading-relaxed text-[#eef2f5] font-medium">
                “{line.text}”
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <span className="text-[11px] font-mono text-[#eef2f5]/55">
              Escena {cutsceneIdx + 1} / {selectedChapter.cutscene.length}
            </span>
            <button
              type="button"
              onClick={() => {
                if (!isLast) {
                  setCutsceneIdx(cutsceneIdx + 1);
                } else {
                  setCutsceneIdx(null);
                  onStartChapter(
                    selectedChapter,
                    pendingMode,
                    selectedChapter.availableSwitchIds.includes(save.activeProtagonistId)
                      ? save.activeProtagonistId
                      : selectedChapter.protagonistId
                  );
                }
              }}
              className="flex items-center gap-2 rounded-md bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] text-xs font-bold px-4 py-2 cursor-pointer"
            >
              {isLast ? `Iniciar en ${pendingMode.toUpperCase()}` : 'Continuar'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
      <div className="w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-xl bg-[#0b1014] border border-white/15 text-[#eef2f5] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:py-3.5 border-b border-white/10 bg-[#111920] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f5b841] shrink-0" />
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#eef2f5] leading-none">
                Modo Historia · Crónicas de Madera
              </h2>
            </div>
            <p className="text-[10px] sm:text-[11px] text-[#eef2f5]/65 mt-0.5 [@media(max-height:520px)]:hidden">
              Campaña tranquila con 3 protagonistas propios · Tu personaje creado sigue aparte en Modo Libre
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-md hover:bg-white/10 text-[#eef2f5]/75 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="gtm-scroll flex-1 overflow-y-auto p-3 sm:p-5 space-y-3.5 sm:space-y-5">
          {/* 3 Protagonists Switch Strip */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#eef2f5]/70">
                Elenco de Historia (3 Protagonistas)
              </span>
              <span className="text-[11px] text-[#38d36e] flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" />
                Progreso independiente ({completedSet.size}/{STORY_CHAPTERS.length})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {STORY_PROTAGONIST_LIST.map((p) => {
                const isSelected = save.activeProtagonistId === p.id;
                const isCapLead = selectedChapter.protagonistId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProtagonist(p.id)}
                    className={`text-left rounded-lg p-3 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#16212b] border-[#f5b841]/70'
                        : 'bg-[#11181f] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="font-bold text-sm truncate">{p.name}</span>
                      </div>
                      {isCapLead && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#f5b841] shrink-0">
                          Líder
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-mono text-[#eef2f5]/55 mt-1">{p.homeZone}</p>
                    <p className="text-[11px] text-[#eef2f5]/78 mt-1.5 leading-snug">{p.bio}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapters List */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#eef2f5]/70 mb-2">
              Capítulos (Dificultad suave)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STORY_CHAPTERS.map((ch, idx) => {
                const done = completedSet.has(ch.id);
                const unlocked = idx <= highestUnlockedIdx || done;
                const active = selectedChapter.id === ch.id;
                const lead = STORY_PROTAGONISTS[ch.protagonistId];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => setSelectedChapter(ch)}
                    className={`text-left rounded-lg p-3 border transition-colors ${
                      !unlocked
                        ? 'opacity-45 bg-[#0e141a] border-white/5 cursor-not-allowed'
                        : active
                          ? 'bg-[#182430] border-[#f5b841] cursor-pointer'
                          : 'bg-[#11181f] border-white/10 hover:border-white/25 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-[#f5b841]">
                        Capítulo {ch.number} · {lead.alias}
                      </span>
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-[#38d36e] shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-white/40 shrink-0" />
                      ) : null}
                    </div>
                    <div className="font-bold text-sm text-[#eef2f5] mt-0.5">{ch.title}</div>
                    <div className="text-[11px] text-[#eef2f5]/68 mt-0.5">{ch.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Chapter Briefing */}
          <div className="rounded-lg bg-[#111920] border border-white/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#f5b841]">
                OBJETIVO · CAPÍTULO {selectedChapter.number}
              </div>
              <div className="text-base font-bold text-[#eef2f5]">
                {selectedChapter.objective.title}
              </div>
              <p className="text-xs text-[#eef2f5]/75">{selectedChapter.objective.desc}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => launchCutscene('2d')}
                className="flex items-center gap-1.5 rounded-md bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] text-xs font-bold px-4 py-2.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Jugar en 2D
              </button>
              <button
                type="button"
                onClick={() => launchCutscene('3d')}
                className="flex items-center gap-1.5 rounded-md bg-[#123347] hover:bg-[#194661] text-[#48c6ff] border border-[#48c6ff]/45 text-xs font-bold px-4 py-2.5 cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                Jugar en 3D
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-t border-white/10 bg-[#111920]">
          <button
            type="button"
            onClick={onResetStory}
            className="flex items-center gap-1.5 text-xs text-[#eef2f5]/65 hover:text-[#ff6b6b] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar progreso de historia
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#eef2f5]/80 hover:text-white px-3 py-1.5 rounded hover:bg-white/10 cursor-pointer"
          >
            Volver
          </button>
        </div>
      </div>
    </div>
  );
}

interface StoryCompleteModalProps {
  chapter: StoryChapter;
  hasNextChapter: boolean;
  onNextChapter: () => void;
  onOpenStoryHub: () => void;
  onExitToFreePlay: () => void;
}

export function StoryCompleteModal({
  chapter,
  hasNextChapter,
  onNextChapter,
  onOpenStoryHub,
  onExitToFreePlay,
}: StoryCompleteModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 overflow-y-auto">
      <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto rounded-xl border border-[#f5b841]/55 bg-[#0b1014] p-4 sm:p-6 text-[#eef2f5] shadow-2xl">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-[#38d36e]">
          Capítulo {chapter.number} completado
        </div>
        <h2 className="font-display text-3xl font-extrabold mt-1">{chapter.title}</h2>

        <div className="mt-4 rounded-lg bg-[#121b23] border border-white/10 p-3.5">
          <div className="text-xs font-bold" style={{ color: chapter.outro.color }}>
            {chapter.outro.speaker}
          </div>
          <p className="mt-1 text-sm text-[#eef2f5]/85 leading-relaxed">
            “{chapter.outro.text}”
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {hasNextChapter && (
            <button
              type="button"
              onClick={onNextChapter}
              className="w-full flex items-center justify-center gap-2 rounded-md bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-xs py-2.5 cursor-pointer"
            >
              Siguiente capítulo
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStoryHub}
            className="w-full rounded-md bg-[#16232e] hover:bg-[#1e2f3d] border border-white/15 text-[#eef2f5] font-semibold text-xs py-2.5 cursor-pointer"
          >
            Elegir capítulo o protagonista
          </button>
          <button
            type="button"
            onClick={onExitToFreePlay}
            className="w-full rounded-md bg-white/5 hover:bg-white/10 text-[#eef2f5]/80 font-semibold text-xs py-2 cursor-pointer"
          >
            Volver a Modo Libre (con tu personaje creado)
          </button>
        </div>
      </div>
    </div>
  );
}
