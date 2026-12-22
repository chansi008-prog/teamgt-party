// 인터넷이 끊겨도 돌아가도록 모든 파일을 미리 저장
const VERSION = 'tgt-v7.0';
// 음악(music/)은 따로 보관: 앱을 고쳐도(VERSION이 바뀌어도) 다시 받지 않음. 처음 틀 때·앱이 미리 받을 때 한 번만 받음
const MUSIC = 'tgt-music';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'style.css?v=70', 'js/app.js?v=70', 'js/stage.js?v=70', 'js/sound.js?v=70', 'js/fx.js?v=70',
  'js/lotto.js?v=70', 'js/race.js?v=70', 'js/wheel.js?v=70', 'js/fish.js?v=70', 'js/claw.js?v=70', 'js/sync.js?v=70', 'js/stars.js?v=70', 'js/bgm.js?v=70', 'js/video.js?v=70', 'js/slot.js?v=70', 'js/gift.js?v=70', 'img/sponsor.jpg?v=70', 'img/host.jpg?v=70', 'img/guest.jpg?v=70', 'img/cover/p1.jpg', 'img/cover/p2.jpg', 'img/cover/p3.jpg', 'img/cover/p4.jpg',
  'vendor/three.module.js', 'vendor/addons/GLTFLoader.js', 'vendor/addons/BufferGeometryUtils.js', 'vendor/addons/RoomEnvironment.js',
  'models/car0.glb', 'models/car1.glb', 'models/car2.glb', 'models/car3.glb', 'models/car4.glb'];
// 새로 받을 때 브라우저 캐시를 거치지 않음 (옛 파일이 섞여 저장되는 것 방지)
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FILES.map((f) => fetch(new Request(f, { cache: 'reload' })).then((r) => { if (!r.ok) throw new Error(f); return c.put(f, r); })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tgt-v') && k !== VERSION).map((k) => caches.delete(k))))); self.clients.claim(); });
// 첫 화면(index.html)은 인터넷이 되면 새로 받고 (사파리: navigate 요청을 그대로 다시 쓰면 실패 → 주소로 새 요청), 안 되면 저장본. 나머지는 저장본 먼저.
self.addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate') {
    // 앱 첫 화면만 'index.html'로 저장 (소리 점검 같은 다른 페이지가 앱 자리에 저장되지 않게)
    const isApp = /\/(index\.html)?$/.test(new URL(e.request.url).pathname);
    e.respondWith(fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then((r) => { if (isApp && r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put('index.html', cp)); } return r; }).catch(() => caches.match(isApp ? 'index.html' : e.request)));
    return;
  }
  if (/\/music\/[^/]+\.(mp3|m4a)$/.test(new URL(e.request.url).pathname)) {   // 음악: 저장본 먼저, 없으면 받아서 저장 (구간 요청이 아닌 통째로 받은 것만)
    e.respondWith(caches.open(MUSIC).then((c) => c.match(e.request.url).then((r) => r || fetch(e.request).then((res) => { if (res.status === 200 && !e.request.headers.has('range')) c.put(e.request.url, res.clone()); return res; }))));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
