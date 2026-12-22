/* Service Worker der App. Wird beim Bauen mit Version und Dateiliste befüllt.
   Immer zuerst das Netz (damit neue Inhalte sofort da sind), ohne Netz die gespeicherte Kopie. */
const VERSION = '2026-12-22-6ce53f9e';
const APP_CACHE = 'lw-app-' + VERSION;
const WERKZEUG_CACHE = 'lw-werkzeuge';
const APP_DATEIEN = ["./","index.html","manifest.webmanifest","jsqr.js","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-512.png","icons/maskable.svg"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP_DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('lw-app-') && n !== APP_CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

const appUrls = new Set(APP_DATEIEN.map(p => new URL(p, self.location).href));
const OFFLINE_SEITE = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:17px system-ui;padding:40px;color:#14213D"><h1>Gerade offline</h1><p>Dieses Werkzeug wurde noch nicht offline gespeichert. Öffne es einmal mit Internet, dann klappt es auch ohne.</p>';

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  let schluessel = url.origin + url.pathname;
  /* Vorschaubilder ändern sich nie unter gleichem Namen: einmal laden, dann aus dem Speicher */
  if (url.pathname.includes('/bilder/')) {
    e.respondWith(caches.open('lw-bilder').then(async c => {
      const da = await c.match(schluessel); if (da) return da;
      const r = await fetch(req); if (r.ok) c.put(schluessel, r.clone()); return r;
    }));
    return;
  }
  if (schluessel.endsWith('/') && appUrls.has(schluessel + 'index.html')) schluessel += 'index.html';
  const appDatei = appUrls.has(schluessel) || schluessel.endsWith('/katalog.json');

  e.respondWith(fetch(req).then(async r => {
    if (r.ok) {
      if (appDatei) (await caches.open(APP_CACHE)).put(schluessel, r.clone());
      else {
        const c = await caches.open(WERKZEUG_CACHE);
        if (await c.match(schluessel)) c.put(schluessel, r.clone());
      }
    }
    return r;
  }).catch(async () => {
    const treffer = await caches.match(schluessel, {ignoreSearch: true});
    if (treffer) return treffer;
    if (req.mode === 'navigate') return new Response(OFFLINE_SEITE, {headers: {'Content-Type': 'text/html; charset=utf-8'}});
    return Response.error();
  }));
});
