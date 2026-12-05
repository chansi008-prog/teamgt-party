// 인터넷이 끊겨도 돌아가도록 모든 파일을 미리 저장
const VERSION = 'tgt-v1.1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'style.css?v=2', 'js/app.js?v=2', 'js/stage.js', 'js/sound.js', 'js/fx.js',
  'js/lotto.js?v=1', 'js/race.js?v=1', 'js/wheel.js?v=1', 'js/fish.js?v=1', 'js/claw.js?v=1',
  'vendor/three.module.js', 'vendor/addons/GLTFLoader.js', 'vendor/addons/BufferGeometryUtils.js', 'vendor/addons/RoomEnvironment.js',
  'models/car0.glb', 'models/car1.glb', 'models/car2.glb', 'models/car3.glb', 'models/car4.glb'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => { e.respondWith(caches.match(e.request, { ignoreSearch: false }).then((r) => r || fetch(e.request))); });
