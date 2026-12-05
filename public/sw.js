// Offline support for Rust, Sketched. The build is a single index.html, so the app shell is tiny.
// - Pages: network first, falling back to the cached copy (so you always get the newest build when online).
// - Icons, manifest: cache first.
// - Google Fonts: stale-while-revalidate.
// - The Rust Playground API (live Run) is never cached: it needs the network.
const CACHE = 'rustsketch-v4';
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'play.rust-lang.org' || url.pathname.startsWith('/play-api')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => put('./index.html', res)).catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => put(req, res)).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
  }
});
