import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'settings';
}

export function PWAInstallButton({ variant = 'hero' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideMode, setGuideMode] = useState<'ios' | 'browser'>('ios');

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="font-semibold text-[#56c25b]">App instalada</div>
            <div className="text-[11px] text-[#eef2f5]/60">
              Listo para jugar en pantalla completa y sin conexión
            </div>
          </div>
          <Smartphone className="w-4 h-4 text-[#56c25b] shrink-0" />
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setGuideMode(isIOS ? 'ios' : 'browser');
    setShowGuide(true);
  };

  const buttonNode =
    variant === 'settings' ? (
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <div className="font-semibold">Instalar y jugar sin red</div>
          <div className="text-[11px] text-[#eef2f5]/60">
            Guarda el juego en tu pantalla de inicio para abrirlo offline
          </div>
        </div>
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-1.5 px-3 py-2 rounded-md font-bold cursor-pointer transition-colors shrink-0 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014]"
        >
          <Download className="w-3.5 h-3.5" />
          Instalar
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-2 bg-[#16232c]/90 hover:bg-[#1f313e] text-[#eef2f5] border border-white/25 font-semibold text-sm px-5 py-3 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 text-[#f5b841]" />
        Instalar app
      </button>
    );

  return (
    <>
      {buttonNode}

      {showGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg bg-[#0d141a] border border-white/15 text-[#eef2f5] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#121c24]">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#f5b841]" />
                <h3 className="text-sm font-bold">Instalar GT Madera</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded hover:bg-white/10 text-[#eef2f5]/75 hover:text-white cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 text-xs leading-relaxed text-[#eef2f5]/85 space-y-3">
              {guideMode === 'ios' ? (
                <>
                  <p className="font-semibold text-[#f5b841]">En iPhone / iPad (Safari):</p>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>
                      Toca el botón <strong className="text-white">Compartir</strong> en la barra de Safari.
                    </li>
                    <li>
                      Elige <strong className="text-white">Añadir a pantalla de inicio</strong>.
                    </li>
                    <li>
                      Confirma con <strong className="text-white">Añadir</strong> para jugar a pantalla completa y sin red.
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#f5b841]">Instalar desde tu navegador:</p>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>
                      Abre el enlace publicado en una pestaña directa de <strong className="text-white">Chrome / Edge</strong>.
                    </li>
                    <li>
                      Abre el menú <strong className="text-white">⋮</strong> o el ícono de instalación en la barra de direcciones.
                    </li>
                    <li>
                      Toca <strong className="text-white">Instalar app</strong> o <strong className="text-white">Añadir a pantalla de inicio</strong>.
                    </li>
                  </ol>
                </>
              )}
              <div className="flex items-center gap-2 pt-2 border-t border-white/10 text-[11px] text-[#56c25b]">
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span>Una vez abierta con internet, la partida y el mapa quedan guardados para jugar sin conexión.</span>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-white/10 bg-[#121c24] flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-1.5 rounded-md bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] text-xs font-bold cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
