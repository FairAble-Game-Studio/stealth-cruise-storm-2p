from playwright.sync_api import sync_playwright
U = 'https://fairable-game-studio.github.io/stealth-cruise-storm-2p/?v=cruise1'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    errs = []
    def newpg(w, h):
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(2500); return pg
    # 1 storm
    pg = newpg(390, 844); pg.click('#b1p'); pg.wait_for_timeout(1500)
    pg.evaluate("""() => { const W = __C.W; W.z = -760; W.thr = 0.8; W.lightT = 0.05;
      __C.ROGUES.forEach(r => r.active = false);
      const r = __C.spawnRogue({ang: Math.PI / 2}); r.x = W.x - 60; r.z = W.z + 110; r.age = 3;
      const r2 = __C.spawnRogue({ang: 0.3}); r2.x = W.x + 60; r2.z = W.z + 330; r2.age = 3;
      const w = W.warships[1]; w.x = W.x - 70; w.z = W.z + 105; w.spd = 0;
      W.detected = true; W.detect = 1; __C.spawnAir('heli'); const a = W.air[W.air.length-1]; a.x = W.x - 45; a.z = W.z + 80; a.y = 30; }""")
    pg.wait_for_timeout(900)
    pg.evaluate("() => { __C.W.flash = 1; __C.W.lightT = 99; }"); pg.wait_for_timeout(60)
    pg.screenshot(path='test/live_cruise_storm.png')
    pg.context.close()
    # 2 stealth near island
    pg = newpg(390, 844); pg.click('#b1p'); pg.wait_for_timeout(1500)
    pg.evaluate("""() => { const W = __C.W; const i = __C.WORLD.islands[1]; W.x = i.dockX - 60; W.z = i.dockZ - 70; W.h = 0.5; W.thr = 0.3;
      __C.ROGUES.forEach(r => r.active = false);
      const w = W.warships[2]; w.x = W.x + 110; w.z = W.z + 150; w.spd = 0;
      window.__ls = setInterval(() => { w.sweep = Math.asin(Math.max(-1, Math.min(1, (Math.atan2(W.x - w.x, W.z - w.z) - w.h) / 1.1))); }, 30);
      if (!W.cloak) __C.toggleCloak(); W.cloakK = 1; }""")
    pg.wait_for_timeout(1500)
    pg.screenshot(path='test/live_cruise_stealth.png')
    print(pg.evaluate("() => [__C.W.cloak, __C.W.cloakK]"))
    pg.context.close()
    # 3 2p
    pg = newpg(390, 844); pg.click('#b2p'); pg.wait_for_timeout(1500)
    pg.evaluate("""() => { const W = __C.W; W.z = -650; W.thr = 0.7;
      __C.ROGUES.forEach(r => r.active = false);
      const r = __C.spawnRogue({ang: Math.PI / 2}); r.x = W.x - 130; r.z = W.z + 170; r.age = 3;
      W.air.forEach(a => { a.dead = true; a.remove = true; });
      __C.spawnAir('heli'); let a = W.air[W.air.length-1]; a.x = W.x - 25; a.z = W.z + 95; a.y = 36;
      __C.spawnAir('jet'); a = W.air[W.air.length-1]; a.x = W.x + 45; a.z = W.z + 150; a.y = 55;
      W.detected = true; }""")
    pg.wait_for_timeout(800)
    fb = pg.locator('.pane >> nth=1').locator('.bt.fire').bounding_box()
    pg.mouse.move(fb['x'] + fb['width'] / 2, fb['y'] + fb['height'] / 2); pg.mouse.down()
    pg.wait_for_timeout(450)
    pg.evaluate("() => { __C.W.flash = 0.8; __C.W.lightT = 99; }")
    pg.screenshot(path='test/live_cruise_2p.png')
    pg.mouse.up()
    print(pg.evaluate("() => [__C.roleOfPane(0), __C.roleOfPane(1), __C.W.shots.length, __C.W.air.length]"))
    print('errors', errs)
    b.close()
