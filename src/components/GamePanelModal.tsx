import { X } from 'lucide-react';
import { PanelState } from '../game/types';

interface GamePanelModalProps {
  panel: PanelState;
  onClose: () => void;
}

export function GamePanelModal({ panel, onClose }: GamePanelModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="hud-surface-strong animate-fade-up w-full max-w-md max-h-[94dvh] flex flex-col rounded-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-2.5 sm:py-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#eef2f5] leading-tight">
              {panel.title}
            </h2>
            {panel.subtitle && (
              <p className="mt-1 text-xs text-[#f5b841] font-mono tabular-nums">
                {panel.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="text-[#eef2f5]/60 hover:text-white p-1.5 rounded-md hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="gtm-scroll flex-1 overflow-y-auto px-4 py-2.5 sm:py-4 space-y-2">
          {panel.description && (
            <p className="text-xs leading-relaxed text-[#eef2f5]/78 pb-2 border-b border-white/10">
              {panel.description}
            </p>
          )}
          {panel.options.map((opt, idx) => {
            const variantClasses =
              opt.variant === 'primary'
                ? 'bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] border-transparent font-bold'
                : opt.variant === 'danger'
                ? 'bg-[#ff595e]/15 hover:bg-[#ff595e]/25 text-[#ff878a] border-[#ff595e]/35'
                : opt.variant === 'accent'
                ? 'bg-[#48c6ff]/15 hover:bg-[#48c6ff]/25 text-[#8ce0ff] border-[#48c6ff]/35'
                : 'bg-white/5 hover:bg-white/12 text-[#eef2f5] border-white/10';

            return (
              <button
                key={`${opt.label}_${idx}`}
                type="button"
                disabled={opt.disabled}
                onClick={opt.onClick}
                className={`w-full text-left rounded-md border px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${
                  opt.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                } ${variantClasses}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold truncate">{opt.label}</span>
                    {opt.badge && (
                      <span className={`text-[10px] font-mono opacity-80 shrink-0`}>
                        · {opt.badge}
                      </span>
                    )}
                  </div>
                  {opt.sublabel && (
                    <p
                      className={`mt-0.5 text-[11px] leading-snug ${
                        opt.variant === 'primary' ? 'text-[#0b1014]/75' : 'text-[#eef2f5]/65'
                      }`}
                    >
                      {opt.sublabel}
                    </p>
                  )}
                </div>
                {opt.price != null && (
                  <span
                    className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                      opt.variant === 'primary' ? 'text-[#0b1014]' : 'text-[#38d36e]'
                    }`}
                  >
                    ${opt.price}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="border-t border-white/10 px-4 py-2 sm:py-3 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#eef2f5]/75 hover:text-white px-3 py-1.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
          >
            Cerrar (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
