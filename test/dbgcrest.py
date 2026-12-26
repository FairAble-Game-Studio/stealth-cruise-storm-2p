from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/stealth-cruise-storm-2p/index.html'); pg.wait_for_timeout(1500)
    pg.click('#b1p'); pg.wait_for_timeout(1000)
    pg.evaluate("() => { const W=__C.W; const r=__C.spawnRogue({ang: Math.PI/2}); r.x=W.x-100; r.z=W.z+120; r.age=3; }"); pg.wait_for_timeout(1000)
    print(pg.evaluate("""() => { const out=[]; scene.traverse(o => { if (o.isGroup && o.userData.face) { const g = o.userData.face.geometry; g.computeBoundingBox(); out.push({vis:o.visible, pos:o.position.toArray(), bb:g.boundingBox}); } }); return out; }"""))
    pg.screenshot(path='test/crest.png')
    b.close()
