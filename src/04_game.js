
// ===================== GAME STATE & SIMULATION =====================
const ROGUES = [];
const W = {
  ship: null, def: null, x: 0, z: 0, h: 0, v: 0, thr: 0.6, hp: 100, hpMax: 100, food: 100, fuel: 100, st: 100, stMax: 100,
  pax: 120, pax0: 120, coins: 0, cloak: false, cloakK: 0, boost: 0, boostCd: 0,
  turretYaw: 0, turretPitch: 0.25, aaCd: 0, samCd: 0, flareCd: 0,
  warships: [], air: [], shots: [], fx: [], enemies: [], missiles: [], flares: [],
  rogueT: 8, lightT: 6, flash: 0, time: 0, detect: 0, detected: false, alarmT: 0, spawnT: 0,
  warn: '', warnDet: '', nearIsl: -1, docked: -1, rescued: 0, islandsUsed: 0, kills: 0, hits: 0, waveHits: 0,
  captainSlot: 0, over: false, won: false, hornCd: 0, shake: 0, panic: 0, supplyMsg: '',
};
let shipModel = null;

function isAuthority() { return G.play !== 'online' || NET.isHost; }

function clearArr(a) { for (const o of a) if (o.mesh) scene.remove(o.mesh); a.length = 0; }
function resetWorld() {
  if (shipModel) { scene.remove(shipModel); shipModel = null; }
  clearArr(W.warships); clearArr(W.air); clearArr(W.shots); clearArr(W.fx); clearArr(W.missiles); clearArr(W.flares); clearArr(ROGUES);
  buildWorldMeshes();
  const def = SHIPS[S.ship]; W.def = def;
  shipModel = buildCruise(def); scene.add(shipModel);
  Object.assign(W, { x: WORLD.start.x, z: WORLD.start.z, h: 0, v: 0, thr: 0.55, hp: def.hp, hpMax: def.hp, food: 100, fuel: 100, st: def.stealthMax, stMax: def.stealthMax,
    pax: def.pax, pax0: def.pax, coins: 0, cloak: false, cloakK: 0, boost: 0, boostCd: 0, turretYaw: 0, turretPitch: 0.25, aaCd: 0, samCd: 0, flareCd: 0,
    rogueT: 7, lightT: 5, flash: 0, time: 0, detect: 0, detected: false, alarmT: 0, spawnT: 0, warn: '', warnDet: '', nearIsl: -1, docked: -1, rescued: 0, islandsUsed: 0, kills: 0, hits: 0, waveHits: 0,
    captainSlot: 0, over: false, won: false, hornCd: 0, shake: 0, panic: 0 });
  // warships patrol across the route
  const lanes = [[-820, 150, 1], [-560, 150, -1], [-250, 170, 1], [80, 170, -1], [380, 160, 1], [700, 150, -1]];
  lanes.forEach((l, i) => {
    const m = buildWarship(); scene.add(m);
    W.warships.push({ mesh: m, x: l[1] * l[2] * -1.2, z: l[0], dir: l[2], span: 330 + (i % 3) * 40, cx: (i % 2 ? 60 : -60), spd: 9 + (i % 3) * 2, sweep: Math.random() * 6, alert: 0, fireCd: 3 + i, idx: i, h: 0 });
  });
  G.ended = false;
}

// ---------- rogue waves ----------
function spawnRogue(force) {
  let r = ROGUES.find((q) => !q.active);
  if (!r) { if (ROGUES.length >= MAXR) return null; r = { active: false }; ROGUES.push(r); }
  const a = force && force.ang != null ? force.ang : Math.random() * Math.PI * 2;
  const dx = Math.sin(a), dz = Math.cos(a);
  const dist = 330;
  Object.assign(r, { active: true, dx, dz, x: W.x - dx * dist, z: W.z - dz * dist, spd: 34 + Math.random() * 10, h: 11 + Math.random() * 5, str: 0, age: 0, hit: false, life: 22 });
  return r;
}
function updateRogues(dt) {
  W.rogueT -= dt;
  if (W.rogueT <= 0) { spawnRogue(); W.rogueT = 9 + Math.random() * 6; }
  W.warn = '';
  let bestD = 1e9;
  for (const r of ROGUES) {
    if (!r.active) continue;
    r.age += dt; r.str = Math.min(1, r.age / 2.5);
    r.x += r.dx * r.spd * dt; r.z += r.dz * r.spd * dt;
    const rx = W.x - r.x, rz = W.z - r.z;
    const along = rx * r.dx + rz * r.dz; // >0 ship ahead of wave front? wave moves +dir, ship is ahead if along>0
    const lat = Math.abs(rx * r.dz - rz * r.dx);
    if (!r.hit && along < 6 && along > -30 && lat < 90) {
      r.hit = true;
      // bow into the wave: ship forward opposite to wave travel direction
      const fx = Math.sin(W.h), fz = Math.cos(W.h);
      const facing = -(fx * r.dx + fz * r.dz); // 1 = bow faces incoming wave
      const side = Math.abs(fx * r.dx + fz * r.dz) < 0.55; // broadside
      const k = facing > 0.55 ? 0.3 : side ? 1.0 : 0.65;
      const dmg = 9 * k;
      W.hp -= dmg; W.shake = 0.6 * k; W.waveHits++;
      const lost = Math.round((side ? 3 : 1) * k * 2);
      if (k > 0.5) W.pax = Math.max(0, W.pax - lost);
      W.panic = 2;
      SFX.splash();
      toast(k < 0.5 ? '🌊 หันหัวเรือรับคลื่นได้! กระแทกเบา ๆ' : side ? '🌊💥 คลื่นยักษ์ซัดด้านข้าง! ตัวเรือเสียหาย' : '🌊 โดนคลื่นยักษ์ซัด!');
    }
    if (along < -140 || r.age > r.life) r.active = false;
    // warning: wave approaching, within range
    if (!r.hit && along > 0 && along < 300 && lat < 160 && along < bestD) {
      bestD = along;
      // which side of the ship does the wave come from
      const sx = -r.dx, sz = -r.dz; // direction toward source
      const rightX = Math.cos(W.h), rightZ = -Math.sin(W.h);
      const sideDot = sx * rightX + sz * rightZ;
      const fx = Math.sin(W.h), fz = Math.cos(W.h);
      const front = sx * fx + sz * fz;
      W.warn = front > 0.6 ? '🌊 คลื่นยักษ์มาข้างหน้า! รักษาหัวเรือไว้' : front < -0.6 ? '🌊 คลื่นยักษ์มาข้างหลัง!' : sideDot > 0 ? '🌊 คลื่นยักษ์มาทางขวา! หันหัวเรือไปทางขวา' : '🌊 คลื่นยักษ์มาทางซ้าย! หันหัวเรือไปทางซ้าย';
    }
  }
  for (let i = 0; i < MAXR; i++) {
    const r = ROGUES[i], u = oceanU.uRogue.value[i];
    if (r && r.active) { u.set(r.x, r.z, r.dx, r.str); oceanU.uRogueH.value[i] = r.h; } else u.set(0, 0, 1, 0);
  }
}

// ---------- islands ----------
function islandNear() {
  let best = -1, bd = 1e9;
  WORLD.islands.forEach((isl, i) => {
    const d = Math.hypot(W.x - isl.dockX, W.z - isl.dockZ);
    const d2 = Math.hypot(W.x - isl.x, W.z - isl.z) - isl.r;
    const dd = Math.min(d, d2 + 10);
    if (dd < 75 && dd < bd) { bd = dd; best = i; }
  });
  return best;
}
function collectIsland(i) {
  const isl = WORLD.islands[i]; if (!isl) return false;
  if (isl.used) { toast('🏝️ เกาะนี้เก็บเสบียงไปแล้ว'); return false; }
  isl.used = true; W.islandsUsed++;
  W.food = Math.min(100, W.food + 45); W.fuel = Math.min(100, W.fuel + 45); W.hp = Math.min(W.hpMax, W.hp + W.hpMax * 0.3); W.st = W.stMax;
  const resc = 6 + (i % 3) * 2; W.pax += resc; W.rescued += resc; W.coins += 50;
  SFX.supply();
  toast('📦 เก็บเสบียงแล้ว! 🍖⛽🧰⚡ เต็ม + 🙋 ผู้รอดชีวิต ' + resc + ' คน +50 🪙');
  return true;
}

// ---------- actions ----------
function toggleCloak() {
  if (W.over) return;
  if (!W.cloak && W.st < 5) { toast('⚡ พลังงานล่องหนหมด! รอชาร์จก่อนนะ'); return; }
  W.cloak = !W.cloak; SFX.cloak(W.cloak);
  toast(W.cloak ? '👻 ล่องหนแล้ว! เรดาร์ศัตรูมองไม่เห็นเรา' : '🚢 เลิกล่องหนแล้ว');
}
function horn() { if (W.hornCd > 0) return; W.hornCd = 2; SFX.horn(); toast('📯 ปู๊นนน!'); }
function boostShip() { if (W.boostCd > 0 || W.fuel < 5) return; W.boost = 3; W.boostCd = 8; W.fuel -= 4; }

function turretWorldDir() {
  const yaw = W.h + W.turretYaw, p = W.turretPitch;
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
}
function turretMuzzle() {
  const d = turretWorldDir(); const y = shipModel ? shipModel.position.y + shipModel.userData.topY + 2.5 : 12;
  return new THREE.Vector3(W.x + d.x * 4, y + d.y * 4, W.z + d.z * 4);
}
function autoTarget() {
  let best = null, bd = 1e9;
  for (const a of W.air) { if (a.dead) continue; const d = Math.hypot(a.x - W.x, a.z - W.z, a.y - 10); if (d < bd) { bd = d; best = a; } }
  return best;
}
function fireAA(auto) {
  if (W.aaCd > 0 || W.over) return;
  W.aaCd = 0.11;
  let dir = turretWorldDir();
  if (auto) {
    const t = autoTarget();
    if (t) {
      const m = turretMuzzle(); const dist = Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z); const lead = dist / 260;
      dir = new THREE.Vector3(t.x + (t.vx || 0) * lead - m.x, t.y + (t.vy || 0) * lead - m.y, t.z + (t.vz || 0) * lead - m.z).normalize();
      // aim turret visually
      W.turretYaw = angDiff(W.h, Math.atan2(dir.x, dir.z)); W.turretPitch = Math.asin(clamp(dir.y, -1, 1));
    }
  }
  const m = turretMuzzle();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfff176 }));
  mesh.position.copy(m); scene.add(mesh);
  const sp = 260;
  W.shots.push({ mesh, x: m.x, y: m.y, z: m.z, vx: dir.x * sp + (Math.random() - 0.5) * 6, vy: dir.y * sp + (Math.random() - 0.5) * 6, vz: dir.z * sp + (Math.random() - 0.5) * 6, life: 1.8, kind: 'aa' });
  SFX.aa();
}
function fireSAM() {
  if (W.samCd > 0 || W.over) return;
  const t = autoTarget(); if (!t) { toast('🚀 ไม่มีเครื่องบินศัตรูในระยะ'); return; }
  W.samCd = 4;
  const m = turretMuzzle();
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.2, 8), new THREE.MeshBasicMaterial({ color: 0xffe082 })); scene.add(mesh);
  const d = turretWorldDir();
  W.missiles.push({ mesh, x: m.x, y: m.y, z: m.z, vx: d.x * 60, vy: Math.max(20, d.y * 60), vz: d.z * 60, target: t, life: 6, friendly: true });
  SFX.sam();
}
function dropFlare() {
  if (W.flareCd > 0 || W.over) return; W.flareCd = 6; SFX.flare();
  for (let i = 0; i < 4; i++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffab40 }));
    const a = Math.random() * 6.28; const x = W.x + Math.cos(a) * 14, z = W.z + Math.sin(a) * 14;
    mesh.position.set(x, 14, z); scene.add(mesh);
    W.flares.push({ mesh, x, y: 14, z, life: 4 });
  }
  for (const m of W.missiles) if (!m.friendly && W.flares.length) m.target = W.flares[Math.floor(Math.random() * W.flares.length)];
  toast('✨ ปล่อยแฟลร์หลอกมิสไซล์!');
}
function explode(x, y, z, big) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(big ? 5 : 3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0.95 }));
  mesh.position.set(x, y, z); scene.add(mesh);
  W.fx.push({ mesh, life: 0.6, max: 0.6, grow: big ? 14 : 8 });
  SFX.boom();
}

// ---------- enemy aircraft ----------
function spawnAir(kind, from) {
  const mesh = kind === 'heli' ? buildHeli() : buildJet(); scene.add(mesh);
  const a = Math.random() * 6.28;
  const x = from ? from.x : W.x + Math.cos(a) * 380, z = from ? from.z : W.z + Math.sin(a) * 380;
  W.air.push({ mesh, kind, x, y: kind === 'heli' ? 34 : 70, z, hp: kind === 'heli' ? 3 : 2, dead: false, fireCd: 2 + Math.random() * 2, orbit: Math.random() * 6.28, vx: 0, vy: 0, vz: 0, life: 45 });
}
function updateAir(dt) {
  for (const a of W.air) {
    if (a.dead) continue;
    a.life -= dt;
    const dx = W.x - a.x, dz = W.z - a.z, dist = Math.hypot(dx, dz) || 1;
    let tx, tz, ty, spd;
    if (a.kind === 'heli') {
      a.orbit += dt * 0.5;
      const R = 75;
      tx = W.x + Math.cos(a.orbit) * R; tz = W.z + Math.sin(a.orbit) * R; ty = 30 + Math.sin(a.orbit * 2) * 4; spd = 34;
    } else {
      // dive bomber: fly toward ship, then pass and loop back
      tx = W.x; tz = W.z; ty = dist < 120 ? 22 : 60; spd = 70;
      if (a.pass) { tx = a.px; tz = a.pz; ty = 70; if (Math.hypot(a.px - a.x, a.pz - a.z) < 40) a.pass = false; }
      else if (dist < 25) { a.pass = true; a.px = a.x + (a.x - W.x) * 3 + 100; a.pz = a.z + (a.z - W.z) * 3; }
    }
    const ddx = tx - a.x, ddz = tz - a.z, dl = Math.hypot(ddx, ddz) || 1;
    const vx = ddx / dl * spd, vz = ddz / dl * spd, vy = (ty - a.y) * 1.2;
    a.vx = lerp(a.vx, vx, Math.min(1, dt * 3)); a.vz = lerp(a.vz, vz, Math.min(1, dt * 3)); a.vy = lerp(a.vy, vy, Math.min(1, dt * 3));
    a.x += a.vx * dt; a.z += a.vz * dt; a.y += a.vy * dt;
    a.fireCd -= dt;
    if (a.fireCd <= 0 && dist < (a.kind === 'heli' ? 130 : 200)) {
      a.fireCd = a.kind === 'heli' ? 2.4 : 4.5;
      if (W.cloak && Math.random() < 0.75) { /* lost lock while cloaked */ }
      else if (a.kind === 'jet' && Math.random() < 0.5) {
        const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 8), new THREE.MeshBasicMaterial({ color: 0xff5252 })); scene.add(mesh);
        W.missiles.push({ mesh, x: a.x, y: a.y, z: a.z, vx: dx / dist * 40, vy: -5, vz: dz / dist * 40, target: null, life: 7, friendly: false });
      } else {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff7043 })); scene.add(mesh);
        const sp = 90, t = dist / sp;
        W.shots.push({ mesh, x: a.x, y: a.y, z: a.z, vx: (W.x + Math.sin(W.h) * W.v * t - a.x) / t, vy: (8 - a.y) / t, vz: (W.z + Math.cos(W.h) * W.v * t - a.z) / t, life: 4, kind: 'enemy' });
      }
    }
    if (a.life <= 0) { a.dead = true; a.remove = true; }
    const m = a.mesh; m.position.set(a.x, a.y, a.z);
    m.rotation.y = Math.atan2(a.vx, a.vz);
    m.rotation.x = a.kind === 'jet' ? 0.1 : 0.08;
    if (m.userData.rotor) m.userData.rotor.rotation.y += dt * 30;
  }
  for (let i = W.air.length - 1; i >= 0; i--) if (W.air[i].remove) { scene.remove(W.air[i].mesh); W.air.splice(i, 1); }
}
function damageShip(d, why) {
  if (W.over) return;
  W.hp -= d; W.shake = Math.max(W.shake, 0.4); W.hits++;
  if (d >= 4 && Math.random() < 0.6) W.pax = Math.max(0, W.pax - 1);
  SFX.hit();
  if (why) toast(why);
}

function updateShots(dt) {
  for (let i = W.shots.length - 1; i >= 0; i--) {
    const s = W.shots[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt;
    s.mesh.position.set(s.x, s.y, s.z);
    let gone = s.life <= 0 || s.y < 0;
    if (s.kind === 'aa') {
      for (const a of W.air) {
        if (a.dead) continue;
        if (Math.hypot(a.x - s.x, a.y - s.y, a.z - s.z) < (a.kind === 'heli' ? 7 : 6.5)) { a.hp--; gone = true; explode(s.x, s.y, s.z, false); if (a.hp <= 0) { a.dead = true; a.remove = true; W.kills++; W.coins += 20; explode(a.x, a.y, a.z, true); toast('💥 ยิงเครื่องบินศัตรูตก! +20 🪙'); } break; }
      }
      if (!gone) for (const m of W.missiles) { if (!m.friendly && !m.dead && Math.hypot(m.x - s.x, m.y - s.y, m.z - s.z) < 4) { m.dead = true; gone = true; explode(s.x, s.y, s.z, false); break; } }
    } else if (s.kind === 'enemy') {
      if (Math.hypot(W.x - s.x, W.z - s.z) < W.def.len * 0.45 && s.y < 22) { gone = true; damageShip(3); explode(s.x, s.y, s.z, false); }
    } else if (s.kind === 'cannon') {
      if (Math.hypot(W.x - s.x, W.z - s.z) < W.def.len * 0.45 && s.y < 16) { gone = true; damageShip(6, '💣 ปืนใหญ่เรือรบยิงโดน!'); explode(s.x, s.y, s.z, true); }
    }
    if (gone) { scene.remove(s.mesh); W.shots.splice(i, 1); }
  }
  for (let i = W.missiles.length - 1; i >= 0; i--) {
    const m = W.missiles[i]; m.life -= dt;
    let tx, ty, tz;
    if (m.friendly) { const t = m.target && !m.target.dead && !m.target.remove ? m.target : autoTarget(); if (t) { m.target = t; tx = t.x; ty = t.y; tz = t.z; } }
    else { const t = m.target; if (t && t.life > 0) { tx = t.x; ty = t.y; tz = t.z; } else { tx = W.x; ty = 6; tz = W.z; } }
    const spd = m.friendly ? 130 : 62;
    if (tx != null) {
      const dx = tx - m.x, dy = ty - m.y, dz = tz - m.z, l = Math.hypot(dx, dy, dz) || 1;
      m.vx = lerp(m.vx, dx / l * spd, Math.min(1, dt * 4)); m.vy = lerp(m.vy, dy / l * spd, Math.min(1, dt * 4)); m.vz = lerp(m.vz, dz / l * spd, Math.min(1, dt * 4));
    }
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    m.mesh.position.set(m.x, m.y, m.z); m.mesh.lookAt(m.x + m.vx, m.y + m.vy, m.z + m.vz); m.mesh.rotateX(Math.PI / 2);
    let gone = m.life <= 0 || m.dead;
    if (m.friendly && m.target && !m.target.dead && Math.hypot(m.target.x - m.x, m.target.y - m.y, m.target.z - m.z) < 9) { m.target.hp = 0; m.target.dead = true; m.target.remove = true; W.kills++; W.coins += 20; explode(m.x, m.y, m.z, true); toast('🚀💥 มิสไซล์ SAM ยิงโดน! +20 🪙'); gone = true; }
    if (!m.friendly) {
      if (m.target && m.target.life > 0 && Math.hypot(m.target.x - m.x, m.target.y - m.y, m.target.z - m.z) < 5) { explode(m.x, m.y, m.z, false); gone = true; }
      else if (Math.hypot(W.x - m.x, W.z - m.z) < W.def.len * 0.45 && m.y < 18) { damageShip(9, '🚀💥 มิสไซล์ศัตรูโดนเรือ!'); explode(m.x, m.y, m.z, true); gone = true; }
    }
    if (m.y < 0) { explode(m.x, 1, m.z, false); gone = true; }
    if (gone) { scene.remove(m.mesh); W.missiles.splice(i, 1); }
  }
  for (let i = W.flares.length - 1; i >= 0; i--) { const f = W.flares[i]; f.life -= dt; f.y -= dt * 2; f.mesh.position.y = f.y; f.mesh.scale.setScalar(1 + Math.sin(W.time * 20) * 0.2); if (f.life <= 0) { scene.remove(f.mesh); W.flares.splice(i, 1); } }
  for (let i = W.fx.length - 1; i >= 0; i--) { const f = W.fx[i]; f.life -= dt; const k = 1 - f.life / f.max; f.mesh.scale.setScalar(1 + k * f.grow / 3); f.mesh.material.opacity = Math.max(0, 1 - k); if (f.life <= 0) { scene.remove(f.mesh); W.fx.splice(i, 1); } }
}
