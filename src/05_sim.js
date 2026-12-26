
// ===================== MAIN SIMULATION STEP =====================
// CTRL: combined control state filled by input module
const CTRL = { steer: 0, thr: 0, boost: false, aimX: 0, aimY: 0, fire: false, auto: false };

function updateWarships(dt) {
  let seen = false;
  for (const w of W.warships) {
    w.x += w.dir * w.spd * dt;
    if (w.x > w.cx + w.span) { w.x = w.cx + w.span; w.dir = -1; }
    if (w.x < w.cx - w.span) { w.x = w.cx - w.span; w.dir = 1; }
    w.h = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    w.sweep += dt * 0.7;
    const coneA = w.h + Math.sin(w.sweep) * 1.1;
    w.coneA = coneA;
    const dx = W.x - w.x, dz = W.z - w.z, d = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const inCone = d < 240 && Math.abs(angDiff(coneA, ang)) < 0.34;
    const close = d < 55;
    w.inCone = inCone;
    if ((inCone || close) && !W.cloak && W.cloakK < 0.5) { seen = true; w.alert = 3; }
    w.alert = Math.max(0, w.alert - dt);
    w.fireCd -= dt;
    if (w.alert > 0 && !W.cloak && d < 330 && w.fireCd <= 0) {
      w.fireCd = 4.2;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 6, 6), new THREE.MeshBasicMaterial({ color: 0x212121 })); scene.add(mesh);
      const T = d / 70;
      const tx = W.x + Math.sin(W.h) * W.v * T, tz = W.z + Math.cos(W.h) * W.v * T;
      W.shots.push({ mesh, x: w.x, y: 6, z: w.z, vx: (tx - w.x) / T, vy: (0.5 * 9.8 * T * T - 6) / T, vz: (tz - w.z) / T, life: T + 1.5, kind: 'cannon', grav: true });
    }
    const m = w.mesh;
    m.position.set(w.x, waveH(w.x, w.z) * 0.6, w.z);
    m.rotation.y = w.h;
    m.rotation.z = Math.sin(W.time * 1.3 + w.idx) * 0.05;
    m.userData.cone.rotation.y = coneA - w.h;
    m.userData.dish.rotation.y += dt * 2;
    const alerted = w.alert > 0;
    m.userData.coneMesh.material.color.set(alerted ? 0xff0000 : 0xff3b3b);
    m.userData.coneMesh.material.opacity = alerted ? 0.3 : 0.16;
    m.userData.lamp.material.color.set(alerted ? 0xff0000 : 0xff7043);
  }
  // gravity for cannon balls
  for (const s of W.shots) if (s.grav) s.vy -= 9.8 * dt;
  if (seen) {
    W.detect = Math.min(1, W.detect + dt * 0.9);
    if (W.detect >= 1 && !W.detected) { W.detected = true; SFX.alarm(); toast('🚨 เรดาร์ตรวจพบ! เรือรบเรียกเครื่องบินมาโจมตี! กด 👻 ล่องหน!'); W.spawnT = 0.1; }
  } else {
    W.detect = Math.max(0, W.detect - dt * (W.cloak ? 1.2 : 0.35));
    if (W.detect <= 0.05 && W.detected) { W.detected = false; }
  }
  if (W.detected) {
    W.spawnT -= dt;
    const alive = W.air.filter((a) => !a.dead).length;
    if (W.spawnT <= 0 && alive < 3) {
      const near = W.warships.filter((w) => w.alert > 0).sort((a, b) => Math.hypot(a.x - W.x, a.z - W.z) - Math.hypot(b.x - W.x, b.z - W.z))[0];
      spawnAir(Math.random() < 0.55 ? 'heli' : 'jet', near);
      W.spawnT = 7;
    }
  }
  W.warnDet = W.cloak ? '' : W.detected ? '🚨 เรดาร์ตรวจพบ! กด 👻 ล่องหน' : W.detect > 0.15 ? '📡 เรดาร์ศัตรูกำลังจับเรา... ' + Math.round(W.detect * 100) + '%' : '';
}

function updateShip(dt) {
  const def = W.def;
  // throttle
  if (CTRL.thr > 0) W.thr = Math.min(1, W.thr + dt * 0.45);
  if (CTRL.thr < 0) W.thr = Math.max(-0.3, W.thr - dt * 0.6);
  if (CTRL.boost) boostShip();
  W.boost = Math.max(0, W.boost - dt); W.boostCd = Math.max(0, W.boostCd - dt); W.hornCd = Math.max(0, W.hornCd - dt);
  const maxV = def.speed * (W.boost > 0 ? 1.45 : 1) * (W.fuel <= 0 ? 0.35 : 1);
  const target = W.thr * maxV;
  W.v = lerp(W.v, target, Math.min(1, dt * 0.6));
  const turnRate = 0.55 * (0.35 + 0.65 * Math.min(1, Math.abs(W.v) / 10 + 0.3));
  W.h -= CTRL.steer * turnRate * dt * (W.v < -0.5 ? -1 : 1);
  W.x += Math.sin(W.h) * W.v * dt; W.z += Math.cos(W.h) * W.v * dt;
  // island collision: push out
  for (const isl of WORLD.islands) {
    const dx = W.x - isl.x, dz = W.z - isl.z, d = Math.hypot(dx, dz), minD = isl.r * 0.95 + def.wid * 0.5;
    if (d < minD) { W.x = isl.x + dx / d * minD; W.z = isl.z + dz / d * minD; W.v *= 0.9; }
  }
  const H = WORLD.harbor;
  if (W.z > H.z + 10) { const d = Math.hypot(W.x - H.x, W.z - H.z - 70); if (d < 150) { } }
  const lim = WORLD.size * 0.48;
  W.x = clamp(W.x, -lim, lim); W.z = clamp(W.z, -lim, lim + 200);
  // resources
  W.fuel = Math.max(0, W.fuel - dt * (0.12 + Math.max(0, W.thr) * 0.22 + (W.boost > 0 ? 0.5 : 0)));
  W.food = Math.max(0, W.food - dt * 0.16);
  if (W.food <= 0) { W.paxF = (W.paxF || 0) + dt; if (W.paxF > 4) { W.paxF = 0; W.pax = Math.max(0, W.pax - 1); toast('🍖 เสบียงหมด! ผู้โดยสารหิว... แวะเกาะร้างนะ'); } }
  if (W.cloak) { W.st -= dt * 7; if (W.st <= 0) { W.st = 0; W.cloak = false; SFX.cloak(false); toast('⚡ พลังงานล่องหนหมด!'); } }
  else W.st = Math.min(W.stMax, W.st + dt * 3.2);
  W.cloakK = lerp(W.cloakK, W.cloak ? 1 : 0, Math.min(1, dt * 4));
  // turret aim (gunner)
  if (!CTRL.auto) {
    W.turretYaw -= CTRL.aimX * 1.6 * dt;
    W.turretPitch = clamp(W.turretPitch + CTRL.aimY * 1.0 * dt, -0.15, 1.2);
  }
  W.aaCd = Math.max(0, W.aaCd - dt); W.samCd = Math.max(0, W.samCd - dt); W.flareCd = Math.max(0, W.flareCd - dt);
  if (CTRL.fire) fireAA(CTRL.auto);
  // near island
  W.nearIsl = islandNear();
  if (W.nearIsl >= 0 && WORLD.islands[W.nearIsl].used) W.nearIsl = -1;
  // harbor
  const dh = Math.hypot(W.x - H.x, W.z - (H.z - 20));
  if (!W.over && (dh < H.r + 20 || W.z > H.z + 30 && Math.abs(W.x - H.x) < 150)) endVoyage(true);
  if (!W.over && (W.hp <= 0 || W.pax <= 0)) endVoyage(false);
}

function updateWeather(dt) {
  const sea = SEAS[S.sea];
  W.lightT -= dt;
  if (W.lightT <= 0) {
    W.lightT = 5 + Math.random() * 8;
    W.flash = 1;
    const near = Math.random() < 0.5;
    setTimeout(() => SFX.thunder(near), near ? 300 : 1400);
    if (Math.random() < 0.5) setTimeout(() => { W.flash = 0.7; }, 140);
  }
  W.flash = Math.max(0, W.flash - dt * 3.5);
  oceanU.uFlash.value = W.flash; skyMat.uniforms.flash.value = W.flash * 0.8;
  $('flash').style.opacity = String(W.flash * 0.45);
  lightning.intensity = W.flash * 6;
  // precipitation follows ship
  const arr = pGeo.attributes.position.array;
  const fall = sea.snow ? 22 : 95;
  for (let i = 0; i < PN; i++) {
    arr[i * 3 + 1] -= fall * dt;
    arr[i * 3] += (sea.snow ? Math.sin(W.time * 2 + i) * 6 : 28) * dt;
    if (arr[i * 3 + 1] < 0) { arr[i * 3 + 1] = 170; arr[i * 3] = W.x + (Math.random() - 0.5) * 420; arr[i * 3 + 2] = W.z + (Math.random() - 0.5) * 420; }
    if (arr[i * 3] > W.x + 210) arr[i * 3] -= 420;
  }
  pGeo.attributes.position.needsUpdate = true;
  SFX.rain(G.state === 'play' ? (sea.snow ? 0.08 : 0.16 * sea.rain) : 0.05);
}

function placeShipModel(dt) {
  if (!shipModel) return;
  const L = W.def.len;
  const hc = waveH(W.x, W.z);
  const hf = waveH(W.x + Math.sin(W.h) * L * 0.4, W.z + Math.cos(W.h) * L * 0.4);
  const hb = waveH(W.x - Math.sin(W.h) * L * 0.4, W.z - Math.cos(W.h) * L * 0.4);
  const rx = Math.cos(W.h), rz = -Math.sin(W.h);
  const hr = waveH(W.x + rx * 5, W.z + rz * 5), hl = waveH(W.x - rx * 5, W.z - rz * 5);
  shipModel.position.set(W.x, hc * 0.85 - 0.6, W.z);
  shipModel.rotation.order = 'YXZ';
  shipModel.rotation.y = W.h;
  shipModel.rotation.x = lerp(shipModel.rotation.x, -Math.atan2(hf - hb, L * 0.8), Math.min(1, dt * 4));
  shipModel.rotation.z = lerp(shipModel.rotation.z, Math.atan2(hr - hl, 10) + CTRL.steer * 0.06, Math.min(1, dt * 4));
  setCloakVisual(shipModel, W.cloakK);
  const tur = shipModel.userData.turret, head = shipModel.userData.turretHead;
  tur.rotation.y = W.turretYaw; head.rotation.x = -W.turretPitch;
  const sea = SEAS[S.sea];
  shipModel.userData.search.intensity = sea.light < 0.6 ? 6000 : 1500;
}

function simStep(dt) {
  if (W.over) { updateWeather(dt); return; }
  W.time += dt;
  oceanU.uTime.value = W.time;
  updateShip(dt);
  updateRogues(dt);
  updateWarships(dt);
  updateAir(dt);
  updateShots(dt);
  updateWeather(dt);
  W.shake = Math.max(0, W.shake - dt);
  W.panic = Math.max(0, W.panic - dt);
  islandMeshes.forEach((m, i) => {
    const isl = WORLD.islands[i];
    if (m.userData.glow) { m.userData.glow.material.color.set(isl.used ? 0x555555 : 0x7dffb2); m.userData.glow.rotation.z += dt; }
    if (m.userData.fire) m.userData.fire.scale.setScalar(1 + Math.sin(W.time * 9 + i) * 0.15);
    for (let k = 0; k < 2; k++) { const p = m.userData['sv' + k]; if (p) { p.visible = !isl.used; p.userData.arm.rotation.z = -0.5 + Math.sin(W.time * 6 + k) * 0.5; } }
  });
  if (harborMesh) harborMesh.userData.beam.rotation.y += dt * 0.8;
  updateCrests();
}

function stars() {
  const pr = W.pax / W.pax0, hr = W.hp / W.hpMax;
  let s = 1; if (pr >= 0.8 && hr >= 0.4) s = 2; if (pr >= 0.95 && hr >= 0.6) s = 3;
  return s;
}
function endVoyage(won) {
  if (W.over) return;
  W.over = true; W.won = won;
  if (won) SFX.win(); else SFX.lose();
  if (G.play === 'online' && NET.isHost) netSend({ t: 'end', won: won ? 1 : 0 });
  showEnd(won);
}
