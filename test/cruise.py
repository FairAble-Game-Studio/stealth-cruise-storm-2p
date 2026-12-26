#!/usr/bin/env python3
# Playwright test for Stealth Cruise Ship: Escape the Storm 3D (2P)
import sys, time, threading, http.server, socketserver, os, functools
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8791/'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
passed, failed = [], []
def check(name, cond, info=''):
    (passed if cond else failed).append(name)
    print(('PASS ' if cond else 'FAIL ') + name + (('  ' + str(info)) if info != '' else ''), flush=True)

httpd = None
if len(sys.argv) <= 1:
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', 0), h)
    BASE = 'http://127.0.0.1:%d/' % httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

class Watch:
    def __init__(self, pg, local_origin):
        self.errs, self.ext = [], []
        pg.on('pageerror', lambda e: self.errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: self.errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
        def req(r):
            u = r.url
            if u.startswith(('data:', 'blob:', 'about:')): return
            if local_origin and u.startswith(local_origin): return
            if 'supabase.co' in u: return  # online realtime websocket only
            self.ext.append(u)
        pg.on('request', req)

def phone(b, w, h):
    ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2)
    return ctx, ctx.new_page()

def ev(pg, js):
    return pg.evaluate(js)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    origin = BASE.split('/')[0] + '//' + BASE.split('/')[2]
    allw = []
    # ---------- 1. pinned menu buttons ----------
    for (w, h) in [(375, 667), (390, 844), (667, 375), (844, 390)]:
        ctx, pg = phone(b, w, h); W = Watch(pg, origin); allw.append(W)
        pg.goto(BASE); pg.wait_for_timeout(1500)
        for sel in ['#bMake', '#bJoin']:
            bb = pg.locator(sel).bounding_box()
            ok = bb is not None and bb['x'] >= 0 and bb['y'] >= 0 and bb['x'] + bb['width'] <= w + 0.5 and bb['y'] + bb['height'] <= h + 0.5 and pg.locator(sel).is_visible()
            check(f'menu {w}x{h} {sel} fully visible without scrolling', ok, bb)
        ctx.close()

    # ---------- 2. 1P gameplay ----------
    ctx, pg = phone(b, 390, 844); W = Watch(pg, origin); allw.append(W)
    pg.goto(BASE); pg.wait_for_timeout(1500)
    check('tutorial button present', pg.locator('#bTut').is_visible())
    pg.click('#b1p'); pg.wait_for_timeout(1200)
    check('1P started', ev(pg, "() => __C.G.state === 'play' && __C.G.play === '1p'"))
    check('6 cruise ships & 4 storm seas defined', ev(pg, "() => __C.SHIPS.length === 6 && __C.SEAS.length === 4"))
    check('6 deserted islands + warships in world', ev(pg, "() => __C.WORLD.islands.length === 6 && __C.W.warships.length >= 4"))
    # throttle
    z0 = ev(pg, "() => __C.W.z")
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(2500); pg.keyboard.up('ArrowUp')
    z1, v1 = ev(pg, "() => [__C.W.z, __C.W.v]")
    check('throttle moves ship forward', z1 > z0 + 8 and v1 > 5, (round(z0), round(z1), round(v1, 1)))
    h0 = ev(pg, "() => __C.W.h")
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(1200); pg.keyboard.up('ArrowLeft')
    h1 = ev(pg, "() => __C.W.h")
    check('steering turns ship', abs(h1 - h0) > 0.2, (round(h0, 2), round(h1, 2)))
    t0 = ev(pg, "() => __C.W.time")
    pg.wait_for_timeout(1000)
    check('storm sea animating (time advancing)', ev(pg, "() => __C.W.time") > t0)
    # rogue wave
    ev(pg, "() => { const W = __C.W; W.thr = 0.3; __C.spawnRogue({ang: Math.PI / 2}); const r = __C.ROGUES.find(r => r.active); r.x = W.x - 200; r.z = W.z; }")
    rx0 = ev(pg, "() => __C.ROGUES.find(r => r.active).x")
    pg.wait_for_timeout(700)
    rr = ev(pg, "() => { const r = __C.ROGUES.find(r => r.active); return r ? [r.x, __C.W.warn] : null; }")
    check('rogue wave moves', rr is not None and rr[0] > rx0 + 5, rr)
    check('rogue wave side warning shown', rr is not None and 'คลื่นยักษ์' in rr[1], rr and rr[1])
    # bow-into-wave reduces damage
    res = ev(pg, """() => {
      const W = __C.W; const out = [];
      for (const face of [true, false]) {
        __C.ROGUES.forEach(r => r.active = false);
        W.h = face ? -Math.PI / 2 : 0; W.hp = W.hpMax;
        const r = __C.spawnRogue({ang: Math.PI / 2}); r.x = W.x - 20; r.z = W.z; r.age = 3;
      }
      return true; }""")
    # do sequentially
    dmg = []
    for face in ['true', 'false']:
        ev(pg, "() => { __C.ROGUES.forEach(r => r.active = false); }")
        ev(pg, "() => { const W = __C.W; W.h = " + ('-Math.PI / 2' if face == 'true' else '0') + "; W.hp = W.hpMax; W.thr = 0; W.v = 0; const r = __C.spawnRogue({ang: Math.PI / 2}); r.x = W.x - 25; r.z = W.z; r.age = 3; }")
        pg.wait_for_timeout(1500)
        dmg.append(ev(pg, "() => __C.W.hpMax - __C.W.hp"))
    check('turning bow into rogue wave reduces hull damage', dmg[0] < dmg[1], {'bow-into': round(dmg[0], 1), 'broadside': round(dmg[1], 1)})
    ev(pg, "() => { __C.ROGUES.forEach(r => r.active = false); __C.W.h = 0; __C.W.hp = __C.W.hpMax; }")

    # stealth cloak & radar evasion
    ev(pg, """() => { const W = __C.W; W.thr = 0; W.v = 0; W.detected = false; W.detect = 0;
      const w = W.warships[1]; w.x = W.x + 120; w.z = W.z + 60; w.spd = 0; w.sweep = 0;
      // aim cone at ship: override sweep so cone points at ship
      w.sweep = Math.asin(Math.max(-1, Math.min(1, (Math.atan2(W.x - w.x, W.z - w.z) - w.h) / 1.1)));
      window.__lockSweep = setInterval(() => { w.sweep = Math.asin(Math.max(-1, Math.min(1, (Math.atan2(W.x - w.x, W.z - w.z) - w.h) / 1.1))); }, 30);
    }""")
    pg.wait_for_timeout(2500)
    det_uncloaked = ev(pg, "() => [__C.W.detect, __C.W.detected, __C.W.warships[1].inCone]")
    check('uncloaked ship inside radar cone gets detected', det_uncloaked[1] or det_uncloaked[0] > 0.5, det_uncloaked)
    pg.click('.pane .bt.clk'); pg.wait_for_timeout(1500)
    ck = ev(pg, "() => [__C.W.cloak, __C.W.cloakK, __C.W.st]")
    check('👻 cloak button cloaks ship (translucent)', ck[0] and ck[1] > 0.6, ck)
    pg.wait_for_timeout(2500)
    det_cloaked = ev(pg, "() => [__C.W.detect, __C.W.detected, __C.W.st]")
    check('cloaked ship evades warship radar (detection drops)', det_cloaked[0] < 0.1 and not det_cloaked[1], det_cloaked)
    check('stealth battery drains while cloaked', det_cloaked[2] < ck[2], (round(ck[2], 1), round(det_cloaked[2], 1)))
    st_before = det_cloaked[2]
    pg.click('.pane .bt.clk'); pg.wait_for_timeout(1500)
    check('uncloak + battery recharges', ev(pg, "() => !__C.W.cloak && __C.W.st") > st_before)
    ev(pg, "() => { clearInterval(window.__lockSweep); __C.W.warships[1].spd = 9; }")

    # AA turret
    ev(pg, "() => { const W = __C.W; W.air.forEach(a => { a.dead = true; a.remove = true; }); __C.spawnAir('heli'); const a = W.air[W.air.length - 1]; a.x = W.x + 10; a.z = W.z + 90; a.y = 32; a.hp = 3; }")
    pg.wait_for_timeout(300)
    k0 = ev(pg, "() => __C.W.kills")
    btn = pg.locator('.pane .bt.fire'); bb = btn.bounding_box()
    pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down()
    pg.wait_for_timeout(2500); pg.mouse.up()
    k1 = ev(pg, "() => [__C.W.kills, __C.W.air.filter(a => !a.dead).length]")
    check('🔫 AA turret fires and shoots down enemy helicopter', k1[0] > k0, {'kills': k1[0] - k0, 'alive': k1[1]})

    # island supplies
    ev(pg, "() => { const W = __C.W; const i = __C.WORLD.islands[2]; W.x = i.dockX; W.z = i.dockZ - 15; W.v = 0; W.thr = 0; W.food = 30; W.fuel = 30; W.hp = W.hpMax * 0.5; W.st = 10; }")
    pg.wait_for_timeout(600)
    near = ev(pg, "() => __C.W.nearIsl")
    vis = pg.locator('.pane .bt.dock').is_visible()
    check('docking button appears near deserted island', near >= 0 and vis, (near, vis))
    before = ev(pg, "() => { const W = __C.W; return [W.food, W.fuel, W.hp, W.st, W.pax]; }")
    pg.click('.pane .bt.dock'); pg.wait_for_timeout(400)
    after = ev(pg, "() => { const W = __C.W; return [W.food, W.fuel, W.hp, W.st, W.pax]; }")
    check('📦 island supplies refill food/fuel/hull/stealth + rescue survivors', all(after[i] > before[i] for i in range(5)), (before, after))

    # safe harbor victory
    ev(pg, "() => { const W = __C.W; W.x = __C.WORLD.harbor.x; W.z = __C.WORLD.harbor.z - 150; W.thr = 1; }")
    pg.wait_for_timeout(5000)
    won = ev(pg, "() => [__C.W.over, __C.W.won]")
    check('reaching Safe Harbor triggers victory', won[0] and won[1], won)
    check('victory screen shown', pg.locator('#endOv').is_visible())
    ctx.close()

    # ---------- 3. 2P split-screen shared roles ----------
    ctx, pg = phone(b, 390, 844); W = Watch(pg, origin); allw.append(W)
    pg.goto(BASE); pg.wait_for_timeout(1500)
    pg.click('#b2p'); pg.wait_for_timeout(1200)
    roles = ev(pg, "() => [__C.roleOfPane(0), __C.roleOfPane(1), __C.G.rects.length]")
    check('2P split-screen: P1 Captain, P2 AA Gunner, shared ship', roles == ['captain', 'gunner', 2], roles)
    z0 = ev(pg, "() => __C.W.z")
    bb = pg.locator('.pane >> nth=0').locator('.bt.thr').bounding_box()
    pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(2000); pg.mouse.up()
    check('P1 Captain throttle drives the shared ship', ev(pg, "() => __C.W.z") > z0 + 4)
    pg.locator('.pane >> nth=0').locator('.bt.clk').click(); pg.wait_for_timeout(500)
    check('P1 Captain toggles stealth cloak', ev(pg, "() => __C.W.cloak"))
    pg.locator('.pane >> nth=0').locator('.bt.clk').click(); pg.wait_for_timeout(300)
    # P2 aims with joystick
    y0 = ev(pg, "() => __C.W.turretYaw")
    jb = pg.locator('.pane >> nth=1').locator('.joy').bounding_box()
    cx, cy = jb['x'] + jb['width'] / 2, jb['y'] + jb['height'] / 2
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + jb['width'] * 0.4, cy, steps=5); pg.wait_for_timeout(900)
    y1 = ev(pg, "() => __C.W.turretYaw")
    pg.mouse.up(); pg.wait_for_timeout(200)
    check('P2 AA Gunner joystick aims turret', abs(y1 - y0) > 0.3, (round(y0, 2), round(y1, 2)))
    ev(pg, "() => { const W = __C.W; __C.spawnAir('jet'); const a = W.air[W.air.length - 1]; a.x = W.x; a.z = W.z + 100; a.y = 40; }")
    k0 = ev(pg, "() => __C.W.shots.length")
    fb = pg.locator('.pane >> nth=1').locator('.bt.fire').bounding_box()
    pg.mouse.move(fb['x'] + fb['width'] / 2, fb['y'] + fb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(600)
    fired = ev(pg, "() => __C.W.shots.filter(s => s.kind === 'aa').length")
    pg.wait_for_timeout(1500); pg.mouse.up()
    check('P2 AA Gunner fires anti-air tracers', fired > 0, fired)
    pg.locator('.pane >> nth=1').locator('.bt.swap').click(); pg.wait_for_timeout(500)
    roles = ev(pg, "() => [__C.roleOfPane(0), __C.roleOfPane(1)]")
    check('🔁 swap roles: P1 becomes Gunner, P2 becomes Captain', roles == ['gunner', 'captain'], roles)
    check('after swap P2 pane shows captain throttle', pg.locator('.pane >> nth=1').locator('.bt.thr').count() == 1)
    pg.locator('.pane >> nth=1').locator('.bt.swap').click(); pg.wait_for_timeout(400)
    check('swap back restores roles', ev(pg, "() => [__C.roleOfPane(0), __C.roleOfPane(1)]") == ['captain', 'gunner'])
    pg.locator('.pane >> nth=1').locator('.bt.flp').click(); pg.wait_for_timeout(300)
    tr = ev(pg, "() => document.querySelectorAll('.pane')[1].style.transform")
    check('🔄 flip P2 screen rotates P2 pane', ev(pg, "() => __C.G.flip") and 'rotate(180deg)' in tr, tr)
    pg.locator('.pane >> nth=1').locator('.bt.flp').click(); pg.wait_for_timeout(200)
    check('flip P2 again restores', not ev(pg, "() => __C.G.flip"))
    ctx.close()

    # ---------- 4. online ----------
    ctx1, a = phone(b, 390, 844); Wa = Watch(a, origin); allw.append(Wa)
    ctx2, c = phone(b, 390, 844); Wc = Watch(c, origin); allw.append(Wc)
    a.goto(BASE); c.goto(BASE); a.wait_for_timeout(1500); c.wait_for_timeout(1500)
    a.click('#bMake'); a.wait_for_timeout(3000)
    code = a.locator('#lbCode').inner_text().strip()
    check('online: room created with 4-char code', len(code) == 4 and code != '----', code)
    c.click('#bJoin'); c.fill('#codeIn', code); c.click('#joinGo'); c.wait_for_timeout(3500)
    ros = c.locator('#lbRos').inner_text()
    check('online: friend joined by code (roster shows 2)', 'P1' in ros and 'P2' in ros, ros.replace('\n', ' | '))
    a.click('#lbGo'); a.wait_for_timeout(3000)
    st = [ev(a, "() => [__C.G.state, __C.G.play, __C.roleOfPane(0)]"), ev(c, "() => [__C.G.state, __C.G.play, __C.roleOfPane(0), __C.NET.slot]")]
    check('online: both start, host=Captain, guest=AA Gunner', st[0][:2] == ['play', 'online'] and st[1][:2] == ['play', 'online'] and st[0][2] == 'captain' and st[1][2] == 'gunner', st)
    z0 = ev(c, "() => __C.W.z")
    bb = a.locator('.pane .bt.thr').bounding_box()
    a.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); a.mouse.down(); a.wait_for_timeout(3000); a.mouse.up()
    for _ in range(20):
        if ev(a, "() => __C.W.z") > z0 + 12: break
        a.wait_for_timeout(500)
    a.mouse.up(); a.wait_for_timeout(600)
    zc = ev(c, "() => __C.W.z"); za = ev(a, "() => __C.W.z")
    check('online: shared ship driven by host captain syncs to guest', za > z0 + 10 and zc > z0 + 8 and abs(zc - za) < 25, (round(z0), round(za), round(zc)))
    a.locator('.pane .bt.clk').click(); a.wait_for_timeout(1500)
    check('online: cloak syncs to guest', ev(c, "() => __C.W.cloak"))
    fb = c.locator('.pane .bt.fire').bounding_box()
    c.mouse.move(fb['x'] + fb['width'] / 2, fb['y'] + fb['height'] / 2); c.mouse.down(); c.wait_for_timeout(800)
    shots = ev(a, "() => __C.W.shots.filter(s => s.kind === 'aa').length")
    c.mouse.up()
    check('online: guest gunner fire reaches host simulation', shots > 0, shots)
    c.locator('.pane .bt.swap').click(); c.wait_for_timeout(1500)
    sw = [ev(a, "() => __C.W.captainSlot"), ev(c, "() => __C.roleOfPane(0)")]
    check('online: guest 🔁 swap roles syncs (guest becomes Captain)', sw[0] == 1 and sw[1] == 'captain', sw)
    ctx1.close(); ctx2.close()

    # ---------- 5. offline file:// ----------
    ctx, pg = phone(b, 390, 844); W = Watch(pg, 'file:'); allw.append(W)
    pg.goto('file://' + ROOT + '/index.html'); pg.wait_for_timeout(1500)
    pg.click('#b1p'); pg.wait_for_timeout(1500)
    check('offline file:// play works', ev(pg, "() => __C.G.state === 'play'"))
    ctx.close()

    # ---------- 6. service worker offline reload ----------
    if BASE.startswith('http'):
        ctx, pg = phone(b, 390, 844); W = Watch(pg, origin); allw.append(W)
        pg.goto(BASE); pg.wait_for_timeout(1500)
        swok = pg.evaluate("async () => { if (!('serviceWorker' in navigator)) return false; const r = await navigator.serviceWorker.ready; return !!r.active; }")
        check('service worker registered & active', swok)
        pg.reload(); pg.wait_for_timeout(1500)
        ctx.set_offline(True)
        try:
            pg.reload(); pg.wait_for_timeout(2000)
            pg.click('#b1p'); pg.wait_for_timeout(1200)
            check('offline reload served from SW cache and playable', ev(pg, "() => __C.G.state === 'play'"))
        except Exception as e:
            check('offline reload served from SW cache and playable', False, str(e)[:120])
        ctx.set_offline(False)
        ctx.close()
    b.close()

errs = [e for w in allw for e in w.errs]
ext = [u for w in allw for u in w.ext]
check('0 console/page errors', len(errs) == 0, errs[:5])
check('0 external requests (except online Supabase realtime)', len(ext) == 0, ext[:5])
print(f'\nRESULT: {len(passed)}/{len(passed) + len(failed)} passed, {len(failed)} failed; errors={len(errs)} external={len(ext)}')
if httpd: httpd.shutdown()
sys.exit(1 if failed else 0)
