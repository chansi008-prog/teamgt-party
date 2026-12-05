// 효과음·음악: 모두 WebAudio로 직접 합성 (파일 없음)
let ctx = null, master = null;
export let soundOn = localStorage.getItem('tgt-sound') !== '0';
export function setSound(on) { soundOn = on; localStorage.setItem('tgt-sound', on ? '1' : '0'); if (master) master.gain.value = on ? 0.55 : 0; }

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = soundOn ? 0.55 : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  // 사파리는 'interrupted' 상태도 있음 → running이 아니면 깨움
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
// 사파리: 클릭·키 입력 순간에 소리를 깨워야 함 → 아무 입력에나 깨우고, 처음 한 번은 무음 재생
let primed = false;
export function unlock() {
  const c = ac();
  if (!primed) { primed = true; const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); }
}
for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(ev, unlock, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); });

function tone(f, t0, dur, { type = 'sine', vol = 0.3, f2 = null, a = 0.005, out = master } = {}) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
}
let noiseBuf = null;
function noise(t0, dur, { vol = 0.3, type = 'bandpass', f = 1200, q = 1, f2 = null, a = 0.01 } = {}) {
  const c = ac();
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}
const now = () => ac().currentTime;

// 트럼펫 비슷한 금관 소리: 톱니파 3개 + 필터 열림 + 떨림
function brass(f, t0, dur, vol = 0.08) {
  const c = ac(), g = c.createGain(), fl = c.createBiquadFilter();
  fl.type = 'lowpass'; fl.Q.value = 2;
  fl.frequency.setValueAtTime(f * 1.5, t0); fl.frequency.exponentialRampToValueAtTime(f * 7, t0 + 0.06); fl.frequency.exponentialRampToValueAtTime(f * 3.5, t0 + Math.min(dur, 0.4));
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
  g.gain.setValueAtTime(vol * 0.8, t0 + Math.max(0.05, dur - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.12);
  fl.connect(g); g.connect(master);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(dur > 0.5 ? f * 0.012 : 0, t0 + 0.35);
  lfo.connect(lg); lfo.start(t0); lfo.stop(t0 + dur + 0.2);
  for (const d of [-6, 0, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; lg.connect(o.frequency); o.connect(fl); o.start(t0); o.stop(t0 + dur + 0.2); }
}
function snare(t0, vol = 0.3) { noise(t0, 0.14, { f: 2200, q: 0.7, vol }); tone(190, t0, 0.08, { type: 'triangle', vol: vol * 0.6, f2: 120 }); }
function timp(t0, f = 65, vol = 0.45) { tone(f, t0, 1.0, { vol, f2: f * 0.92 }); tone(f * 1.5, t0, 0.6, { vol: vol * 0.3 }); noise(t0, 0.06, { type: 'lowpass', f: 400, vol: vol * 0.5 }); }
function clap(t0, vol = 0.12) { for (let k = 0; k < 3; k++) noise(t0 + k * 0.008, 0.05, { f: 1400 + Math.random() * 900, q: 1.4, vol }); }

export const snd = {
  tick(v = 0.18) { const t = now(); tone(2400, t, 0.03, { type: 'square', vol: v * 0.5 }); tone(1200, t, 0.04, { vol: v }); },
  pop() { const t = now(); tone(500, t, 0.12, { f2: 1100, vol: 0.35, type: 'triangle' }); noise(t, 0.06, { f: 3000, vol: 0.15 }); },
  clack() { const t = now(); tone(900 + Math.random() * 500, t, 0.05, { type: 'triangle', vol: 0.06 }); },
  whoosh(d = 0.5) { const t = now(); noise(t, d, { f: 400, f2: 2800, q: 2, vol: 0.25, a: d * 0.6 }); },
  drop() { const t = now(); tone(700, t, 0.08, { f2: 350, type: 'triangle', vol: 0.25 }); tone(1500, t + 0.05, 0.05, { vol: 0.08 }); },
  splash() { const t = now(); noise(t, 0.7, { type: 'lowpass', f: 3500, f2: 500, vol: 0.5 }); noise(t + 0.05, 0.4, { f: 6000, q: 0.7, vol: 0.2 }); },
  plop() { const t = now(); tone(900, t, 0.12, { f2: 300, vol: 0.25 }); noise(t, 0.15, { f: 1500, vol: 0.1 }); },
  reel(d = 1) { const t = now(); for (let i = 0; i < d * 18; i++) tone(1800, t + i / 18, 0.02, { type: 'square', vol: 0.05 }); },
  motor(d = 1, f = 90) { const t = now(); tone(f, t, d, { type: 'sawtooth', vol: 0.05, a: 0.05 }); tone(f * 2.01, t, d, { type: 'square', vol: 0.02, a: 0.05 }); },
  clank() { const t = now(); tone(320, t, 0.25, { type: 'square', vol: 0.08 }); tone(470, t, 0.2, { type: 'triangle', vol: 0.12 }); noise(t, 0.08, { f: 2500, vol: 0.2 }); },
  beep(hi = false) { const t = now(); tone(hi ? 1320 : 660, t, hi ? 0.6 : 0.25, { type: 'square', vol: 0.12 }); },
  chime() { const t = now(); [1568, 2093, 2637].forEach((f, i) => tone(f, t + i * 0.07, 0.6, { vol: 0.12, type: 'triangle' })); },
  // 북 치는 소리 (d초 동안 점점 빠르게) — 멈춤 함수 반환
  drumroll(d = 3) {
    const t = now(); let k = 0;
    for (let x = 0; x < d; k++) { const gap = 0.09 - 0.05 * (x / d); noise(t + x, 0.08, { f: 900, q: 0.6, vol: 0.12 + 0.18 * (x / d) }); x += gap; }
  },
  // 당첨 팡파르
  fanfare() {
    const t = now();
    const n = [523, 659, 784, 1047]; n.forEach((f, i) => { tone(f, t + i * 0.11, 0.35, { type: 'sawtooth', vol: 0.09 }); tone(f / 2, t + i * 0.11, 0.35, { type: 'triangle', vol: 0.12 }); });
    [1047, 1319, 1568].forEach((f) => tone(f, t + 0.46, 1.4, { type: 'sawtooth', vol: 0.06, a: 0.02 }));
    tone(262, t + 0.46, 1.4, { type: 'triangle', vol: 0.18 });
    noise(t + 0.46, 1.6, { type: 'highpass', f: 6000, vol: 0.12, a: 0.005 }); // 심벌
  },
  // 경품 당첨: 빠바바 빰~ 빠바 빠아아암! + 북·심벌 + 박수·환호
  celebrate() {
    const t = now(), b = 0.13; // 셋잇단 한 음 길이
    const G4 = 392, C5 = 523, E5 = 659, G5 = 784, C6 = 1047, E4 = 330, G3 = 196, C4 = 262;
    // 빠바바 빰~
    [[G4, 0], [G4, b], [G4, 2 * b], [C5, 3 * b, 0.42]].forEach(([f, x, d = b * 0.85]) => { brass(f, t + x, d); brass(f / 2, t + x, d, 0.05); snare(t + x, 0.16); });
    // 빠바 빠아아암!
    const t2 = t + 3 * b + 0.48;
    brass(G4, t2, b * 0.85); brass(C5, t2 + b, b * 0.85); snare(t2, 0.2); snare(t2 + b, 0.22);
    const t3 = t2 + 2 * b;
    for (const f of [C5, E5, G5, C6]) brass(f, t3, 1.7, 0.06);
    for (const f of [C4, E4, G3]) brass(f, t3, 1.7, 0.05);
    timp(t + 3 * b, 98); timp(t3, 65, 0.55);
    noise(t3, 2.2, { type: 'highpass', f: 5000, vol: 0.18, a: 0.005 }); // 심벌
    for (let k = 0; k < 10; k++) noise(t3 - 0.5 + k * 0.05, 0.06, { f: 900, q: 0.6, vol: 0.06 + k * 0.02 }); // 북 굴림
    // 박수·환호
    const t4 = t3 + 0.5;
    for (let k = 0; k < 70; k++) clap(t4 + Math.random() * 3.2 * (1 - Math.random() * 0.3), 0.05 + Math.random() * 0.07);
    noise(t4, 3.4, { f: 1100, q: 0.5, vol: 0.14, a: 0.4 }); noise(t4, 3.2, { f: 2500, q: 0.8, vol: 0.07, a: 0.5 });
  },
  cheer(d = 2.5) { const t = now(); noise(t, d, { f: 1100, q: 0.5, vol: 0.22, a: 0.3 }); noise(t, d, { f: 2400, q: 0.8, vol: 0.12, a: 0.4 }); },
};

/* ---------- 레이스 엔진 소리 (계속 나는 소리) ---------- */
export function engine() {
  const c = ac(); const g = c.createGain(); g.gain.value = 0.0001; g.connect(master);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
  const os = [0, 1, 2].map((i) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50 + i * 3; o.connect(lp); o.start(); return o; });
  return {
    set(v) { const t = c.currentTime; os.forEach((o, i) => o.frequency.setTargetAtTime(45 + v * 140 + i * 4, t, 0.1)); g.gain.setTargetAtTime(0.05 + v * 0.05, t, 0.1); },
    stop() { const t = c.currentTime; g.gain.setTargetAtTime(0.0001, t, 0.3); setTimeout(() => os.forEach((o) => o.stop()), 1500); },
  };
}

/* ---------- 긴장감 배경 (심장 박동) ---------- */
export function heartbeat() {
  let on = true, bpm = 80;
  const beat = () => {
    if (!on) return; const t = now();
    tone(60, t, 0.18, { f2: 40, vol: 0.5 }); tone(55, t + 0.2, 0.16, { f2: 38, vol: 0.35 });
    setTimeout(beat, 60000 / bpm);
  };
  beat();
  return { faster() { bpm = Math.min(150, bpm + 10); }, stop() { on = false; } };
}
