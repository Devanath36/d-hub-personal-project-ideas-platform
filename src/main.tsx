import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {OfflineIndicator} from './components/PWAInstallButton.tsx';
import {PWAInstallProvider} from './context/PWAInstallContext.tsx';
import './index.css';

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (registration && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('dhub-sw-registered', {detail: registration})
      );
    }
  },
  onRegisterError(error) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dhub-sw-error', {detail: error}));
    }
  },
});

createRoot(document.getElementById('root')!).render(
  <PWAInstallProvider>
    <App />
    <OfflineIndicator />
  </PWAInstallProvider>
);
