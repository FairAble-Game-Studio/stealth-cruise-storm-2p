
// ===================== HUD PANES & INPUT =====================
const hud = $('hud');
const PINS = []; // per local player input
function mkPin() { return { steer: 0, thr: 0, boost: false, aimX: 0, aimY: 0, fire: false, cloak: 0, sam: 0, flare: 0, dock: 0, horn: 0, swap: 0, jx: 0, jy: 0 }; }

function roleOfPane(i) {
  // returns 'both' | 'captain' | 'gunner'
  if (G.play === '1p') return 'both';
  if (G.play === '2p') { const capPane = W.captainSlot === 0 ? 0 : 1; return i === capPane ? 'captain' : 'gunner'; }
  // online
  const n = Math.max(1, NET.ros.length);
  if (n <= 1) return 'both';
  return NET.slot === W.captainSlot ? 'captain' : 'gunner';
}

function paneHTML(i, role) {
  const gun = role === 'gunner', cap = role !== 'gunner';
  let h = '<div class="top"><div class="role"></div>' +
    '<div class="bar"><i>❤️</i><u><b class="bhp"></b></u><span class="thp"></span></div>' +
    '<div class="bar"><i>👥</i><u><b class="bpx" style="background:#ffd54a"></b></u><span class="tpx"></span></div>' +
    '<div class="bar"><i>🍖</i><u><b class="bfd" style="background:#ff8a65"></b></u><span class="tfd"></span></div>' +
    '<div class="bar"><i>⛽</i><u><b class="bfl" style="background:#64b5f6"></b></u><span class="tfl"></span></div>' +
    '<div class="bar"><i>⚡</i><u><b class="bst" style="background:#4fe3ff"></b></u><span class="tst"></span></div>' +
    '<div class="meta" style="font-size:10.5px"></div></div>';
  h += '<div class="obj"></div><div class="warn"></div><div class="warn det"></div><div class="toast"></div><div class="xh"></div>';
  h += '<canvas class="mini" width="192" height="192"></canvas>';
  h += '<div class="btns">';
  h += '<div class="joy"><div class="kn"></div><div class="lb">' + (gun ? '🎯 เล็งปืน' : '🕹️ บังคับเรือ') + '</div></div>';
  if (cap) {
    h += '<button class="bt thr" data-a="thr">↑<br>เร่ง</button><button class="bt brk" data-a="brk">↓<br>ถอย</button><button class="bt bst" data-a="bst">⚡<br>บูสต์</button><button class="bt clk" data-a="clk">👻<br>ล่องหน</button>';
    h += '<button class="bt hrn" data-a="hrn">📯</button><button class="bt dock hidden" data-a="dock">📦 เก็บเสบียง<br>เกาะร้าง</button>';
  }
  if (role !== 'captain') {
    h += '<button class="bt fire" data-a="fire">🔫<br>ยิง</button><button class="bt sam" data-a="sam">🚀<br>SAM</button><button class="bt flr" data-a="flr">✨<br>แฟลร์</button>';
  }
  if (G.play !== '1p') h += '<button class="bt swap" data-a="swap">🔁 สลับหน้าที่</button>';
  h += '<button class="bt cam" data-a="cam">🎥</button><button class="bt pau" data-a="pau">⏸</button><button class="bt flp" data-a="flp">🔄 หมุนจอ P2</button>';
  h += '</div><div class="pl">P' + (i + 1) + '</div>';
  return h;
}

function buildPanes() {
  hud.innerHTML = '';
  G.panes = [];
  PINS.length = 0;
  const n = G.play === '2p' ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    const role = roleOfPane(i);
    p.className = 'pane' + (i === 1 ? ' p2' : '') + (role === 'gunner' ? ' gun' : '') + (role === 'both' ? ' both' : '');
    p.innerHTML = paneHTML(i, role);
    p.dataset.role = role;
    hud.appendChild(p);
    G.panes.push(p);
    PINS.push(mkPin());
    bindPane(p, i);
  }
  layout();
}
function refreshPaneRoles() {
  G.panes.forEach((p, i) => {
    const role = roleOfPane(i);
    if (p.dataset.role !== role) {
      p.dataset.role = role;
      p.classList.toggle('gun', role === 'gunner'); p.classList.toggle('both', role === 'both');
      p.innerHTML = paneHTML(i, role);
      bindPane(p, i);
      PINS[i] = mkPin();
    }
  });
  layout();
}

function bindHold(el, down, up) {
  let pid = null;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { el.setPointerCapture(pid); } catch (x) {} el.classList.add('press'); down(); });
  const end = (e) => { if (pid === null || e.pointerId !== pid) return; pid = null; el.classList.remove('press'); if (up) up(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
}
function bindPane(p, i) {
  const pin = () => PINS[i];
  const joy = p.querySelector('.joy'), kn = p.querySelector('.kn');
  let jid = null, cx = 0, cy = 0;
  joy.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (jid !== null) return; jid = e.pointerId; try { joy.setPointerCapture(jid); } catch (x) {}
    const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; moveJ(e);
  });
  const moveJ = (e) => {
    if (e.pointerId !== jid) return;
    const r = joy.getBoundingClientRect(); const R = r.width * 0.42;
    let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    if (G.flip && i === 1) { dx = -dx; dy = -dy; }
    kn.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    const q = pin(); q.jx = dx / R; q.jy = -dy / R;
  };
  joy.addEventListener('pointermove', moveJ);
  const endJ = (e) => { if (e.pointerId !== jid) return; jid = null; kn.style.transform = ''; const q = pin(); q.jx = 0; q.jy = 0; };
  joy.addEventListener('pointerup', endJ); joy.addEventListener('pointercancel', endJ);
  p.querySelectorAll('.bt').forEach((b) => {
    const a = b.dataset.a;
    if (a === 'thr') bindHold(b, () => { pin().thr = 1; }, () => { if (pin().thr === 1) pin().thr = 0; });
    else if (a === 'brk') bindHold(b, () => { pin().thr = -1; }, () => { if (pin().thr === -1) pin().thr = 0; });
    else if (a === 'fire') bindHold(b, () => { pin().fire = true; }, () => { pin().fire = false; });
    else if (a === 'bst') bindHold(b, () => { pin().boost = true; }, () => { pin().boost = false; });
    else bindHold(b, () => {
      const q = pin();
      if (a === 'clk') q.cloak++;
      else if (a === 'sam') q.sam++;
      else if (a === 'flr') q.flare++;
      else if (a === 'dock') q.dock++;
      else if (a === 'hrn') q.horn++;
      else if (a === 'swap') q.swap++;
      else if (a === 'cam') G.camMode = (G.camMode + 1) % 3;
      else if (a === 'pau') togglePause();
      else if (a === 'flp') { G.flip = !G.flip; layout(); }
    });
  });
}

// keyboard
const KEY = {};
window.addEventListener('keydown', (e) => {
  KEY[e.code] = true;
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'KeyC') PINS[0] && PINS[0].cloak++;
  if (e.code === 'KeyE') PINS[0] && PINS[0].dock++;
  if (e.code === 'KeyH') PINS[0] && PINS[0].horn++;
  if (e.code === 'KeyR') PINS[0] && PINS[0].sam++;
  if (e.code === 'KeyF') PINS[0] && PINS[0].flare++;
  if (e.code === 'Tab') { e.preventDefault(); PINS[0] && PINS[0].swap++; }
  if (e.code === 'KeyQ' && PINS[1]) PINS[1].flare++;
});
window.addEventListener('keyup', (e) => { KEY[e.code] = false; });

// ---------- combine inputs into CTRL and actions ----------
const EDGE = { cloak: 0, sam: 0, flare: 0, dock: 0, horn: 0, swap: 0 };
const NETIN = {}; // online remote inputs by slot
function gatherControls() {
  const c = { steer: 0, thr: 0, boost: false, aimX: 0, aimY: 0, fire: false, auto: false, cloak: 0, sam: 0, flare: 0, dock: 0, horn: 0, swap: 0 };
  const add = (pin, role) => {
    if (!pin) return;
    if (role !== 'gunner') { if (Math.abs(pin.jx) > 0.08 || !c.steer) c.steer = Math.abs(pin.jx) > 0.08 ? pin.jx : c.steer; if (pin.thr) c.thr = pin.thr; if (pin.boost) c.boost = true; }
    if (role !== 'captain') { if (Math.abs(pin.jx) > 0.08) c.aimX = pin.jx; if (Math.abs(pin.jy) > 0.08) c.aimY = pin.jy; if (pin.fire) c.fire = true; }
    c.cloak += pin.cloak; c.sam += pin.sam; c.flare += pin.flare; c.dock += pin.dock; c.horn += pin.horn; c.swap += pin.swap;
    pin.cloak = pin.sam = pin.flare = pin.dock = pin.horn = pin.swap = 0;
  };
  if (G.play === '1p') {
    add(PINS[0], 'both'); c.auto = true;
    if (KEY.ArrowLeft || KEY.KeyA) c.steer = -1; if (KEY.ArrowRight || KEY.KeyD) c.steer = 1;
    if (KEY.ArrowUp || KEY.KeyW) c.thr = 1; if (KEY.ArrowDown || KEY.KeyS) c.thr = -1;
    if (KEY.Space) c.fire = true; if (KEY.ShiftLeft) c.boost = true;
  } else if (G.play === '2p') {
    add(PINS[0], roleOfPane(0)); add(PINS[1], roleOfPane(1));
    const capKeys = W.captainSlot === 0 ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] : ['KeyA', 'KeyD', 'KeyW', 'KeyS'];
    const gunKeys = W.captainSlot === 0 ? ['KeyA', 'KeyD', 'KeyW', 'KeyS'] : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (KEY[capKeys[0]]) c.steer = -1; if (KEY[capKeys[1]]) c.steer = 1; if (KEY[capKeys[2]]) c.thr = 1; if (KEY[capKeys[3]]) c.thr = -1;
    if (KEY[gunKeys[0]]) c.aimX = -1; if (KEY[gunKeys[1]]) c.aimX = 1; if (KEY[gunKeys[2]]) c.aimY = 1; if (KEY[gunKeys[3]]) c.aimY = -1;
    if (KEY.Space || KEY.Enter) c.fire = true;
  } else {
    // online: my local input + remote inputs received by host
    const myRole = roleOfPane(0);
    const mine = PINS[0];
    if (KEY.ArrowLeft || KEY.KeyA) mine.kx = -1; else if (KEY.ArrowRight || KEY.KeyD) mine.kx = 1; else mine.kx = 0;
    if (KEY.ArrowUp || KEY.KeyW) mine.kthr = 1; else if (KEY.ArrowDown || KEY.KeyS) mine.kthr = -1; else mine.kthr = 0;
    if (mine.kx) { if (myRole !== 'gunner') mine.jx = mine.kx; else mine.jx = mine.kx; }
    if (mine.kthr) { if (myRole !== 'gunner') mine.thr = mine.kthr; else mine.jy = mine.kthr; }
    if (KEY.Space) mine.fire = true;
    if (NET.isHost) {
      add(mine, myRole);
      for (const k in NETIN) { const r = NETIN[k]; if (+k === NET.slot) continue; add(r, +k === W.captainSlot ? 'captain' : 'gunner'); }
      if (NET.ros.length <= 1) c.auto = true;
    } else {
      // client: just forward, consume edges locally into send buffer
      CLIENT_EDGES.cloak += mine.cloak; CLIENT_EDGES.sam += mine.sam; CLIENT_EDGES.flare += mine.flare; CLIENT_EDGES.dock += mine.dock; CLIENT_EDGES.horn += mine.horn; CLIENT_EDGES.swap += mine.swap;
      mine.cloak = mine.sam = mine.flare = mine.dock = mine.horn = mine.swap = 0;
      return null;
    }
  }
  return c;
}
const CLIENT_EDGES = { cloak: 0, sam: 0, flare: 0, dock: 0, horn: 0, swap: 0 };

function applyActions(c) {
  if (!c) return;
  if (c.cloak > EDGE.cloak) toggleCloak();
  if (c.sam > EDGE.sam) fireSAM();
  if (c.flare > EDGE.flare) dropFlare();
  if (c.dock > EDGE.dock) { if (W.nearIsl >= 0) collectIsland(W.nearIsl); else toast('🏝️ เข้าใกล้เกาะร้างแล้วชะลอเรือก่อนนะ'); }
  if (c.horn > EDGE.horn) horn();
  if (c.swap > EDGE.swap && G.play !== '1p') swapRoles();
  EDGE.cloak = c.cloak; EDGE.sam = c.sam; EDGE.flare = c.flare; EDGE.dock = c.dock; EDGE.horn = c.horn; EDGE.swap = c.swap;
  CTRL.steer = c.steer; CTRL.thr = c.thr; CTRL.boost = c.boost; CTRL.aimX = c.aimX; CTRL.aimY = c.aimY; CTRL.fire = c.fire; CTRL.auto = c.auto;
}
function swapRoles() {
  if (G.play === '2p') W.captainSlot = W.captainSlot === 0 ? 1 : 0;
  else {
    const slots = NET.ros.map((r) => r.slot).sort();
    if (slots.length < 2) { toast('🔁 ต้องมีเพื่อนอย่างน้อย 2 คนถึงจะสลับหน้าที่ได้'); return; }
    const i = slots.indexOf(W.captainSlot); W.captainSlot = slots[(i + 1) % slots.length];
  }
  SFX.coin();
  toast('🔁 สลับหน้าที่แล้ว! กัปตันคือ P' + (W.captainSlot + 1));
  refreshPaneRoles();
}

// ---------- toast ----------
let toastMsg = '', toastT = 0;
function toast(m) { toastMsg = m; toastT = 2.6; }

// ---------- HUD update ----------
function updateHUD(dt) {
  toastT -= dt;
  G.panes.forEach((p, i) => {
    const role = p.dataset.role;
    const q = (s) => p.querySelector(s);
    const who = G.play === '1p' ? '🧍 คุณ: กัปตัน + พลปืน' : role === 'gunner' ? '🎯 P' + (G.play === 'online' ? NET.slot + 1 : i + 1) + ' พลปืนต่อต้านอากาศ' : '🧑‍✈️ P' + (G.play === 'online' ? NET.slot + 1 : i + 1) + ' กัปตัน';
    q('.role').textContent = who + (W.cloak ? ' · 👻 ล่องหน' : '');
    q('.bhp').style.width = clamp(W.hp / W.hpMax * 100, 0, 100) + '%'; q('.thp').textContent = Math.ceil(Math.max(0, W.hp)) + '/' + W.hpMax;
    q('.bpx').style.width = clamp(W.pax / W.pax0 * 100, 0, 100) + '%'; q('.tpx').textContent = W.pax + ' คน';
    q('.bfd').style.width = W.food + '%'; q('.tfd').textContent = Math.round(W.food) + '%';
    q('.bfl').style.width = W.fuel + '%'; q('.tfl').textContent = Math.round(W.fuel) + '%';
    q('.bst').style.width = (W.st / W.stMax * 100) + '%'; q('.tst').textContent = Math.round(W.st / W.stMax * 100) + '%';
    const dh = Math.hypot(W.x - WORLD.harbor.x, W.z - WORLD.harbor.z);
    q('.meta').textContent = '🪙 ' + W.coins + ' · 💥 ' + W.kills + ' · ' + Math.round(W.v * 1.94) + ' นอต';
    q('.obj').textContent = '🏝️ ท่าเรือปลอดภัย ' + Math.round(dh) + ' ม. ↑';
    const wn = q('.warn'); wn.textContent = W.warn; wn.classList.toggle('show', !!W.warn);
    const wd = p.querySelector('.warn.det'); wd.textContent = W.warnDet; wd.classList.toggle('show', !!W.warnDet);
    const tt = q('.toast'); tt.textContent = toastMsg; tt.classList.toggle('show', toastT > 0);
    const dk = q('.dock'); if (dk) dk.classList.toggle('hidden', !(W.nearIsl >= 0 && Math.abs(W.v) < 14));
    const ck = q('.clk'); if (ck) ck.classList.toggle('on', W.cloak);
    drawMini(q('.mini'));
  });
  $('cloakTint').classList.toggle('on', W.cloakK > 0.5);
}
function drawMini(cv) {
  if (!cv) return;
  const c = cv.getContext('2d'), s = cv.width, R = 900;
  c.clearRect(0, 0, s, s);
  c.save(); c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 2, 0, 7); c.clip();
  c.fillStyle = '#06203acc'; c.fillRect(0, 0, s, s);
  // rotate so ship heading is up
  const px = (x, z) => { const dx = x - W.x, dz = z - W.z; const cs = Math.cos(-W.h), sn = Math.sin(-W.h); const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs; return [s / 2 + rx / R * s / 2, s / 2 - rz / R * s / 2]; };
  const H = px(WORLD.harbor.x, WORLD.harbor.z);
  c.fillStyle = '#ffd54a'; c.beginPath(); c.arc(clamp(H[0], 8, s - 8), clamp(H[1], 8, s - 8), 6, 0, 7); c.fill();
  for (const isl of WORLD.islands) { const p = px(isl.x, isl.z); c.fillStyle = isl.used ? '#666' : '#7dffb2'; c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.fill(); }
  for (const w of W.warships) { const p = px(w.x, w.z); c.fillStyle = w.alert > 0 ? '#ff1744' : '#ff8a80'; c.fillRect(p[0] - 4, p[1] - 4, 8, 8);
    c.strokeStyle = '#ff525288'; c.beginPath(); c.moveTo(p[0], p[1]); const a = w.coneA - W.h; c.lineTo(p[0] + Math.sin(a) * 26, p[1] - Math.cos(a) * 26); c.stroke(); }
  for (const a of W.air) { if (a.dead) continue; const p = px(a.x, a.z); c.fillStyle = '#ff5252'; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); }
  for (const r of ROGUES) { if (!r.active) continue; const p = px(r.x, r.z); c.strokeStyle = '#ffffffaa'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0] - r.dz * 14, p[1] - r.dx * 14); c.lineTo(p[0] + r.dz * 14, p[1] + r.dx * 14); c.stroke(); }
  c.fillStyle = W.cloak ? '#4fe3ff' : '#ffffff'; c.beginPath(); c.moveTo(s / 2, s / 2 - 8); c.lineTo(s / 2 - 5, s / 2 + 6); c.lineTo(s / 2 + 5, s / 2 + 6); c.closePath(); c.fill();
  c.restore();
}

// ---------- layout / cameras ----------
function layout() {
  const w = window.innerWidth, h = window.innerHeight;
  G.W = w; G.H = h;
  document.body.classList.toggle('land', w > h);
  const split = G.play === '2p' && G.state === 'play';
  document.body.classList.toggle('split', split);
  renderer.setSize(w, h, false);
  const rects = [];
  if (split) {
    if (h >= w) { rects.push([0, 0, w, h / 2], [0, h / 2, w, h / 2]); } else { rects.push([0, 0, w / 2, h], [w / 2, 0, w / 2, h]); }
  } else rects.push([0, 0, w, h]);
  G.rects = rects;
  G.panes.forEach((p, i) => {
    const r = rects[i] || rects[0];
    p.style.left = r[0] + 'px'; p.style.top = r[1] + 'px'; p.style.width = r[2] + 'px'; p.style.height = r[3] + 'px';
    p.style.transform = (G.flip && i === 1) ? 'rotate(180deg)' : '';
    cams[i].aspect = r[2] / r[3]; cams[i].fov = r[2] / r[3] < 0.8 ? 72 : 62; cams[i].updateProjectionMatrix();
  });
  if (split) {
    // divider
  }
}
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 200));

const camPos = [new THREE.Vector3(0, 40, -1100), new THREE.Vector3(0, 40, -1100)];
function updateCamera(i, dt) {
  const cam = cams[i];
  const role = G.panes[i] ? G.panes[i].dataset.role : 'both';
  const fx = Math.sin(W.h), fz = Math.cos(W.h);
  let want, look;
  if (G.state !== 'play') {
    const t = performance.now() / 1000;
    cam.position.set(Math.sin(t * 0.08) * 120, 45, -1050 - 60 + Math.cos(t * 0.08) * 40);
    cam.up.set(0, 1, 0); cam.lookAt(0, 8, -1000);
    return;
  }
  if (role === 'gunner') {
    const d = turretWorldDir();
    const sy = shipModel ? shipModel.position.y : 0;
    const fx = Math.sin(W.h), fz = Math.cos(W.h);
    const dh = Math.hypot(d.x, d.z) || 1;
    want = new THREE.Vector3(W.x - d.x / dh * 46, sy + 24, W.z - d.z / dh * 46);
    look = new THREE.Vector3(W.x + d.x / dh * 220, sy + 4 + d.y * 150, W.z + d.z / dh * 220);
    cam.position.lerp(want, Math.min(1, dt * 8));
  } else if (G.camMode === 1) {
    want = new THREE.Vector3(W.x - fx * 20, 110, W.z - fz * 20);
    look = new THREE.Vector3(W.x + fx * 40, 0, W.z + fz * 40);
    cam.position.lerp(want, Math.min(1, dt * 4));
  } else if (G.camMode === 2) {
    want = new THREE.Vector3(W.x + fx * W.def.len * 0.3, (shipModel ? shipModel.position.y : 0) + (shipModel ? shipModel.userData.topY : 10) + 6, W.z + fz * W.def.len * 0.3);
    look = new THREE.Vector3(W.x + fx * 200, 4, W.z + fz * 200);
    cam.position.lerp(want, Math.min(1, dt * 8));
  } else {
    const back = 62 + W.def.len * 0.6;
    want = new THREE.Vector3(W.x - fx * back, 30 + W.def.decks * 3, W.z - fz * back);
    camPos[i].lerp(want, Math.min(1, dt * 3));
    cam.position.copy(camPos[i]);
    look = new THREE.Vector3(W.x + fx * 30, 8, W.z + fz * 30);
  }
  if (role === 'gunner' || G.camMode !== 0) cam.position.copy(want);
  if (W.shake > 0) { cam.position.x += (Math.random() - 0.5) * W.shake * 4; cam.position.y += (Math.random() - 0.5) * W.shake * 4; }
  cam.up.set(0, 1, 0);
  cam.lookAt(look);
}
function renderViews() {
  const h = G.H;
  renderer.setScissorTest(true);
  const n = G.rects.length;
  for (let i = 0; i < n; i++) {
    const r = G.rects[i];
    const y = h - r[1] - r[3];
    renderer.setViewport(r[0], y, r[2], r[3]);
    renderer.setScissor(r[0], y, r[2], r[3]);
    sky.position.copy(cams[i].position);
    renderer.clear();
    renderer.render(scene, cams[i]);
  }
  renderer.setScissorTest(false);
}
