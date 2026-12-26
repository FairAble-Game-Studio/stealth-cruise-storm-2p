from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    a = b.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True).new_page()
    c = b.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True).new_page()
    U='file:///workspace/stealth-cruise-storm-2p/index.html'
    a.goto(U); c.goto(U); a.wait_for_timeout(1500); c.wait_for_timeout(1500)
    a.click('#bMake'); a.wait_for_timeout(3000)
    code = a.locator('#lbCode').inner_text().strip()
    c.click('#bJoin'); c.fill('#codeIn', code); c.click('#joinGo'); c.wait_for_timeout(3500)
    a.click('#lbGo'); a.wait_for_timeout(3000)
    bb = a.locator('.pane .bt.thr').bounding_box(); print(bb)
    x,y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    print(a.evaluate(f"() => {{ const e = document.elementFromPoint({x},{y}); return e.outerHTML.slice(0,120); }}"))
    print(a.evaluate("() => [__C.W.z, __C.W.thr, __C.W.v, __C.roleOfPane(0)]"))
    a.mouse.move(x,y); a.mouse.down(); a.wait_for_timeout(1000)
    print(a.evaluate("() => [__C.W.z, __C.W.thr, __C.W.v, __C.PINS.map(p=>p.thr), __C.CTRL.thr]"))
    a.wait_for_timeout(3000); a.mouse.up()
    print(a.evaluate("() => [__C.W.z, __C.W.thr, __C.W.v]"), c.evaluate("() => __C.W.z"))
    b.close()
