
// ===================== FLOW & MAIN LOOP =====================
let menuShip = null;
function showMenuShip() {
  if (menuShip) { scene.remove(menuShip); menuShip = null; }
  if (!islandMeshes.length) buildWorldMeshes(); else applySeaLook();
  menuShip = buildCruise(SHIPS[S.ship]); scene.add(menuShip);  menuShip.position.set(0, 0, -1000);
}
function startGame(play, opt) {
  opt = opt || {};
  G.play = play; G.state = 'play'; G.paused = false; G.flip = false; G.camMode = 0;
  if (menuShip) { scene.remove(menuShip); menuShip = null; }
  for (const o of SNAP.air) scene.remove(o.mesh); for (const o of SNAP.shots) scene.remove(o.mesh); SNAP.air = []; SNAP.shots = [];
  resetWorld();
  W.snapN = null; W.tx = null;
  for (const k in NETIN) delete NETIN[k];
  EDGE.cloak = EDGE.sam = EDGE.flare = EDGE.dock = EDGE.horn = EDGE.swap = 0;
  hide('menu'); hide('endOv'); hide('pauseOv');
  buildPanes();
  camPos[0].set(W.x, 40, W.z - 110); camPos[1].copy(camPos[0]);
  G.tut = !!opt.tut;
  if (G.tut) tutStart(); else tutEnd();
  toast(play === '1p' ? '🚢 ออกเดินทาง! ไปที่ 🏝️ ท่าเรือปลอดภัย' : '👫 ช่วยกันนะ! กัปตันขับเรือ · พลปืนยิงเครื่องบินศัตรู');
  layout();
}
function goMenu() {
  G.state = 'menu'; G.paused = false; tutEnd();
  hide('pauseOv'); hide('endOv'); hide('lobby');
  hud.innerHTML = ''; G.panes = [];
  document.body.classList.remove('split');
  SFX.rain(0.05);
  show('menu'); showMenuShip(); renderMenu(); layout();
}
function togglePause() {
  if (G.state !== 'play' || W.over) return;
  G.paused = !G.paused;
  if (G.paused) { $('pInfo').textContent = SHIPS[S.ship].em + ' ' + SHIPS[S.ship].th + ' · 👥 ' + W.pax + ' คน'; show('pauseOv'); } else hide('pauseOv');
}
function showEnd(won) {
  const st = stars();
  $('endTitle').textContent = won ? '🎉 ถึงท่าเรือปลอดภัยแล้ว!' : '💔 เรือไปต่อไม่ไหว...';
  $('endInfo').innerHTML = won ? ('<div style="font-size:30px">' + '⭐'.repeat(st) + '☆'.repeat(3 - st) + '</div>') : '';
  $('endInfo').innerHTML += '👥 ผู้โดยสารรอดชีวิต ' + W.pax + ' คน (ช่วยจากเกาะ ' + W.rescued + ') · ❤️ ตัวเรือ ' + Math.max(0, Math.ceil(W.hp)) + '/' + W.hpMax + '<br>🏝️ แวะเกาะร้าง ' + W.islandsUsed + ' เกาะ · 💥 ยิงศัตรูตก ' + W.kills + ' · 🪙 ' + W.coins;
  if (G.play === 'online' && !NET.isHost) $('endAgain').textContent = '🏠 กลับห้องรอหัวหน้าห้อง';
  else $('endAgain').textContent = '🔁 เล่นอีกครั้ง';
  setTimeout(() => { if (W.over) show('endOv'); }, won ? 1200 : 600);
}

// ---------- tutorial ----------
const TUT = [
  ['กด <b>↑ เร่ง</b> ค้างไว้ ให้เรือออกเดินทาง!', () => W.v > 8],
  ['เก่งมาก! ลองใช้ <b>🕹️ จอยซ้าย</b> เลี้ยวเรือซ้าย-ขวา', () => Math.abs(W.h) > 0.35],
  ['🌊 ถ้าเห็นคลื่นยักษ์ ให้หัน <b>หัวเรือเข้าหาคลื่น</b> นะ!', () => W.time > 0 && tutT > 4],
  ['กด <b>👻 ล่องหน</b> ให้เรือหายตัวจากเรดาร์เรือรบ!', () => W.cloak],
  ['เยี่ยม! กด <b>🔫 ยิง</b> เพื่อลองปืนต่อต้านอากาศ', () => tutFired],
  ['🏝️ แวะ <b>เกาะร้าง</b> แล้วกด <b>📦 เก็บเสบียง</b> · แล้วไปที่ท่าเรือปลอดภัยเลย!', () => W.islandsUsed > 0],
];
let tutStep = -1, tutT = 0, tutFired = false;
function tutStart() { tutStep = 0; tutT = 0; tutFired = false; $('tutBox').style.display = 'block'; tutShow(); }
function tutShow() { if (tutStep >= 0) $('tutBox').innerHTML = '🎓 ' + (tutStep + 1) + '/' + TUT.length + ' · ' + TUT[tutStep][0]; }
function tutEnd() { tutStep = -1; $('tutBox').style.display = 'none'; G.tut = false; }
function tutTick(dt) { if (tutStep < 0) return; tutT += dt; if (CTRL.fire) tutFired = true; if (TUT[tutStep][1]()) { tutStep++; SFX.coin(); if (tutStep >= TUT.length) { $('tutBox').innerHTML = '🎉 เก่งมาก! พร้อมเป็นกัปตันเรือสำราญล่องหนแล้ว!'; setTimeout(tutEnd, 2500); tutStep = -2; } else tutShow(); } }

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.state === 'play') {
    if (!G.paused) {
      const c = gatherControls();
      if (isAuthority()) {
        applyActions(c);
        simStep(dt);
      } else {
        gatherControls();
        clientInterp(dt);
        updateWeather(dt);
        W.shake = Math.max(0, W.shake - dt);
        islandMeshes.forEach((m, i) => { const isl = WORLD.islands[i]; if (m.userData.glow) m.userData.glow.material.color.set(isl.used ? 0x555555 : 0x7dffb2); });
        if (harborMesh) harborMesh.userData.beam.rotation.y += dt * 0.8;
        updateCrests();
        W.warships.forEach((w) => { w.mesh.position.set(w.x, waveH(w.x, w.z) * 0.6, w.z); w.mesh.rotation.y = w.h; w.mesh.userData.cone.rotation.y = (w.coneA || 0) - w.h; w.mesh.userData.coneMesh.material.opacity = w.alert > 0 ? 0.3 : 0.16; });
      }
      placeShipModel(dt);
      tutTick(dt);
    }
    netTick(dt);
    refreshPaneRoles();
    updateHUD(dt);
  } else {
    W.time += dt; oceanU.uTime.value = W.time;
    if (menuShip) {
      if (menuShip.userData.def !== S.ship) { showMenuShip(); menuShip.userData.def = S.ship; }
      menuShip.position.y = waveH(0, -1000) * 0.85 - 0.6; menuShip.rotation.z = Math.sin(W.time * 0.8) * 0.05; menuShip.rotation.y = Math.sin(W.time * 0.2) * 0.4;
    }
    updateWeather(dt);
    if (harborMesh) harborMesh.userData.beam.rotation.y += dt * 0.8;
  }
  const n = G.state === 'play' ? G.rects.length : 1;
  if (G.state !== 'play') { G.rects = [[0, 0, G.W, G.H]]; }
  for (let i = 0; i < n; i++) updateCamera(i, dt);
  renderViews();
}

// ---------- boot ----------
layout();
buildWorldMeshes();
showMenuShip(); menuShip.userData.def = S.ship;
renderMenu();
requestAnimationFrame(frame);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
if (location.protocol !== 'file:') { $('mf').href = 'manifest.json'; if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {}); } else $('mf').remove();
bootRejoin();

// debug/test API
window.__C = { G, W, S, NET, WORLD, ROGUES, PINS, CTRL, SHIPS, SEAS, startGame, spawnRogue, spawnAir, collectIsland, toggleCloak, swapRoles, islandNear, roleOfPane, fireAA, NETIN };
</script>
</body>
</html>
