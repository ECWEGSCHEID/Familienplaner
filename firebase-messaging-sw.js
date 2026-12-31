/* Familienplaner – Service Worker für Push-Mitteilungen und Start ohne Internet (V 1.0.16)
   Zeigt jede eingehende Push-Nachricht selbst an – ohne Firebase-Baustein,
   damit sie auch bei geschlossener App zuverlässig erscheint (z. B. Samsung). */

const CACHE = 'familienplaner';
const FB = 'https://www.gstatic.com/firebasejs/';
const START = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all([
    START, FB + '10.12.2/firebase-app-compat.js', FB + '10.12.2/firebase-firestore-compat.js',
  ].map((u) => fetch(u, u === START ? { cache: 'no-cache' } : { mode: 'no-cors' })
    .then((r) => (r.ok || r.type === 'opaque') && c.put(u, r)).catch(() => {})))));
});

/* Immer zuerst aus dem Internet; nur ohne (oder bei sehr schlechtem) Empfang
   die zuletzt geladene Fassung nehmen. Daten der Familie laufen hier nicht durch. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.pathname.endsWith('/version.json')) return;
  const own = req.url.startsWith(self.registration.scope);
  if (!own && !req.url.startsWith(FB)) return;
  const key = req.mode === 'navigate' ? START : req.url;
  const net = fetch(req).then((r) => {
    if (r.ok || r.type === 'opaque') {
      const copy = r.clone();
      event.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}));
    }
    return r;
  });
  const old = () => caches.match(key);
  const slow = new Promise((ok) => setTimeout(ok, 4000)).then(old).then((r) => r || net);
  event.respondWith(Promise.race([net, slow]).catch(() => old().then((r) => r || Response.error())));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch (e) {
    p = { notification: { body: event.data ? event.data.text() : '' } };
  }
  // Firebase liefert entweder { notification: {...} } oder { data: {...} }
  const n = p.notification || {};
  const d = p.data || {};
  const fcm = (d.FCM_MSG && d.FCM_MSG.notification) || {};
  const title = d.title || n.title || fcm.title || 'Familienplaner';
  const body = d.body || n.body || fcm.body || '';
  const link = d.link || (p.fcmOptions && p.fcmOptions.link) || n.click_action || self.registration.scope;
  const tag = d.tag || n.tag || undefined;

  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: d.icon || n.icon || 'icon-192.png',
    badge: 'badge-96.png',
    tag,
    renotify: !!tag,
    vibrate: [120, 60, 120],
    data: { link },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || self.registration.scope;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
        if ('navigate' in c) c.navigate(link).catch(() => {});
        return c.focus();
      }
    }
    return self.clients.openWindow(link);
  }));
});
