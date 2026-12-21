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

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
