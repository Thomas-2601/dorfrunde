// Service Worker: Netzwerk zuerst (Updates sofort), Cache als Offline-Rückfall.
const CACHE = 'dorfrunde-v16';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/room.js', 'js/net.js', 'js/util.js', 'js/rulebook.js', 'js/spotify.js', 'js/mic.js', 'js/sound.js', 'js/config.js', 'js/feedback.js', 'js/ui/state.js', 'js/ui/render.js', 'js/ui/views.js', 'js/ui/sheets.js', 'js/ui/session.js', 'js/ui/commands.js',
  'js/games/index.js', 'js/games/content.js', 'js/games/ampel.js', 'js/games/nochnie.js', 'js/games/wuerdeeher.js',
  'js/games/wahrheitpflicht.js', 'js/games/kategorien.js', 'js/games/hoehertiefer.js', 'js/games/mafia.js', 'js/games/kit.js', 'js/games/busfahrer.js', 'js/games/maexchen.js', 'js/games/luegner.js', 'js/games/schnick.js', 'js/games/simon.js', 'js/games/activity.js', 'js/games/quiz.js', 'js/games/nichtlachen.js', 'js/games/farbchaos.js', 'js/games/exduell.js', 'js/games/sprachsalat.js', 'js/games/partyrad.js', 'js/games/rennen.js', 'js/games/pferde.js', 'js/games/partyfragen.js', 'js/games/pyramide.js', 'js/games/werbinich.js', 'js/games/reimduell.js', 'js/games/paranoia.js', 'js/games/dorfkarten.js', 'js/games/tabu.js', 'js/games/flasche.js', 'js/games/bruell.js', 'js/games/stirnraten.js', 'js/games/bumm.js', 'js/games/wuerfel.js', 'js/games/kopfrechnen.js', 'js/games/heimlich.js', 'js/games/gestaendnis.js', 'js/games/sortieren.js', 'js/games/songraten.js', 'js/games/naeherdran.js', 'js/games/mehrheit.js', 'js/games/wahrfalsch.js', 'js/games/zeit.js', 'js/games/tipprennen.js', 'js/games/koenig.js', 'js/games/roulette.js', 'js/games/bingo.js', 'js/games/hausregeln.js',
  'js/vendor/peerjs.min.js', 'js/vendor/qrcode.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match('index.html')))
  );
});
