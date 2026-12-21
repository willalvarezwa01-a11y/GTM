import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from './usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 rounded-md bg-[#1c1608]/95 border border-[#f5b841]/60 px-3 py-1.5 text-[11px] font-semibold text-[#f5b841] shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sin conexión · Modo local activo</span>
    </div>
  );
}
