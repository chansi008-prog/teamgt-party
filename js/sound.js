// 효과음·음악: 모두 WebAudio로 직접 합성 (파일 없음)
let ctx = null, master = null;
export let soundOn = localStorage.getItem('tgt-sound') !== '0';
export function setSound(on) { soundOn = on; localStorage.setItem('tgt-sound', on ? '1' : '0'); if (master) master.gain.value = on ? 0.55 : 0; }

function ac() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = soundOn ? 0.55 : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function unlock() { ac(); }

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
