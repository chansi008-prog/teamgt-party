// 팀GT 페어웰 파티 진행 파일: 조 안내(미리 받은 명단) · 조 현황 · 발표 순서 · 스피치 · 경품 추첨(이름)
import { setView, shuffle, pick, wait, setLabeler } from './stage.js?v=43';
import { snd, unlock, soundOn, setSound, speechMusic } from './sound.js?v=43';
import { call, hideCall, confetti, fireworks } from './fx.js?v=43';
import * as sync from './sync.js?v=43';
import { stars_ } from './stars.js?v=43';
import * as bgm from './bgm.js?v=43';

export const VERSION = '1.3';
const PRIZES = ['키친타올', '온면', '한알육수세트', '전통김', '올리브유', '포도씨유', '미역세트', '물티슈', '로션티슈', '롤티슈'];
const KEY = 'tgt-party-v2';
const $ = (s) => document.querySelector(s);
const TEAM_COLORS = ['#e8402a', '#2f6bff', '#1fae5b', '#ff8a00', '#9b5cff', '#ff5fa8', '#00c2c7', '#d9a93f', '#7b8796', '#7b5230', '#8fd14f', '#3a3f4a'];
const tColor = (t) => TEAM_COLORS[(t - 1) % TEAM_COLORS.length];

/* ---------------- 저장되는 상태 ---------------- */
// people: 조원 명단 [{id, name, team, lead}] — 미리 받은 명단을 넣고 현장에서 고침. absent: 경품 때 자리에 없는 사람(id)
function fresh() {
  return { teams: 7, people: [], pid: 1, absent: {}, order: [], prizes: PRIZES.map((name) => ({ name, w: [null, null] })), way: 'wheel', sel: 0, per: 2 };
}
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
if (!saved.people) { delete saved.team; delete saved.hist; delete saved.last; delete saved.expect; saved.absent = {}; if (saved.prizes) saved.prizes.forEach((p) => (p.w = p.w.map(() => null))); }   // 예전 번호 방식 기록은 버림
export const S = Object.assign(fresh(), saved);
export const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const byId = (id) => S.people.find((p) => p.id === id);
export const present = () => S.people.filter((p) => !S.absent[p.id]).map((p) => p.id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const label = (id) => { const p = byId(id); return p ? `${p.team}조 ${p.name}` : '(명단에서 빠짐)'; };
const labelHTML = (id) => { const p = byId(id); return p ? `<small>${p.team}조</small> ${esc(p.name)}` : '<small>명단에서 빠짐</small>'; };
const fullBag = () => Array.from({ length: S.teams }, (_, i) => i + 1);
const members = (t) => S.people.filter((p) => p.team === t).sort((a, b) => (b.lead ? 1 : 0) - (a.lead ? 1 : 0));
// 공·물고기·캡슐·룰렛 칸에는 이름이 보이게
setLabeler((id) => byId(id)?.name || String(id));
// 명단이 바뀔 때: 저장 + 다른 기기(입구 태블릿 ↔ 대회장 컴퓨터)로 보내기
const teamState = () => ({ teams: S.teams, people: S.people, pid: S.pid, absent: S.absent });
const changed = () => { save(); sync.push(teamState()); };

/* ---------------- 화면 이동 ---------------- */
let screen = 'home', game = null, busy = false, spMusic = null;
const TITLES = { board: '조 현황', teams: '조 안내', order: '발표 순서', prize: '경품 추첨' };
const root = document.documentElement;
async function go(id) {
  if (busy) return;
  unlock();
  hideCall();
  game?.leave?.(); game = null;
  if (id !== 'speech') { spMusic?.stop(); spMusic = null; }
  setView(null);
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.className = id === 'home' ? 'home' : id === 'speech' || id === 'sponsor' || id === 'host' ? 'speechMode' : id === 'prize' ? 'prizeMode' : '';
  $('#barTitle').textContent = TITLES[id] || '';
  $('#tags').innerHTML = '';
  screen = id;
  stars_(id === 'home' || id === 'sponsor' || id === 'host', $('#' + id));
  $('#sponsor').classList.remove('talk'); $('#host').classList.remove('talk');
  if (id === 'home') { homeInfo(); root.classList.remove('menuOn'); }
  if (id === 'teams') await enterTeams();
  if (id === 'order') await enterOrder();
  if (id === 'prize') await enterPrize();
  if (id === 'speech') enterSpeech();
  if (id === 'board') drawBoard();
  // 배경 음악: 표지·조 현황·경품·스피치는 화면별 유튜브, 레이스는 앱의 록 리프, 조 배정(입구 태블릿)은 없음
  // 스폰서 스피치: 리더 스피치 음악은 끄고, 등장 음악이 있으면 그것만 한 번
  // 호스트 소개도 같은 방식 (호스트 등장 음악)
  if (id === 'sponsor' || id === 'host') { spMusic?.stop(); spMusic = null; if (bgm.ownLink(id)) bgm.play(id, true, true); else bgm.stop(); }
  else if (id === 'speech') { if (bgm.hasLink(id)) { spMusic?.stop(); spMusic = null; bgm.play(id); } else { bgm.stop(); spMusic ||= speechMusic('canon'); } }
  else if (id === 'order' || id === 'teams') bgm.stop();
  else bgm.play(id);
}
document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { root.classList.remove('menuOn'); go(b.dataset.go); }));

/* 키보드 진행: ESC = 표지, 숫자 = 진행표 순서대로 화면 이동 (1 식전 영상·5 스폰서 랩업·7 다과 영상은 준비 중) */
const KEYS = { 2: 'board', 3: 'order', 4: 'speech', 5: 'sponsor', 6: 'prize', 8: 'teams', 9: 'host' };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('#prizeDlg').open || $('#bgmDlg').open || $('#rosterDlg').open) return;
  if (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') { e.preventDefault(); openBgm(); return; }
  if (screen === 'home' && (e.key === 'b' || e.key === 'B' || e.key === 'ㅠ')) { e.preventDefault(); toggleCover(); return; }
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
  const n = S.people.length;
  $('#mBoard').textContent = n ? `${n}명 · ${S.teams}개 조` : '명단을 넣으면 조별로';
  $('#mTeams').textContent = n ? '이름으로 내 조 찾기' : '명단 넣기';
  // 발표 순서: 앞줄 4개 조, 뒷줄 3개 조 (조 이름 중간에서 줄이 바뀌지 않게)
  const half = Math.ceil(S.order.length / 2), line = (a) => a.map((t) => `<span class="nw">${t}조</span>`).join(' · ');
  $('#mOrder').innerHTML = S.order.length ? `${line(S.order.slice(0, half))}<br>${line(S.order.slice(half))}` : `${S.teams}개 조 자동차 레이스`;
  const won = S.prizes.reduce((a, p) => a + p.w.filter(Boolean).length, 0);
  $('#mPrize').textContent = won ? `${won}/${totalSlots()}명 당첨` : '룰렛 · 낚시 · 인형 뽑기 · 추첨기';
}

/* ---------------- 조 현황 (대회장 화면): 조별 이름. 명단을 고치면 실시간 반영 ---------------- */
function drawBoard() {
  const b = $('#bBoard'), most = Math.max(1, ...fullBag().map((t) => members(t).length));
  b.style.setProperty('--cols', S.teams); b.style.setProperty('--n', most);
  b.innerHTML = fullBag().map((t) => {
    const ms = members(t);
    return `<div class="tCol" style="--tc:${tColor(t)}"><div class="tHead">${t}조<small>${ms.length}명</small></div>
      <div class="chips">${ms.map((p) => `<div class="chip${p.lead ? ' lead' : ''}">${esc(p.name)}${p.lead ? '<i>조장</i>' : ''}</div>`).join('')}</div></div>`;
  }).join('');
  $('#bCount').textContent = S.people.length ? `모두 ${S.people.length}명` : '명단이 비어 있습니다 — 아래 "명단 편집"에서 넣어 주세요';
  syncInfo();
}
function syncInfo() {
  const t = `실시간 연결: ${sync.status} · 연결 코드 ${sync.getCode()}`;
  document.querySelectorAll('.syncInfo').forEach((el) => (el.textContent = t));
}
// 다른 기기에서 고친 명단이 들어옴
function onRemote(v) {
  Object.assign(S, { teams: v.teams || S.teams, people: v.people, pid: Math.max(S.pid, v.pid || 1), absent: v.absent });
  save(); refresh();
}
function refresh() {
  if (screen === 'board') drawBoard();
  else if (screen === 'teams') findTeam();
  else if (screen === 'home') homeInfo();
  else if (screen === 'prize' && !busy) drawPrizeList();
  if ($('#rosterDlg').open && !$('#rosterDlg').contains(document.activeElement)) drawRoster();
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
// 스폰서·호스트 화면: 말씀 시작이면 사진·별·큰 제목이 사라지고 어두운 화면 (사람에게 빛이 비치지 않게), 다시 누르면 사진
function talkToggle(id) {
  const el = $('#' + id), talk = el.classList.toggle('talk');
  if (talk) { bgm.stop(3000); spMusic?.stop(); spMusic = null; setTimeout(() => { if (screen === id && el.classList.contains('talk')) stars_(false); }, 1600); }
  else stars_(true, el);
}
addEventListener('keydown', (e) => {
  if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const next = ['Space', 'ArrowRight', 'ArrowDown', 'Enter'].includes(e.code), prev = ['ArrowLeft', 'ArrowUp'].includes(e.code);
  if (screen === 'host') { if (next) { e.preventDefault(); talkToggle('host'); } return; }   // 스페이스바 = 말씀 시작 ↔ 사진
  if (screen === 'sponsor') {   // ← 리더 스피치 마지막 조로, 스페이스바 = 음악 서서히 끄기 (스폰서님 말씀 시작)
    if (prev) { e.preventDefault(); go('speech'); }
    if (next) {   // 스페이스바: 말씀 시작 ↔ 사진 다시 보기
      e.preventDefault(); talkToggle('sponsor');
    }
    return;
  }
  if (screen !== 'speech') return;
  const last = $('#spList').querySelectorAll('li').length - 1;
  if (next) { e.preventDefault(); if (S.spAt >= last) go('sponsor'); else spSet(S.spAt + 1); }   // 마지막 조 다음 = 스폰서 스피치
  if (prev) { e.preventDefault(); spSet(S.spAt - 1); }
});

/* ---------------- 조 안내 (입구 태블릿): 이름을 치면 몇 조인지 크게 ----------------
   명단은 미리 받은 것을 넣고, 현장에서 고치거나 추가 (명단 편집). 초성(ㅎㄱㄷ)으로도 찾음 */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const cho = (s) => [...s].map((c) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
function enterTeams() {
  $('#gQ').value = ''; findTeam();
  $('#tCode').value = sync.getCode(); syncInfo();
  setTimeout(() => $('#gQ').focus(), 50);
}
function findTeam() {
  const q = norm($('#gQ').value), box = $('#gRes');
  $('#gCount').textContent = S.people.length ? `명단 ${S.people.length}명 · ${S.teams}개 조` : '명단이 비어 있습니다. "명단 편집"에서 넣어 주세요.';
  if (!q) { box.innerHTML = `<div class="gHint">이름을 입력하면 조가 나옵니다</div>`; return; }
  const isCho = /^[ㄱ-ㅎ]+$/.test(q);
  const hit = S.people.filter((p) => { const n = norm(p.name); return isCho ? cho(n).includes(q) : n.includes(q); })
    .sort((a, b) => (norm(a.name) === q ? -1 : 0) - (norm(b.name) === q ? -1 : 0) || a.name.localeCompare(b.name, 'ko'));
  if (!hit.length) { box.innerHTML = `<div class="gHint">명단에 없는 이름입니다<br><small>진행 요원에게 말씀해 주세요 (명단 편집에서 추가)</small></div>`; return; }
  box.className = hit.length === 1 ? 'one' : '';
  box.innerHTML = hit.slice(0, 8).map((p) => `<div class="gCard" style="--tc:${tColor(p.team)}"><span class="nm">${esc(p.name)}${p.lead ? '<i>조장</i>' : ''}</span><span class="tm">${p.team}<small>조</small></span></div>`).join('')
    + (hit.length > 8 ? `<div class="gHint"><small>${hit.length - 8}명 더 있습니다. 이름을 더 입력해 주세요</small></div>` : '');
}
$('#gQ').oninput = findTeam;
$('#gQ').onkeydown = (e) => { if (e.key === 'Escape') { $('#gQ').value = ''; findTeam(); e.stopPropagation(); } };
$('#gClear').onclick = () => { $('#gQ').value = ''; findTeam(); $('#gQ').focus(); };
$('#tCode').onchange = () => {
  const v = $('#tCode').value.replace(/\D/g, '');
  if (v.length !== 6) { alert('연결 코드는 숫자 6자리입니다. 입구 태블릿과 대회장 컴퓨터에 같은 코드를 넣어 주세요.'); $('#tCode').value = sync.getCode(); return; }
  sync.setCode(v); syncInfo();
};

/* ---------------- 명단 편집: 붙여넣기 · 추가 · 조 바꾸기 · 삭제 (바로 저장되고 다른 기기에도 반영) ---------------- */
function openRoster() { $('#rTeamsN').value = S.teams; fillTeamSel($('#rTeam')); drawRoster(); $('#rosterDlg').showModal(); setTimeout(() => $('#rName').focus(), 50); }
const teamOpts = (sel) => fullBag().map((t) => `<option value="${t}"${t === sel ? ' selected' : ''}>${t}조</option>`).join('');
function fillTeamSel(el) { const v = +el.value || 1; el.innerHTML = teamOpts(Math.min(v, S.teams)); }
function drawRoster() {
  $('#rCount').textContent = `${S.people.length}명 · ${S.teams}개 조`;
  $('#rList').innerHTML = fullBag().map((t) => {
    const ms = members(t);
    return `<div class="rGrp" style="--tc:${tColor(t)}"><div class="rGh">${t}조 <small>${ms.length}명</small></div>${ms.map((p) => `<div class="rRow" data-id="${p.id}">
      <input class="nm" value="${esc(p.name)}"><select class="tm">${teamOpts(p.team)}</select>
      <label class="ld"><input type="checkbox"${p.lead ? ' checked' : ''}> 조장</label><button class="del" title="삭제">삭제</button></div>`).join('') || '<div class="rEmpty">아직 없음</div>'}</div>`;
  }).join('');
  $('#rList').querySelectorAll('.rRow').forEach((row) => {
    const p = byId(+row.dataset.id); if (!p) return;
    row.querySelector('.nm').onchange = (e) => { const v = e.target.value.trim(); if (!v) { e.target.value = p.name; return; } p.name = v; changed(); drawRoster(); };
    row.querySelector('.tm').onchange = (e) => { p.team = +e.target.value; changed(); drawRoster(); };
    row.querySelector('.ld input').onchange = (e) => { p.lead = e.target.checked; changed(); drawRoster(); };
    row.querySelector('.del').onclick = () => { if (!confirm(`${p.team}조 ${p.name} — 명단에서 지울까요?`)) return; S.people = S.people.filter((x) => x !== p); changed(); drawRoster(); };
  });
}
function addPerson(name, team, lead = false) { S.people.push({ id: S.pid++, name, team, lead }); }
$('#rAddBtn').onclick = () => {
  const name = $('#rName').value.trim(); if (!name) { $('#rName').focus(); return; }
  const team = +$('#rTeam').value || 1;
  if (S.people.some((p) => p.name === name) && !confirm(`"${name}"이(가) 이미 명단에 있습니다. 같은 이름으로 한 명 더 넣을까요?`)) return;
  addPerson(name, team, $('#rLead').checked); changed();
  $('#rName').value = ''; $('#rLead').checked = false; drawRoster(); $('#rName').focus();
};
$('#rName').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#rAddBtn').click(); } };
// 붙여넣기: 한 줄에 한 명 — "홍길동 3", "홍길동, 3조", "3조 홍길동 조장", 엑셀 두 칸(이름⇥조) 모두 됨
function parseRoster(text) {
  const out = [], bad = [];
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim(); if (!line) continue;
    const lead = /조장|리더|★/.test(line); line = line.replace(/조장|리더|★/g, ' ');
    const m = line.match(/(\d{1,2})\s*조?/);
    const team = m ? +m[1] : 0;
    const name = (m ? line.replace(m[0], ' ') : line).replace(/[,\t|;:/()\[\]-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name || !team) { bad.push(raw.trim()); continue; }
    out.push({ name, team, lead });
  }
  return { out, bad };
}
function applyPaste(replace) {
  const { out, bad } = parseRoster($('#rText').value);
  if (!out.length) { alert('읽을 수 있는 줄이 없습니다. 한 줄에 "이름 조" 형식으로 넣어 주세요. 예) 홍길동 3'); return; }
  const top = Math.max(...out.map((p) => p.team));
  let msg = `${out.length}명을 ${replace ? '새 명단으로 바꿉니다 (지금 명단은 지워짐)' : '명단 뒤에 추가합니다'}.`;
  if (top > S.teams) msg += `\n조 수가 ${S.teams}개 → ${top}개로 늘어납니다.`;
  if (bad.length) msg += `\n\n읽지 못한 줄 ${bad.length}개 (빼고 진행):\n${bad.slice(0, 6).join('\n')}`;
  if (!confirm(msg)) return;
  if (replace) { S.people = []; S.absent = {}; }
  out.forEach((p) => addPerson(p.name, p.team, p.lead));
  if (top > S.teams) { S.teams = Math.min(12, top); S.order = []; }
  changed(); $('#rText').value = ''; $('#rTeamsN').value = S.teams; fillTeamSel($('#rTeam')); drawRoster();
}
$('#rReplace').onclick = () => applyPaste(true);
$('#rAppend').onclick = () => applyPaste(false);
$('#rTeamsN').onchange = () => {
  const v = Math.max(2, Math.min(12, +$('#rTeamsN').value || 7)), top = Math.max(0, ...S.people.map((p) => p.team));
  if (v < top) { alert(`${top}조에 사람이 있어서 ${top}개보다 줄일 수 없습니다. 먼저 그 사람들의 조를 바꿔 주세요.`); $('#rTeamsN').value = S.teams; return; }
  if (v !== S.teams) { S.teams = v; S.order = []; changed(); fillTeamSel($('#rTeam')); drawRoster(); }
};
$('#rClose').onclick = () => { $('#rosterDlg').close(); refresh(); };
$('#rosterDlg').addEventListener('close', refresh);
$('#gEdit').onclick = openRoster;
$('#bEdit').onclick = openRoster;
$('#tReset').onclick = () => {
  if (!confirm('명단을 모두 지울까요? (입구 태블릿·대회장 컴퓨터 모두에서 지워집니다)')) return;
  S.people = []; S.absent = {}; changed(); findTeam();
};

/* ---------------- 발표 순서 (자동차 레이스) ---------------- */
async function enterOrder() {
  loading(true);
  const { raceView } = await import('./race.js?v=43');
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
const WAYS = { wheel: ['./wheel.js?v=43', 'wheelView'], fish: ['./fish.js?v=43', 'fishView'], claw: ['./claw.js?v=43', 'clawView'], lotto: ['./lotto.js?v=43', 'lottoView'] };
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
        S.absent[n] = 1; changed(); S.prizes[i].w[+w.dataset.k] = null; S.sel = i; save(); drawPrizeList(); loadWay();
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
  call(`${p.name} 당첨`, ns.map((n) => labelHTML(n)).join('<i class="dot">·</i>'), '', { win: true });
  if (p.w.every(Boolean)) { const nx = S.prizes.findIndex((q) => !q.w.every(Boolean)); if (nx >= 0) S.sel = nx; save(); }
  busy = false; drawPrizeList();
};
$('#pReset').onclick = async () => {
  if (busy || !confirm('경품 당첨 기록을 모두 지울까요? (경품 목록과 불참 표시는 그대로)')) return;
  if (Object.keys(S.absent).length && confirm('불참 표시도 지울까요?')) { S.absent = {}; changed(); }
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
window.__app = { S, go, save, present, prizePool, changed, get game() { return game; } };
go(location.hash.slice(1) || 'home');

/* ---------------- 배경 음악 설정 (M 키 또는 표지 메뉴의 ♪) ---------------- */
function openBgm() {
  const c = bgm.getCfg();
  $('#bgRows').innerHTML = bgm.SLOTS.map((s) => `<div class="bgRow" data-id="${s.id}"><span><b>${s.key}</b> ${s.name}${s.note ? `<small>${s.note}</small>` : ''}</span>
    <div class="bgIn"><input data-id="${s.id}" type="url" placeholder="유튜브 링크" value="${(c.links[s.id] || '').replace(/"/g, '&quot;')}"><button class="ghost bgFile" type="button">♪ 내 파일</button><input type="file" accept="audio/*,video/*,.mp3,.m4a,.wav,.mov,.mp4" hidden></div>
    <div class="bgSt"><i></i><em></em></div></div>`).join('');
  const check = (row) => {
    const inp = row.querySelector('input[type=url]'), i = row.querySelector('i'), em = row.querySelector('em'), f = bgm.fileName(row.dataset.id);
    const v = inp.value.trim(), L = bgm.parse(v);
    i.textContent = !v ? '' : L ? (L.list ? '✓ 플레이리스트' : '✓ 영상 1개 반복') + (f ? ' (파일이 우선)' : '') : '링크를 확인해 주세요'; i.className = v && !L ? 'bad' : '';
    em.innerHTML = f ? `♪ ${esc(f)} <button class="mini bgDel" type="button">파일 빼기</button>` : '';
    row.classList.toggle('hasFile', !!f);
    em.querySelector('.bgDel')?.addEventListener('click', async () => { await bgm.removeFile(row.dataset.id); check(row); });
  };
  $('#bgRows').querySelectorAll('.bgRow').forEach((row) => {
    const pick = row.querySelector('input[type=file]');
    row.querySelector('input[type=url]').oninput = () => check(row);
    row.querySelector('.bgFile').onclick = () => pick.click();
    pick.onchange = async () => {
      const f = pick.files[0]; if (!f) return;
      row.querySelector('em').textContent = '넣는 중…';
      try { await bgm.setFile(row.dataset.id, f); } catch (e) { alert('파일을 넣지 못했습니다: ' + e.message); }
      pick.value = ''; check(row);
    };
    check(row);
  });
  $('#bgVol').value = c.vol; $('#bgVolV').textContent = c.vol; $('#bgShuf').checked = !!c.shuffle;
  $('#bgNow').textContent = bgm.nowTitle() ? '지금 나오는 곡: ' + bgm.nowTitle() : '';
  $('#bgmDlg').showModal();
}
$('#bgVol').oninput = () => ($('#bgVolV').textContent = $('#bgVol').value);
$('#bgNo').onclick = () => $('#bgmDlg').close();
$('#bgOk').onclick = () => {
  const links = {}; $('#bgRows').querySelectorAll('input[type=url]').forEach((i) => { if (i.value.trim()) links[i.dataset.id] = i.value.trim(); });
  bgm.setCfg({ vol: +$('#bgVol').value, shuffle: $('#bgShuf').checked, links });
  $('#bgmDlg').close();
};
/* 표지 배경: 지난 페어웰 사진(흐리게) + 별  ↔  별만 (예전 표지). 이 기기에 기억 */
const COVER_KEY = 'tgt-cover';
function applyCover() {
  const photos = (localStorage.getItem(COVER_KEY) || 'photos') === 'photos';
  root.classList.toggle('coverPhotos', photos);
  $('#mCover').textContent = photos ? '표지: 사진 + 별' : '표지: 별만';
}
function toggleCover() { localStorage.setItem(COVER_KEY, root.classList.contains('coverPhotos') ? 'stars' : 'photos'); applyCover(); }
$('#mCover').onclick = (e) => { e.stopPropagation(); toggleCover(); };
applyCover();
$('#mBgm').onclick = (e) => { e.stopPropagation(); root.classList.remove('menuOn'); openBgm(); };
bgm.play('home');
