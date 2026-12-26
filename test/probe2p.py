import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    errs=[]
    for (w,h) in [(390,844),(844,390),(375,667),(667,375)]:
        pg = b.new_page(viewport={'width':w,'height':h}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
        pg.goto('file:///workspace/stealth-cruise-storm-2p/index.html'); pg.wait_for_timeout(1200)
        for sel in ['#bMake','#bJoin']:
            bb = pg.locator(sel).bounding_box(); print(w,h,sel,bb, 'inside' if bb and bb['y']>=0 and bb['y']+bb['height']<=h and bb['x']>=0 and bb['x']+bb['width']<=w else 'OUT')
        pg.screenshot(path=f'test/menu_{w}x{h}.png')
        pg.close()
    pg = b.new_page(viewport={'width':390,'height':844}, has_touch=True)
    pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
    pg.goto('file:///workspace/stealth-cruise-storm-2p/index.html'); pg.wait_for_timeout(1200)
    pg.click('#b2p'); pg.wait_for_timeout(1500)
    pg.evaluate("""() => { const W=__C.W; W.z=-800; __C.spawnAir('heli'); __C.spawnAir('jet'); }""")
    pg.wait_for_timeout(1500)
    print(pg.evaluate("() => [__C.roleOfPane(0), __C.roleOfPane(1), __C.W.air.length]"))
    pg.screenshot(path='test/probe_2p.png')
    pg.evaluate("() => __C.swapRoles()"); pg.wait_for_timeout(500)
    print(pg.evaluate("() => [__C.roleOfPane(0), __C.roleOfPane(1)]"))
    pg.evaluate("() => { const i=__C.WORLD.islands[1]; __C.W.x=i.dockX; __C.W.z=i.dockZ-20; __C.W.v=0; __C.W.thr=0; }"); pg.wait_for_timeout(800)
    pg.screenshot(path='test/probe_island.png')
    print(errs)
    b.close()
