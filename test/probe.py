import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    pg = b.new_page(viewport={'width':390,'height':844}, has_touch=True)
    errs=[]
    pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.goto('file:///workspace/stealth-cruise-storm-2p/index.html'); pg.wait_for_timeout(1500)
    pg.click('#b1p'); pg.wait_for_timeout(1500)
    pg.evaluate("""() => { const W=__C.W; W.z=-800; __C.spawnRogue({ang: Math.PI/2}); const r=__C.ROGUES.find(r=>r.active); r.x = W.x - 120; r.z=W.z; r.str=1; r.age=3;
      const w=W.warships[1]; w.x = W.x+150; w.z = W.z+120; }""")
    pg.wait_for_timeout(800)
    pg.screenshot(path='test/probe1.png')
    pg.evaluate("() => { __C.toggleCloak(); }")
    pg.wait_for_timeout(1200)
    pg.screenshot(path='test/probe2.png')
    print(pg.evaluate("() => {const W=__C.W; return {warn:W.warn, cloak:W.cloak, k:W.cloakK, isl:__C.WORLD.islands.map(i=>[Math.round(i.x),Math.round(i.z)])}}"))
    print(errs)
    b.close()
