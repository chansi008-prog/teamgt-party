// 로터리 추첨기: 유리 구 안에서 번호 공이 튀고, 하나씩 튀어나옴
import { THREE, baseScene, goldMat, ballTex, plateTex, anim, ease, wait, rnd, toScreen } from './stage.js';
import { snd } from './sound.js';

const R = 2.05, r = 0.2;
const BALL_GEO = new THREE.SphereGeometry(r, 32, 20); BALL_GEO.userData.keep = true;

export async function lottoView({ mode = 'single', balls = [], teams = 7, placed = {}, leaders = [] }) {
  const scene = baseScene({ fog: new THREE.Fog('#0a1640', 20, 45) });
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 100);
  const teamMode = mode === 'teams';
  const C = new THREE.Vector3(teamMode ? -4.6 : 0, 3.1, 0);

  // 조명
  scene.add(new THREE.HemisphereLight('#bcd0ff', '#1a1030', 0.7));
  const key = new THREE.SpotLight('#fff2d0', 260, 30, 0.6, 0.6); key.position.set(C.x + 2, 11, 6); key.target.position.copy(C); scene.add(key, key.target);
  const rim = new THREE.PointLight('#6f8dff', 40, 18); rim.position.set(C.x - 4, 5, -4); scene.add(rim);

  // 바닥: 반짝이는 무대 + 금빛 원
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: '#0b1640', metalness: 0.6, roughness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ringM = goldMat(0.3);
  for (const [rad, w] of [[3.2, 0.06], [3.6, 0.03]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(rad, rad + w, 96), ringM); ring.rotation.x = -Math.PI / 2; ring.position.set(C.x, 0.01, C.z); scene.add(ring); }

  // 받침대
  const stand = new THREE.Group(); stand.position.set(C.x, 0, C.z); scene.add(stand);
  const navyM = new THREE.MeshStandardMaterial({ color: '#13286b', metalness: 0.4, roughness: 0.4 });
  const g1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.35, 48), navyM); g1.position.y = 0.18; stand.add(g1);
  const g2 = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.06, 12, 64), ringM); g2.rotation.x = Math.PI / 2; g2.position.y = 0.36; stand.add(g2);
  const g3 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 0.8, 32), ringM); g3.position.y = 0.75; stand.add(g3);
  const g4 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 12, 48), ringM); g4.rotation.x = Math.PI / 2; g4.position.y = C.y - R + 0.05; stand.add(g4);
  // 받침 기둥 셋
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, C.y - R + 0.2, 10), ringM); leg.position.set(Math.cos(a) * 0.75, (C.y - R) / 2 + 0.6, Math.sin(a) * 0.75); stand.add(leg); }

  // 유리 구
  const glass = new THREE.Mesh(new THREE.SphereGeometry(R + 0.04, 64, 40), new THREE.MeshPhysicalMaterial({ color: '#cfe0ff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, envMapIntensity: 1.6, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.copy(C); glass.renderOrder = 2; scene.add(glass);
  const cage = new THREE.Group(); cage.position.copy(C); scene.add(cage);
  const eq = new THREE.Mesh(new THREE.TorusGeometry(R + 0.06, 0.05, 12, 96), ringM); eq.rotation.x = Math.PI / 2; cage.add(eq);
  for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(R + 0.06, 0.035, 10, 96), ringM); m.rotation.y = i * Math.PI / 2 + Math.PI / 4; cage.add(m); }
  // 위쪽 목 (공이 나오는 곳)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.55, 32, 1, true), ringM); neck.position.set(C.x, C.y + R + 0.18, C.z); scene.add(neck);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 10, 32), ringM); lip.rotation.x = Math.PI / 2; lip.position.set(C.x, C.y + R + 0.46, C.z); scene.add(lip);
  // 왕관 장식
  const crown = new THREE.Group(); crown.position.set(C.x, C.y + R + 0.5, C.z);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 8), ringM); sp.position.set(Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36); crown.add(sp); const gem = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff5c8' })); gem.position.set(Math.cos(a) * 0.36, 0.28, Math.sin(a) * 0.36); crown.add(gem); }
  scene.add(crown);

  // 공
  const B = new Map(); // n -> {mesh, p, v, state}
  const mkBall = (n, gold = false) => {
    const mat = new THREE.MeshStandardMaterial({ map: ballTex(n, gold ? '#f0c85a' : '#ffffff', '#13204a', gold ? null : null), roughness: 0.25, metalness: gold ? 0.5 : 0.05 });
    const m = new THREE.Mesh(BALL_GEO, mat); scene.add(m); return m;
  };
  const inside = balls.filter((n) => !placed[n]);
  for (const n of inside) {
    const m = mkBall(n);
    const p = new THREE.Vector3(rnd(-1, 1), rnd(-1, 0.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(0, R - r - 0.05)); p.y = -Math.abs(p.y) * 0.9;
    B.set(n, { mesh: m, p, v: new THREE.Vector3(), free: true });
  }

  // 조 통 (조 배정 모드)
  const tubes = [];
  if (teamMode) {
    const x0 = -1.5, x1 = 6.3, H = 4.3;
    const glassM = new THREE.MeshPhysicalMaterial({ color: '#dfe9ff', transparent: true, opacity: 0.13, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
    for (let t = 1; t <= teams; t++) {
      const x = teams > 1 ? x0 + (x1 - x0) * (t - 1) / (teams - 1) : 2;
      const g = new THREE.Group(); g.position.set(x, 0, 0); scene.add(g);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 32), navyM); base.position.y = 0.15; g.add(base);
      const bring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 40), ringM); bring.rotation.x = Math.PI / 2; bring.position.y = 0.3; g.add(bring);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, H, 32, 1, true), glassM); tube.position.y = 0.3 + H / 2; tube.renderOrder = 2; g.add(tube);
      const top = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 8, 32), ringM); top.rotation.x = Math.PI / 2; top.position.y = 0.3 + H; g.add(top);
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.36), new THREE.MeshBasicMaterial({ map: plateTex(`${t}조`, { size: 120 }), toneMapped: false }));
      lbl.position.set(0, 0.6 + H + 0.35, 0); g.add(lbl);
      tubes.push({ x, y0: 0.3, n: 0 });
    }
    // 조장 공 (금빛) + 이미 배정된 공
    leaders.forEach((n, i) => { if (i < teams) { const m = mkBall(n, true); placeIn(m, i + 1, 0); m.rotation.y = 0; } });
    const order = Object.entries(placed).filter(([n]) => balls.includes(+n)).sort((a, b) => a[1] - b[1]);
    const cnt = Array(teams + 1).fill(1);
    for (const [n, t] of order) { const m = mkBall(+n); placeIn(m, t, cnt[t]++); }
  }
  function slotPos(t, k) { const tb = tubes[t - 1]; return new THREE.Vector3(tb.x, tb.y0 + r + 0.01 + k * (2 * r + 0.02), 0); }
  function placeIn(m, t, k) { m.position.copy(slotPos(t, k)); m.rotation.set(0, 0, 0); }

  // 카메라
  const camHome = teamMode ? { p: new THREE.Vector3(0.8, 3.4, 17.2), t: new THREE.Vector3(0.8, 1.75, 0) } : { p: new THREE.Vector3(0, 4.0, 9.6), t: new THREE.Vector3(0, 3.0, 0) };
  camera.position.copy(camHome.p); camera.lookAt(camHome.t);

  const view = {
    scene, camera, mixing: false,
    mix(on) { this.mixing = on; if (on) snd.whoosh(0.8); },
    tubeX() { return tubes.map((tb) => toScreen(new THREE.Vector3(tb.x, 0, 0), camera).x); },
    tubeY() { return toScreen(new THREE.Vector3(tubes[0]?.x || 0, 0, 0.5), camera).y; },
    onResize() { setTimeout(() => view.onLayout?.(), 0); },
    update(dt, time) {
      cage.rotation.y += dt * (this.mixing ? 0.6 : 0.08);
      crown.rotation.y -= dt * 0.3;
      sim(dt);
      // 살짝 숨쉬는 카메라
      camera.position.x = camHome.p.x + Math.sin(time * 0.25) * 0.25;
      camera.lookAt(camHome.t);
    },
    // 공 하나 꺼내기. 조 모드면 t조 통 k번째 자리로
    async draw(n, t = 0, k = 0, fast = false, onShow = null) {
      const b = B.get(n); if (!b) return;
      b.free = false;
      const m = b.mesh;
      const start = C.clone().add(b.p);
      const exit = new THREE.Vector3(C.x, C.y + R + 0.55, C.z);
      if (!fast) snd.drumroll(0.9);
      // 구 안에서 목으로 올라감
      await anim(fast ? 0.35 : 0.8, (u) => { m.position.lerpVectors(start, new THREE.Vector3(C.x, C.y + R - r, C.z), u); }, ease.io);
      snd.pop();
      await anim(fast ? 0.15 : 0.3, (u) => { m.position.set(C.x, C.y + R - r + (exit.y - (C.y + R - r)) * u, C.z); });
      B.delete(n);
      if (!fast) {
        // 카메라 앞으로 크게
        const dir = camHome.t.clone().sub(camHome.p).normalize();
        const front = camHome.p.clone().add(dir.multiplyScalar(teamMode ? 5.5 : 5.2)); front.y += teamMode ? -0.1 : 0.45;
        const p0 = m.position.clone(); const mid = p0.clone().lerp(front, 0.5); mid.y += 1.2;
        const curve = new THREE.QuadraticBezierCurve3(p0, mid, front);
        snd.whoosh(0.5);
        const q0 = m.quaternion.clone(); const look = new THREE.Object3D(); look.position.copy(front); look.lookAt(camera.position);
        await anim(0.7, (u) => { m.position.copy(curve.getPoint(u)); m.scale.setScalar(1 + u * 2.6); m.quaternion.slerpQuaternions(q0, look.quaternion, u); }, ease.out);
        onShow?.();
        await anim(teamMode ? 1.1 : 1.6, (u) => { m.rotation.y = look.rotation.y + Math.sin(u * Math.PI * 2) * 0.12; });
      }
      if (!teamMode) { view.shown = m; onShow?.(); return; }
      // 조 통으로
      const tb = tubes[t - 1]; const dst = slotPos(t, k); const above = new THREE.Vector3(tb.x, 0.3 + 4.3 + 0.6, 0);
      const p0 = m.position.clone(), s0 = m.scale.x;
      const mid = p0.clone().lerp(above, 0.5); mid.y += 1.5;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, above);
      await anim(fast ? 0.55 : 0.7, (u) => { m.position.copy(curve.getPoint(u)); m.scale.setScalar(s0 + (1 - s0) * u); m.rotation.x += 0.2; }, ease.io);
      await anim(fast ? 0.3 : 0.45, (u) => { m.position.lerpVectors(above, dst, u); }, ease.in);
      m.rotation.set(0, 0, 0);
      snd.drop();
      await anim(0.15, (u) => { m.position.y = dst.y + Math.sin(u * Math.PI) * 0.08; });
    },
    // 한 조 인원을 한꺼번에: 공이 연달아 튀어나와 앞에 한 줄로 → 이름 보여 주고 → t조 통으로
    async drawGroup(ns, t, k0, onShow = null) {
      const dir = camHome.t.clone().sub(camHome.p).normalize();
      const center = camHome.p.clone().add(dir.clone().multiplyScalar(7.2)); center.y += 0.55;
      const right = new THREE.Vector3(1, 0, 0);
      const sp = Math.min(1.0, 7.6 / Math.max(1, ns.length));
      const spots = ns.map((_, i) => center.clone().addScaledVector(right, (i - (ns.length - 1) / 2) * sp));
      const look = new THREE.Object3D(); look.position.copy(center); look.lookAt(camHome.p);
      const scl = Math.min(1.9, sp * 1.9);
      const meshes = [];
      snd.drumroll(0.8);
      await wait(0.6);
      await Promise.all(ns.map(async (n, i) => {
        await wait(i * 0.2);
        const b = B.get(n); if (!b) return;
        b.free = false; B.delete(n);
        const m = b.mesh; meshes[i] = m;
        const start = C.clone().add(b.p);
        const exit = new THREE.Vector3(C.x, C.y + R + 0.55, C.z);
        await anim(0.3, (u) => { m.position.lerpVectors(start, exit, u); }, ease.in);
        snd.pop();
        const mid = exit.clone().lerp(spots[i], 0.5); mid.y += 1.4;
        const cv = new THREE.QuadraticBezierCurve3(exit, mid, spots[i]);
        const q0 = m.quaternion.clone();
        await anim(0.65, (u) => { m.position.copy(cv.getPoint(u)); m.scale.setScalar(1 + (scl - 1) * u); m.quaternion.slerpQuaternions(q0, look.quaternion, u); }, ease.out);
      }));
      snd.chime();
      onShow?.(spots.map((p) => toScreen(p.clone().add(new THREE.Vector3(0, -0.2 * scl - 0.12, 0)), camera)));
      await wait(2.3);
      onShow?.(null);
      // 통으로
      const tb = tubes[t - 1]; const above = new THREE.Vector3(tb.x, 0.3 + 4.3 + 0.6, 0);
      snd.whoosh(0.6);
      await Promise.all(meshes.map(async (m, i) => {
        if (!m) return;
        await wait(i * 0.12);
        const p0 = m.position.clone(); const mid = p0.clone().lerp(above, 0.5); mid.y += 1.2;
        const cv = new THREE.QuadraticBezierCurve3(p0, mid, above);
        await anim(0.6, (u) => { m.position.copy(cv.getPoint(u)); m.scale.setScalar(scl + (1 - scl) * u); }, ease.io);
        const dst = slotPos(t, k0 + i);
        await anim(0.35, (u) => { m.position.lerpVectors(above, dst, u); }, ease.in);
        m.rotation.set(0, 0, 0); snd.drop();
      }));
    },
    // 경품용: 같은 이름으로
    async play(n) {
      if (this.shown) { scene.remove(this.shown); this.shown.material.map.dispose(); this.shown.material.dispose(); this.shown = null; }
      if (!this.mixing) { this.mix(true); await wait(1.0); }
      snd.drumroll(1.5); await wait(1.4);
      await this.draw(n, 0, 0, false);
      this.mix(false);
    },
  };

  // 공 물리
  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
  function sim(dt) {
    const arr = [...B.values()].filter((b) => b.free);
    const sub = 3, h = dt / sub, lim = R - r;
    for (let s = 0; s < sub; s++) {
      for (const b of arr) {
        b.v.y -= 9.8 * h;
        if (view.mixing) {
          const low = Math.max(0, -(b.p.y) / R); // 아래쪽일수록 바람 셈
          b.v.y += (16 + 22 * low) * h * (0.6 + Math.random() * 0.8);
          b.v.x += (Math.random() - 0.5) * 30 * h - b.p.z * 2 * h; b.v.z += (Math.random() - 0.5) * 30 * h + b.p.x * 2 * h;
        }
        b.v.multiplyScalar(1 - 0.4 * h);
        b.p.addScaledVector(b.v, h);
        const d = b.p.length();
        if (d > lim) {
          nrm.copy(b.p).divideScalar(d); b.p.copy(nrm).multiplyScalar(lim);
          const vn = b.v.dot(nrm); if (vn > 0) { b.v.addScaledVector(nrm, -1.6 * vn); if (vn > 3 && Math.random() < 0.04) snd.clack(); }
        }
      }
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i], c = arr[j]; tmp.subVectors(c.p, a.p); const d2 = tmp.lengthSq();
        if (d2 < 4 * r * r && d2 > 1e-8) {
          const d = Math.sqrt(d2); nrm.copy(tmp).divideScalar(d); const o = (2 * r - d) / 2;
          a.p.addScaledVector(nrm, -o); c.p.addScaledVector(nrm, o);
          const rv = tmp.subVectors(c.v, a.v).dot(nrm);
          if (rv < 0) { a.v.addScaledVector(nrm, rv * 0.9); c.v.addScaledVector(nrm, -rv * 0.9); }
        }
      }
    }
    for (const b of arr) {
      b.mesh.position.copy(C).add(b.p);
      b.mesh.rotation.x += b.v.z * dt / r * 0.5; b.mesh.rotation.z -= b.v.x * dt / r * 0.5;
    }
  }
  // 처음에 바닥에 가라앉히기
  for (let i = 0; i < 90; i++) sim(1 / 60);
  return view;
}
