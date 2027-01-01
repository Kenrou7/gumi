// Service worker. It caches nothing and answers every request from the network (the empty fetch
// handler is what some Android browsers still ask for before offering "Instalar app"), so it can
// never serve an old version of the site. Its other job is web push: showing the notice the
// server sends and opening the app when it is tapped. The server's message is built in
// supabase/functions/send-push/pushMessage.ts.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // A payload that is not JSON still deserves a notice: the browser requires one per push.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Gumi', {
      body: message.body || 'Tenés un aviso nuevo.',
      tag: message.tag,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { path: message.path || '/avisos' },
    }),
  );
});

// Only paths inside the app are opened, whatever the payload says.
function safePath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
    ? path
    : '/avisos';
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    safePath(event.notification.data && event.notification.data.path),
    self.location.origin,
  );
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === target.origin);
      if (open && 'navigate' in open) {
        return open.navigate(target.href).then((client) => (client || open).focus());
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
