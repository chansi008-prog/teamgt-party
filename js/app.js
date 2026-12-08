// 팀GT 페어웰 파티 진행 파일: 조 배정(입장 순) · 발표 순서 · 경품 추첨 — 이름 없이 손등 번호로만
import { setView, shuffle, pick, wait } from './stage.js?v=31';
import { snd, unlock, soundOn, setSound, speechMusic } from './sound.js?v=31';
import { call, hideCall, confetti, fireworks } from './fx.js?v=31';
import * as sync from './sync.js?v=31';
import { stars_ } from './stars.js?v=31';
import * as bgm from './bgm.js?v=31';

export const VERSION = '1.3';
const PRIZES = ['키친타올', '온면', '한알육수세트', '전통김', '올리브유', '포도씨유', '미역세트', '물티슈', '로션티슈', '롤티슈'];
const KEY = 'tgt-party-v2';
const $ = (s) => document.querySelector(s);
const TEAM_COLORS = ['#e8402a', '#2f6bff', '#1fae5b', '#ff8a00', '#9b5cff', '#ff5fa8', '#00c2c7', '#d9a93f', '#7b8796', '#7b5230', '#8fd14f', '#3a3f4a'];
const tColor = (t) => TEAM_COLORS[(t - 1) % TEAM_COLORS.length];

/* ---------------- 저장되는 상태 ---------------- */
// team: 번호→조, expect: 예상 인원(조장 포함), hist: 배정 순서(취소용), last: 마지막 손등 번호
function fresh() {
  return { teams: 7, last: 7, team: {}, expect: 50, hist: [], absent: {}, order: [], prizes: PRIZES.map((name) => ({ name, w: [null, null] })), way: 'wheel', sel: 0, per: 2 };
}
export const S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}'));
export const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const nums = () => Array.from({ length: S.last }, (_, i) => i + 1);
export const present = () => nums().filter((n) => !S.absent[n]);
export const isLead = (n) => n <= S.teams;
export const label = (n) => `${n}번`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const labelHTML = (n) => `<b>${n}</b>번`;
const fullBag = () => Array.from({ length: S.teams }, (_, i) => i + 1);
delete S.bag;
// 조 배정이 바뀔 때: 저장 + 다른 기기(입구 태블릿 ↔ 대회장 컴퓨터)로 보내기
const teamState = () => ({ teams: S.teams, last: S.last, expect: S.expect, team: S.team, absent: S.absent, hist: S.hist });
const changed = () => { save(); sync.push(teamState()); };

/* 조 고르기: 매번 모든 조가 후보(랜덤), 인원이 적은 조일수록 잘 나옴.
   - 어느 조도 가장 적은 조보다 2명 넘게 앞서지 않음
   - 예상 인원의 마지막 1.5바퀴부터는 1명 차이까지만 → 끝나면 고르게 */
const counts = () => { const c = {}; fullBag().forEach((t) => (c[t] = 0)); for (const n in S.team) if (c[S.team[n]] != null) c[S.team[n]]++; return c; };
function eligible() {
  const c = counts(), min = Math.min(...Object.values(c));
  const done = Object.keys(S.team).length, left = Math.max(0, (S.expect || 50) - S.teams - done);
  const gap = left <= S.teams * 1.5 ? 1 : 2;
  return fullBag().filter((t) => c[t] < min + gap);
}
function drawTeam() {
  const c = counts(), ok = eligible();
  const cap = Math.max(Math.ceil(Math.max((S.expect || 50) - S.teams, Object.keys(S.team).length + 1) / S.teams), Math.max(...Object.values(c)) + 1);
  const w = ok.map((t) => Math.max(1, cap - c[t]));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ok.length; i++) { r -= w[i]; if (r < 0) return ok[i]; }
  return ok[ok.length - 1];
}

/* ---------------- 화면 이동 ---------------- */
let screen = 'home', game = null, busy = false, spMusic = null;
const TITLES = { board: '조 배정 현황', teams: '조 배정', order: '발표 순서', prize: '경품 추첨' };
const root = document.documentElement;
async function go(id) {
  if (busy) return;
  unlock();
  hideCall();
  game?.leave?.(); game = null;
  if (!(id === 'speech' || id === 'sponsor')) { spMusic?.stop(); spMusic = null; }   // 리더 스피치 → 스폰서 스피치는 음악 이어서
  setView(null);
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.className = id === 'home' ? 'home' : id === 'speech' || id === 'sponsor' ? 'speechMode' : id === 'prize' ? 'prizeMode' : id === 'teams' ? 'teamsMode' : '';
  $('#barTitle').textContent = TITLES[id] || '';
  $('#tags').innerHTML = '';
  screen = id;
  stars_(id === 'home' || id === 'sponsor', $('#' + id));
  if (id === 'home') { homeInfo(); root.classList.remove('menuOn'); }
  if (id === 'teams') await enterTeams();
  if (id === 'order') await enterOrder();
  if (id === 'prize') await enterPrize();
  if (id === 'speech') enterSpeech();
  if (id === 'board') drawBoard();
  // 배경 음악: 표지·조 현황·경품·스피치는 화면별 유튜브, 레이스는 앱의 록 리프, 조 배정(입구 태블릿)은 없음
  if (id === 'sponsor' && bgm.ownLink('sponsor')) { spMusic?.stop(); spMusic = null; bgm.play('sponsor', true, true); }   // 스폰서 등장 음악
  else if (id === 'speech' || id === 'sponsor') { if (bgm.hasLink(id)) { spMusic?.stop(); spMusic = null; bgm.play(id); } else { bgm.stop(); spMusic ||= speechMusic('canon'); } }
  else if (id === 'order' || id === 'teams') bgm.stop();
  else bgm.play(id);
}
document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { root.classList.remove('menuOn'); go(b.dataset.go); }));

/* 키보드 진행: ESC = 표지, 숫자 = 진행표 순서대로 화면 이동 (1 식전 영상·5 스폰서 랩업·7 다과 영상은 준비 중) */
const KEYS = { 2: 'board', 3: 'order', 4: 'speech', 5: 'sponsor', 6: 'prize', 8: 'teams' };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('#prizeDlg').open || $('#bgmDlg').open) return;
  if (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') { e.preventDefault(); openBgm(); return; }
  if (e.key === 'Escape' || e.key === '0') { if (screen !== 'home') { e.preventDefault(); go('home'); } return; }
  const id = KEYS[e.key]; if (id && id !== screen) { e.preventDefault(); go(id); }
});
/* 잠시 가만히 있으면 버튼·마우스 숨김, 표지의 진행자 메뉴는 아래쪽에 마우스를 대거나 화면을 누르면 나타남 */
let idleT = 0, menuT = 0;
function wake() { root.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => root.classList.add('idle'), 3000); }
function showMenu(ms) { root.classList.add('menuOn'); clearTimeout(menuT); menuT = setTimeout(() => root.classList.remove('menuOn'), ms); }
addEventListener('pointermove', (e) => { wake(); if (screen === 'home' && e.pointerType === 'mouse' && e.clientY > innerHeight * 0.55) showMenu(3500); }, { passive: true });
addEventListener('pointerdown', () => { wake(); bgm.kick(); if (screen === 'home') showMenu(6000); }, { passive: true, capture: true });
addEventListener('keydown', () => { wake(); bgm.kick(); });
wake();
$('#bHome').onclick = () => go('home');
$('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
const sndBtn = () => ($('#bSnd').textContent = soundOn ? '소리 켬' : '소리 끔');
$('#bSnd').onclick = () => { setSound(!soundOn); bgm.mute(!soundOn); sndBtn(); };
sndBtn(); bgm.mute(!soundOn);
function loading(on) { $('#loading').classList.toggle('on', on); }

function homeInfo() {
  const n = present().length;
  $('#mBoard').textContent = present().length > S.teams ? `${present().length}명 배정` : '입구에서 뽑는 대로 실시간';
  $('#mTeams').textContent = S.last > S.teams ? `${S.last}번까지 입장 · ${n}명` : '입장하는 대로 바로 배정';
  // 발표 순서: 앞줄 4개 조, 뒷줄 3개 조 (조 이름 중간에서 줄이 바뀌지 않게)
  const half = Math.ceil(S.order.length / 2), line = (a) => a.map((t) => `<span class="nw">${t}조</span>`).join(' · ');
  $('#mOrder').innerHTML = S.order.length ? `${line(S.order.slice(0, half))}<br>${line(S.order.slice(half))}` : `${S.teams}개 조 자동차 레이스`;
  const won = S.prizes.reduce((a, p) => a + p.w.filter(Boolean).length, 0);
  $('#mPrize').textContent = won ? `${won}/${totalSlots()}명 당첨` : '룰렛 · 낚시 · 인형 뽑기 · 추첨기';
}

/* ---------------- 조 배정 현황 (대회장 화면): 입구 태블릿에서 뽑는 대로 실시간 반영 ---------------- */
function drawBoard() {
  buildBoard($('#bBoard'));
  $('#bCount').textContent = `${present().length}명 (조장 포함)`;
  syncInfo();
}
function syncInfo() {
  const t = `실시간 연결: ${sync.status} · 연결 코드 ${sync.getCode()}`;
  document.querySelectorAll('.syncInfo').forEach((el) => (el.textContent = t));
}
// 다른 기기에서 바뀐 조 배정이 들어옴
function onRemote(v) {
  if (running) return;
  const teamsChanged = v.teams !== S.teams;
  Object.assign(S, { teams: v.teams, last: v.last, expect: v.expect, team: v.team, absent: v.absent, hist: v.hist });
  save();
  if (screen === 'board') drawBoard();
  else if (screen === 'teams') { if (teamsChanged) go('teams'); else { buildBoard(); teamsInfo(); game?.sync?.(eligible()); } }
  else if (screen === 'home') homeInfo();
}
sync.start({ onRemote, onStatus: syncInfo });

/* ---------------- 2027 목표 선언 스피치 ----------------
   발표 순서(레이스 결과)대로 왼쪽에 세로로. 지금 발표하는 조만 금색으로 밝게 */
function enterSpeech() {
  const order = S.order.length ? S.order : fullBag();
  S.spAt = Math.min(S.spAt || 0, order.length - 1);
  $('#spList').innerHTML = order.map((t, i) => `<li data-i="${i}"><b>${i + 1}</b><span>${t}조</span></li>`).join('');
  $('#spList').querySelectorAll('li').forEach((li) => (li.onclick = () => spSet(+li.dataset.i)));
  spSet(S.spAt);
}
function spSet(i) {
  const li = $('#spList').querySelectorAll('li');
  S.spAt = Math.max(0, Math.min(li.length - 1, i)); save();
  li.forEach((el, k) => { el.classList.toggle('now', k === S.spAt); el.classList.toggle('done', k < S.spAt); });
}
addEventListener('keydown', (e) => {
  if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const next = ['Space', 'ArrowRight', 'ArrowDown', 'Enter'].includes(e.code), prev = ['ArrowLeft', 'ArrowUp'].includes(e.code);
  if (screen === 'sponsor') {   // ← 리더 스피치 마지막 조로, 스페이스바 = 음악 서서히 끄기 (스폰서님 말씀 시작)
    if (prev) { e.preventDefault(); go('speech'); }
    if (next) { e.preventDefault(); bgm.stop(3000); spMusic?.stop(); spMusic = null; }
    return;
  }
  if (screen !== 'speech') return;
  const last = $('#spList').querySelectorAll('li').length - 1;
  if (next) { e.preventDefault(); if (S.spAt >= last) go('sponsor'); else spSet(S.spAt + 1); }   // 마지막 조 다음 = 스폰서 스피치
  if (prev) { e.preventDefault(); spSet(S.spAt - 1); }
});

/* ---------------- 조 배정: 입장하는 대로 ----------------
   추첨기 안에 조 공(1~7조). 한 명 들어올 때마다 하나 꺼냄 (모든 조 랜덤).
   너무 앞선 조의 공은 잠시 받침에서 쉼 → 마지막엔 조별 인원이 고름. */
const queue = [];
let running = false;
async function enterTeams() {
  loading(true);
  const { lottoView } = await import('./lotto.js?v=31');
  game = await lottoView({ mode: 'entry', teams: S.teams, bag: eligible() });
  setView(game); loading(false);
  queue.length = 0;
  buildBoard(); teamsInfo();
}
function buildBoard(b = $('#tBoard')) {
  b.style.setProperty('--cols', S.teams);
  b.innerHTML = fullBag().map((t) => {
    const ms = Object.keys(S.team).map(Number).filter((n) => S.team[n] === t && !S.absent[n]).sort((a, c) => a - c);
    return `<div class="tCol" id="tc${t}" style="--tc:${tColor(t)}"><div class="tHead">${t}조<small id="tn${t}">${ms.length + 1}명</small></div>
      <div class="chips"><div class="chip lead">${t}<i>조장</i></div>${ms.map((n) => `<div class="chip" data-n="${n}">${n}</div>`).join('')}</div></div>`;
  }).join('');
}
function teamsInfo() {
  $('#tNext').value = S.last + 1;
  $('#tIn').innerHTML = `입장 <b>${S.last + 1 + queue.length}</b>번`;
  $('#tUndo').disabled = !S.hist.length || running;
  $('#tCount').textContent = `${present().length}명 (조장 포함)`;
  $('#tTeams').value = S.teams;
  $('#tExp').value = S.expect || 50;
  $('#tCode').value = sync.getCode(); syncInfo();
}
function enter() {
  if (screen !== 'teams' || !game) return;
  unlock();
  queue.push(1); teamsInfo();
  if (!running) runQueue();
}
async function runQueue() {
  running = true; busy = true; teamsInfo();
  const g0 = game;
  while (queue.length && game === g0) {
    queue.shift();
    const n = S.last + 1;
    const t = drawTeam();
    // 저장 먼저 (화면이 꺼져도 기록은 남게)
    S.team[n] = t; S.last = n; S.hist.push(n);
    changed();
    const quick = queue.length > 0;
    await game.show(t, quick, () => { call('', `${n}번 → ${t}조`, '', { small: true, ms: quick ? 900 : 1700 }); snd.chime(); });
    addChip(n, t);
    teamsInfo();
    await game.sync(eligible(), quick);
  }
  running = false; busy = false;
  if (game === g0) teamsInfo();
}
function addChip(n, t) {
  const col = $(`#tc${t} .chips`); if (!col) return;
  col.querySelectorAll('.chip.new').forEach((c) => c.classList.remove('new'));
  const d = document.createElement('div'); d.className = 'chip new'; d.dataset.n = n; d.textContent = n; col.appendChild(d);
  $('#tn' + t).textContent = `${col.children.length}명`;
}
$('#tIn').onclick = enter;
addEventListener('keydown', (e) => {
  if (screen !== 'teams' || e.target.tagName === 'INPUT' || e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); enter(); }
});
$('#tNext').onchange = () => {
  if (running) { teamsInfo(); return; }
  const v = Math.max(S.teams + 1, Math.min(200, +$('#tNext').value || S.last + 1));
  // 번호를 건너뛰면 그 사이 번호는 불참으로
  if (v > S.last + 1) { for (let n = S.last + 1; n < v; n++) S.absent[n] = 1; S.last = v - 1; }
  else if (v <= S.last) { alert(`${v}번은 이미 입장했습니다. 잘못 누른 번호는 "마지막 취소"로 지우세요.`); }
  changed(); teamsInfo();
};
$('#tUndo').onclick = async () => {
  if (running || !S.hist.length) return;
  const n = S.hist[S.hist.length - 1];
  if (!confirm(`${n}번 (${S.team[n]}조) 배정을 취소할까요?`)) return;
  const t = S.team[n];
  S.hist.pop(); delete S.team[n]; S.last = n - 1;
  changed();
  busy = true; await game.sync(eligible()); busy = false;
  buildBoard(); teamsInfo();
};
$('#tTeams').onchange = async () => {
  const v = Math.max(2, Math.min(12, +$('#tTeams').value || 7));
  if (v === S.teams) return;
  if (S.hist.length && !confirm('조 수를 바꾸면 조 배정과 발표 순서를 지웁니다. 바꿀까요?')) { $('#tTeams').value = S.teams; return; }
  S.teams = v; S.team = {}; S.hist = []; S.last = v; S.order = []; changed(); await go('teams');
};
$('#tExp').onchange = async () => {
  S.expect = Math.max(S.teams + 1, Math.min(300, +$('#tExp').value || 50)); changed(); teamsInfo();
  if (game && !running) { busy = true; await game.sync(eligible()); busy = false; }
};
$('#tCode').onchange = () => {
  const v = $('#tCode').value.replace(/\D/g, '');
  if (v.length !== 6) { alert('연결 코드는 숫자 6자리입니다. 입구 태블릿과 대회장 컴퓨터에 같은 코드를 넣어 주세요.'); $('#tCode').value = sync.getCode(); return; }
  sync.setCode(v); syncInfo();
};
$('#tReset').onclick = async () => {
  if (running || !confirm('조 배정을 모두 지우고 처음부터 다시 할까요?')) return;
  S.team = {}; S.hist = []; S.last = S.teams; S.absent = {}; changed(); await go('teams');
};

/* ---------------- 발표 순서 (자동차 레이스) ---------------- */
async function enterOrder() {
  loading(true);
  const { raceView } = await import('./race.js?v=31');
  game = await raceView({ teams: S.teams });
  setView(game); loading(false);
  drawOrderBoard(S.order, true);
}
function drawOrderBoard(order, final = false) {
  const b = $('#oBoard');
  b.innerHTML = `<div class="h">발표 순서</div>` + Array.from({ length: S.teams }, (_, i) => {
    const t = order[i];
    return `<div class="oRow" id="or${i}"><span class="k">${i + 1}번째</span>${t ? `<span class="sw" style="background:${game?.colorOf?.(t) || '#fff'}"></span><span class="t">${t}조</span>` : '<span class="t" style="color:#56608a">?</span>'}</div>`;
  }).join('');
  document.querySelector('.oFinal')?.remove();
  if (final && order.length === S.teams) showOrderFinal(order);
}
function showOrderFinal(order) {
  const d = document.createElement('div'); d.className = 'oFinal';
  d.innerHTML = `<div class="h">발표 순서</div><div class="seq">${order.map((t) => `<span class="t">${t}조</span>`).join('<i>›</i>')}</div>`;
  $('#order').appendChild(d);
  d.onclick = () => d.remove();
}
$('#oGo').onclick = async () => {
  if (busy || !game) return;
  if (S.order.length && !confirm('발표 순서를 다시 정할까요?')) return;
  busy = true; $('#oGo').disabled = true;
  S.order = []; save(); drawOrderBoard([]);
  const order = shuffle(Array.from({ length: S.teams }, (_, i) => i + 1));
  const got = [];
  await game.run(order, (t) => {
    got.push(t);
    const row = $('#or' + (got.length - 1));
    row.innerHTML = `<span class="k">${got.length}번째</span><span class="sw" style="background:${game.colorOf(t)}"></span><span class="t">${t}조</span>`;
    row.classList.add('new');
    snd.chime();
  });
  S.order = order; save();
  snd.fanfare(); confetti();
  showOrderFinal(order);
  busy = false; $('#oGo').disabled = false; $('#oGo').textContent = '다시 하기';
};
$('#oReset').onclick = () => { if (!busy && confirm('발표 순서 기록을 지울까요?')) { S.order = []; save(); drawOrderBoard([]); } };

/* ---------------- 경품 추첨 ---------------- */
const totalSlots = () => S.prizes.reduce((a, p) => a + p.w.length, 0);
const winners = () => new Set(S.prizes.flatMap((p) => p.w).filter(Boolean));
const prizePool = () => { const w = winners(); return present().filter((n) => !w.has(n)); };
async function enterPrize() {
  drawPrizeList();
  await loadWay();
}
const WAYS = { wheel: ['./wheel.js?v=31', 'wheelView'], fish: ['./fish.js?v=31', 'fishView'], claw: ['./claw.js?v=31', 'clawView'], lotto: ['./lotto.js?v=31', 'lottoView'] };
async function loadWay() {
  document.querySelectorAll('#pWays button').forEach((b) => b.classList.toggle('on', b.dataset.w === S.way));
  loading(true);
  game?.leave?.(); game = null; setView(null);
  const [file, fn] = WAYS[S.way];
  const mod = await import(file);
  game = await mod[fn]({ mode: 'single', balls: prizePool(), pool: prizePool() });
  setView(game); loading(false);
}
document.querySelectorAll('#pWays button').forEach((b) => (b.onclick = async () => {
  if (busy || S.way === b.dataset.w) return;
  S.way = b.dataset.w; save(); busy = true; hideCall(); await loadWay(); busy = false; drawPrizeList();
}));
// 한 번에 1명 / 2명 (룰렛은 항상 1명)
const perNow = () => (S.way === 'wheel' ? 1 : S.per);
document.querySelectorAll('#pPer button').forEach((b) => (b.onclick = () => { if (busy || S.way === 'wheel') return; S.per = +b.dataset.p; save(); drawPrizeList(); }));
function drawPrizeList() {
  const l = $('#pList');
  l.innerHTML = S.prizes.map((p, i) => `<li data-i="${i}" class="${i === S.sel ? 'sel' : ''}${p.w.every(Boolean) ? ' done' : ''}"><div class="pn"><em>${String(i + 1).padStart(2, '0')}</em>${esc(p.name)}</div>${p.w.map((n, k) => `<div class="w${n ? ' on' : ''}" data-k="${k}">${n ? labelHTML(n) : `${k + 1}명째`}</div>`).join('')}</li>`).join('');
  l.querySelectorAll('li').forEach((li) => (li.onclick = (e) => {
    if (busy) return;
    const i = +li.dataset.i, w = e.target.closest('.w');
    if (w && S.prizes[i].w[+w.dataset.k]) {
      const n = S.prizes[i].w[+w.dataset.k];
      if (confirm(`${label(n)} — 자리에 없나요?\n불참으로 표시하고 이 자리를 다시 뽑습니다.`)) {
        S.absent[n] = 1; S.prizes[i].w[+w.dataset.k] = null; S.sel = i; save(); drawPrizeList(); loadWay();
      }
      return;
    }
    S.sel = i; save(); drawPrizeList();
  }));
  const won = winners().size;
  $('#pLeft').textContent = `${S.prizes.length}개 품목 · 당첨 ${won}/${totalSlots()} · 남은 ${prizePool().length}명`;
  document.querySelectorAll('#pPer button').forEach((b) => { b.classList.toggle('on', +b.dataset.p === perNow()); b.disabled = S.way === 'wheel' && b.dataset.p === '2'; });
  $('#pPerNote').textContent = S.way === 'wheel' ? '룰렛은 1명씩' : '';
  const cur = S.prizes[S.sel];
  $('#pGo').disabled = !cur || cur.w.every(Boolean) || !prizePool().length;
  const left = cur ? cur.w.filter((x) => !x).length : 0;
  $('#pGo').textContent = left ? `${cur.name} ${Math.min(perNow(), left)}명 뽑기` : '경품을 고르세요';
}
$('#pGo').onclick = async () => {
  if (busy || !game) return;
  const p = S.prizes[S.sel]; const empty = p.w.map((n, k) => (n ? -1 : k)).filter((k) => k >= 0); if (!empty.length) return;
  const pool = shuffle(prizePool()); if (!pool.length) return;
  busy = true; $('#pGo').disabled = true; hideCall();
  const cnt = Math.min(perNow(), empty.length, pool.length);
  const ns = pool.slice(0, cnt);
  await game.play(ns);
  ns.forEach((n, i) => (p.w[empty[i]] = n)); save();
  bgm.duck(7000); snd.celebrate(); confetti(260); fireworks(7, { left: 0, right: 0.73 });
  setTimeout(() => fireworks(5, { left: 0, right: 0.73 }), 1300);
  call(`${p.name} 당첨`, ns.map((n) => `${n}번`).join('<i class="dot">·</i>'), '', { win: true });
  if (p.w.every(Boolean)) { const nx = S.prizes.findIndex((q) => !q.w.every(Boolean)); if (nx >= 0) S.sel = nx; save(); }
  busy = false; drawPrizeList();
};
$('#pReset').onclick = async () => {
  if (busy || !confirm('경품 당첨 기록을 모두 지울까요? (경품 목록과 불참 표시는 그대로)')) return;
  S.prizes.forEach((p) => (p.w = p.w.map(() => null))); S.sel = 0; save(); hideCall(); drawPrizeList(); await loadWay();
};
document.getElementById('call').onclick = hideCall;

/* ---------------- 경품 편집 (이름·당첨 인원·순서) ---------------- */
let edit = [];
$('#pEdit').onclick = () => {
  if (busy) return;
  edit = S.prizes.map((p, i) => ({ name: p.name, cnt: p.w.length, from: i }));
  drawEdit(); $('#prizeDlg').showModal();
};
function drawEdit() {
  const box = $('#peRows');
  box.innerHTML = edit.map((e, i) => {
    const won = e.from != null ? S.prizes[e.from].w.filter(Boolean).length : 0;
    return `<div class="peRow" data-i="${i}"><span class="no">${i + 1}</span>
      <input class="nm" value="${esc(e.name)}" placeholder="경품 이름">
      <span class="cnt"><button data-a="-">−</button><b>${e.cnt}</b>명<button data-a="+">+</button></span>
      <button data-a="up" title="위로">▲</button><button data-a="dn" title="아래로">▼</button>
      <button data-a="del" class="del">삭제</button>${won ? `<small>당첨 ${won}명</small>` : '<small></small>'}</div>`;
  }).join('');
  const tot = edit.reduce((a, e) => a + e.cnt, 0);
  $('#peSum').textContent = `${edit.length}개 품목 · 모두 ${tot}명 당첨 (참석 ${present().length}명)`;
  box.querySelectorAll('.peRow').forEach((row) => {
    const i = +row.dataset.i;
    row.querySelector('.nm').oninput = (e) => (edit[i].name = e.target.value);
    row.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const a = b.dataset.a, e = edit[i];
      if (a === '+') e.cnt = Math.min(20, e.cnt + 1);
      if (a === '-') e.cnt = Math.max(1, e.cnt - 1);
      if (a === 'up' && i > 0) [edit[i - 1], edit[i]] = [edit[i], edit[i - 1]];
      if (a === 'dn' && i < edit.length - 1) [edit[i + 1], edit[i]] = [edit[i], edit[i + 1]];
      if (a === 'del') {
        const won = e.from != null ? S.prizes[e.from].w.filter(Boolean).length : 0;
        if (won && !confirm(`"${e.name}"에 이미 당첨자 ${won}명이 있습니다. 지우면 당첨이 취소됩니다. 지울까요?`)) return;
        edit.splice(i, 1);
      }
      drawEdit();
    }));
  });
}
$('#peAdd').onclick = () => { edit.push({ name: '', cnt: 1, from: null }); drawEdit(); $('#peRows').lastElementChild?.querySelector('.nm')?.focus(); };
$('#peNo').onclick = () => $('#prizeDlg').close();
$('#peOk').onclick = async () => {
  const rows = edit.map((e) => ({ ...e, name: e.name.trim() })).filter((e) => e.name);
  if (!rows.length) { alert('경품을 하나 이상 넣어 주세요.'); return; }
  // 인원을 줄여서 당첨자가 밀려나는 경우 확인
  const cut = rows.filter((e) => e.from != null && S.prizes[e.from].w.filter(Boolean).length > e.cnt);
  if (cut.length && !confirm(`${cut.map((e) => e.name).join(', ')}: 당첨 인원보다 적게 줄였습니다. 넘치는 당첨자는 취소됩니다. 계속할까요?`)) return;
  S.prizes = rows.map((e) => {
    const old = e.from != null ? S.prizes[e.from].w.filter(Boolean) : [];
    return { name: e.name, w: Array.from({ length: e.cnt }, (_, k) => old[k] ?? null) };
  });
  S.sel = Math.max(0, S.prizes.findIndex((p) => !p.w.every(Boolean)));
  save(); $('#prizeDlg').close(); hideCall(); drawPrizeList(); await loadWay();
};

if (location.protocol === 'https:' && 'serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  // 새 버전이 깔리면 한 번 새로 고침 (진행 중이 아닐 때만)
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !busy && screen === 'home') location.reload(); });
}
// 시험용
window.__app = { S, go, save, present, prizePool, enter, get game() { return game; } };
go(location.hash.slice(1) || 'home');

/* ---------------- 배경 음악 설정 (M 키 또는 표지 메뉴의 ♪) ---------------- */
function openBgm() {
  const c = bgm.getCfg();
  $('#bgRows').innerHTML = bgm.SLOTS.map((s) => `<label class="bgRow"><span><b>${s.key}</b> ${s.name}${s.note ? `<small>${s.note}</small>` : ''}</span>
    <input data-id="${s.id}" type="url" placeholder="유튜브 플레이리스트 링크" value="${(c.links[s.id] || '').replace(/"/g, '&quot;')}"><i></i></label>`).join('');
  const check = (inp) => { const v = inp.value.trim(), L = bgm.parse(v); inp.nextElementSibling.textContent = !v ? '' : L ? (L.list ? '✓ 플레이리스트' : '✓ 영상 1개 반복') : '링크를 확인해 주세요'; inp.nextElementSibling.className = v && !L ? 'bad' : ''; };
  $('#bgRows').querySelectorAll('input').forEach((i) => { check(i); i.oninput = () => check(i); });
  $('#bgVol').value = c.vol; $('#bgVolV').textContent = c.vol; $('#bgShuf').checked = !!c.shuffle;
  $('#bgNow').textContent = bgm.nowTitle() ? '지금 나오는 곡: ' + bgm.nowTitle() : '';
  $('#bgmDlg').showModal();
}
$('#bgVol').oninput = () => ($('#bgVolV').textContent = $('#bgVol').value);
$('#bgNo').onclick = () => $('#bgmDlg').close();
$('#bgOk').onclick = () => {
  const links = {}; $('#bgRows').querySelectorAll('input').forEach((i) => { if (i.value.trim()) links[i.dataset.id] = i.value.trim(); });
  bgm.setCfg({ vol: +$('#bgVol').value, shuffle: $('#bgShuf').checked, links });
  $('#bgmDlg').close();
};
$('#mBgm').onclick = (e) => { e.stopPropagation(); root.classList.remove('menuOn'); openBgm(); };
bgm.play('home');
