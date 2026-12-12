// 화면별 배경 음악: 유튜브 플레이리스트(또는 영상 1개)를 소리만 틀어 줌
// 링크는 이 기기(localStorage)에만 저장. 유튜브 계정은 이 브라우저에 로그인된 것을 그대로 씀
// 인터넷이 안 되거나 링크가 없으면 조용히 넘어감 (스피치 화면은 앱의 캐논으로 대신)
const KEY = 'tgt-bgm-v1';
export const SLOTS = [
  { id: 'home', name: '표지 (입장 중)', key: '0' },
  { id: 'host', name: '호스트 등장 음악', key: '9', note: '한 번만, 처음부터 · 스페이스바로 서서히 끔 · 비우면 음악 없음' },
  { id: 'board', name: '조 현황', key: '2', note: '비우면 표지 음악을 이어서' },
  { id: 'speech', name: '리더 스피치', key: '4', note: '비우면 앱의 캐논' },
  { id: 'sponsor', name: '스폰서 등장 음악', key: '5', note: '한 번만, 처음부터 · 스페이스바로 서서히 끔 · 비우면 음악 없음' },
  { id: 'prize', name: '경품 추첨', key: '6' },
  { id: 'snack', name: '다과·영상', key: '7', note: '화면 준비 중' },
];
// 스폰서 등장 음악 임시 곡 (확인용, 사용자가 곡을 고르면 설정에서 바꿈): 슈트라우스 '차라투스트라는 이렇게 말했다' 도입부
const SPONSOR_TRY = 'https://www.youtube.com/watch?v=AWwUEvii0Dw';
let cfg = load();
function load() {
  let c; try { c = { vol: 60, shuffle: false, links: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { c = { vol: 60, shuffle: false, links: {} }; }
  if (!c.sTry) { c.links = { ...c.links }; if (!c.links.sponsor) c.links.sponsor = SPONSOR_TRY; c.sTry = 1; }   // 처음 한 번만 넣어 둠 (지우면 다시 안 생김)
  return c;
}
export const getCfg = () => cfg;
export function setCfg(c) {
  c.sTry = 1;
  const old = want && cur ? cur.url : '';
  cfg = c; localStorage.setItem(KEY, JSON.stringify(c));
  if (!curScreen) return;
  if (linkFor(curScreen) !== old) { if (curScreen !== 'speech' || hasLink('speech')) play(curScreen); }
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
const linkFor = (id) => cfg.links[id] || (id === 'board' ? cfg.links.home : '') || '';
export const hasLink = (id) => !!parse(linkFor(id));
export const ownLink = (id) => !!parse(cfg.links[id] || '');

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
  if (!cur) return;
  if (e.data === 0 && cur.once) { want = false; return; }   // 등장 음악: 한 번 끝나면 그만
  if (e.data === 0 && cur.video) { player.seekTo(0, true); player.playVideo(); }   // 영상 1개 = 반복
  if (e.data === 1 && !want) player.pauseVideo();
}
function onErr(e) { console.warn('bgm error', e.data); if (cur?.list) try { player.nextVideo(); } catch (x) {} }
const target = () => (muted ? 0 : ducked ? cfg.vol * 0.25 : cfg.vol);
function fadeTo(v, ms, done) {
  clearInterval(fadeT); const from = vol, t0 = performance.now();
  fadeT = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms); vol = from + (v - from) * k;
    try { player?.setVolume(Math.round(vol)); } catch (e) {}
    if (k >= 1) { clearInterval(fadeT); done?.(); }
  }, 50);
}
function remember() { if (!cur || !player || cur.once) return; try { pos[cur.url] = { i: player.getPlaylistIndex?.() ?? 0, t: player.getCurrentTime() }; } catch (e) {} }

// 화면이 바뀔 때마다 호출. 그 화면에 링크가 있으면 틀고, 없으면 서서히 멈춤
// once: 등장 음악처럼 처음부터 한 번만 (반복·이어 듣기 없음)
export async function play(id, force = false, once = false) {
  curScreen = id;
  const url = linkFor(id), L = parse(url);
  if (!L) { stop(); return false; }
  if (!force && cur && cur.url === url && want) { fadeTo(target(), 800); return true; }
  const p = await getPlayer(); if (!p) return false;
  player = p;
  if (curScreen !== id) return false;
  const start = () => {
    remember();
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
export function stop(ms = 1200) {
  if (!cur || !player) { cur = null; return; }
  want = false; remember();
  fadeTo(0, ms, () => { if (!want) { try { player.pauseVideo(); } catch (e) {} } });
}
// 경품 당첨 축하음이 날 때 잠깐 작게
export function duck(ms = 6000) {
  if (!cur || !want) return;
  ducked = true; fadeTo(target(), 300);
  clearTimeout(duckT); duckT = setTimeout(() => { ducked = false; if (want) fadeTo(target(), 1500); }, ms);
}
export function mute(m) { muted = m; if (cur && want) fadeTo(target(), 400); }
// 브라우저는 첫 클릭·키 전에는 소리를 막음 → 그때 다시 재생
export function kick() { if (cur && want && player) { try { if (player.getPlayerState() !== 1) player.playVideo(); } catch (e) {} } }
export const nowTitle = () => { try { return player?.getVideoData?.().title || ''; } catch (e) { return ''; } };
