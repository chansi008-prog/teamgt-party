// 입구 태블릿 ↔ 대회장 컴퓨터: 조원 명단(현장 수정 포함)을 실시간으로 함께 봄
// Firebase 실시간 데이터베이스 (윷판 온라인과 같은 프로젝트, teamgt/{연결 코드} 칸만 사용)
// 인터넷이 끊겨도 앱은 그대로 돌아가고, 다시 연결되면 최신 결과를 보냄
const CFG = {
  apiKey: 'AIzaSyDxtx1nmtWoAuuikVWq_IekmENqkzy2ptE',
  authDomain: 'yutpan-online.firebaseapp.com',
  databaseURL: 'https://yutpan-online-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'yutpan-online',
  appId: '1:96906508019:web:768789f5ee4f95c02ae986',
};
const CODE_KEY = 'tgt-sync-code';
export const DEFAULT_CODE = '261219';
export const getCode = () => localStorage.getItem(CODE_KEY) || DEFAULT_CODE;

const me = Math.random().toString(36).slice(2, 10);   // 이 창의 표시 (내가 보낸 것은 다시 받지 않음)
let D = null, db = null, ref = null, off = null, pending = null, online = false;
let onRemote = () => {}, onStatus = () => {};
export let status = '연결 중';
const setStatus = (s) => { status = s; onStatus(s); };

// RTDB는 숫자 키를 배열로 바꿔 돌려줄 때가 있음 → 다시 {번호: 값} 으로
const obj = (v) => { if (!v) return {}; if (!Array.isArray(v)) return v; const o = {}; v.forEach((x, i) => { if (x != null) o[i] = x; }); return o; };
const arr = (v) => (!v ? [] : Array.isArray(v) ? v.filter((x) => x != null) : Object.keys(v).sort((a, b) => a - b).map((k) => v[k]));
export function clean(v) {
  const people = arr(v.people).map((p) => ({ id: +p.id, name: String(p.name || ''), team: +p.team || 1, lead: !!p.lead })).filter((p) => p.name);
  return { teams: v.teams, people, pid: v.pid || 1, absent: obj(v.absent), at: v.at || 0 };
}

export async function start(handlers) {
  onRemote = handlers.onRemote || onRemote; onStatus = handlers.onStatus || onStatus;
  try {
    const V = '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}`;
    const { initializeApp } = await import(`${base}/firebase-app.js`);
    const A = await import(`${base}/firebase-auth.js`);
    D = await import(`${base}/firebase-database.js`);
    const app = initializeApp(CFG, 'teamgt');
    await A.signInAnonymously(A.getAuth(app));
    db = D.getDatabase(app);
    D.onValue(D.ref(db, '.info/connected'), (s) => { online = !!s.val(); setStatus(online ? '연결됨' : '연결 끊김 (다시 연결 중)'); });
    listen();
  } catch (e) {
    setStatus('연결 안 됨 (이 기기에만 저장)');
    console.warn('sync', e);
  }
}
function listen() {
  off?.(); if (!db) return;
  ref = D.ref(db, 'teamgt/' + getCode() + '/s');
  off = D.onValue(ref, (s) => {
    const v = s.val();
    if (!v || v.by === me) return;
    onRemote(clean(v));
  }, (e) => { setStatus('연결 안 됨 (권한 없음)'); console.warn('sync', e); });
  if (pending) { const p = pending; pending = null; push(p); }
}
export function push(state) {
  const v = { ...state, at: Date.now(), by: me };
  if (!ref) { pending = state; return; }
  D.set(ref, v).catch((e) => console.warn('sync push', e));
}
export function setCode(code) {
  localStorage.setItem(CODE_KEY, code);
  listen();
}
