/* Relevé IPE : fonctionnement hors ligne.
   - Les fichiers sont mis en cache un par un : un fichier manquant ne bloque plus l'installation
     (avant, apple-touch-icon.png absent du dépôt faisait échouer tout le cache).
   - index.html : réseau d'abord (3,5 s max), sinon la copie en cache. Les mises à jour arrivent donc
     dès la réouverture, sans "fermer et rouvrir deux fois".
   - Les appels vers le relais IA ne sont jamais interceptés ni mis en cache. */
const C = "releve-ipe-v13";
const A = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "logo.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(A.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))));
  self.clients.claim();
});

const net = q => fetch(q).then(r => {
  if (r && r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(q, k)); }
  return r;
});

self.addEventListener("fetch", e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== "GET" || u.origin !== location.origin) return;
  const page = q.mode === "navigate" || /(\/|index\.html)$/.test(u.pathname);
  e.respondWith(page
    ? Promise.race([net(q), new Promise((_, no) => setTimeout(no, 3500))])
        .catch(() => caches.match(q, { ignoreSearch: true }))
        .then(r => r || caches.match("index.html"))
        .then(r => r || caches.match("./"))
    : caches.match(q).then(r => r || net(q)));
});
