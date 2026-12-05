import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '../styles/index.css';

createRoot(document.getElementById('root')).render(<App />);

// Offline support: register the service worker in production builds served over http(s).
// (Not in `npm run dev`, and not when dist/index.html is opened as a file.)
if (!import.meta.env.DEV && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline mode unavailable */ }); });
}
