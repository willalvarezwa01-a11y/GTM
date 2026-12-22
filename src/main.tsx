import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const isNativeCapacitor =
  typeof window !== 'undefined' &&
  Boolean(
    (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  );

if (!isNativeCapacitor && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const r of regs) {
          r.unregister().catch(() => {});
        }
      })
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          for (const k of keys) {
            if (k.includes('workbox') || k.includes('precache') || k.includes('fonts-cache')) {
              caches.delete(k).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  } else {
    try {
      registerSW({
        immediate: true,
        onRegisterError: () => {
          // Ignore SW registration errors inside restricted preview iframes
        },
      });
    } catch {
      // Ignore synchronous SW registration errors
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
