
// ===================== ONLINE (Supabase Realtime Broadcast) =====================
const SB_HOST = 'gnekmucmrbhgroogcask.supabase.co', SB_KEY = 'sb_publishable_rz5UJIdh7vr_IALCYRppHQ_Bpcrj27j';
const NET = { ws: null, code: null, id: 'c' + Math.random().toString(36).slice(2, 10), isHost: false, joined: false, ref: 0, joinRef: null, hb: null, ros: [], want: false, retry: 0, slot: -1, cb: null, started: false, cfg: null, lastRx: 0, helloT: null, wd: null };
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function genCode() { let s = ''; for (let i = 0; i < 4; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)]; return s; }
const topic = () => 'realtime:cruise2p-' + NET.code;
function dot(s) { $('netDot').className = 'dot ' + (s === 'ok' ? 'ok' : s === 'bad' ? 'bad' : ''); }
function netConnect(cb) {
  NET.want = true; try { if (NET.ws) { NET.ws.onclose = null; NET.ws.close(); } } catch (e) {} clearInterval(NET.hb); NET.joined = false; dot('wait'); let ws;
  try { ws = new WebSocket('wss://' + SB_HOST + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0'); } catch (e) { dot('bad'); return; } NET.ws = ws;
  if (cb) NET.cb = cb;
  ws.onopen = () => { NET.retry = 0; NET.lastRx = Date.now(); NET.hb = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++NET.ref) })); }, 8000); netJoin(); };
  ws.onmessage = (ev) => {
    NET.lastRx = Date.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.event === 'phx_reply' && m.ref === NET.joinRef) { if (m.payload && m.payload.status === 'ok') { NET.joined = true; dot('ok'); const c = NET.cb; NET.cb = null; if (c) c(); else rejoined(); } else { dot('bad'); setTimeout(() => { if (NET.want && !NET.joined) netJoin(); }, 1500); } return; }
    if (m.event === 'broadcast' && m.payload && m.payload.payload) { const d = m.payload.payload; if (d.from !== NET.id) handleNet(d); }
  };
  ws.onclose = () => { if (NET.ws !== ws) return; clearInterval(NET.hb); NET.joined = false; if (!NET.want) return; dot('bad'); NET.retry++; setTimeout(() => { if (NET.want && NET.ws === ws) netConnect(null); }, Math.min(4000, 600 * NET.retry)); };
  ws.onerror = () => {};
  if (!NET.wd) NET.wd = setInterval(() => { if (!NET.want) return; const w = NET.ws; if (!w || w.readyState === 3) { netConnect(null); return; } if (w.readyState === 1 && Date.now() - NET.lastRx > 25000) { try { w.close(); } catch (e) {} } if (w.readyState === 1 && !NET.joined && Date.now() - (NET.joinAt || 0) > 8000) netJoin(); }, 3000);
}
function netJoin() { const ws = NET.ws; if (!ws || ws.readyState !== 1) return; NET.joinRef = String(++NET.ref); NET.joinAt = Date.now(); ws.send(JSON.stringify({ topic: topic(), event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: NET.id } } }, ref: NET.joinRef, join_ref: NET.joinRef })); }
function netSend(m) { const ws = NET.ws; if (!ws || ws.readyState !== 1 || !NET.joined) return false; m.from = NET.id; ws.send(JSON.stringify({ topic: topic(), event: 'broadcast', payload: { type: 'broadcast', event: 'msg', payload: m }, ref: String(++NET.ref) })); return true; }
function rejoined() { if (!NET.code) return; if (NET.isHost) sendLobby(); else netSend({ t: 'hello', ship: S.ship, rj: 1 }); hide('rjOv'); }
const wake = () => { if (!NET.want || !NET.code) return; const w = NET.ws; if (!w || w.readyState > 1) netConnect(null); else if (NET.joined) rejoined(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) saveRJ(); else wake(); });
window.addEventListener('online', wake); window.addEventListener('pageshow', (e) => { if (e.persisted) wake(); });
function netLeave() { saveRJ(false); NET.want = false; clearInterval(NET.hb); clearInterval(NET.helloT); try { if (NET.ws) { NET.ws.onclose = null; NET.ws.close(); } } catch (e) {} NET.ws = null; NET.joined = false; NET.code = null; NET.ros = []; NET.isHost = false; NET.started = false; NET.slot = -1; G.online = false; }
function saveRJ(keep) {
  try { if (keep === false || !NET.code) { if (keep === false) localStorage.removeItem('cruise2p_rj'); return; } localStorage.setItem('cruise2p_rj', JSON.stringify({ code: NET.code, id: NET.id, host: NET.isHost, at: Date.now(), started: NET.started, cfg: NET.cfg, slot: NET.slot })); } catch (e) {}
}
function loadRJ() { try { const o = JSON.parse(localStorage.getItem('cruise2p_rj') || 'null'); if (o && Date.now() - o.at < 2 * 3600e3) return o; } catch (e) {} return null; }
function cfgNow() { return { ship: S.ship, sea: S.sea }; }
function sendLobby() { netSend({ t: 'lobby', ros: NET.ros, cfg: NET.started && NET.cfg ? NET.cfg : cfgNow(), st: NET.started }); }
function openLobby(msg) { G.online = true; $('lbCode').textContent = NET.code; $('lbMsg').textContent = msg || ''; renderLobby(); show('lobby'); }
function roleName(slot) { const n = NET.ros.length; if (n <= 1) return '🧑‍✈️🎯 กัปตัน+พลปืน'; return slot === W.captainSlot ? '🧑‍✈️ กัปตัน' : '🎯 พลปืนต่อต้านอากาศ'; }
function renderLobby() {
  $('lbRos').innerHTML = NET.ros.map((r) => '<div>' + ['🔵', '🔴', '🟢', '🟠'][r.slot % 4] + ' P' + (r.slot + 1) + ' · ' + roleName(r.slot) + (r.id === NET.id ? ' (คุณ)' : '') + '</div>').join('') || '<div>กำลังเชื่อมต่อ...</div>';
  const c = NET.isHost ? cfgNow() : (NET.cfg || cfgNow());
  $('lbInfo').textContent = SHIPS[c.ship].em + ' ' + SHIPS[c.ship].th + ' · ' + SEAS[c.sea].em + ' ' + SEAS[c.sea].th + ' · 👫 ช่วยกันขับเรือลำเดียวกัน';
  $('lbGo').style.display = NET.isHost ? '' : 'none'; if (!NET.isHost && !$('lbMsg').textContent) $('lbMsg').textContent = 'รอหัวหน้าห้องกดเริ่ม...';
}
function makeRoom() { netLeave(); G.online = true; NET.isHost = true; NET.code = genCode(); NET.slot = 0; NET.started = false; NET.ros = [{ id: NET.id, slot: 0, ship: S.ship }]; openLobby(''); netConnect(sendLobby); saveRJ(); }
function joinRoom(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); if (code.length !== 4) { $('joinErr').textContent = 'ใส่รหัสให้ครบ 4 ตัวนะ'; return; }
  const o = loadRJ(); netLeave(); G.online = true; NET.isHost = false; NET.code = code; NET.slot = -1; NET.ros = []; if (o && o.code === code) NET.id = o.id;
  hide('joinOv'); openLobby('กำลังเข้าห้อง...'); let n = 0; netConnect(() => netSend({ t: 'hello', ship: S.ship }));
  clearInterval(NET.helloT); NET.helloT = setInterval(() => { if (NET.slot >= 0 || !NET.code) { clearInterval(NET.helloT); return; } n++; if (NET.joined) netSend({ t: 'hello', ship: S.ship }); if (n === 6) $('lbMsg').textContent = 'ยังไม่เจอห้องนี้ ลองเช็กรหัสอีกครั้งนะ'; }, 1500);
  saveRJ();
}
function handleNet(m) {
  if (m.t === 'hello') {
    if (!NET.isHost) return;
    let r = NET.ros.find((x) => x.id === m.from);
    if (!r) { if (NET.ros.length >= 4) { netSend({ t: 'full', to: m.from }); return; } const used = NET.ros.map((x) => x.slot); let slot = 0; while (used.includes(slot)) slot++; r = { id: m.from, slot, ship: m.ship || 0 }; NET.ros.push(r); }
    sendLobby(); if (NET.started && NET.cfg) netSend({ t: 'start', cfg: NET.cfg, ros: NET.ros }); renderLobby();
  } else if (m.t === 'lobby') {
    if (NET.isHost) return; NET.ros = m.ros || []; NET.cfg = m.cfg; const me = NET.ros.find((x) => x.id === NET.id); NET.slot = me ? me.slot : -1;
    if (NET.slot >= 0) { $('lbMsg').textContent = m.st ? '' : 'รอหัวหน้าห้องกดเริ่ม...'; saveRJ(); }
    renderLobby(); if (m.st && G.state !== 'play' && NET.cfg) beginOnline(NET.cfg);
  } else if (m.t === 'full') { if (m.to === NET.id) $('lbMsg').textContent = 'ห้องเต็มแล้ว (4 คน)'; }
  else if (m.t === 'start') { if (NET.isHost) return; NET.ros = m.ros || NET.ros; NET.cfg = m.cfg; beginOnline(m.cfg); }
  else if (m.t === 'in') {
    if (!NET.isHost) return;
    const r = NET.ros.find((x) => x.id === m.from); if (!r) return;
    const p = NETIN[r.slot] || (NETIN[r.slot] = mkPin());
    p.jx = m.jx || 0; p.jy = m.jy || 0; p.thr = m.thr || 0; p.fire = !!m.f; p.boost = !!m.b;
    p.cloak += m.ck || 0; p.sam += m.sm || 0; p.flare += m.fl || 0; p.dock += m.dk || 0; p.horn += m.hn || 0; p.swap += m.sw || 0;
  }
  else if (m.t === 'snap') { if (NET.isHost) return; applySnap(m); }
  else if (m.t === 'end') { if (NET.isHost) return; if (!W.over) { W.over = true; W.won = !!m.won; if (m.won) SFX.win(); else SFX.lose(); showEnd(!!m.won); } }
  else if (m.t === 'toast') { if (!NET.isHost) toast(m.m); }
  else if (m.t === 'bye') { if (NET.isHost) { NET.ros = NET.ros.filter((x) => x.id !== m.from); sendLobby(); renderLobby(); } }
}
function beginOnline(cfg) {
  NET.started = true; NET.cfg = cfg; saveRJ();
  S.ship = cfg.ship | 0; S.sea = cfg.sea | 0;
  hide('lobby'); G.state = 'play'; startGame('online');
}

// snapshots host -> clients
let netT = 0, lastToastSent = '';
function netTick(dt) {
  if (G.play !== 'online' || G.state !== 'play') return;
  netT -= dt; if (netT > 0) return; netT = 0.08;
  if (!NET.isHost) {
    const p = PINS[0] || mkPin();
    netSend({ t: 'in', jx: r2(p.jx), jy: r2(p.jy), thr: p.thr, f: p.fire ? 1 : 0, b: p.boost ? 1 : 0, ck: CLIENT_EDGES.cloak, sm: CLIENT_EDGES.sam, fl: CLIENT_EDGES.flare, dk: CLIENT_EDGES.dock, hn: CLIENT_EDGES.horn, sw: CLIENT_EDGES.swap });
    CLIENT_EDGES.cloak = CLIENT_EDGES.sam = CLIENT_EDGES.flare = CLIENT_EDGES.dock = CLIENT_EDGES.horn = CLIENT_EDGES.swap = 0;
    return;
  }
  netSend({
    t: 'snap', x: r2(W.x), z: r2(W.z), h: r2(W.h), v: r2(W.v), thr: r2(W.thr), hp: r2(W.hp), food: r2(W.food), fuel: r2(W.fuel), st: r2(W.st), pax: W.pax, coins: W.coins, kills: W.kills,
    ck: W.cloak ? 1 : 0, ty: r2(W.turretYaw), tp: r2(W.turretPitch), tm: r2(W.time), cs: W.captainSlot, det: r2(W.detect), dd: W.detected ? 1 : 0,
    ws: W.warships.map((w) => [r2(w.x), r2(w.z), r2(w.h), r2(w.coneA || 0), w.alert > 0 ? 1 : 0]),
    air: W.air.filter((a) => !a.dead).map((a) => [a.kind === 'heli' ? 0 : 1, r2(a.x), r2(a.y), r2(a.z), r2(Math.atan2(a.vx, a.vz))]),
    rg: ROGUES.filter((r) => r.active).map((r) => [r2(r.x), r2(r.z), r2(r.dx), r2(r.dz), r2(r.str), r2(r.h)]),
    sh: W.shots.map((s) => [r2(s.x), r2(s.y), r2(s.z), s.kind === 'aa' ? 0 : 1]).concat(W.missiles.map((s) => [r2(s.x), r2(s.y), r2(s.z), 2])),
    isl: WORLD.islands.map((i) => i.used ? 1 : 0),
  });
  if (toastT > 0 && toastMsg !== lastToastSent) { lastToastSent = toastMsg; netSend({ t: 'toast', m: toastMsg }); }
}
const SNAP = { air: [], shots: [] };
function applySnap(m) {
  if (!W.def) return;
  W.tx = m.x; W.tz = m.z; W.th = m.h;
  if (W.snapN == null || Math.hypot(W.x - m.x, W.z - m.z) > 200) { W.x = m.x; W.z = m.z; W.h = m.h; }
  W.snapN = 1;
  Object.assign(W, { v: m.v, thr: m.thr, hp: m.hp, food: m.food, fuel: m.fuel, st: m.st, pax: m.pax, coins: m.coins, kills: m.kills, cloak: !!m.ck, turretYaw: m.ty, turretPitch: m.tp, time: m.tm, detect: m.det, detected: !!m.dd });
  if (m.cs !== W.captainSlot) { W.captainSlot = m.cs; }
  oceanU.uTime.value = W.time;
  (m.ws || []).forEach((a, i) => { const w = W.warships[i]; if (!w) return; w.x = a[0]; w.z = a[1]; w.h = a[2]; w.coneA = a[3]; w.alert = a[4] ? 3 : 0; });
  (m.isl || []).forEach((u, i) => { if (WORLD.islands[i]) WORLD.islands[i].used = !!u; });
  // rogue
  ROGUES.forEach((r) => r.active = false);
  (m.rg || []).forEach((a, i) => { let r = ROGUES[i]; if (!r) { r = {}; ROGUES.push(r); } Object.assign(r, { active: true, x: a[0], z: a[1], dx: a[2], dz: a[3], str: a[4], h: a[5] }); });
  for (let i = 0; i < MAXR; i++) { const r = ROGUES[i], u = oceanU.uRogue.value[i]; if (r && r.active) { u.set(r.x, r.z, r.dx, r.str); oceanU.uRogueH.value[i] = r.h; } else u.set(0, 0, 1, 0); }
  syncList(SNAP.air, m.air || [], (a) => a[0] === 0 ? buildHeli() : buildJet(), (o, a) => { o.mesh.position.set(a[1], a[2], a[3]); o.mesh.rotation.y = a[4]; if (o.mesh.userData.rotor) o.mesh.userData.rotor.rotation.y += 0.5; });
  syncList(SNAP.shots, m.sh || [], (a) => new THREE.Mesh(new THREE.SphereGeometry(a[3] === 2 ? 0.8 : 0.55, 6, 6), new THREE.MeshBasicMaterial({ color: a[3] === 0 ? 0xfff176 : a[3] === 2 ? 0xffe082 : 0xff7043 })), (o, a) => o.mesh.position.set(a[0], a[1], a[2]));
  W.nearIsl = islandNear(); if (W.nearIsl >= 0 && WORLD.islands[W.nearIsl].used) W.nearIsl = -1;
  // warnings on client
  W.warnDet = W.cloak ? '' : W.detected ? '🚨 เรดาร์ตรวจพบ! กด 👻 ล่องหน' : W.detect > 0.15 ? '📡 เรดาร์ศัตรูกำลังจับเรา... ' + Math.round(W.detect * 100) + '%' : '';
  W.cloakK = lerp(W.cloakK, W.cloak ? 1 : 0, 0.3);
}
function syncList(list, arr, make, place) {
  while (list.length > arr.length) { const o = list.pop(); scene.remove(o.mesh); }
  arr.forEach((a, i) => { if (!list[i]) { const mesh = make(a); scene.add(mesh); list[i] = { mesh }; } place(list[i], a); });
}
function clientInterp(dt) {
  if (W.tx == null) return;
  const k = Math.min(1, dt * 10);
  W.x = lerp(W.x, W.tx, k); W.z = lerp(W.z, W.tz, k); W.h += angDiff(W.h, W.th) * k;
  W.time += dt;
}
function bootRejoin() {
  const url = new URLSearchParams(location.search).get('room');
  if (url) { setTimeout(() => joinRoom(url), 300); return; }
  const o = loadRJ(); if (!o) return;
  NET.id = o.id || NET.id; $('rjCode').textContent = o.code; show('rjOv');
  setTimeout(() => {
    if ($('rjOv').classList.contains('hidden')) return;
    G.online = true; NET.code = o.code; NET.isHost = !!o.host; NET.cfg = o.cfg; NET.started = !!o.started;
    if (NET.isHost) { NET.slot = 0; NET.ros = [{ id: NET.id, slot: 0 }]; netConnect(() => { sendLobby(); hide('rjOv'); openLobby('🔄 กลับเข้าห้องเดิมแล้ว'); if (NET.started && NET.cfg) beginOnline(NET.cfg); }); }
    else { NET.slot = -1; netConnect(() => netSend({ t: 'hello', ship: S.ship, rj: 1 })); openLobby('🔄 กำลังกลับเข้าห้อง...'); setTimeout(() => hide('rjOv'), 1500); }
  }, 1200);
}

// ===================== MENU =====================
let tab = 'sh';
function renderMenu() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const g = $('grid');
  if (tab === 'sh') g.innerHTML = '<div class="gh">🚢 เลือกเรือสำราญล่องหน · Choose your stealth cruise ship</div><div class="gr">' + SHIPS.map((s, i) => '<button class="card ' + (S.ship === i ? 'on' : '') + '" data-s="' + i + '"><span class="em">' + s.em + '</span>' + s.th + '<small>' + s.en + '</small><small>❤️' + s.hp + ' 👥' + s.pax + ' ⚡' + s.stealthMax + '</small></button>').join('') + '</div>';
  else if (tab === 'sea') g.innerHTML = '<div class="gh">🌊 เลือกทะเลพายุ · Choose a storm sea</div><div class="gr">' + SEAS.map((s, i) => '<button class="card ' + (S.sea === i ? 'on' : '') + '" data-w="' + i + '"><span class="em">' + s.em + '</span>' + s.th + '<small>' + s.en + '</small></button>').join('') + '</div>';
  else g.innerHTML = '<div class="gh">📖 วิธีเล่น · How to play</div><div class="abil">' +
    '<div>🕹️ <b>จอยซ้าย</b> บังคับทิศทาง · <b>↑ เร่ง ↓ ถอย</b> · <b>⚡ บูสต์</b></div>' +
    '<div>🌊 <b>คลื่นยักษ์</b> มาทางไหน ให้หันหัวเรือเข้าหาคลื่น จะเสียน้อยลง</div>' +
    '<div>👻 <b>ล่องหน</b> ซ่อนตัวจากเรดาร์เรือรบ ใช้ ⚡ พลังงานล่องหน</div>' +
    '<div>🏝️ เข้าใกล้ <b>เกาะร้าง</b> แล้วกด <b>📦 เก็บเสบียง</b> เติมอาหาร น้ำมัน ซ่อมเรือ ช่วยผู้รอดชีวิต</div>' +
    '<div>🔫 <b>ปืนต่อต้านอากาศ</b> ยิงเฮลิคอปเตอร์/เครื่องบินศัตรู · 🚀 SAM · ✨ แฟลร์</div>' +
    '<div>👫 2 คน/ออนไลน์: <b>P1 กัปตัน</b> ขับเรือ · <b>P2 พลปืน</b> · <b>🔁 สลับหน้าที่</b></div>' +
    '<div>🏝️ พาผู้โดยสารไปถึง <b>ท่าเรือปลอดภัย</b> ที่มีประภาคารสีทอง!</div></div>';
  $('selInfo').textContent = SHIPS[S.ship].em + ' ' + SHIPS[S.ship].th + ' · ' + SEAS[S.sea].em + ' ' + SEAS[S.sea].th;
}
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; renderMenu(); } });
$('grid').addEventListener('click', (e) => {
  const c = e.target.closest('.card'); if (!c) return;
  if (c.dataset.s != null) S.ship = +c.dataset.s; else if (c.dataset.w != null) { S.sea = +c.dataset.w; buildWorldMeshes(); }
  saveSel(); renderMenu();
});
$('b1p').onclick = () => { G.state = 'play'; startGame('1p'); };
$('b2p').onclick = () => { G.state = 'play'; startGame('2p'); };
$('bTut').onclick = () => show('tutOv');
$('tutClose').onclick = () => { hide('tutOv'); G.state = 'play'; startGame('1p', { tut: true }); };
$('bMake').onclick = () => makeRoom();
$('bJoin').onclick = () => { $('joinErr').textContent = ''; $('codeIn').value = ''; show('joinOv'); setTimeout(() => $('codeIn').focus(), 50); };
$('joinX').onclick = () => hide('joinOv');
$('joinGo').onclick = () => joinRoom($('codeIn').value);
$('codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom($('codeIn').value); });
$('lbGo').onclick = () => { if (!NET.isHost) return; NET.cfg = cfgNow(); NET.started = true; netSend({ t: 'start', cfg: NET.cfg, ros: NET.ros }); beginOnline(NET.cfg); };
$('lbLeave').onclick = () => { netSend({ t: 'bye' }); netLeave(); hide('lobby'); };
$('lbCopy').onclick = () => { try { navigator.clipboard.writeText(NET.code); $('lbMsg').textContent = 'คัดลอกรหัสแล้ว!'; } catch (e) {} };
$('lbLink').onclick = () => { const u = location.origin + location.pathname + '?room=' + NET.code; try { navigator.clipboard.writeText(u); $('lbMsg').textContent = 'คัดลอกลิงก์แล้ว!'; } catch (e) {} };
$('pGo').onclick = () => togglePause();
$('pFlip').onclick = () => { G.flip = !G.flip; layout(); };
$('pMenu').onclick = () => { hide('pauseOv'); goMenu(); };
$('endAgain').onclick = () => { hide('endOv'); const pl = G.play; G.state = 'play'; if (pl === 'online') { if (NET.isHost) { netSend({ t: 'start', cfg: NET.cfg || cfgNow(), ros: NET.ros }); beginOnline(NET.cfg || cfgNow()); } else { toast('รอหัวหน้าห้องเริ่มใหม่'); goMenu(); } } else startGame(pl); };
$('endMenu').onclick = () => { hide('endOv'); goMenu(); };
$('rjCancel').onclick = () => { hide('rjOv'); netLeave(); };
