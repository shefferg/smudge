import sys,os; from playwright.sync_api import sync_playwright
HL=dict(he=['יומן שהוא גם סטודיו','מציירים, קורעים ומדביקים','שבוע שנראה כמו שלך','עוקבים אחרי מה שחשוב','סדנאות, צעד אחרי צעד','יומן חדש לכל רעיון'],
en=['A journal that is also a studio','Paint, tear and glue','A week that looks like yours','Keep track of what matters','Art workshops, step by step','A new journal for every idea'],
es=['Un diario que también es estudio','Pinta, rasga y pega','Una semana a tu manera','Sigue lo que te importa','Talleres, paso a paso','Un diario nuevo para cada idea'],
fr=['Un carnet qui est aussi un atelier','Peins, déchire et colle','Une semaine qui te ressemble','Suis ce qui compte','Des ateliers, pas à pas','Un nouveau carnet par idée'],
de=['Ein Journal, das auch Atelier ist','Malen, reißen, kleben','Eine Woche, die zu dir passt','Behalte im Blick, was zählt','Workshops, Schritt für Schritt','Ein neues Journal für jede Idee'])
SC=['hero','studio','week','habits','workshops','shelf']; K=dict(apple=(1320,2868,'phone',1010,650,190),google=(1080,1920,'phone',740,415,140),tablet=(2064,2752,'tab',1540,620,215))
with sync_playwright() as p:
    b=p.chromium.launch()
    for k,(w,h,dv,dw,top,fs) in K.items():
        g=b.new_page(viewport=dict(width=w,height=h))
        for l in sys.argv[1].split(','):
            os.makedirs(f'out/{l}/{k}',exist_ok=True)
            for i,s in enumerate(SC):
                r=dw*(.085 if dv=='phone' else .035); bz=dw*(.018 if dv=='phone' else .022)
                g.goto('http://localhost:8766/blank.html'); g.set_content(f'''<link rel=stylesheet href="http://localhost:8766/fonts.css"><style>*{{box-sizing:border-box}}body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;background:url(http://localhost:8766/bg-{k}-{s}.jpg);position:relative}}
h1{{position:absolute;inset:0 {w*.06}px auto;height:{top}px;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;font:700 {fs}px/.92 Karantina;color:#1E1D1C;text-wrap:balance}}
.d{{position:absolute;left:{(w-dw)/2}px;top:{top}px;width:{dw}px;padding:{bz}px;background:#17171A;border-radius:{r+bz}px;box-shadow:0 {dw*.03}px {dw*.07}px rgba(40,25,10,.38),0 {dw*.006}px {dw*.012}px rgba(40,25,10,.35)}}
img{{display:block;width:100%;border-radius:{r}px}}</style><body dir={'rtl' if l=='he' else 'ltr'}><h1><span>{HL[l][i]}</span></h1><div class=d><img src="http://localhost:8766/raw/{l}-{dv}-{s}.png"></div>''',wait_until='networkidle')
                g.evaluate("(t)=>document.fonts.load('700 100px Karantina',t)",HL[l][i]); 
                n=g.evaluate("""()=>{const s=document.querySelector('h1 span'),h=document.querySelector('h1');let f=parseFloat(getComputedStyle(h).fontSize);while(s.offsetHeight>f*1.95||s.offsetWidth>h.clientWidth){f*=.96;h.style.fontSize=f+'px'}return f}""")
                g.wait_for_timeout(80); g.screenshot(path=f'out/{l}/{k}/{i+1}-{s}.jpg',type='jpeg',quality=92)
        g.close()

    SUB=dict(he='יומן נקודות וסטודיו ליצירה',en='A dot journal and an art studio',es='Diario de puntos y estudio de arte',fr='Carnet à points et atelier d’art',de='Dot-Journal und Atelier')
    g=b.new_page(viewport=dict(width=1024,height=500))
    for l in sys.argv[1].split(','):
        rt=l=='he'; g.goto('http://localhost:8766/blank.html'); side='left' if rt else 'right'; o='right' if rt else 'left'
        g.set_content(f'''<link rel=stylesheet href="http://localhost:8766/fonts.css"><style>*{{box-sizing:border-box}}body{{margin:0;width:1024px;height:500px;overflow:hidden;position:relative;background:url(http://localhost:8766/bg-feature-{'rtl' if rt else 'ltr'}.png) 0 0/100% 100%;color:#1E1D1C}}
.t{{position:absolute;{o}:64px;top:124px;width:470px}}b{{display:block;font:700 172px/.9 Karantina;letter-spacing:1px;direction:ltr;text-align:{o}}}i{{display:block;font:600 28px/1.3 Assistant;font-style:normal;margin-top:22px}}
.p{{position:absolute;{side}:92px;top:44px;width:296px;height:414px;border-radius:5px 12px 12px 5px;transform:rotate({'-5' if rt else '5'}deg);box-shadow:0 16px 34px rgba(40,25,10,.42),0 2px 5px rgba(40,25,10,.4);background:url(http://localhost:8766/hero-{l}.png) center/100% 100%}}</style><body dir={'rtl' if rt else 'ltr'}><div class=p></div><div class=t><b>Smudge</b><i>{SUB[l]}</i></div>''',wait_until='networkidle'); g.wait_for_timeout(200); g.screenshot(path=f'out/{l}/google-feature-1024x500.png')
