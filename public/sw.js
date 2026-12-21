// Minimal service worker: it caches nothing and answers every request from the network. Its only
// job is the fetch handler, which some Android browsers still ask for before offering "Instalar app".
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
