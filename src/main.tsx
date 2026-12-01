import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { installSimBenchmarkHudIfEnabled } from './utils/simBenchmarkHud';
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
    <App />
  </StrictMode>
);
