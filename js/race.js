// 발표 순서: 조별 자동차 레이스 (들어온 순서 = 발표 순서)
import { THREE, baseScene, goldMat, canvasTex, plateTex, anim, ease, wait, rnd, toScreen, FONT, SERIF } from './stage.js?v=24';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { snd, raceMusic, signal } from './sound.js?v=24';

export const TEAM_COLORS = ['#e8402a', '#2f6bff', '#1fae5b', '#ff8a00', '#9b5cff', '#ff5fa8', '#00c2c7', '#ffd21a', '#f4f4f4', '#7b5230', '#8fd14f', '#3a3f4a'];
const L = 300;       // 직선 길이 (m)
const LANE = 3.8;

// 차 모형은 한 번만 읽어 둠
let PARTS = null;
async function loadCars() {
  if (PARTS) return PARTS;
  PARTS = await Promise.all([0, 1, 2, 3, 4].map(async (i) => {
    try {
      const gl = await new GLTFLoader().loadAsync(`models/car${i}.glb`);
      const out = []; gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.userData.keep = true; out.push([g, o.material.name]); } });
      return out;
    } catch (e) { console.warn('차 모형 못 읽음', i, e); return null; }
  }));
  return PARTS;
}
const keep = (m) => { m.userData.keep = true; return m; };
const SH = {
  tire: keep(new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.9 })),
  carbon: keep(new THREE.MeshStandardMaterial({ color: '#16191f', roughness: 0.6 })),
  glass: keep(new THREE.MeshStandardMaterial({ color: '#1e2c3d', roughness: 0.05, metalness: 0.7 })),
  chrome: keep(new THREE.MeshStandardMaterial({ color: '#e2e6ec', roughness: 0.15, metalness: 1 })),
  rim: keep(new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.25, metalness: 0.9 })),
  white: keep(new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.4 })),
  lamp: keep(new THREE.MeshBasicMaterial({ color: '#fff6c8' })),
  tail: keep(new THREE.MeshBasicMaterial({ color: '#ff2a1a' })),
  dark: keep(new THREE.MeshStandardMaterial({ color: '#0d0f12', side: THREE.DoubleSide })),
  band: keep(new THREE.MeshStandardMaterial({ color: '#ffd21a' })),
  plate: keep(new THREE.MeshStandardMaterial({ color: '#f2f2e6' })),
  helmet: keep(new THREE.MeshStandardMaterial({ color: '#ffcc00', roughness: 0.3 })),
};
function makeCar(shape, color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.45 });
  const cal = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  const parts = PARTS[shape] || PARTS.find(Boolean);
  if (parts) for (const [geo, k] of parts) g.add(new THREE.Mesh(geo, k === 'paint' ? paint : k === 'cal' ? cal : SH[k] || SH.carbon));
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 4.4), paint); b.position.y = 0.7; g.add(b); }
  // 그림자 판
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.2), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.75 }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
  return g;
}
let _sh = null;
function shadowTex() {
  if (_sh) return _sh;
  _sh = canvasTex(128, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h / 2); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.save(); g.scale(1, 1); g.fillRect(0, 0, w, h); g.restore(); });
  _sh.userData.keep = true; return _sh;
}

export async function raceView({ teams = 7 }) {
  await loadCars();
  const scene = baseScene({ fog: new THREE.Fog('#0b1a4a', 120, 420) });
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 900);
  const W = teams * LANE;              // 도로 폭
  const laneZ = (i) => (i - (teams - 1) / 2) * LANE;

  scene.add(new THREE.HemisphereLight('#c8d6ff', '#203018', 1.0));
  const sun = new THREE.DirectionalLight('#fff0d6', 2.4); sun.position.set(-60, 90, 70); scene.add(sun);

  // 도로 (차선 무늬)
  const roadTex = canvasTex(512, 256 * teams / 2, (g, w, h) => {
    g.fillStyle = '#2a2d35'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#f2f2f2';
    for (let i = 1; i < teams; i++) { const y = h * i / teams; g.fillRect(0, y - 2, w * 0.55, 4); }
    g.fillStyle = '#d9a93f'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7);
  });
  roadTex.wrapS = THREE.RepeatWrapping; roadTex.repeat.set((L + 220) / 12, 1);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(L + 220, W + 1.2), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 }));
  road.rotation.x = -Math.PI / 2; road.position.set(L / 2 + 40, 0.01, 0); scene.add(road);
  // 잔디
  const grassTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1f5a2c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#22632f' : '#1c5228'; g.fillRect(i * w / 4, 0, w / 4, h); } });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(40, 40);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(1200, 600), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(L / 2, 0, 0); scene.add(grass);
  // 연석 (빨강·흰 줄 대신 네이비·금)
  const kerbTex = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2f2f2' : '#c22'; g.fillRect(i * w / 8, 0, w / 8, h); } });
  kerbTex.wrapS = THREE.RepeatWrapping; kerbTex.repeat.set((L + 220) / 8, 1);
  for (const s of [-1, 1]) {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(L + 220, 1.2), new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.7 }));
    k.rotation.x = -Math.PI / 2; k.position.set(L / 2 + 40, 0.02, s * (W / 2 + 0.9)); scene.add(k);
    // 방호벽 + 광고판
    const wall = new THREE.Mesh(new THREE.BoxGeometry(L + 220, 1.1, 0.4), new THREE.MeshStandardMaterial({ color: '#e9ecf2', roughness: 0.6 }));
    wall.position.set(L / 2 + 40, 0.55, s * (W / 2 + 4)); scene.add(wall);
  }
  const adTex = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#0d1b4d'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f6d47a'; g.font = `italic 700 78px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Team GT  ·  Farewell Party 2026', w / 2, h / 2 + 4);
    g.fillStyle = '#d9a93f'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6);
  });
  for (const s of [-1, 1]) for (let x = -20; x < L + 140; x += 34) {
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(30, 3.75), new THREE.MeshBasicMaterial({ map: adTex, toneMapped: false }));
    ad.position.set(x, 1.95, s * (W / 2 + 3.75)); ad.rotation.y = s > 0 ? Math.PI : 0; scene.add(ad);
  }

  // 관중석 (결승선 근처 양쪽)
  const standMat = new THREE.MeshStandardMaterial({ color: '#16307a', roughness: 0.6 });
  const crowdGeo = new THREE.BoxGeometry(0.5, 0.8, 0.4);
  const crowdMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const ppl = [];
  for (const s of [-1, 1]) {
    const x0 = L - 90, len = 150;
    for (let row = 0; row < 6; row++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(len, 0.6, 1.4), standMat);
      st.position.set(x0 + len / 2, 0.3 + row * 0.7, s * (W / 2 + 7 + row * 1.4)); st.scale.y = 1 + row * 2.3; st.position.y = (0.6 * st.scale.y) / 2; scene.add(st);
      for (let x = x0 + 1; x < x0 + len; x += 0.75) if (Math.random() < 0.8) ppl.push({ x: x + rnd(-0.15, 0.15), y: 0.6 * (1 + row * 2.3) + 0.4, z: s * (W / 2 + 7 + row * 1.4), ph: Math.random() * 6 });
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(150, 0.3, 10), goldMat(0.4)); roof.position.set(x0 + 75, 12.5, s * (W / 2 + 10.5)); scene.add(roof);
  }
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, ppl.length);
  const PC = ['#e8402a', '#2f6bff', '#f6d47a', '#ffffff', '#1fae5b', '#ff8a00', '#9b5cff', '#ff5fa8', '#222'];
  const dm = new THREE.Object3D(), col = new THREE.Color();
  ppl.forEach((p, i) => { crowd.setColorAt(i, col.set(PC[i % PC.length])); });
  scene.add(crowd);
  let cheer = 0;
  function moveCrowd(t) {
    ppl.forEach((p, i) => { dm.position.set(p.x, p.y + Math.max(0, Math.sin(t * (6 + cheer * 6) + p.ph)) * (0.08 + cheer * 0.35), p.z); dm.updateMatrix(); crowd.setMatrixAt(i, dm.matrix); });
    crowd.instanceMatrix.needsUpdate = true;
  }

  // 출발·결승 문
  const gm = goldMat(0.3);
  function gantry(x, text, lights) {
    const g = new THREE.Group(); g.position.x = x; scene.add(g);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), gm); p.position.set(0, 4.5, s * (W / 2 + 2.2)); g.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, W + 5.2), new THREE.MeshStandardMaterial({ color: '#0d1b4d', metalness: 0.3, roughness: 0.5 })); beam.position.y = 8.6; g.add(beam);
    const tx = plateTex(text, { w: 1024, h: 160, size: 112, font: SERIF, weight: 700, bg: '#0d1b4d' });
    for (const s of [-1, 1]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, 2.2), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); sg.position.set(s * 0.61, 8.6, 0); sg.rotation.y = s * Math.PI / 2; g.add(sg); }
    const bulbs = [];
    if (lights) for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: '#331010' })); b.position.set(-0.7, 6.7, (i - 2) * 1.3); g.add(b); bulbs.push(b); }
    return bulbs;
  }
  const startLights = gantry(9, 'TEAM GT  START', true);
  gantry(L, 'FINISH', false);
  // 결승선 체크 무늬
  const chk = canvasTex(64, 512, (g, w, h) => { const s = w / 4; for (let y = 0; y < h / s; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * s, y * s, s, s); } });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2, W), new THREE.MeshStandardMaterial({ map: chk })); fl.rotation.x = -Math.PI / 2; fl.position.set(L, 0.03, 0); scene.add(fl);

  // 나무·조명탑
  const treeGeo = new THREE.ConeGeometry(2.2, 7, 8), trunkGeo = new THREE.CylinderGeometry(0.25, 0.3, 1.6, 6);
  const trees = []; for (let x = -60; x < L + 200; x += rnd(9, 16)) for (const s of [-1, 1]) if (!(x > L - 95 && x < L + 65)) trees.push([x, s * rnd(W / 2 + 14, W / 2 + 44)]);
  const tm = new THREE.InstancedMesh(treeGeo, new THREE.MeshLambertMaterial({ color: '#1d4a2a' }), trees.length);
  const tk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: '#4a3020' }), trees.length);
  trees.forEach(([x, z], i) => { const s = rnd(0.8, 1.4); dm.position.set(x, 1.6 + 3.5 * s, z); dm.scale.setScalar(s); dm.updateMatrix(); tm.setMatrixAt(i, dm.matrix); dm.position.y = 0.8; dm.scale.setScalar(1); dm.updateMatrix(); tk.setMatrixAt(i, dm.matrix); });
  scene.add(tm, tk);
  for (let x = 20; x < L + 100; x += 70) for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 22, 8), gm); pole.position.set(x, 11, s * (W / 2 + 24)); scene.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 0.6), new THREE.MeshBasicMaterial({ color: '#fff3d0' })); lamp.position.set(x, 22, s * (W / 2 + 23.6)); scene.add(lamp);
  }

  // 차
  const shapes = [1, 0, 3, 2, 4, 1, 0, 3, 2, 4, 1, 0];
  const cars = [];
  for (let t = 1; t <= teams; t++) {
    const color = TEAM_COLORS[(t - 1) % TEAM_COLORS.length];
    const m = makeCar(shapes[t - 1], color); m.rotation.y = -Math.PI / 2;
    const lane = t - 1;
    m.position.set(0, 0, laneZ(lane)); scene.add(m);
    // 바닥에 조 번호
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: plateTex(`${t}`, { w: 256, h: 256, size: 170, bg: null, border: null, fg: color }), transparent: true, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.PI / 2; pad.position.set(-7, 0.03, laneZ(lane)); scene.add(pad);
    const tag = document.createElement('div'); tag.className = 'tag'; tag.style.borderColor = color; tag.innerHTML = `<span style="color:${color}">●</span> ${t}조`;
    document.getElementById('tags').appendChild(tag);
    cars.push({ t, m, color, tag, x: 0, prof: null, T: 0, done: false, lane });
  }

  // 카메라
  const camP = new THREE.Vector3(), camT = new THREE.Vector3();
  let mode = 'idle', clock = 0, eng = null;
  const view = {
    scene, camera,
    colorOf: (t) => TEAM_COLORS[(t - 1) % TEAM_COLORS.length],
    update(dt, time) {
      moveCrowd(time);
      clock += dt;
      if (mode === 'idle') {
        const a = time * 0.12;
        camP.set(30 + Math.cos(a) * 5, 7 + Math.sin(a * 0.7) * 1.2, W / 2 + 3 + Math.sin(a) * 1.5); camT.set(2, 0.8, -2);
        camera.position.copy(camP); camera.lookAt(camT);
      }
      if (mode === 'race') {
        let lead = -1e9, sum = 0, maxv = 0;
        for (const c of cars) {
          const prev = c.x;
          c.x = posAt(c, clock);
          c.m.position.x = c.x;
          c.m.position.y = Math.sin(clock * 30 + c.t) * 0.015;
          const v = (c.x - prev) / Math.max(dt, 1e-4); maxv = Math.max(maxv, v);
          lead = Math.max(lead, c.x); sum += c.x;
          if (!c.done && clock >= c.T) { c.done = true; view.onCross?.(c.t); }
        }
        eng?.set(Math.min(1, maxv / 30));
        const avg = sum / cars.length;
        if (lead < L - 75) { // 옆에서 따라가는 카메라
          const want = new THREE.Vector3(avg - 16, 9, W / 2 + 2.5);
          camera.position.lerp(want, 1 - Math.exp(-dt * 4));
          camT.set(lead + 14, 0, -1);
          camera.lookAt(camT);
        } else { // 결승선 카메라
          camera.position.lerp(new THREE.Vector3(L + 22, 7, W / 2 + 2.5), 1 - Math.exp(-dt * 3));
          camT.lerp(new THREE.Vector3(L - 22, 0.5, -1), 1 - Math.exp(-dt * 3)); camera.lookAt(camT);
        }
      }
      if (mode === 'end') {
        for (const c of cars) { c.x = posAt(c, clock); c.m.position.x = c.x; }
        camera.lookAt(camT);
      }
      // 조 이름표
      for (const c of cars) {
        const s = toScreen(new THREE.Vector3(c.m.position.x, 2.6, c.m.position.z), camera);
        c.tag.style.display = s.vis ? '' : 'none'; c.tag.style.left = s.x + 'px'; c.tag.style.top = s.y + 'px';
      }
    },
    leave() { eng?.stop(); eng = null; document.getElementById('tags').innerHTML = ''; },
    // 레이스: order = 들어올 순서 (조 번호 배열)
    async run(order, onCross) {
      // 원래 자리로
      mode = 'idle';
      for (const c of cars) { c.done = false; c.x = 0; c.m.position.x = 0; }
      // 결과 시간·속도 모양 정하기
      let T = rnd(13.5, 14.2);
      order.forEach((t, rank) => {
        const c = cars[t - 1];
        if (rank) T += rnd(0.35, 0.9);
        c.T = T; c.prof = profile();
      });
      view.onCross = onCross;
      // 출발 카메라로 이동 + 신호등
      const p0 = camera.position.clone();
      const pS = new THREE.Vector3(-16, 4.5, W / 2 + 6), tS = new THREE.Vector3(14, 3, -2);
      await anim(1.2, (u) => { camera.position.lerpVectors(p0, pS, u); camera.lookAt(tS); }, ease.io);
      mode = 'count';
      startLights.forEach((b) => b.material.color.set('#331010'));
      const cd = document.createElement('div'); cd.className = 'cdown';
      for (let i = 0; i < 5; i++) { startLights[i].material.color.set('#ff2a1a'); signal('game', i); await wait(0.6); }
      await wait(rnd(0.3, 0.8));
      startLights.forEach((b) => b.material.color.set('#2bff6a')); signal('game', 5);
      cd.textContent = 'GO!'; document.getElementById('tags').appendChild(cd); setTimeout(() => cd.remove(), 900);
      eng = raceMusic(180, 'riff'); clock = 0; mode = 'race';
      await wait(order.length ? cars[order[order.length - 1] - 1].T + 0.2 : 0);
      cheer = 1; snd.cheer(3);
      mode = 'end';
      eng?.stop(); eng = null;
      await wait(1.6);
      cheer = 0.3;
    },
  };
  return view;

  function profile() {
    // 속도 모양: 출발 가속 + 물결 (앞섰다 뒤처졌다)
    const N = 240, w1 = rnd(0.1, 0.22), f1 = rnd(1.1, 2.4), ph1 = rnd(0, 6.3), w2 = rnd(0.04, 0.1), f2 = rnd(3, 5), ph2 = rnd(0, 6.3);
    const h = new Float32Array(N + 1); let acc = 0;
    for (let i = 1; i <= N; i++) { const u = i / N; const v = (1 - Math.exp(-7 * u)) * (1 + w1 * Math.sin(6.283 * f1 * u + ph1) + w2 * Math.sin(6.283 * f2 * u + ph2)); acc += v / N; h[i] = acc; }
    for (let i = 0; i <= N; i++) h[i] /= acc;
    const vEnd = (h[N] - h[N - 1]) * N; // 끝 속도 (L/T 단위)
    return { h, N, vEnd };
  }
  function posAt(c, t) {
    if (!c.prof) return 0;
    const { h, N, vEnd } = c.prof;
    if (t >= c.T) { const tau = 1.6, v = vEnd * L / c.T; return L + v * tau * (1 - Math.exp(-(t - c.T) / tau)); }
    const u = Math.max(0, t / c.T) * N, i = Math.floor(u), f = u - i;
    return L * (h[i] + (h[Math.min(N, i + 1)] - h[i]) * f);
  }
}
