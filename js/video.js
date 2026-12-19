// 식전·식사 영상: 이 기기 브라우저(IndexedDB)에 한 번 넣어 두면 인터넷 없이 틂. 저장소(깃허브)에는 올리지 않음 (사진 속 사람들)
// 1 키 또는 표지의 '▶ 영상' = 틀기 ↔ 닫기. 화면 전체, 소리 켬, 끝나면 처음부터 반복. 닫으면 앞 화면 음악이 다시
const el = document.getElementById('vid'), v = el.querySelector('video'), pickIn = el.querySelector('input');
let url = '', name = '', onClose = null;
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('tgt-video', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function store(mode, fn) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); }
const ready = store('readonly', (s) => s.get('v')).then((r) => { if (r) { url = URL.createObjectURL(r.blob); name = r.name; } }).catch(() => {});
export const isOpen = () => el.classList.contains('on');
export const fileName = () => name;
export function pick() { pickIn.value = ''; pickIn.click(); }
pickIn.onchange = async () => {
  const f = pickIn.files[0]; if (!f) return;
  await store('readwrite', (s) => s.put({ name: f.name, blob: f }, 'v')).catch((e) => console.warn('video', e));
  navigator.storage?.persist?.().catch(() => {});
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); name = f.name;
  show();
};
async function show() {
  await ready;
  if (!url) { pick(); return; }
  if (v.src !== url) v.src = url;
  el.classList.add('on'); el.querySelector('.vName').textContent = name;
  v.currentTime = 0; v.play().catch(() => {});
}
export async function open(closeCb) { onClose = closeCb; await show(); }
export function close() { if (!isOpen()) return; v.pause(); el.classList.remove('on'); onClose?.(); }
el.querySelector('.vClose').onclick = (e) => { e.stopPropagation(); close(); };
el.querySelector('.vPick').onclick = (e) => { e.stopPropagation(); pick(); };
v.onclick = () => (v.paused ? v.play().catch(() => {}) : v.pause());
// 반복 보강: loop 속성이 듣지 않는 경우(일부 브라우저·큰 파일)에도 끝나면 처음부터, 열려 있는 동안 멈추면 다시 재생
v.loop = true;
v.addEventListener('ended', () => { if (isOpen()) { v.currentTime = 0; v.play().catch(() => {}); } });
v.addEventListener('pause', () => { if (isOpen()) setTimeout(() => { if (isOpen() && v.paused) v.play().catch(() => {}); }, 300); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && isOpen() && v.paused) v.play().catch(() => {}); });
