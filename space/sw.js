// Offline play: the newest copy when online, the saved copy when not.
const CACHE = 'type-three-5', FILES = ['./', 'index.html', 'style.css', 'data.js', 'paths.js', 'more.js', 'tales.js', 'fate.js', 'war.js', 'sim.js', 'battle.js', 'net.js', 'simworker.js', 'models.js', 'gfx.js', 'panels.js', 'ui.js', 'three.min.js', 'manifest.webmanifest', 'icon.svg'];
// Wanted, but the game still opens without them. Pictures not named here are kept the first time they are seen.
// The pictures are listed by: node space/test.js art
const ART = ['people/early-clan-leader', 'people/early-clan-leader-s', 'people/industrial-statesman', 'people/industrial-statesman-s', 'people/leader-e1-01', 'people/leader-e1-01-s', 'people/leader-e1-02', 'people/leader-e1-02-s', 'people/leader-e1-03', 'people/leader-e1-03-s', 'people/leader-e1-04', 'people/leader-e1-04-s', 'people/leader-e1-05', 'people/leader-e1-05-s', 'people/leader-e1-06', 'people/leader-e1-06-s', 'people/orchard-director', 'people/orchard-director-s', 'people/veyran-envoy', 'people/veyran-envoy-s', 'scenes/launch', 'scenes/launch-s', 'scenes/settlement', 'scenes/settlement-s', 'ui/bronze', 'ui/btn', 'ui/crimson', 'ui/grain', 'ui/icons144', 'ui/icons48', 'ui/icons80', 'ui/lit', 'ui/lite', 'ui/plate', 'ui/teal'];
const EXTRA = ['kit.css', 'screens.css', 'flags.js', 'people.js', 'tutorial.js', ...ART.map(f => 'art/' + f + '.webp')];
addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES).then(() => Promise.allSettled(EXTRA.map(f => c.add(f)))))); skipWaiting(); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('type-three-') && x !== CACHE).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.pathname.includes('/api/') || !(u.origin === location.origin || u.hostname.startsWith('fonts.'))) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
