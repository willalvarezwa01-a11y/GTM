import { Box, Download, Film, Layers, Play, RotateCcw } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  hasSave: boolean;
  onContinue2D: () => void;
  onContinue3D: () => void;
  onNewGame2D: () => void;
  onNewGame3D: () => void;
  onOpenStoryMode: () => void;
  onOpenUpdates: () => void;
}

export function TitleScreen({
  hasSave,
  onContinue2D,
  onContinue3D,
  onNewGame2D,
  onNewGame3D,
  onOpenStoryMode,
  onOpenUpdates,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-[#080d10]/92 via-[#080d10]/45 to-[#080d10]/68 px-4 py-3 sm:px-8 sm:py-6 md:px-14 md:py-10 overflow-y-auto pointer-events-auto [padding-left:max(1rem,env(safe-area-inset-left))] [padding-right:max(1rem,env(safe-area-inset-right))] [padding-top:max(0.75rem,env(safe-area-inset-top))] [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
      {/* Top quiet location mark */}
      <div className="flex items-center justify-between gap-3 text-[10px] sm:text-xs tracking-[0.16em] sm:tracking-[0.18em] text-[#eef2f5]/75 shrink-0">
        <span className="truncate">CIUDAD MADERA, CHIHUAHUA</span>
        <span className="font-mono tabular-nums text-[#f5b841] shrink-0">29°11′N · 108°08′O</span>
      </div>

      {/* Responsive Hero: stacked in portrait/desktop, clean 2-column in short mobile landscape */}
      <div className="my-auto py-2 sm:py-4 flex flex-col landscape:[@media(max-height:520px)]:flex-row landscape:[@media(max-height:520px)]:items-center landscape:[@media(max-height:520px)]:justify-between gap-4 sm:gap-6 animate-fade-up">
        {/* Left: Title & brief description */}
        <div className="max-w-xl landscape:[@media(max-height:520px)]:max-w-[46%]">
          <p className="text-[10px] sm:text-xs font-semibold tracking-[0.22em] text-[#f5b841] mb-1.5 sm:mb-2.5">
            MUNDO ABIERTO ENLAZADO · 3D & 2D
          </p>
          <h1
            className="font-display font-extrabold leading-[0.88] tracking-tight text-[#eef2f5] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]"
            style={{ fontSize: 'clamp(2.35rem, min(9.5vw, 15.5dvh), 7.4rem)' }}
          >
            Grand Theft
            <br />
            <span className="text-[#f5b841]">Madera</span>
          </h1>
          <p className="mt-2.5 sm:mt-4 max-w-md text-xs sm:text-sm md:text-base leading-snug sm:leading-relaxed text-[#eef2f5]/85 line-clamp-3 landscape:[@media(max-height:520px)]:text-[11px] landscape:[@media(max-height:520px)]:line-clamp-3">
            Recorre la sierra entre montes, valles, ríos, arroyos, Presa Peñitas y Presón de Golondrinas. Juega en 3D o 2D enlazados, nada en los ríos, vive el Modo Historia o patrulla en policía y ejército.
          </p>
        </div>

        {/* Right / Bottom: Always-visible action buttons */}
        <div className="w-full sm:w-auto landscape:[@media(max-height:520px)]:w-[52%] landscape:[@media(max-height:520px)]:max-w-[430px] flex flex-col gap-2 sm:gap-2.5 shrink-0">
          {hasSave ? (
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={onContinue3D}
                className="flex items-center justify-center gap-2 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-xs sm:text-sm px-3 sm:px-5 py-2.5 sm:py-3 rounded-md transition-colors whitespace-nowrap cursor-pointer shadow-lg"
              >
                <Box className="w-4 h-4 shrink-0" />
                <span>Continuar 3D</span>
              </button>
              <button
                type="button"
                onClick={onContinue2D}
                className="flex items-center justify-center gap-2 bg-[#0f2938]/92 hover:bg-[#174057] text-[#48c6ff] border border-[#48c6ff]/50 font-bold text-xs sm:text-sm px-3 sm:px-5 py-2.5 sm:py-3 rounded-md transition-colors whitespace-nowrap cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Continuar 2D</span>
              </button>
              <button
                type="button"
                onClick={onNewGame3D}
                className="flex items-center justify-center gap-1.5 bg-[#0b1014]/82 hover:bg-[#172128] text-[#eef2f5] border border-white/20 font-semibold text-xs sm:text-sm px-3 sm:px-4 py-2 sm:py-2.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#f5b841] shrink-0" />
                <span>Nueva en 3D</span>
              </button>
              <button
                type="button"
                onClick={onNewGame2D}
                className="flex items-center justify-center gap-1.5 bg-[#0b1014]/82 hover:bg-[#172128] text-[#eef2f5] border border-white/20 font-semibold text-xs sm:text-sm px-3 sm:px-4 py-2 sm:py-2.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#48c6ff] shrink-0" />
                <span>Nueva en 2D</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={onNewGame3D}
                className="flex items-center justify-center gap-2 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-xs sm:text-sm px-4 sm:px-6 py-2.5 sm:py-3 rounded-md transition-colors whitespace-nowrap cursor-pointer shadow-lg"
              >
                <Box className="w-4 h-4 shrink-0" />
                <span>Jugar en 3D</span>
              </button>
              <button
                type="button"
                onClick={onNewGame2D}
                className="flex items-center justify-center gap-2 bg-[#0f2938]/92 hover:bg-[#174057] text-[#48c6ff] border border-[#48c6ff]/50 font-bold text-xs sm:text-sm px-4 sm:px-6 py-2.5 sm:py-3 rounded-md transition-colors whitespace-nowrap cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Jugar en 2D</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenStoryMode}
              className="flex-1 flex items-center justify-center gap-2 bg-[#16281c]/92 hover:bg-[#1f3a28] text-[#6ee7b7] border border-[#38d36e]/50 font-bold text-xs sm:text-sm px-4 py-2 sm:py-2.5 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>Modo Historia</span>
            </button>
            <button
              type="button"
              onClick={onOpenUpdates}
              className="flex items-center justify-center gap-1.5 bg-[#0f1f29]/92 hover:bg-[#173040] text-[#7dd3fc] border border-[#48c6ff]/40 font-bold text-xs sm:text-sm px-3 py-2 sm:py-2.5 rounded-md transition-colors whitespace-nowrap cursor-pointer shrink-0"
              title="Buscar actualizaciones del juego y APK"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Actualizar</span>
            </button>
            <div className="shrink-0">
              <PWAInstallButton variant="hero" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom minimal keyboard hints (hidden on short landscape screens to maximize visibility) */}
      <div className="hidden sm:flex [@media(max-height:520px)]:hidden flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#eef2f5]/68 border-t border-white/10 pt-3 shrink-0">
        <span><strong className="text-[#eef2f5] font-mono">WASD</strong> Mover / Conducir</span>
        <span><strong className="text-[#eef2f5] font-mono">E</strong> Interactuar / Arrestar</span>
        <span><strong className="text-[#eef2f5] font-mono">F</strong> Entrar / Salir auto</span>
        <span><strong className="text-[#eef2f5] font-mono">K</strong> Walkie-Talkie</span>
        <span><strong className="text-[#eef2f5] font-mono">M</strong> Mapa</span>
        <span><strong className="text-[#eef2f5] font-mono">P</strong> Celular</span>
        <span><strong className="text-[#eef2f5] font-mono">R</strong> Recargar</span>
      </div>
    </div>
  );
}
