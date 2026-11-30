/* Service Worker für Push-Nachrichten des Familienplaners.
   Muss im selben Ordner wie index.html liegen. Die Firebase-Konfiguration
   kommt automatisch aus index.html (wird beim Registrieren mitgegeben). */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const cfg = JSON.parse(new URLSearchParams(self.location.search).get('c') || 'null');
if (cfg) {
  firebase.initializeApp(cfg);
  const messaging = firebase.messaging();
  // Nachrichten mit "notification"-Teil zeigt Firebase automatisch an.
  messaging.onBackgroundMessage(() => {});
}

self.addEventListener('notificationclick', (event) => {
  const link = (event.notification.data && event.notification.data.FCM_MSG &&
    event.notification.data.FCM_MSG.notification && event.notification.data.FCM_MSG.notification.click_action) ||
    self.registration.scope + '#essen';
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(link); return c.focus(); } }
    return clients.openWindow(link);
  }));
});
