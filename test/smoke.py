import sys
from playwright.sync_api import sync_playwright
url = sys.argv[1] if len(sys.argv) > 1 else 'file:///workspace/stealth-cruise-storm-2p/index.html'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width':390,'height':844}, has_touch=True)
    errs=[]
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
    pg.goto(url); pg.wait_for_timeout(2500)
    pg.screenshot(path='test/smoke_menu.png')
    pg.click('#b1p'); pg.wait_for_timeout(3000)
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(3000); pg.keyboard.up('ArrowUp')
    st = pg.evaluate("() => { const W=__C.W; return {x:W.x,z:W.z,v:W.v,hp:W.hp,rogues:__C.ROGUES.length, ws:W.warships.length} }")
    print(st)
    pg.screenshot(path='test/smoke_play.png')
    print(errs)
    b.close()
