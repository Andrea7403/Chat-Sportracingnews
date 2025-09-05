const CACHE_NAME = 'sport-racing-chat-v1';
const urlsToCache = [
  '/',
  '/login.html',
  '/register.html',
  '/index.html',
  '/login-script.js',
  '/register-script.js',
  '/script.js',
  '/login-styles.css',
  '/styles.css',
  '/sport-racing-logo.png',
  '/sport-racing-logo.svg',
  '/manifest.json'
];

// Installazione del service worker
self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) {
        console.log('Cache aperta');
        return cache.addAll(urlsToCache);
      })
  );
});

// Intercettazione delle richieste
self.addEventListener('fetch', function(event) {
  event.respondWith(
    caches.match(event.request)
      .then(function(response) {
        // Ritorna la risorsa dalla cache se disponibile
        if (response) {
          return response;
        }
        return fetch(event.request);
      }
    )
  );
});

// Aggiornamento del service worker
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Gestione eventi di installazione PWA
self.addEventListener('beforeinstallprompt', function(event) {
  // Previene la visualizzazione automatica del prompt
  event.preventDefault();
  // Salva l'evento per mostrarlo successivamente
  self.deferredPrompt = event;
});