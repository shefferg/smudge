import sys; sys.path.insert(0,'../icon'); from paint import *
COL=dict(hero=[(0,'#F6C32F'),(.3,'#F39A2B'),(.6,'#E8506A'),(1,'#B0308A')],studio=[(0,'#7FE0D2'),(.4,'#35B8B0'),(1,'#1F7F9A')],week=[(0,'#FBDD7C'),(.5,'#F8C63A'),(1,'#F39A2B')],habits=[(0,'#C9B8E6'),(.5,'#9C6CC0'),(1,'#D92C6B')],workshops=[(0,'#F27A9C'),(.5,'#E03A73'),(1,'#C21F5C')],shelf=[(0,'#6FD3C6'),(.45,'#2B9FB0'),(1,'#3B4F9A')])
SZ=dict(apple=(1320,2868),google=(1080,1920),tablet=(2064,2752))
for n,(k,(w,h)) in enumerate(SZ.items()):
    base=paper(N=h,step=.0245*(1 if k!='tablet' else .9),r=.0014,grain=.008,color='#FBF6EC',dot='#CFC4B4')[:,:w]
    for i,(s,c) in enumerate(COL.items()):
        pts=[(-.12,.44),(.2,.30),(.62,.33),(.93,.47),(.80,.66),(.42,.74),(.14,.86),(.45,.985),(1.12,.90)]
        if k=='tablet': pts=[(x,y*.90+.115) for x,y in pts]
        if i%2: pts=[(1-x,y) for x,y in pts]
        save_im=stroke(base,pts,w*.36,c,seed=20+i,dry=2,start=-.05,shadow=.35,gloss=.4); cv2.imwrite(f'bg-{k}-{s}.jpg',cv2.cvtColor((save_im*255).astype(np.uint8),cv2.COLOR_RGB2BGR),[1,93])

im=paper(N=1024,step=.049,r=.0033,grain=.008,color='#FBF6EC',dot='#CFC4B4')[:500]
for sfx,flip in (('ltr',0),('rtl',1)):
    pts=[(.60,1.25),(.635,.66),(.76,.24),(.92,.32),(.95,.68),(1.14,.95)]; pts=[(1-x,y) if flip else (x,y) for x,y in pts]
    big=cv2.resize(im,(2048,1000),interpolation=cv2.INTER_CUBIC); o=stroke(big,pts,350,[(0,'#22B5AA'),(.22,'#1F8FA6'),(.40,'#7A3B9A'),(.58,'#D92C6B'),(.76,'#F0703F'),(1,'#F6C32F')],seed=31,dry=2,start=-.05,shadow=.4); cv2.imwrite(f'bg-feature-{sfx}.png',cv2.cvtColor((o*255).astype(np.uint8),cv2.COLOR_RGB2BGR))
