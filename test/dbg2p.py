from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    ctx = b.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8799/' if False else 'file:///workspace/stealth-cruise-storm-2p/index.html'); pg.wait_for_timeout(1500)
    pg.click('#b2p'); pg.wait_for_timeout(1200)
    bb = pg.locator('.pane >> nth=0').locator('.bt.thr').bounding_box(); print(bb)
    x,y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    print(pg.evaluate(f"() => {{ const e = document.elementFromPoint({x},{y}); return e.outerHTML.slice(0,120); }}"))
    print(pg.evaluate("() => [__C.W.z, __C.W.thr, __C.W.v]"))
    pg.mouse.move(x,y); pg.mouse.down(); pg.wait_for_timeout(500)
    print(pg.evaluate("() => [__C.W.z, __C.W.thr, __C.W.v, __C.PINS.map(p=>p.thr), __C.CTRL.thr]"))
    pg.wait_for_timeout(1500); pg.mouse.up()
    print(pg.evaluate("() => [__C.W.z, __C.W.thr, __C.W.v]"))
    b.close()
