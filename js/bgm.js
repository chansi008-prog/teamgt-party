// 화면별 배경 음악: 유튜브 플레이리스트(또는 영상 1개)를 소리만 틀어 줌
// 링크는 이 기기(localStorage)에만 저장. 유튜브 계정은 이 브라우저에 로그인된 것을 그대로 씀
// 인터넷이 안 되거나 링크가 없으면 조용히 넘어감 (스피치 화면은 앱의 캐논으로 대신)
// 내 음악 파일(mp3 등)도 화면마다 넣을 수 있음: 이 맥북 브라우저(IndexedDB)에만 저장, 인터넷 불필요·광고 없음. 파일이 링크보다 우선
// 앱 기본 곡(music/): 공유마당 '기증 저작물'·CC BY(출처 표시, music/README.md) 곡. 순서: 내 파일 > 유튜브 링크 > 앱 기본 곡
const KEY = 'tgt-bgm-v1';
export const SLOTS = [
  { id: 'home', name: '표지 (입장 중)', key: '0', note: '재즈 12곡 · 다과 시간과 같은 목록, 멈춘 곳부터 이어서' },
  { id: 'host', name: '호스트 등장 음악', key: '2', note: '한 번만, 처음부터 · 스페이스바로 서서히 끔' },
  { id: 'board', name: '조 현황', key: '7', note: '비우면 앞 화면 음악이 계속' },
  { id: 'order', name: '발표 순서 (레이스 전·후)', key: '3', note: '레이스가 시작되면 서서히 꺼지고 (앱의 록 리프), 순서가 정해지면 다시' },
  { id: 'speech', name: '리더 스피치 (조 입장·퇴장)', key: '4', note: '발표 순서마다 다른 곡 (8곡) · → 다음 조로 넘기면 그 조의 곡 · 스페이스바로 끔' },
  { id: 'guest', name: '축하 메시지 등장 음악', key: 'G', note: '처음부터 · 스페이스바로 서서히 끔 · 한 번 더 누르면 퇴장 음악(처음부터)' },
  { id: 'sponsor', name: '스폰서 등장 음악', key: '9', note: '처음부터 · 스페이스바로 서서히 끔 · 한 번 더 누르면 퇴장 음악(처음부터)' },
  { id: 'prize', name: '경품 추첨', key: '5', note: '4곡 반복 · 다른 화면의 70% 음량 · 당첨 팡파르 때 거의 끔' },
  { id: 'snack', name: '다과 시간', key: '6', note: '표지(입장 중)와 같은 재즈 12곡 · 입장 때 멈춘 곳부터 이어서' },
];
// 앱 기본 곡 (공유마당 기증 저작물). 파일을 바꿀 때는 이름도 바꿈 (같은 이름이면 기기에 저장된 옛 곡이 계속 나옴)
const G = (n, f) => ({ name: n, f: 'music/' + f });
// 입장 중(표지)·다과 시간이 함께 쓰는 라운지 목록 (클래식을 재즈로, 약 37분). 같은 목록이라 멈춘 곳부터 이어짐
const LOUNGE = [G("Salut d'Amour", 'lounge-salut-damour.m4a'), G('Nocturne', 'lounge-nocturne.m4a'), G('Ave Maria', 'lounge-ave-maria.m4a'), G('Je Te Veux', 'lounge-je-te-veux.m4a'),
  G('The Swan', 'lounge-swan.m4a'), G('Serenade', 'lounge-serenade.m4a'), G('Fall', 'snack-fall.mp3'), G('Liebestraum', 'lounge-liebestraum.m4a'),
  G('On Wings of Song', 'lounge-wings-of-song.m4a'), G('June', 'lounge-june.m4a'), G('Waves of the Danube', 'lounge-danube.m4a'), G('The Happy Farmer', 'lounge-happy-farmer.m4a')];
export const BUNDLED = {
  home: LOUNGE,
  prize: [G('Funky Action', 'prize-funky-action.mp3'), G('Luv', 'prize-luv.m4a'), G('Retro', 'prize-retro.m4a'), G('Lost Planet', 'prize-lost-planet.m4a')],
  host: [G('Opening', 'opening.mp3')],
  order: [G('Rocking', 'team-rocking.mp3')],
  guest: [G('Story of the queen', 'guest-queen.mp3')],
  sponsor: [G('Dreams', 'dreams.mp3')],
  snack: LOUNGE,
  speech: [G('Higher', 'team-higher.mp3'), G('Find My Way', 'team-find-my-way.mp3'), G("Don't Give Up The Fight", 'team-dont-give-up.mp3'), G('Make It Happen', 'team-make-it-happen.mp3'),
    G('BEGINNING', 'team-beginning.mp3'), G('Lost Planet', 'prize-lost-planet.m4a'), G('Rocking', 'team-rocking.mp3'), G('Warrior', 'team-warrior.mp3')],
};
// 예전에 확인용으로 넣어 두었던 스폰서 임시 곡(유튜브 '차라투스트라') → 앱 기본 곡 Dreams가 나오도록 지움
const SPONSOR_TRY = 'https://www.youtube.com/watch?v=AWwUEvii0Dw';
let cfg = load();
function load() {
  let c; try { c = { vol: 60, shuffle: false, links: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { c = { vol: 60, shuffle: false, links: {} }; }
  if (c.links?.sponsor === SPONSOR_TRY) { c.links = { ...c.links }; delete c.links.sponsor; }
  return c;
}
/* 앱 기본 곡: 한 번 받아 두면 기기에 저장(sw.js의 음악 칸, 앱을 고쳐도 다시 받지 않음). 재생은 통째로 받은 파일로 (사파리 구간 요청 문제 없음) */
const blobs = {};
const fileUrl = (f) => (blobs[f] ||= fetch(f).then((r) => { if (!r.ok) throw new Error(f); return r.blob(); }).then((b) => URL.createObjectURL(b)).catch((e) => { delete blobs[f]; console.warn('bgm', e); return null; }));
export const bundledNames = (id) => (BUNDLED[id] || []).map((b) => b.name);
// 앱을 열고 잠시 뒤 기본 곡을 모두 미리 받아 둠 (행사장에서 인터넷이 끊겨도 나오게). 목록에 없는 옛 곡은 기기에서 지움
// 휴대폰·태블릿(터치 화면)은 라운지 목록(약 33MB)을 미리 받지 않고 틀 때만 받음 → 확인용으로 여는 분들 데이터 절약
const phone = matchMedia('(pointer: coarse)').matches;
setTimeout(() => {
  const all = [...new Set(Object.values(BUNDLED).flat().map((b) => b.f))];
  const pre = phone ? all.filter((f) => !LOUNGE.some((b) => b.f === f)) : all;
  (async () => { for (const f of pre) await fetch(f).then((r) => r.blob()).catch(() => {}); })();
  window.caches?.open('tgt-music').then((c) => c.keys().then((ks) => ks.forEach((k) => { if (!all.some((f) => new URL(f, location.href).href === k.url)) c.delete(k); }))).catch(() => {});
}, 4000);
export const getCfg = () => cfg;

/* ---------- 내 음악 파일 (이 기기 브라우저에만 저장) ---------- */
const files = {};   // id → {name, url}
function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open('tgt-bgm-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function store(mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); });
}
export const filesReady = store('readonly', (s) => s.getAll())
  .then((rows) => (rows || []).forEach((r) => { files[r.id] = { name: r.name, url: URL.createObjectURL(r.blob) }; }))
  .catch((e) => console.warn('bgm files', e));
export const fileName = (id) => files[id]?.name || '';
export async function setFile(id, file) {
  await store('readwrite', (s) => s.put({ id, name: file.name, blob: file }, id));
  if (files[id]) URL.revokeObjectURL(files[id].url);
  files[id] = { name: file.name, url: URL.createObjectURL(file) };
  navigator.storage?.persist?.().catch(() => {});
  if (curScreen && curScreen === id) play(curScreen, true, ['host', 'guest', 'sponsor'].includes(curScreen));
}
export async function removeFile(id) {
  await store('readwrite', (s) => s.delete(id));
  if (files[id]) URL.revokeObjectURL(files[id].url);
  delete files[id];
  if (curScreen && curScreen === id) { if (srcFor(curScreen)) play(curScreen, true, ['host', 'guest', 'sponsor'].includes(curScreen)); else stop(); }
}
const au = new Audio(); au.preload = 'auto';
export const _au = au;   // 시험용
// 한 곡이 끝나면: 등장 음악(한 번만)은 그만, 여러 곡이면 다음 곡 (한 곡 반복은 au.loop)
au.onended = () => { if (!cur?.tracks) return; if (cur.once) { want = false; return; } if (cur.tracks.length > 1) { cur.i = (cur.i + 1) % cur.tracks.length; loadTrack(0); } };
export function setCfg(c) {
  const old = want && cur ? cur.url : '';
  cfg = c; localStorage.setItem(KEY, JSON.stringify(c));
  if (!curScreen) return;
  if ((srcFor(curScreen)?.url || '') !== old) { if (curScreen !== 'speech' || hasLink('speech')) play(curScreen); }
  else if (cur && want) { fadeTo(target(), 400); try { if (cur.list) player.setShuffle(!!cfg.shuffle); } catch (e) {} }
}

// 링크 → {list} 또는 {video}
export function parse(url) {
  url = (url || '').trim(); if (!url) return null;
  try {
    const u = new URL(url.includes('://') ? url : 'https://' + url);
    const list = u.searchParams.get('list');
    let v = u.searchParams.get('v');
    if (!v && /youtu\.be$/.test(u.hostname)) v = u.pathname.slice(1).split('/')[0];
    if (!v) { const m = u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{6,})/); if (m) v = m[1]; }
    if (list && !/^(RD|UL|LL)/.test(list) || (list && !v)) return { list };
    if (v) return { video: v };
  } catch (e) {}
  if (/^(PL|OL|UU|FL)[\w-]{10,}$/.test(url)) return { list: url };
  if (/^[\w-]{11}$/.test(url)) return { video: url };
  return null;
}
// 화면의 음악: 내 파일 > 유튜브 링크 > 앱 기본 곡. 조 현황이 비어 있으면 app.js가 앞 화면 음악을 그대로 둠
function srcOwn(id) {
  if (files[id]) return { url: 'file:' + id, tracks: [{ name: files[id].name, url: files[id].url }] };
  const L = parse(cfg.links[id] || ''); if (L) return { url: cfg.links[id], ...L };
  if (BUNDLED[id]) return { url: 'app:' + (BUNDLED[id] === LOUNGE ? 'lounge' : id), tracks: BUNDLED[id] };   // 같은 목록이면 이어 듣기 위치도 하나
  return null;
}
const srcFor = srcOwn;
export const hasLink = (id) => !!srcFor(id);
export const ownLink = (id) => !!srcOwn(id);

/* ---------- 유튜브 플레이어 (화면 밖에 숨김) ---------- */
let api = null, player = null, ready = null;
function loadApi() {
  if (api) return api;
  api = new Promise((res, rej) => {
    if (window.YT?.Player) return res(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { api = null; rej(new Error('youtube')); };
    document.head.appendChild(s);
    setTimeout(() => rej(new Error('youtube timeout')), 15000);
  });
  return api;
}
function getPlayer() {
  if (ready) return ready;
  ready = loadApi().then((YT) => new Promise((res) => {
    const box = document.createElement('div'); box.id = 'bgmBox'; box.innerHTML = '<div id="bgmYT"></div>';
    document.body.appendChild(box);
    const p = new YT.Player('bgmYT', {
      width: 320, height: 180,
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
      events: { onReady: () => res(p), onStateChange: onState, onError: onErr },
    });
  })).catch((e) => { ready = null; console.warn('bgm', e); return null; });
  return ready;
}
let cur = null, curScreen = '', want = false, fadeT = 0, vol = 0, duckT = 0, ducked = false, muted = false;
const pos = {};   // 링크별 이어 듣기 위치 {i, t}
function onState(e) {
  if (e.data === 1 && (!want || cur?.tracks)) { player.pauseVideo(); return; }
  if (!cur || cur.tracks) return;
  if (e.data === 0 && cur.once) { want = false; return; }   // 등장 음악: 한 번 끝나면 그만
  if (e.data === 0 && cur.video) { player.seekTo(0, true); player.playVideo(); }   // 영상 1개 = 반복
  if (e.data === 1 && !want) player.pauseVideo();
}
function onErr(e) { console.warn('bgm error', e.data); if (cur?.list) try { player.nextVideo(); } catch (x) {} }
// 화면별 음량 배율: 경품 추첨은 진행 멘트·축하음이 잘 들리게 70%
const GAIN = { prize: 0.7 };
const target = () => (muted ? 0 : cfg.vol * (GAIN[curScreen] ?? 1) * (ducked ? 0.1 : 1));
function fadeTo(v, ms, done) {
  clearInterval(fadeT); const from = vol, t0 = performance.now();
  fadeT = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms); vol = from + (v - from) * k;
    if (cur?.tracks) au.volume = Math.max(0, Math.min(1, vol / 100));
    else try { player?.setVolume(Math.round(vol)); } catch (e) {}
    if (k >= 1) { clearInterval(fadeT); done?.(); }
  }, 50);
}
function remember() { if (!cur || cur.once) return; if (cur.tracks) { if (cur.one) pos[cur.url + '#' + cur.i] = { t: au.currentTime }; else pos[cur.url] = { i: cur.i, t: au.currentTime }; return; } if (!player) return; try { pos[cur.url] = { i: player.getPlaylistIndex?.() ?? 0, t: player.getCurrentTime() }; } catch (e) {} }

// 화면이 바뀔 때마다 호출. 그 화면에 링크가 있으면 틀고, 없으면 서서히 멈춤
// once: 등장 음악처럼 처음부터 한 번만 (반복·이어 듣기 없음)
// track: 여러 곡 중 이 곡으로 (리더 스피치 = 발표 순서마다 다른 곡). 곡마다 이어 듣기 위치를 따로 기억
export async function play(id, force = false, once = false, track = null) {
  curScreen = id;
  await filesReady;
  if (curScreen !== id) return false;
  const S = srcFor(id);
  if (!S) { stop(); return false; }
  const url = S.url, L = S;
  const k = S.tracks && track != null ? track % S.tracks.length : null;
  if (!force && cur && cur.url === url && want && (k == null || cur.i === k)) { fadeTo(target(), 800); return true; }
  if (S.tracks) {   // 내 파일 · 앱 기본 곡 (여러 곡이면 차례로)
    const startF = () => {
      remember();
      if (cur && !cur.tracks) try { player?.pauseVideo(); } catch (e) {}
      const at = once ? null : k != null ? pos[url + '#' + k] : pos[url];
      cur = { url, once, tracks: S.tracks, i: k ?? (at?.i || 0) % S.tracks.length, one: k != null }; want = true; vol = 0; au.volume = 0; au.loop = !once && (S.tracks.length === 1 || k != null);   // 한 조의 곡은 길어지면 반복
      loadTrack(at?.t || 0);
      fadeTo(target(), once ? 400 : 2500);
    };
    if (cur && want) fadeTo(0, 900, startF); else startF();
    return true;
  }
  const p = await getPlayer(); if (!p) return false;
  player = p;
  if (curScreen !== id) return false;
  const start = () => {
    remember();
    if (cur?.tracks) au.pause();
    cur = { url, once, ...L }; want = true; vol = 0; p.setVolume(0);
    const at = once ? null : pos[url];
    if (L.list) {
      p.loadPlaylist({ list: L.list, listType: 'playlist', index: at?.i || 0, startSeconds: at?.t || 0 });
      p.setLoop(!once);
      setTimeout(() => { try { p.setShuffle(!!cfg.shuffle); } catch (e) {} }, 1500);
    } else p.loadVideoById({ videoId: L.video, startSeconds: at?.t || 0 });
    fadeTo(target(), once ? 400 : 2500);
  };
  if (cur && want) fadeTo(0, 900, start); else start();
  return true;
}
// 지금 곡(cur.i)을 t초부터. 받는 동안 다른 곡으로 바뀌었으면 그만
let loadN = 0;
async function loadTrack(t, skipped = 0) {
  const c = cur, n = ++loadN, T = c.tracks[c.i];
  const src = T.url || await fileUrl(T.f);
  if (n !== loadN || cur !== c) return;
  if (src && c.tracks.length > 1) { const nx = c.tracks[(c.i + 1) % c.tracks.length]; if (nx.f) setTimeout(() => fileUrl(nx.f), 5000); }   // 다음 곡을 미리 받아 둠 (곡 사이 끊김 없게)
  if (!src) { if (!c.once && skipped < c.tracks.length - 1) { c.i = (c.i + 1) % c.tracks.length; loadTrack(0, skipped + 1); return; } au.pause(); want = false; return; }   // 못 받은 곡은 건너뜀 (한 바퀴까지). 하나도 없으면 조용히 (앞 화면 곡이 이어 나오지 않게)
  const go = () => { if (cur !== c) return; try { au.currentTime = t; } catch (e) {} if (want) au.play().catch(() => {}); };
  if (au.src !== src) { au.src = src; au.addEventListener('loadedmetadata', go, { once: true }); au.load(); } else go();
}
export const isOn = () => !!(cur && want);
export function stop(ms = 1200) {
  if (cur?.tracks) { want = false; remember(); fadeTo(0, ms, () => { if (!want) au.pause(); }); return; }
  if (!cur || !player) { cur = null; return; }
  want = false; remember();
  fadeTo(0, ms, () => { if (!want) { try { player.pauseVideo(); } catch (e) {} } });
}
// 경품 당첨 팡파르가 날 때: 순식간에 거의 끄고(10%), ms 뒤 천천히 원래 음량으로
export function duck(ms = 6000) {
  if (!cur || !want) return;
  ducked = true; fadeTo(target(), 100);
  clearTimeout(duckT); duckT = setTimeout(() => { ducked = false; if (want) fadeTo(target(), 1500); }, ms);
}
export function mute(m) { muted = m; if (cur && want) fadeTo(target(), 400); }
// 브라우저는 첫 클릭·키 전에는 소리를 막음 → 그때 다시 재생
export function kick() { if (cur?.tracks) { if (want && au.paused) au.play().catch(() => {}); return; } if (cur && want && player) { try { if (player.getPlayerState() !== 1) player.playVideo(); } catch (e) {} } }
export const nowTitle = () => { if (cur?.tracks) return cur.tracks[cur.i]?.name || ''; try { return player?.getVideoData?.().title || ''; } catch (e) { return ''; } };
