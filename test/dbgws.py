from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':390,'height':844})
    pg.goto('file:///workspace/stealth-cruise-storm-2p/index.html'); pg.wait_for_timeout(1500)
    pg.click('#b1p'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { const W=__C.W; W.z=-760; const w = W.warships[1]; w.x = W.x - 110; w.z = W.z + 190; w.spd = 0; }")
    pg.wait_for_timeout(800)
    print(pg.evaluate("() => __C.W.warships.map(w => [Math.round(w.x), Math.round(w.z), w.mesh.visible])"), pg.evaluate("() => [Math.round(__C.W.x), Math.round(__C.W.z)]"))
    pg.screenshot(path='test/ws.png')
    b.close()
