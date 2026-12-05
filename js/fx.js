// 큰 당첨 알림 + 꽃가루
const callEl = document.getElementById('call');
let hideT = 0;
export function call(top, main, sub = '', { ms = 0, small = false } = {}) {
  clearTimeout(hideT);
  callEl.innerHTML = `${top ? `<div class="ct">${top}</div>` : ''}<div class="cm">${main}</div>${sub ? `<div class="cs">${sub}</div>` : ''}`;
  callEl.className = 'show' + (small ? ' small' : '');
  void callEl.offsetWidth; callEl.classList.add('in');
  if (ms) hideT = setTimeout(hideCall, ms);
}
export function hideCall() { clearTimeout(hideT); callEl.classList.remove('in'); hideT = setTimeout(() => (callEl.className = ''), 350); }

const cv = document.getElementById('confetti'), g = cv.getContext('2d');
let parts = [], running = false;
const COLS = ['#f6d47a', '#d9a93f', '#fff3c4', '#ffffff', '#3a5cc8', '#b8860b'];
export function confetti(n = 220) {
  cv.width = innerWidth; cv.height = innerHeight;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    parts.push({
      x: side < 0 ? 0 : cv.width, y: cv.height * (0.55 + Math.random() * 0.3),
      vx: -side * (4 + Math.random() * 11), vy: -(10 + Math.random() * 13),
      w: 6 + Math.random() * 8, h: 10 + Math.random() * 12, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: COLS[Math.random() * COLS.length | 0], life: 0,
    });
  }
  for (let i = 0; i < n * 0.6; i++) parts.push({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, w: 6 + Math.random() * 7, h: 9 + Math.random() * 10, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: COLS[Math.random() * COLS.length | 0], life: 0 });
  if (!running) { running = true; requestAnimationFrame(tick); }
}
function tick() {
  g.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter((p) => p.y < cv.height + 40 && p.life < 600);
  for (const p of parts) {
    p.life++; p.vy += 0.32; p.vx *= 0.985; p.vy = Math.min(p.vy, 4.5 + Math.sin(p.life * 0.1));
    p.x += p.vx + Math.sin(p.life * 0.07 + p.r) * 0.8; p.y += p.vy; p.r += p.vr;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(p.life * 0.12 + p.r)));
    g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
  }
  if (parts.length) requestAnimationFrame(tick); else { running = false; g.clearRect(0, 0, cv.width, cv.height); }
}
