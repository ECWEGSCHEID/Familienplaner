/* Familienplaner – Service Worker für Push-Mitteilungen (V 1.0.5)
   Zeigt jede eingehende Push-Nachricht selbst an – ohne Firebase-Baustein,
   damit sie auch bei geschlossener App zuverlässig erscheint (z. B. Samsung). */

self.addEventListener('install', () => self.skipWaiting());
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
