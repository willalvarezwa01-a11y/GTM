import { Box, Film, Play, RotateCcw } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  hasSave: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onPlay3D: () => void;
  onOpenStoryMode: () => void;
}

export function TitleScreen({
  hasSave,
  onContinue,
  onNewGame,
  onPlay3D,
  onOpenStoryMode,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-[#080d10]/90 via-[#080d10]/35 to-[#080d10]/65 px-6 py-8 md:px-14 md:py-12 pointer-events-auto">
      {/* Top quiet location mark */}
      <div className="flex items-center justify-between text-xs tracking-[0.18em] text-[#eef2f5]/75">
        <span>CIUDAD MADERA, CHIHUAHUA</span>
        <span className="font-mono tabular-nums text-[#f5b841]">29°11′N · 108°08′O</span>
      </div>

      {/* Center-left hero title over live animated town */}
      <div className="max-w-2xl animate-fade-up">
        <p className="text-xs font-semibold tracking-[0.26em] text-[#f5b841] mb-3">
          MUNDO ABIERTO 2D / 3D
        </p>
        <h1
          className="font-display font-extrabold leading-[0.88] tracking-tight text-[#eef2f5] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]"
          style={{ fontSize: 'clamp(3.6rem, 9.5vw, 7.6rem)' }}
        >
          Grand Theft
          <br />
          <span className="text-[#f5b841]">Madera</span>
        </h1>
        <p className="mt-5 max-w-md text-sm md:text-base leading-relaxed text-[#eef2f5]/85">
          Explora de Nahuerachi y Tres Ojitos hasta Presón de Golondrinas, Presa Peñitas, Río Huápoca y Río Sirupa. Vive el Modo Historia de tres protagonistas o patrulla en policía y ejército.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {hasSave ? (
            <>
              <button
                type="button"
                onClick={onContinue}
                className="flex items-center gap-2.5 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-sm px-6 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Continuar partida
              </button>
              <button
                type="button"
                onClick={onNewGame}
                className="flex items-center gap-2 bg-[#0b1014]/75 hover:bg-[#172128] text-[#eef2f5] border border-white/20 font-semibold text-sm px-5 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Nueva partida
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onNewGame}
              className="flex items-center gap-2.5 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-sm px-7 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Jugar ahora
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStoryMode}
            className="flex items-center gap-2 bg-[#16281c]/90 hover:bg-[#1f3a28] text-[#6ee7b7] border border-[#38d36e]/50 font-bold text-sm px-5 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            Modo Historia
          </button>
          <button
            type="button"
            onClick={onPlay3D}
            className="flex items-center gap-2 bg-[#0f2938]/85 hover:bg-[#174057] text-[#48c6ff] border border-[#48c6ff]/45 font-bold text-sm px-5 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Box className="w-4 h-4" />
            Probar en 3D
          </button>
          <PWAInstallButton variant="hero" />
        </div>
      </div>

      {/* Bottom minimal controls hint */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#eef2f5]/68 border-t border-white/10 pt-4">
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
