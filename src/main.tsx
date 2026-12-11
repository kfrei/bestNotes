import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { installSimBenchmarkHudIfEnabled } from './utils/simBenchmarkHud';
import { I18nProvider } from './i18n/I18nContext';
import App from './App';

installSimBenchmarkHudIfEnabled();

// Register Offline-First Service Worker (Web + iPadOS WKAppBoundDomains) after first paint
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
) {
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    },
    { once: true }
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>
);
