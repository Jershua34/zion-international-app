// Progressive Web App Service Worker - Iglesia Zion Quepos

const CACHE_NAME = 'zion-quepos-v2';
const ASSETS_TO_CACHE = [
  'index.html',
  'css/style.css',
  'js/app.js',
  'manifest.json',
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@300;400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// Install Event
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Pre-caching offline assets');
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

// Activate Event
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Service Worker] Cleaning old cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event with Stale-While-Revalidate and Cache-First strategy
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Skip API caching (let API call go to network or fall back in app JS)
  if (url.pathname.includes('/api/')) {
    e.respondWith(
      fetch(e.request).catch(() => {
        // Return mock JSON if API content requested offline
        if (url.pathname.endsWith('/content')) {
          return new Response(JSON.stringify({}), {
            headers: { 'Content-Type': 'application/json' }
          });
        }
      })
    );
    return;
  }

  // Cache-First for assets
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Fetch update in background (Stale-While-Revalidate)
        fetch(e.request).then((networkResponse) => {
          if (networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, networkResponse));
          }
        }).catch(() => {});
        
        return cachedResponse;
      }
      
      return fetch(e.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseToCache));
        return response;
      });
    })
  );
});

// Background Sync Event
self.addEventListener('sync', (e) => {
  if (e.tag === 'sync-zion-forms') {
    e.waitUntil(triggerSync());
  }
});

// Trigger offline forms synchronizer in client context
async function triggerSync() {
  const allClients = await clients.matchAll({ type: 'window' });
  for (const client of allClients) {
    client.postMessage({ type: 'TRIGGER_OFFLINE_SYNC' });
  }
}
