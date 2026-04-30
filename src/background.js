// Service worker — minimal for v1 (stateless, no background logic required)
// Future: could handle cross-tab coordination or storage sync here

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()))
