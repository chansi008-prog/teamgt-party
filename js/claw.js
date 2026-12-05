// 경품: 인형 뽑기 기계 — 집게가 번호 캡슐을 집어 올려 배출구로
import { THREE, baseScene, goldMat, canvasTex, plateTex, anim, ease, wait, rnd, shuffle, FONT, SERIF } from './stage.js';
import { snd } from './sound.js';

const BW = 5.6, BD = 3.6;           // 안쪽 바닥 크기 (x, z)
const FLOOR = 1.4, TOPY = 6.4;      // 바닥 높이, 천장 높이
const CR = 0.27;                    // 캡슐 반지름

export async function clawView({ pool = [] }) {
  const scene = baseScene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
  const camHome = { p: new THREE.Vector3(0, 6.6, 14.6), t: new THREE.Vector3(0, 3.55, 0) };
  camera.position.copy(camHome.p); camera.lookAt(camHome.t);

  scene.add(new THREE.HemisphereLight('#d6e0ff', '#1a1030', 0.9));
  const key = new THREE.SpotLight('#fff2d0', 280, 30, 0.6, 0.5); key.position.set(4, 12, 9); key.target.position.set(0, 3, 0); scene.add(key, key.target);
  const inner = new THREE.PointLight('#ffe9b0', 25, 8); inner.position.set(0, TOPY - 0.4, 0.4); scene.add(inner);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(20, 64), new THREE.MeshStandardMaterial({ color: '#0b1640', metalness: 0.6, roughness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const gm = goldMat(0.25);
  const navy = new THREE.MeshStandardMaterial({ color: '#13286b', metalness: 0.35, roughness: 0.4 });
  const W = BW + 0.5, D = BD + 0.5;

  // 아래 몸통
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, FLOOR, D), navy); body.position.y = FLOOR / 2; scene.add(body);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, FLOOR - 0.3), new THREE.MeshBasicMaterial({ map: plateTex('TEAM GT  LUCKY CATCHER', { w: 1024, h: 200, size: 70, font: SERIF, weight: 700 }), toneMapped: false }));
  front.position.set(0.6, FLOOR / 2, D / 2 + 0.01); front.scale.x = 0.72; scene.add(front);
  // 배출구 (앞 왼쪽)
  const chuteX = -BW / 2 + 0.55, chuteZ = BD / 2 - 0.55;
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.05), new THREE.MeshStandardMaterial({ color: '#05081a' })); hole.position.set(chuteX, 0.55, D / 2 + 0.01); scene.add(hole);
  const holeRim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 6, 4, Math.PI * 2), gm); holeRim.rotation.z = Math.PI / 4; holeRim.scale.set(1, 0.8, 1); holeRim.position.set(chuteX, 0.55, D / 2 + 0.03); scene.add(holeRim);
  // 기둥·지붕
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, TOPY - FLOOR + 0.6, 0.14), gm); p.position.set(sx * W / 2, (TOPY + FLOOR) / 2 + 0.3, sz * D / 2); scene.add(p); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.9, D + 0.2), navy); roof.position.y = TOPY + 0.75; scene.add(roof);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.8), new THREE.MeshBasicMaterial({ map: plateTex('LUCKY  DRAW', { w: 1024, h: 140, size: 96, font: SERIF, weight: 700 }), toneMapped: false })); sign.position.set(0, TOPY + 0.75, D / 2 + 0.11); scene.add(sign);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 5), gm); crown.position.set(0, TOPY + 1.5, 0); scene.add(crown);
  // 유리
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#dfe9ff', transparent: true, opacity: 0.1, roughness: 0.03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  for (const [w, x, z, ry] of [[W, 0, D / 2, 0], [W, 0, -D / 2, 0], [D, W / 2, 0, Math.PI / 2], [D, -W / 2, 0, Math.PI / 2]]) {
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(w, TOPY - FLOOR), glassM); gp.position.set(x, (TOPY + FLOOR) / 2, z); gp.rotation.y = ry; gp.renderOrder = 5; scene.add(gp);
  }
  // 안쪽 바닥 + 배출구 칸막이
  const inFloor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#1a2f7a', roughness: 0.8 })); inFloor.rotation.x = -Math.PI / 2; inFloor.position.y = FLOOR + 0.01; scene.add(inFloor);
  const chuteWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.1), new THREE.MeshPhysicalMaterial({ color: '#f6d47a', transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
  chuteWall.position.set(chuteX, FLOOR + 0.35, chuteZ); scene.add(chuteWall);
  // 전구 줄
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.07, 10, 8);
  for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: '#fff3c0' })); b.position.set(-W / 2 + (i + 0.5) * W / 26, TOPY + 0.25, D / 2 + 0.12); scene.add(b); bulbs.push(b); }
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) { const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: '#fff3c0' })); b.position.set(s * (W / 2 + 0.09), FLOOR + 0.3 + i * (TOPY - FLOOR - 0.4) / 9, D / 2 + 0.09); scene.add(b); bulbs.push(b); }
  // 조작판
  const panel = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5, 0.25, 0.7), navy); panel.position.set(0.8, FLOOR - 0.1, D / 2 + 0.3); panel.rotation.x = 0.3; scene.add(panel);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), gm); stick.position.set(0.2, FLOOR + 0.2, D / 2 + 0.35); scene.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#d42a2a', roughness: 0.3 })); knob.position.set(0, 0.25, 0); stick.add(knob);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 20), new THREE.MeshStandardMaterial({ color: '#2bd46a', roughness: 0.3 })); btn.position.set(1.4, FLOOR + 0.05, D / 2 + 0.3); scene.add(btn);

  // 캡슐 (한 층, 촘촘히)
  const capGeoT = new THREE.SphereGeometry(CR, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const capGeoB = new THREE.SphereGeometry(CR, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const bandGeo = new THREE.CylinderGeometry(CR * 1.01, CR * 1.01, 0.05, 24, 1, true);
  const COL = ['#e8402a', '#2f6bff', '#1fae5b', '#ff8a00', '#9b5cff', '#ff5fa8', '#00c2c7', '#f6d47a'];
  const spots = [];
  const cols = 9, rows = Math.max(4, Math.ceil((pool.length + 4) / cols));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = -BW / 2 + 0.4 + (c + (r % 2) * 0.5) * (BW - 0.9) / (cols - 0.5);
    const z = -BD / 2 + 0.35 + r * (BD - 0.8) / Math.max(1, rows - 1);
    if (x < chuteX + 0.8 && z > chuteZ - 0.8) continue; // 배출구 자리 비움
    spots.push([x, z]);
  }
  shuffle(spots);
  const caps = new Map();
  pool.forEach((n, i) => {
    const sp = spots[i % spots.length]; const layer = Math.floor(i / spots.length);
    const g = new THREE.Group();
    const top = new THREE.Mesh(capGeoT, new THREE.MeshPhysicalMaterial({ map: capTex(n, COL[i % COL.length], true), roughness: 0.15, clearcoat: 1 }));
    const bot = new THREE.Mesh(capGeoB, new THREE.MeshStandardMaterial({ map: capTex(n), roughness: 0.35 }));
    const band = new THREE.Mesh(bandGeo, gm);
    g.add(top, bot, band);
    g.position.set(sp[0] + rnd(-0.06, 0.06), FLOOR + CR + layer * CR * 1.7, sp[1] + rnd(-0.06, 0.06));
    g.rotation.set(rnd(-0.5, 0.2), rnd(-0.5, 0.5), rnd(-0.3, 0.3));
    scene.add(g); caps.set(n, g);
  });

  // 집게
  const railY = TOPY - 0.1;
  const railM = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, BD), gm);
  const gantry = new THREE.Group(); scene.add(gantry); // x 따라 움직임
  for (const s of [-1, 1]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.08, 0.08), gm); rl.position.set(0, railY, s * (BD / 2 - 0.05)); scene.add(rl); }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, BD), gm); bridge.position.y = railY; gantry.add(bridge);
  const carriage = new THREE.Group(); gantry.add(carriage); // z 따라 움직임
  const cbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.42), navy); cbox.position.y = railY - 0.18; carriage.add(cbox);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), new THREE.MeshStandardMaterial({ color: '#cccccc', metalness: 0.8, roughness: 0.3 }));
  carriage.add(cable);
  const head = new THREE.Group(); carriage.add(head);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 16), gm); head.add(hub);
  const prongs = [];
  for (let i = 0; i < 3; i++) {
    const pv = new THREE.Group(); pv.rotation.y = i / 3 * Math.PI * 2; head.add(pv);
    const arm = new THREE.Group(); arm.position.set(0.16, -0.08, 0); pv.add(arm);
    const up = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.07), gm); up.position.set(0, -0.2, 0); arm.add(up);
    const lo = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.07), gm); lo.position.set(-0.06, -0.48, 0); lo.rotation.z = 0.45; arm.add(lo);
    prongs.push(arm);
  }
  let open = 0.0; // 0 닫힘 ~ 1 벌림
  let gx = 0, gz = -0.4, hy = railY - 0.6; // 현재 위치
  function setClaw() {
    gantry.position.x = gx; carriage.position.z = gz;
    head.position.y = hy;
    const top = railY - 0.32; const len = top - (hy + 0.11);
    cable.scale.y = Math.max(0.01, len); cable.position.y = hy + 0.11 + len / 2;
    prongs.forEach((a) => (a.rotation.z = -0.15 + open * 0.75));
  }
  setClaw();

  let held = null, shown = null;
  const view = {
    scene, camera,
    update(dt, time) {
      bulbs.forEach((b, i) => b.material.color.set(((i + Math.floor(time * (held ? 8 : 3))) % 4 === 0) ? '#ffffff' : '#b8892a'));
      if (held) { held.position.set(gx, hy - 0.42, gz); held.rotation.y += dt * 0.5; }
      if (!busy) { gx = Math.sin(time * 0.5) * 0.4; setClaw(); }
      camera.position.x = camHome.p.x + Math.sin(time * 0.2) * 0.35; camera.lookAt(camHome.t);
    },
    async play(n) {
      if (shown) { scene.remove(shown); shown = null; }
      const c = caps.get(n); if (!c) return;
      busy = true;
      const x0 = gx, z0 = gz;
      // 왔다 갔다 하며 찾기 (긴장감)
      const tx = c.position.x, tz = c.position.z;
      const fake = [[rnd(-BW / 2 + 0.6, BW / 2 - 0.6), rnd(-BD / 2 + 0.5, BD / 2 - 0.5)], [tx + rnd(-1.2, 1.2), tz + rnd(-0.8, 0.8)]];
      let px = x0, pz = z0;
      for (const [fx, fz] of [...fake, [tx, tz]]) {
        const ax = px, az = pz; const d = Math.hypot(fx - ax, fz - az);
        snd.motor(0.3 + d * 0.25, 85);
        await anim(0.3 + d * 0.25, (u) => { gx = ax + (fx - ax) * u; gz = az + (fz - az) * u; setClaw(); stick.rotation.z = -(fx - ax) * 0.1 * Math.sin(u * Math.PI); }, ease.io);
        px = fx; pz = fz; await wait(0.25);
      }
      // 버튼 꾹
      btn.position.y -= 0.04; snd.clank(); await wait(0.2); btn.position.y += 0.04;
      // 벌리고 내려감
      await anim(0.35, (u) => { open = u; setClaw(); });
      const downY = c.position.y + 0.5; const y0 = hy;
      snd.motor(1.3, 70); snd.drumroll(2.4);
      await anim(1.3, (u) => { hy = y0 + (downY - y0) * u; setClaw(); }, ease.io);
      await wait(0.2);
      // 집기
      snd.clank();
      await anim(0.45, (u) => { open = 1 - u * 0.9; setClaw(); });
      held = c; c.rotation.set(0, 0, 0);
      await wait(0.3);
      snd.motor(1.2, 70);
      await anim(1.2, (u) => { hy = downY + (y0 - downY) * u; setClaw(); }, ease.io);
      // 살짝 흔들 (떨어질까?)
      await anim(0.6, (u) => { head.rotation.z = Math.sin(u * Math.PI * 4) * 0.12 * (1 - u); });
      // 배출구로
      const ax = gx, az = gz; const d = Math.hypot(chuteX - ax, chuteZ - az);
      snd.motor(0.5 + d * 0.3, 85);
      await anim(0.5 + d * 0.3, (u) => { gx = ax + (chuteX - ax) * u; gz = az + (chuteZ - az) * u; setClaw(); }, ease.io);
      await wait(0.2);
      // 떨어뜨림
      await anim(0.3, (u) => { open = 0.1 + u * 0.8; setClaw(); });
      held = null;
      const p0 = c.position.clone();
      snd.drop();
      await anim(0.5, (u) => { c.position.set(chuteX, p0.y - (p0.y - 0.55) * u * u, chuteZ); }, (t) => t);
      // 배출구에서 튀어나와 앞으로 크게
      snd.pop();
      const dir = camHome.t.clone().sub(camHome.p).normalize();
      const fr = camHome.p.clone().add(dir.multiplyScalar(7.8)); fr.y += 0.5;
      const s = c.position.clone(); s.z = D / 2 + 0.3;
      const mid = s.clone().lerp(fr, 0.5); mid.y += 1.2;
      const cv = new THREE.QuadraticBezierCurve3(s, mid, fr);
      const look = new THREE.Object3D(); look.position.copy(fr); look.lookAt(camera.position); look.rotateY(-Math.PI / 2);
      const q0 = c.quaternion.clone();
      await anim(0.9, (u) => { c.position.copy(cv.getPoint(u)); c.scale.setScalar(1 + u * 1.4); c.quaternion.slerpQuaternions(q0, look.quaternion, u); }, ease.out);
      // 캡슐이 열림
      const top = c.children[0];
      snd.chime();
      await anim(0.5, (u) => { top.position.y = u * 0.3; top.rotation.x = -u * 0.9; });
      caps.delete(n); shown = c;
      anim(0.6, (u) => { open = 0.9 - u * 0.9; setClaw(); });
      busy = false;
    },
  };
  let busy = false;
  return view;
}

// 캡슐 아래쪽: 흰 바탕 + 번호 (둘레 여러 군데)
function capTex(n, bg = '#ffffff', isTop = false) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const y = isTop ? h * 0.66 : h * 0.32;
    for (const u of [0.125, 0.375, 0.625, 0.875]) {
      if (isTop) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(u * w, y, 40, 34, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#0d1b4d'; g.font = `900 ${String(n).length > 2 ? 40 : 54}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(n), u * w, y + 2);
    }
  });
}
