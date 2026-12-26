import sys,datetime; from playwright.sync_api import sync_playwright; from texts import D
langs=sys.argv[1].split(','); LOC=dict(he='he-IL',en='en-US',es='es-ES',fr='fr-FR',de='de-DE')
DEV=dict(phone=dict(viewport=dict(width=412,height=800),device_scale_factor=2.5,has_touch=True,is_mobile=True),tab=dict(viewport=dict(width=834,height=1080),device_scale_factor=2,has_touch=True,is_mobile=True))
with sync_playwright() as p:
    b=p.chromium.launch()
    for l in langs:
        for dv,o in DEV.items():
            c=b.new_context(**o,locale=LOC[l],service_workers='block',timezone_id='Asia/Jerusalem'); g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)))
            g.clock.set_fixed_time(datetime.datetime(2027,1,13,10,0)); 
            g.route('**/demo.js',lambda r:r.fulfill(content_type='text/javascript',body=open('demo.js').read()))
            g.goto('http://localhost:8765/'); g.wait_for_selector('.shelf-new,.shelf-book'); g.evaluate("async([l,T])=>{const m=await import('/demo.js');await m.demo(l,T)}",[l,D[l]])
            if dv=='phone': import base64; open(f'hero-{l}.png','wb').write(base64.b64decode(g.evaluate("async()=>{const {store}=await import('/js/store.js');return (await store.page('d-hero')).thumb.split(',')[1]}")))
            def go(h,wait=1500): g.goto('http://localhost:8765/'+h); g.reload(); g.wait_for_timeout(wait)
            def snap(n): g.screenshot(path=f'raw/{l}-{dv}-{n}.png')
            def pos(j,n): g.evaluate("([j,n])=>{sessionStorage.setItem('smudge-pos-'+j,n)}",[j,n])
            for J in ('jb','main'):
                g.evaluate("async(j)=>{const {store}=await import('/js/store.js');store.use(j)}",J); pos(J,0); g.goto('http://localhost:8765/#/shelf'); g.wait_for_timeout(600); g.locator('.shelf-book').nth(1 if J=='jb' else 0).click(); g.wait_for_timeout(1500)
            snap('cover'); pos('main',1); go('#/shelf',1500); snap('shelf'); pos('main',1); g.locator('.shelf-book').first.click(); g.wait_for_timeout(2000); snap('hero')
            go('#/s/d-studio',2500); snap('studio'); go('#/p/d-week',2000); snap('week'); go('#/p/d-month',2000); snap('month'); go('#/p/d-habits',2000); snap('habits'); go('#/workshops',2000); snap('workshops')
            print(l,dv,errs,g.url); c.close()
