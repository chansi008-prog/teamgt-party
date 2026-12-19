// 팀GT 페어웰 파티 진행 파일: 조 안내(미리 받은 명단) · 조 현황 · 발표 순서 · 스피치 · 경품 추첨(이름)
import { setView, shuffle, pick, wait, setLabeler, setSpeed } from './stage.js?v=69';
import { snd, unlock, soundOn, setSound, speechMusic, setTScale } from './sound.js?v=69';
import { call, hideCall, confetti, fireworks } from './fx.js?v=69';
import * as sync from './sync.js?v=69';
import { stars_ } from './stars.js?v=69';
import * as bgm from './bgm.js?v=69';
import * as vid from './video.js?v=69';

export const VERSION = '1.3';
// 경품 10종 × 2개 = 20개 (12/12 받은 목록 순서)
const PRIZES = ['키친타올', '미용티슈', '롤티슈', '물티슈', '미역세트', '전통김', '올리브유', '포도씨유', '한알육수세트', '온면'];
const PRIZE_VER = 2;
const KEY = 'tgt-party-v2';
const $ = (s) => document.querySelector(s);
const TEAM_COLORS = ['#e8402a', '#2f6bff', '#1fae5b', '#ff8a00', '#9b5cff', '#ff5fa8', '#00c2c7', '#d9a93f', '#7b8796', '#7b5230', '#8fd14f', '#3a3f4a'];
const tColor = (t) => TEAM_COLORS[(t - 1) % TEAM_COLORS.length];

/* ---------------- 저장되는 상태 ---------------- */
// people: 번호별 조 [{id: 번호, team}] — 이름은 쓰지 않음. 인원 수를 넣으면 랜덤 배정, 현장에서 고침. absent: 경품 때 자리에 없는 번호
function fresh() {
  return { teams: 7, people: [], pid: 1, absent: {}, order: [], prizes: PRIZES.map((name) => ({ name, w: [null, null] })), way: 'wheel', sel: 0, per: 2 };
}
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
if (!saved.people) { delete saved.team; delete saved.hist; delete saved.last; delete saved.expect; saved.absent = {}; if (saved.prizes) saved.prizes.forEach((p) => (p.w = p.w.map(() => null))); }   // 예전 번호 방식 기록은 버림
// 경품 목록이 바뀜: 아직 아무도 안 뽑았으면 새 목록으로, 뽑은 기록이 있으면 이름만 고침
if (saved.prizes && saved.pv !== PRIZE_VER) {
  if (saved.prizes.every((p) => p.w.every((x) => !x))) delete saved.prizes;
  else saved.prizes.forEach((p) => { if (p.name === '로션티슈') p.name = '미용티슈'; });
}
saved.pv = PRIZE_VER;
if (saved.people) saved.people = saved.people.map((p) => ({ id: +p.id, team: +p.team || 1 }));   // 예전 이름 명단의 이름은 버림
export const S = Object.assign(fresh(), saved);
// 발표 순서는 조 수와 맞을 때만 씀 (예전 7조 때 돌린 레이스 기록이 8조가 된 뒤에도 남아 있던 문제)
const orderOk = () => S.order.length === S.teams && new Set(S.order).size === S.teams && S.order.every((t) => t >= 1 && t <= S.teams);
if (!orderOk()) { S.order = []; S.spAt = 0; }
export const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const byId = (id) => S.people.find((p) => p.id === id);
export const present = () => S.people.filter((p) => !S.absent[p.id]).map((p) => p.id);
// 확인 창 (브라우저 기본 confirm/alert 대신 앱 안의 창: 어떤 브라우저에서도 똑같이 동작)
function ask(msg, { ok = '확인', cancel = '취소' } = {}) {
  return new Promise((res) => {
    const d = $('#askDlg');
    $('#askMsg').textContent = msg; $('#askOk').textContent = ok; $('#askNo').textContent = cancel;
    $('#askNo').hidden = cancel === null;
    const done = (v) => { d.onclose = null; d.close(); res(v); };
    $('#askOk').onclick = () => done(true); $('#askNo').onclick = () => done(false);
    d.onclose = () => res(false);   // Esc
    d.showModal(); setTimeout(() => $('#askOk').focus(), 30);
  });
}
const note = (msg) => ask(msg, { ok: '확인', cancel: null });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const label = (id) => { const p = byId(id); return p ? `${p.team}조 ${p.id}번` : `${id}번 (명단에서 빠짐)`; };
const labelHTML = (id) => { const p = byId(id); return p ? `<small>${p.team}조</small> ${p.id}<small>번</small>` : `${id}<small>번 · 명단에서 빠짐</small>`; };
const fullBag = () => Array.from({ length: S.teams }, (_, i) => i + 1);
const members = (t) => S.people.filter((p) => p.team === t).sort((a, b) => a.id - b.id);
// 공·물고기·캡슐·룰렛 칸에는 번호
setLabeler((id) => String(id));
// 명단이 바뀔 때: 저장 + 다른 기기(입구 태블릿 ↔ 대회장 컴퓨터)로 보내기
const teamState = () => ({ teams: S.teams, people: S.people, pid: S.pid, absent: S.absent });
const changed = () => { save(); sync.push(teamState()); };

/* ---------------- 화면 이동 ---------------- */
let screen = 'home', game = null, busy = false, spMusic = null, boardFrom = '';
const TITLES = { board: '조 현황', teams: '조 안내', order: '발표 순서', prize: '경품 추첨' };
const root = document.documentElement;
// back: 조 현황에서 보던 화면으로 돌아감 → 그 화면의 음악·말씀 중(어두운 화면) 상태를 그대로 둠
async function go(id, back = false) {
  if (busy) return;
  if (id === 'board' && screen !== 'board') boardFrom = screen === 'home' ? '' : screen;
  $('#bHome').textContent = id === 'board' && boardFrom ? '← 돌아가기' : '처음으로';
  unlock();
  hideCall();
  game?.leave?.(); game = null;
  if (id !== 'speech' && id !== 'board') { spMusic?.stop(); spMusic = null; }   // 조 현황은 앞 화면 음악을 그대로
  setView(null);
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.className = id === 'home' ? 'home' : id === 'snack' ? 'snackMode' : id === 'speech' || TALK.includes(id) ? 'speechMode' : id === 'prize' ? 'prizeMode' : '';
  $('#barTitle').textContent = TITLES[id] || '';
  $('#tags').innerHTML = '';
  screen = id;
  const talking = back && $('#' + id).classList.contains('talk');
  stars_(!talking && (id === 'home' || TALK.includes(id) || id === 'snack'), $('#' + id));
  if (!back && id !== 'board') TALK.forEach((t) => $('#' + t).classList.remove('talk'));   // 조 현황을 거쳐 돌아올 때는 말씀 중 화면 그대로
  if (id === 'home') { homeInfo(); root.classList.remove('menuOn'); }
  if (id === 'teams') await enterTeams();
  if (id === 'order') await enterOrder();
  if (id === 'prize') await enterPrize();
  $('#pAll')?.classList.remove('on');
  if (id === 'speech') enterSpeech();
  if (id === 'board') drawBoard();
  // 배경 음악: 표지·조 현황·경품·스피치는 화면별 유튜브, 레이스는 앱의 록 리프, 조 배정(입구 태블릿)은 없음
  // 리더 스피치: 들어오면 1조 입장 음악 (→ 다음 조 = 앞 조 퇴장 + 다음 조 입장 음악, 스페이스바 = 끄기)
  // 스폰서 스피치: 리더 스피치 음악은 끄고, 등장 음악이 있으면 그것만 한 번 (8조 퇴장 + 스폰서님 입장)
  // 호스트 소개도 같은 방식 (호스트 등장 음악)
  if (back) {}   // 돌아갈 때는 음악을 건드리지 않음 (조 현황에서 앞 화면 음악이 계속 나왔으므로)
  else if (TALK.includes(id)) { spMusic?.stop(); spMusic = null; if (bgm.ownLink(id)) bgm.play(id, true, true); else bgm.stop(); }
  else if (id === 'speech') spOn();
  else if (id === 'teams') bgm.stop();
  else if (id === 'board' && !bgm.ownLink('board')) {}   // 조 현황(잠깐 확인): 따로 넣은 곡이 없으면 앞 화면 음악이 끊기지 않고 계속
  else bgm.play(id);
}
document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { root.classList.remove('menuOn'); go(b.dataset.go); }));

/* 키보드 진행: ESC = 표지, 숫자 = 진행표 순서대로 화면 이동 (1 식전 영상은 준비 중) */
// 말씀하는 분 화면 (사진 → 스페이스바 = 말씀 시작: 사진·별이 사라지고 어둡게)
const TALK = ['host', 'guest', 'sponsor'];
// 숫자 = 식순: 0 표지 · 1 영상 · 2 호스트 · 3 발표 순서 · 4 스피치 · 5 경품 · 6 다과 / 7 조 현황 · 8 조 안내 · 9 스폰서 · G 축하 메시지
const KEYS = { g: 'guest', G: 'guest', 'ㅎ': 'guest', 2: 'host', 3: 'order', 4: 'speech', 5: 'prize', 6: 'snack', 7: 'board', 8: 'teams', 9: 'sponsor' };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('#prizeDlg').open || $('#bgmDlg').open || $('#rosterDlg').open || $('#askDlg').open) return;
  if (vid.isOpen()) { if (e.key === '1' || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); vid.close(); } return; }   // 영상이 나오는 동안 다른 키는 무시
  if (e.key === '1') { e.preventDefault(); playVid(); return; }
  if (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') { e.preventDefault(); openBgm(); return; }
  if (e.key === 'f' || e.key === 'F' || e.key === 'ㄹ') { e.preventDefault(); $('#bFull').click(); return; }   // F = 전체 화면 켜기·끄기
  if (screen === 'home' && (e.key === 'b' || e.key === 'B' || e.key === 'ㅠ')) { e.preventDefault(); toggleCover(); return; }
  // 조 현황: ESC·← ·Backspace 또는 보던 화면의 숫자 = 보던 화면으로 돌아가기
  if (screen === 'board' && boardFrom && (['Escape', 'ArrowLeft', 'Backspace'].includes(e.key) || KEYS[e.key] === boardFrom)) { e.preventDefault(); e.stopImmediatePropagation(); go(boardFrom, true); return; }
  if (screen === 'prize' && allOn() && (e.key === 'Escape' || e.key === 'l' || e.key === 'L' || e.key === 'ㅣ')) { e.preventDefault(); hideAll(); return; }
  if (screen === 'prize' && !busy && (e.key === 'l' || e.key === 'L' || e.key === 'ㅣ')) { e.preventDefault(); hideCall(); showAll(); return; }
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
$('#bHome').onclick = () => (screen === 'board' && boardFrom ? go(boardFrom, true) : go('home'));
$('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
const sndBtn = () => ($('#bSnd').textContent = soundOn ? '소리 켬' : '소리 끔');
$('#bSnd').onclick = () => { setSound(!soundOn); bgm.mute(!soundOn); sndBtn(); };
sndBtn(); bgm.mute(!soundOn);
function loading(on) { $('#loading').classList.toggle('on', on); }

function homeInfo() {
  const n = S.people.length;
  // 발표 순서: 앞줄 4개 조, 뒷줄 3개 조 (조 이름 중간에서 줄이 바뀌지 않게)
  const half = Math.ceil(S.order.length / 2), line = (a) => a.map((t) => `<span class="nw">${t}조</span>`).join(' · ');
  $('#mOrder').innerHTML = S.order.length ? `${line(S.order.slice(0, half))}<br>${line(S.order.slice(half))}` : `${S.teams}개 조 자동차 레이스`;
  const won = S.prizes.reduce((a, p) => a + p.w.filter(Boolean).length, 0);
  $('#mPrize').textContent = won ? `${won}/${totalSlots()}명 당첨` : '룰렛 · 낚시 · 인형 뽑기 · 추첨기 · 슬롯 · 선물';
}

/* ---------------- 조 현황 (대회장 화면): 조별 번호. 고치면 실시간 반영 ---------------- */
function drawBoard() {
  const b = $('#bBoard'), most = Math.max(1, ...fullBag().map((t) => members(t).length));
  b.style.setProperty('--cols', S.teams); b.style.setProperty('--n', most);
  b.innerHTML = fullBag().map((t) => {
    const ms = members(t);
    return `<div class="tCol" style="--tc:${tColor(t)}"><div class="tHead">${t}조<small>${ms.length}명</small></div>
      <div class="chips">${ms.map((p) => `<div class="chip">${p.id}</div>`).join('')}</div></div>`;
  }).join('');
  $('#bCount').textContent = S.people.length ? `모두 ${S.people.length}명` : '아직 배정 전입니다 — 아래 "인원·조 편집"에서 인원 수를 넣어 주세요';
  syncInfo();
}
function syncInfo() {
  const t = `실시간 연결: ${sync.status} · 연결 코드 ${sync.getCode()}`;
  document.querySelectorAll('.syncInfo').forEach((el) => (el.textContent = t));
}
// 다른 기기에서 고친 명단이 들어옴
function onRemote(v) {
  Object.assign(S, { teams: v.teams || S.teams, people: v.people, pid: Math.max(S.pid, v.pid || 1), absent: v.absent });
  if (!orderOk()) { S.order = []; S.spAt = 0; if (screen === 'speech') enterSpeech(); }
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
  $('#spList').querySelectorAll('li').forEach((li) => (li.onclick = () => { spSet(+li.dataset.i); if (spIsOn()) spOn(); }));
  spSet(S.spAt);
}
function spSet(i) {
  const li = $('#spList').querySelectorAll('li');
  S.spAt = Math.max(0, Math.min(li.length - 1, i)); save();
  li.forEach((el, k) => { el.classList.toggle('now', k === S.spAt); el.classList.toggle('done', k < S.spAt); });
}
// 리더 스피치 음악: 조가 오가는 동안만. 발표 순서마다 다른 곡(1번째 조 = 1번 곡 …), 같은 조로 돌아오면 그 곡을 끊긴 곳부터
function spOn() {
  if (bgm.hasLink('speech')) { spMusic?.stop(); spMusic = null; bgm.play('speech', false, false, S.spAt); }
  else { bgm.stop(); spMusic ||= speechMusic('canon'); }
}
function spOff() { bgm.stop(2500); spMusic?.stop(); spMusic = null; }
const spIsOn = () => bgm.isOn() || !!spMusic;
// 스폰서·호스트 화면: 말씀 시작이면 사진·별·큰 제목이 사라지고 어두운 화면 (사람에게 빛이 비치지 않게), 다시 누르면 사진
// 스폰서: 다시 누르면(말씀 끝, 퇴장) 등장 음악을 처음부터 한 번 더
function talkToggle(id) {
  const el = $('#' + id), talk = el.classList.toggle('talk');
  if (talk) { bgm.stop(3000); spMusic?.stop(); spMusic = null; setTimeout(() => { if (screen === id && el.classList.contains('talk')) stars_(false); }, 1600); }
  else { stars_(true, el); if (id !== 'host' && bgm.ownLink(id)) bgm.play(id, true, true); }
}
addEventListener('keydown', (e) => {
  if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || vid.isOpen()) return;
  const next = ['Space', 'ArrowRight', 'ArrowDown', 'Enter'].includes(e.code), prev = ['ArrowLeft', 'ArrowUp'].includes(e.code);
  if (screen === 'host') {   // 스페이스바 = 말씀 시작 ↔ 사진, → = 표지로
    if (e.code === 'ArrowRight') { e.preventDefault(); go('home'); }
    else if (next) { e.preventDefault(); talkToggle('host'); }
    return;
  }
  if (screen === 'guest') {   // 축하 메시지: ← 리더 스피치, 스페이스바·Enter = 말씀 시작 ↔ 사진(퇴장 음악), → = 스폰서 스피치
    if (prev) { e.preventDefault(); go('speech'); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); go('sponsor'); }
    else if (next) { e.preventDefault(); talkToggle('guest'); }
    return;
  }
  if (screen === 'sponsor') {   // ← 축하 메시지로, → 표지로, 스페이스바 = 음악 서서히 끄기 (스폰서님 말씀 시작)
    if (prev) { e.preventDefault(); go('guest'); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); go('home'); }
    else if (next) {   // 스페이스바: 말씀 시작 ↔ 사진 다시 보기
      e.preventDefault(); talkToggle('sponsor');
    }
    return;
  }
  if (screen !== 'speech') return;
  const last = $('#spList').querySelectorAll('li').length - 1;
  if (e.code === 'Space') { e.preventDefault(); if (spIsOn()) spOff(); else spOn(); return; }   // 스페이스바 = 음악 끄기(스피치 시작) ↔ 다시 켜기
  if (next) { e.preventDefault(); if (S.spAt >= last) go('guest'); else { spSet(S.spAt + 1); spOn(); } }   // → 다음 조 = 입장 음악. 마지막 조 다음 = 축하 메시지
  if (prev) { e.preventDefault(); spSet(S.spAt - 1); if (spIsOn()) spOn(); }   // ← 앞 조: 음악이 나오는 중이면 그 조의 곡으로
});

/* ---------------- 조 안내 (입구 태블릿): 번호를 치면 몇 조인지 크게 ----------------
   이름은 쓰지 않음. 인원 수를 넣으면 1~N번을 조마다 고르게(머릿수 차이 최대 1명) 랜덤 배정, 현장에서 고침 */
function enterTeams() {
  $('#gQ').value = ''; findTeam();
  $('#tCode').value = sync.getCode(); syncInfo();
  setTimeout(() => $('#gQ').focus(), 50);
}
function findTeam() {
  const q = $('#gQ').value.replace(/\D/g, ''), box = $('#gRes');
  $('#gCount').textContent = S.people.length ? `${S.people.length}명 · ${S.teams}개 조` : '아직 배정 전입니다. "인원·조 편집"에서 인원 수를 넣어 주세요.';
  box.className = '';
  if (!q) { box.innerHTML = `<div class="gHint">번호를 입력하면 조가 나옵니다</div>`; return; }
  const p = byId(+q);
  if (!p) { box.innerHTML = `<div class="gHint">${esc(q)}번은 명단에 없습니다<br><small>진행 요원에게 말씀해 주세요 (인원·조 편집에서 추가)</small></div>`; return; }
  box.className = 'one';
  box.innerHTML = `<div class="gCard" style="--tc:${tColor(p.team)}"><span class="nm">${p.id}<small>번</small></span><span class="tm">${p.team}<small>조</small></span></div>`;
}
$('#gQ').oninput = findTeam;
$('#gQ').onkeydown = (e) => { if (e.key === 'Escape') { $('#gQ').value = ''; findTeam(); e.stopPropagation(); } };
$('#gClear').onclick = () => { $('#gQ').value = ''; findTeam(); $('#gQ').focus(); };
$('#tCode').onchange = () => {
  const v = $('#tCode').value.replace(/\D/g, '');
  if (v.length !== 6) { note('연결 코드는 숫자 6자리입니다. 입구 태블릿과 대회장 컴퓨터에 같은 코드를 넣어 주세요.'); $('#tCode').value = sync.getCode(); return; }
  sync.setCode(v); syncInfo();
};

/* ---------------- 인원·조 편집: 인원 수 → 랜덤 배정, 한 명 추가, 조 옮기기, 빼기 (바로 저장, 다른 기기에도 반영) ---------------- */
// 1~(조 수)번은 조장: 1번 → 1조, 2번 → 2조 … 그대로. 나머지 번호는 섞어서 조마다 돌아가며 나눔.
// 남는 몇 명은 랜덤한 조로 → 조별 인원 차이는 최대 1명 (조장 포함)
function deal(n, teams) {
  const lead = Math.min(n, teams), out = Array.from({ length: lead }, (_, i) => ({ id: i + 1, team: i + 1 }));
  const rest = shuffle(Array.from({ length: n - lead }, (_, i) => lead + i + 1)), tOrder = shuffle(Array.from({ length: teams }, (_, i) => i + 1));
  rest.forEach((id, i) => out.push({ id, team: tOrder[i % teams] }));
  return out.sort((a, b) => a.id - b.id);
}
// 지금 인원이 가장 적은 조 중 하나 (랜덤)
function smallestTeam() {
  const cnt = fullBag().map((t) => members(t).length), lo = Math.min(...cnt);
  return pick(fullBag().filter((t, i) => cnt[i] === lo));
}
function openRoster() { $('#rNote').textContent = ''; $('#rN').value = S.people.length || ''; $('#rTeamsN').value = S.teams; drawRoster(); $('#rosterDlg').showModal(); setTimeout(() => $('#rN').focus(), 50); }
const teamOpts = (sel) => fullBag().map((t) => `<option value="${t}"${t === sel ? ' selected' : ''}>${t}조</option>`).join('');
function drawRoster() {
  const sizes = fullBag().map((t) => members(t).length);
  $('#rCount').textContent = S.people.length ? `${S.people.length}명 · ${S.teams}개 조 · 조별 ${Math.min(...sizes)}~${Math.max(...sizes)}명` : '아직 배정 전';
  $('#rList').innerHTML = !S.people.length ? '<div class="rEmpty">인원 수를 넣고 "랜덤 배정"을 누르세요</div>' : fullBag().map((t) => {
    const ms = members(t);
    return `<div class="rGrp" style="--tc:${tColor(t)}"><div class="rGh">${t}조 <small>${ms.length}명</small></div><div class="rNums">${ms.map((p) => `<div class="rNum" data-id="${p.id}">
      <b>${p.id}</b><select class="tm" title="조 옮기기">${teamOpts(p.team)}</select><button class="del" title="빼기">✕</button></div>`).join('') || '<div class="rEmpty">없음</div>'}</div></div>`;
  }).join('');
  $('#rList').querySelectorAll('.rNum').forEach((row) => {
    const p = byId(+row.dataset.id); if (!p) return;
    row.querySelector('.tm').onchange = (e) => { p.team = +e.target.value; changed(); drawRoster(); };
    row.querySelector('.del').onclick = async () => { if (!await ask(`${p.id}번(${p.team}조)을 명단에서 뺄까요?`)) return; S.people = S.people.filter((x) => x !== p); delete S.absent[p.id]; changed(); $('#rN').value = S.people.length; drawRoster(); };
  });
}
$('#rDeal').onclick = async () => {
  const n = Math.floor(+$('#rN').value), t = Math.max(2, Math.min(12, Math.floor(+$('#rTeamsN').value) || 7));
  if (!(n >= 1 && n <= 999)) { note('인원 수를 1~999 사이로 넣어 주세요.'); $('#rN').focus(); return; }
  const per = Math.floor(n / t), extra = n % t;
  let msg = `1~${Math.min(n, t)}번은 조장으로 1조~${Math.min(n, t)}조에 차례로,\n나머지 ${Math.max(0, n - t)}명은 랜덤으로 나눕니다.\n조별 ${per}명${extra ? ` (${extra}개 조는 ${per + 1}명)` : ''}.`;
  if (S.people.length) msg += '\n\n지금 배정은 모두 바뀝니다 (입구 태블릿에도 바로 반영).';
  if (!await ask(msg)) return;
  if (t !== S.teams) { S.teams = t; S.order = []; }
  S.people = deal(n, t); S.pid = n + 1; S.absent = {}; $('#rNote').textContent = '배정했습니다';
  changed(); drawRoster();
};
$('#rAddOne').onclick = () => {
  if (!S.people.length) { $('#rDeal').click(); return; }
  const id = Math.max(0, ...S.people.map((p) => p.id)) + 1, team = smallestTeam();
  S.people.push({ id, team }); S.pid = id + 1;
  changed(); $('#rN').value = S.people.length; drawRoster();
  $('#rNote').textContent = `${id}번 → ${team}조 (인원이 적은 조)`;
};
$('#rTeamsN').onchange = () => {
  const v = Math.max(2, Math.min(12, Math.floor(+$('#rTeamsN').value) || 7));
  $('#rTeamsN').value = v;
  if (v === S.teams) return;
  if (S.people.length) { note(`조 수를 ${v}개로 바꾸려면 "랜덤 배정"을 눌러 다시 나눠 주세요.`); return; }
  S.teams = v; S.order = []; changed(); drawRoster();
};
$('#rClose').onclick = () => { $('#rosterDlg').close(); refresh(); };
$('#rosterDlg').addEventListener('close', refresh);
$('#gEdit').onclick = openRoster;
$('#bEdit').onclick = openRoster;
$('#tReset').onclick = async () => {
  if (!await ask('조 배정을 모두 지울까요? (입구 태블릿·대회장 컴퓨터 모두에서 지워집니다)')) return;
  S.people = []; S.absent = {}; changed(); findTeam();
};

/* ---------------- 발표 순서 (자동차 레이스) ---------------- */
async function enterOrder() {
  loading(true);
  const { raceView } = await import('./race.js?v=69');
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
  if (S.order.length && !await ask('발표 순서를 다시 정할까요?')) return;
  busy = true; $('#oGo').disabled = true;
  bgm.stop(900);   // 레이스 중에는 앱의 록 리프만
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
  setTimeout(() => { if (screen === 'order' && !busy) bgm.play('order'); }, 3500);   // 팡파르가 끝나면 다시 배경 음악
};
$('#oReset').onclick = async () => { if (!busy && await ask('발표 순서 기록을 지울까요?')) { S.order = []; save(); drawOrderBoard([]); } };

/* ---------------- 경품 추첨 ---------------- */
const totalSlots = () => S.prizes.reduce((a, p) => a + p.w.length, 0);
const winners = () => new Set(S.prizes.flatMap((p) => p.w).filter(Boolean));
const prizePool = () => { const w = winners(); return present().filter((n) => !w.has(n)); };
async function enterPrize() {
  drawPrizeList();
  await loadWay();
}
const WAYS = { wheel: ['./wheel.js?v=69', 'wheelView'], fish: ['./fish.js?v=69', 'fishView'], claw: ['./claw.js?v=69', 'clawView'], lotto: ['./lotto.js?v=69', 'lottoView'], slot: ['./slot.js?v=69', 'slotView'], gift: ['./gift.js?v=69', 'giftView'] };
async function loadWay() {
  document.querySelectorAll('#pWays button').forEach((b) => b.classList.toggle('on', b.dataset.w === S.way));
  loading(true);
  game?.leave?.(); game = null; setView(null);
  const [file, fn] = WAYS[S.way];
  const mod = await import(file);
  game = await mod[fn]({ mode: 'single', balls: prizePool(), pool: prizePool(), teamOf: (id) => byId(id)?.team || 1, per: perNow() });
  setView(game); loading(false);
}
document.querySelectorAll('#pWays button').forEach((b) => (b.onclick = async () => {
  if (busy || S.way === b.dataset.w) return;
  S.way = b.dataset.w; save(); busy = true; hideCall(); await loadWay(); busy = false; drawPrizeList();
}));
// 한 번에 1명 / 2명 (룰렛은 항상 1명)
const perNow = () => (S.way === 'wheel' ? 1 : S.per);
document.querySelectorAll('#pPer button').forEach((b) => (b.onclick = () => { if (busy || S.way === 'wheel') return; S.per = +b.dataset.p; save(); game?.setPer?.(S.per); drawPrizeList(); }));
function drawPrizeList() {
  const l = $('#pList');
  l.innerHTML = S.prizes.map((p, i) => `<li data-i="${i}" class="${i === S.sel ? 'sel' : ''}${p.w.every(Boolean) ? ' done' : ''}"><div class="pn"><em>${String(i + 1).padStart(2, '0')}</em>${esc(p.name)}</div>${p.w.map((n, k) => `<div class="w${n ? ' on' : ''}" data-k="${k}">${n ? labelHTML(n) : `${k + 1}명째`}</div>`).join('')}</li>`).join('');
  l.querySelectorAll('li').forEach((li) => (li.onclick = async (e) => {
    if (busy) return;
    const i = +li.dataset.i, w = e.target.closest('.w');
    if (w && S.prizes[i].w[+w.dataset.k]) {
      const n = S.prizes[i].w[+w.dataset.k];
      if (await ask(`${label(n)} — 자리에 없나요?\n불참으로 표시하고 이 자리를 다시 뽑습니다.`)) {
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
  setSpeed(2); setTScale(0.5);   // 추첨 시간 절반: 동작·효과음 모두 2배속
  try { await game.play(ns); } finally { setSpeed(1); setTScale(1); }
  ns.forEach((n, i) => (p.w[empty[i]] = n)); save();
  bgm.duck(7000); snd.celebrate(); confetti(260); fireworks(7, { left: 0, right: 0.73 });
  setTimeout(() => fireworks(5, { left: 0, right: 0.73 }), 1300);
  call(`${p.name} 당첨`, ns.map((n) => labelHTML(n)).join('<i class="dot">·</i>'), '', { win: true });
  if (p.w.every(Boolean)) { const nx = S.prizes.findIndex((q) => !q.w.every(Boolean)); if (nx >= 0) S.sel = nx; save(); }
  busy = false; drawPrizeList();
  // 마지막 경품까지 다 뽑았으면: 축하가 끝난 뒤 당첨자 전체 명단
  if (S.prizes.every((q) => q.w.every(Boolean))) setTimeout(() => { if (screen === 'prize' && !busy) { hideCall(); showAll(); } }, 6500);
};
/* 당첨자 전체 명단 (대회장 화면용) */
function showAll() {
  $('#paGrid').innerHTML = S.prizes.map((p, i) => `<div class="paRow${p.w.every(Boolean) ? '' : ' part'}" style="--d:${i * 70}ms"><em>${String(i + 1).padStart(2, '0')}</em><b>${esc(p.name)}</b>
    <span>${p.w.map((n) => (n ? `<i>${labelHTML(n)}</i>` : '<i class="no">—</i>')).join('')}</span></div>`).join('');
  $('#paGrid').style.setProperty('--rows', Math.ceil(S.prizes.length / 2));
  $('#pAll').classList.remove('on'); void $('#pAll').offsetWidth; $('#pAll').classList.add('on');
}
const hideAll = () => $('#pAll').classList.remove('on');
const allOn = () => $('#pAll').classList.contains('on');
$('#pAllBtn').onclick = () => { if (!busy) { hideCall(); showAll(); } };
$('#pAll').onclick = hideAll;
$('#pReset').onclick = async () => {
  if (busy || !await ask('경품 당첨 기록을 모두 지울까요? (경품 목록과 불참 표시는 그대로)')) return;
  if (Object.keys(S.absent).length && await ask('불참 표시도 지울까요?')) { S.absent = {}; changed(); }
  S.prizes.forEach((p) => (p.w = p.w.map(() => null))); S.sel = 0; save(); hideCall(); hideAll(); drawPrizeList(); await loadWay();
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
    row.querySelectorAll('button').forEach((b) => (b.onclick = async () => {
      const a = b.dataset.a, e = edit[i];
      if (a === '+') e.cnt = Math.min(20, e.cnt + 1);
      if (a === '-') e.cnt = Math.max(1, e.cnt - 1);
      if (a === 'up' && i > 0) [edit[i - 1], edit[i]] = [edit[i], edit[i - 1]];
      if (a === 'dn' && i < edit.length - 1) [edit[i + 1], edit[i]] = [edit[i], edit[i + 1]];
      if (a === 'del') {
        const won = e.from != null ? S.prizes[e.from].w.filter(Boolean).length : 0;
        if (won && !await ask(`"${e.name}"에 이미 당첨자 ${won}명이 있습니다. 지우면 당첨이 취소됩니다. 지울까요?`)) return;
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
  if (!rows.length) { note('경품을 하나 이상 넣어 주세요.'); return; }
  // 인원을 줄여서 당첨자가 밀려나는 경우 확인
  const cut = rows.filter((e) => e.from != null && S.prizes[e.from].w.filter(Boolean).length > e.cnt);
  if (cut.length && !await ask(`${cut.map((e) => e.name).join(', ')}: 당첨 인원보다 적게 줄였습니다. 넘치는 당첨자는 취소됩니다. 계속할까요?`)) return;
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
    const B = bgm.bundledNames(row.dataset.id);
    i.textContent = !v ? (!f && B.length ? '앱 기본 곡: ' + (B.length > 3 ? B.slice(0, 3).join(', ') + ` 외 ${B.length - 3}곡` : B.join(', ')) : '') : L ? (L.list ? '✓ 플레이리스트' : '✓ 영상 1개 반복') + (f ? ' (파일이 우선)' : '') : '링크를 확인해 주세요'; i.className = v && !L ? 'bad' : '';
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
      try { await bgm.setFile(row.dataset.id, f); } catch (e) { note('파일을 넣지 못했습니다: ' + e.message); }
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
// 식전·식사 영상: 배경 음악은 잠시 끄고, 닫으면 그 화면 음악을 다시
function playVid() { root.classList.remove('menuOn'); bgm.stop(800); vid.open(() => { if (screen === 'home' || screen === 'snack') bgm.play(screen); }); }
$('#mVid').onclick = (e) => { e.stopPropagation(); playVid(); };
$('#mBgm').onclick = (e) => { e.stopPropagation(); root.classList.remove('menuOn'); openBgm(); };
bgm.play('home');
