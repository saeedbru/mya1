import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './i18n.ts'

window.addEventListener('error', (event) => {
  console.error('[Global Error]', event.message, event.filename, event.lineno, event.colno, event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Unhandled Rejection]', event.reason);
});

console.log('[main] Starting app render...');
try {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  console.log('[main] App rendered successfully');
} catch (err) {
  console.error('[main] Failed to render app:', err);
}

if (import.meta.env.DEV) {
  window.addEventListener('vite:preloadError', (event: Event) => {
    const lastReload = Number(sessionStorage.getItem('chunk-reload-at') ?? '0')
    if (Date.now() - lastReload < 10000) return
    event.preventDefault()
    sessionStorage.setItem('chunk-reload-at', String(Date.now()))
    window.location.reload()
  })
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch((err) => {
    console.error('[SW] Registration failed:', err);
  });
}
