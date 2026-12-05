// 팀GT 페어웰 파티 진행 파일: 명단·조 배정·발표 순서·경품 추첨
import { setView, shuffle, pick, wait } from './stage.js';
import { snd, unlock, soundOn, setSound } from './sound.js';
import { call, hideCall, confetti } from './fx.js';

export const VERSION = '1.0';
const PRIZES = ['키친타올', '온면', '한알육수세트', '전통김', '올리브유', '포도씨유', '미역세트', '물티슈', '로션티슈', '롤티슈'];
const KEY = 'tgt-party-v1';
const $ = (s) => document.querySelector(s);

/* ---------------- 저장되는 상태 ---------------- */
function fresh() {
  return { last: 50, teams: 7, names: {}, absent: {}, team: {}, order: [], prizes: PRIZES.map((name) => ({ name, w: [null, null] })), way: 'wheel', sel: 0 };
}
export const S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}'));
export const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const nums = () => Array.from({ length: S.last }, (_, i) => i + 1);
export const present = () => nums().filter((n) => !S.absent[n]);
export const isLead = (n) => n <= S.teams;
export const nameOf = (n) => (S.names[n] || '').trim();
export const label = (n) => (nameOf(n) ? `${n}번 ${nameOf(n)}` : `${n}번`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const labelHTML = (n) => `<b>${n}</b>${esc(nameOf(n))}`;

/* ---------------- 화면 이동 ---------------- */
let screen = 'home', game = null, busy = false;
const TITLES = { roster: '명단 입력', teams: '조 배정', order: '발표 순서', prize: '경품 추첨' };
async function go(id) {
  if (busy) return;
  unlock();
  hideCall();
  game?.leave?.(); game = null;
  setView(null);
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.className = id === 'home' ? 'home' : id === 'prize' ? 'prizeMode' : '';
  $('#barTitle').textContent = TITLES[id] || '';
  $('#tags').innerHTML = '';
  screen = id;
  if (id === 'home') homeInfo();
  if (id === 'roster') buildRoster();
  if (id === 'teams') await enterTeams();
  if (id === 'order') await enterOrder();
  if (id === 'prize') await enterPrize();
}
document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
$('#bHome').onclick = () => go('home');
$('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
const sndBtn = () => ($('#bSnd').textContent = soundOn ? '소리 켬' : '소리 끔');
$('#bSnd').onclick = () => { setSound(!soundOn); sndBtn(); };
sndBtn();
function loading(on) { $('#loading').classList.toggle('on', on); }

function homeInfo() {
  const p = present(), named = p.filter((n) => nameOf(n)).length;
  $('#mRoster').textContent = `${p.length}명 · 이름 ${named}명 입력`;
  const done = p.filter((n) => isLead(n) || S.team[n]).length;
  $('#mTeams').textContent = done ? `${done}/${p.length}명 배정됨` : '로터리 추첨기';
  $('#mOrder').textContent = S.order.length ? S.order.map((t) => t + '조').join(' · ') : `${S.teams}개 조 자동차 레이스`;
  const won = S.prizes.reduce((a, p) => a + p.w.filter(Boolean).length, 0);
  $('#mPrize').textContent = won ? `${won}/${totalSlots()}명 당첨` : '룰렛 · 낚시 · 인형 뽑기 · 추첨기';
}

/* ---------------- 명단 입력 ---------------- */
function buildRoster() {
  $('#rLast').value = S.last; $('#rTeams').value = S.teams;
  const g = $('#rGrid'); g.innerHTML = '';
  g.style.gridTemplateRows = `repeat(${Math.ceil(S.last / 5)}, auto)`;
  for (const n of nums()) {
    const row = document.createElement('div');
    row.className = 'rRow' + (isLead(n) ? ' lead' : '') + (S.absent[n] ? ' out' : '');
    row.innerHTML = `<span class="no">${n}</span><input data-n="${n}" placeholder="${isLead(n) ? n + '조 조장' : ''}" value="${esc(S.names[n] || '')}"><button>불참</button>`;
    const inp = row.querySelector('input');
    inp.oninput = () => { S.names[n] = inp.value; save(); count(); };
    inp.onkeydown = (e) => {
      if (e.key === 'Enter' || (e.key === 'ArrowDown')) { e.preventDefault(); g.querySelector(`input[data-n="${n + 1}"]`)?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); g.querySelector(`input[data-n="${n - 1}"]`)?.focus(); }
    };
    row.querySelector('button').onclick = () => {
      if (S.absent[n]) delete S.absent[n]; else S.absent[n] = 1;
      row.classList.toggle('out', !!S.absent[n]); save(); count();
    };
    g.appendChild(row);
  }
  count();
}
function count() {
  const p = present();
  $('#rCount').textContent = `참석 ${p.length}명 · 이름 ${p.filter((n) => nameOf(n)).length}명 입력`;
}
$('#rLast').onchange = () => {
  const v = Math.max(S.teams + 1, Math.min(120, +$('#rLast').value || 50));
  const assigned = Object.keys(S.team).filter((n) => +n > v);
  if (assigned.length && !confirm(`${v}번 뒤 번호 중 이미 조 배정된 사람이 있습니다. 줄일까요?`)) { $('#rLast').value = S.last; return; }
  assigned.forEach((n) => delete S.team[n]);
  S.last = v; save(); buildRoster();
};
$('#rTeams').onchange = () => {
  const v = Math.max(2, Math.min(12, +$('#rTeams').value || 7));
  if (v !== S.teams && Object.keys(S.team).length && !confirm('조 수를 바꾸면 조 배정과 발표 순서를 지웁니다. 바꿀까요?')) { $('#rTeams').value = S.teams; return; }
  if (v !== S.teams) { S.team = {}; S.order = []; }
  S.teams = v; save(); buildRoster();
};
$('#rClear').onclick = () => { if (confirm('입력한 이름과 불참 표시를 모두 지울까요?')) { S.names = {}; S.absent = {}; save(); buildRoster(); } };
$('#rPaste').onclick = () => { $('#pasteTxt').value = ''; $('#pasteDlg').showModal(); };
$('#pasteNo').onclick = () => $('#pasteDlg').close();
$('#pasteOk').onclick = () => {
  let k = 0;
  for (const line of $('#pasteTxt').value.split('\n')) {
    const m = line.trim().match(/^(\d+)[\s.,:)\-번]*(.+)$/);
    if (m && +m[1] >= 1) { const n = +m[1]; if (n > S.last) S.last = n; S.names[n] = m[2].trim(); k++; }
  }
  save(); $('#pasteDlg').close(); buildRoster(); alert(`${k}명 넣었습니다.`);
};

/* ---------------- 조 배정 (로터리 추첨기) ---------------- */
let auto = false;
function teamCounts() {
  const c = Array(S.teams + 1).fill(0);
  for (const n of present()) if (isLead(n) || S.team[n]) c[isLead(n) ? n : S.team[n]]++;
  return c;
}
const teamPool = () => present().filter((n) => !isLead(n) && !S.team[n]);
async function enterTeams() {
  loading(true);
  const { lottoView } = await import('./lotto.js?v=1');
  const members = present().filter((n) => !isLead(n));
  game = await lottoView({ mode: 'teams', balls: members, teams: S.teams, placed: S.team, leaders: nums().filter(isLead) });
  setView(game); loading(false);
  game.onLayout = layoutBoard;
  plan = null;
  buildBoard();
  teamsInfo();
}
function buildBoard() {
  const b = $('#tBoard'); b.innerHTML = '';
  for (let t = 1; t <= S.teams; t++) {
    const col = document.createElement('div'); col.className = 'tCol'; col.id = 'tc' + t;
    const ms = present().filter((n) => (isLead(n) ? n === t : S.team[n] === t));
    col.innerHTML = ms.map((n) => `<div class="nm${isLead(n) ? ' lead' : ''}">${labelHTML(n)}</div>`).join('');
    b.appendChild(col);
  }
  layoutBoard();
}
function layoutBoard() {
  if (!game?.tubeX) return;
  const xs = game.tubeX(); const w = xs.length > 1 ? Math.min(190, (xs[1] - xs[0]) * 0.94) : 150;
  $('#tBoard').style.top = (game.tubeY() + 6) + 'px';
  xs.forEach((x, i) => { const c = $('#tc' + (i + 1)); if (c) { c.style.left = x + 'px'; c.style.setProperty('--cw', w + 'px'); } });
}
// 한 조씩: 남은 사람을 미리 고르게 나눠 두고(plan), 조 번호 순서로 공개
let plan = null;
function makePlan() {
  const c = teamCounts(); plan = {};
  for (const n of shuffle(teamPool())) {
    const min = Math.min(...c.slice(1));
    const t = pick(c.map((v, i) => i).filter((i) => i > 0 && c[i] === min));
    c[t]++; (plan[t] ||= []).push(n);
  }
}
function nextTeam() {
  const pool = new Set(teamPool());
  if (plan) for (const t in plan) plan[t] = plan[t].filter((n) => pool.has(n));
  if (!plan || !Object.values(plan).some((a) => a.length)) { if (!pool.size) return 0; makePlan(); }
  for (let t = 1; t <= S.teams; t++) if (plan[t]?.length) return t;
  return 0;
}
function teamsInfo() {
  const left = teamPool().length, t = left ? nextTeam() : 0;
  $('#tLeft').textContent = left ? `남은 공 ${left}개` : '모두 배정 완료';
  $('#tOne').disabled = !left || (busy && !auto);
  $('#tOne').textContent = t ? `${t}조 뽑기` : '다음 조 뽑기';
  $('#tAuto').disabled = !left && !auto;
  $('#tAuto').textContent = auto ? '멈추기' : '끝까지 자동';
}
async function drawTeamGroup() {
  const t = nextTeam(); if (!t) return false;
  const ns = plan[t]; plan[t] = [];
  const k0 = teamCounts()[t];
  call('', `${t}조`, '', { small: true });
  const tags = $('#tags');
  await game.drawGroup(ns, t, k0, (pts) => {
    tags.querySelectorAll('.tagBig').forEach((e) => e.remove());
    if (pts) pts.forEach((p, i) => { const d = document.createElement('div'); d.className = 'tagBig'; d.innerHTML = labelHTML(ns[i]); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; tags.appendChild(d); });
  });
  hideCall();
  ns.forEach((n) => (S.team[n] = t)); save();
  const col = $('#tc' + t);
  if (col) for (const n of ns) { const d = document.createElement('div'); d.className = 'nm new'; d.innerHTML = labelHTML(n); col.appendChild(d); }
  return true;
}
async function teamsDone() {
  game.mix(false); $('#tMix').textContent = '섞기';
  snd.fanfare(); confetti(); call('', '조 배정 완료', `${S.teams}개 조 · ${present().length}명`, { ms: 7000 });
}
async function startMix() { if (!game.mixing) { game.mix(true); $('#tMix').textContent = '섞기 멈춤'; await wait(1.2); } }
$('#tMix').onclick = () => { game?.mix?.(!game.mixing); $('#tMix').textContent = game?.mixing ? '섞기 멈춤' : '섞기'; };
$('#tOne').onclick = async () => {
  if (busy || !game) return; busy = true; teamsInfo();
  const g0 = game;
  await startMix(); await drawTeamGroup();
  busy = false;
  if (game === g0) { teamsInfo(); if (!teamPool().length) teamsDone(); }
};
$('#tAuto').onclick = async () => {
  if (auto) { auto = false; teamsInfo(); return; }
  if (busy || !game) return;
  auto = true; busy = true; teamsInfo();
  const g0 = game;
  await startMix();
  while (auto && game === g0 && teamPool().length) { await drawTeamGroup(); if (game === g0) teamsInfo(); }
  auto = false; busy = false;
  if (game === g0) { teamsInfo(); if (!teamPool().length) teamsDone(); }
};
$('#tReset').onclick = async () => {
  if (busy || !confirm('조 배정을 모두 지우고 처음부터 다시 할까요?')) return;
  S.team = {}; plan = null; save(); await go('teams');
};

/* ---------------- 발표 순서 (자동차 레이스) ---------------- */
async function enterOrder() {
  loading(true);
  const { raceView } = await import('./race.js?v=1');
  game = await raceView({ teams: S.teams, leaderName: (t) => nameOf(t) });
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
const WAYS = { wheel: ['./wheel.js?v=1', 'wheelView'], fish: ['./fish.js?v=1', 'fishView'], claw: ['./claw.js?v=1', 'clawView'], lotto: ['./lotto.js?v=1', 'lottoView'] };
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
  S.way = b.dataset.w; save(); busy = true; hideCall(); await loadWay(); busy = false;
}));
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
  const cur = S.prizes[S.sel];
  $('#pGo').disabled = !cur || cur.w.every(Boolean) || !prizePool().length;
  $('#pGo').textContent = cur && !cur.w.every(Boolean) ? `${cur.name} 뽑기` : '경품을 고르세요';
}
$('#pGo').onclick = async () => {
  if (busy || !game) return;
  const p = S.prizes[S.sel]; const k = p.w.indexOf(null); if (k < 0) return;
  const pool = prizePool(); if (!pool.length) return;
  busy = true; $('#pGo').disabled = true; hideCall();
  const n = pick(pool);
  await game.play(n);
  p.w[k] = n; save();
  snd.fanfare(); confetti();
  call(`${p.name} 당첨`, nameOf(n) || `${n}번`, nameOf(n) ? `${n}번` : '', {});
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
window.__app = { S, go, save, present, teamPool, prizePool, get game() { return game; } };
go(location.hash.slice(1) || 'home');
