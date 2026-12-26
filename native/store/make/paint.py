# Thick paint, drawn as a height field: every bristle carries its own colour and depth along the stroke, and light falls on the result.
import numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.interpolate import splprep, splev
N=1536
rgb=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)/255
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise1(rng,n,s,oct=4):
    o=np.zeros(n,np.float32)
    for k in range(oct):
        m=max(2,int(n/s*2**k))+3; o+=np.interp(np.linspace(0,m-2,n),np.arange(m),rng.standard_normal(m))*.55**k
    return o/np.abs(o).max()
def noise2(rng,h,w,sy,sx):
    a=rng.standard_normal((max(4,int(h/sy)),max(4,int(w/sx)))).astype(np.float32); return cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC)
def curve(pts,n=5000):
    pts=np.array(pts,float); tck,_=splprep(pts.T,s=0,k=3); x=np.array(splev(np.linspace(0,1,20000),tck)).T
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; s=np.linspace(0,d[-1],n); return np.c_[np.interp(s,d,x[:,0]),np.interp(s,d,x[:,1])],d[-1]
def stroke(img,pts,width,stops,seed=1,mix=.10,dry=.8,light=(-.55,-.75),gloss=.55,depth=1.0,shadow=.5,start=.02):
    """img: HxWx3 float; pts in 0..1; width in px or f(t); stops [(t,colour)]; mix: how far the bristles stray from each other in colour; dry: where the paint starts to run out"""
    rng=np.random.default_rng(seed); H,W=img.shape[:2]; P,L=curve(np.array(pts)*[W,H]); n=len(P); T=np.gradient(P,axis=0); T/=np.hypot(*T.T)[:,None]
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); dist,ix=cKDTree(P).query(np.c_[xx.ravel(),yy.ravel()],distance_upper_bound=(width if not callable(width) else 400)*.8,workers=2)
    bad=ix>=n; ix=np.where(bad,0,ix); t=ix/(n-1); d=np.c_[xx.ravel(),yy.ravel()]-P[ix]; side=T[ix,0]*d[:,1]-T[ix,1]*d[:,0]; along=T[ix,0]*d[:,0]+T[ix,1]*d[:,1]
    w=(width(t) if callable(width) else np.full_like(t,width))/2; w=w*(1+.035*noise1(rng,n,240)[ix]); u=side/w; tt=t+along/L
    # the bristle map: position across the brush (u) by position along the stroke (t)
    B=1400; M=2400; fine=noise2(rng,B,M,4,420)*.30+noise2(rng,B,M,13,700)*.55+noise2(rng,B,M,48,900)*1.0+noise2(rng,B,M,130,1100)*.9; fine/=np.abs(fine).max()
    def look(m,uu,t2): return cv2.remap(m,(np.clip(t2,0,1)*(M-1)).astype(np.float32).reshape(H,W),((np.clip(uu,-1,1)*.5+.5)*(B-1)).astype(np.float32).reshape(H,W),cv2.INTER_LINEAR).ravel()
    f=look(fine,u,tt)
    # ends: bristles start and stop unevenly; near the end the paint breaks into streaks
    ragS=noise1(rng,B,90,6); ragE=noise1(rng,B,40,7); bi=((np.clip(u,-1,1)*.5+.5)*(B-1)).astype(int)
    a0=start+.012*ragS[bi]+.018*u**2; a1=1-.035-.06*np.abs(ragE[bi])+.0*u; soft=3/L
    ends=smooth(a0-soft,a0+soft,tt)*(1-smooth(a1-soft,a1+soft,tt))
    edge=1-smooth(1-5/w,1+1/w,np.abs(u)+.018*look(noise2(rng,B,M,B,26),u*0,tt))
    gone=smooth(dry,1.0,tt)*1.25; streak=1-smooth(-.06,.10,gone-(.62+f*.95)) if dry<1 else 1
    A=(ends*edge*streak); A[bad]=0
    ridge=np.exp(-((np.abs(u)-.90)/.075)**2)*.9+np.exp(-((tt-a1+.012)/.014)**2)*.6+np.exp(-((tt-a0-.008)/.010)**2)*.45
    h=(f*1.0+ridge+.35*(1-u**2))*A*depth; h=h.reshape(H,W).astype(np.float32); Am=A.reshape(H,W).astype(np.float32)
    # colour: each bristle is a little ahead or behind, so colours lie beside each other and stay clean
    c1=noise2(rng,B,M,70,2400)+.55*noise2(rng,B,M,14,1500)+.3*noise2(rng,B,M,4,900); c1/=np.abs(c1).max(); tc=np.clip(tt+mix*1.6*look(c1,u,tt),0,1); S=np.array([s for s,_ in stops]); C=np.array([rgb(c) for _,c in stops])
    col=np.stack([np.interp(tc,S,C[:,k]**2.2) for k in range(3)],-1)**(1/2.2)
    col=col*(1+.10*look(fine,u,tt)[:,None]); col=col.reshape(H,W,3).astype(np.float32)
    k=max(1,int(N/1100)*2+1); hs=cv2.GaussianBlur(h,(0,0),1.5)*13; gx=cv2.Sobel(hs,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(hs,cv2.CV_32F,0,1,ksize=3)/8
    nz=1/np.sqrt(gx**2+gy**2+1); lx,ly=light; lz=.9; q=np.sqrt(lx*lx+ly*ly+lz*lz); dif=(-gx*lx-gy*ly+lz)*nz/q; hx,hy,hz=lx/q,ly/q,lz/q+1; hq=np.sqrt(hx*hx+hy*hy+hz*hz); spec=np.clip((-gx*hx-gy*hy+hz)*nz/hq,0,1)**60
    base=lz/q; lit=col*np.clip(.50+.50*dif/base,.42,1.3)[...,None]; lit=lit+(gloss*np.clip(spec-.0,0,1)*np.clip(np.hypot(gx,gy)*2.2,0,1))[...,None]*(1-lit)
    def mv(a,dy,dx): return cv2.warpAffine(a,np.float32([[1,0,dx],[0,1,dy]]),(W,H))
    sh=cv2.GaussianBlur(mv(Am,int(H*.012),int(W*.008)),(0,0),H*.011)*shadow+cv2.GaussianBlur(mv(Am,int(H*.003),0),(0,0),H*.0028)*shadow*.6
    img=img*(1-np.clip(sh,0,.8)[...,None]*np.array([.80,.86,.92],np.float32)); return np.clip(img*(1-Am[...,None])+lit*Am[...,None],0,1).astype(np.float32)
def paper(color='#FBF5EA',dot='#B9AB98',step=.111,r=.0085,seed=3,grain=.010,off=.5,N=N):
    rng=np.random.default_rng(seed); im=np.ones((N,N,3),np.float32)*rgb(color); g=cv2.GaussianBlur(rng.standard_normal((N,N)).astype(np.float32),(0,0),1.6); g/=g.std(); im+=(g*grain)[...,None]; im+=(noise2(rng,N,N,300,300)*.006)[...,None]
    if dot:
        m=np.zeros((N*2,N*2),np.uint8); k=int(1/step)+2; c0=.5-step*(k//2)-step*(off if k%2 else 0)
        for i in range(k+2):
            for j in range(k+2): cv2.circle(m,(int((c0+i*step)*N*2),int((c0+j*step)*N*2)),int(r*N*2),255,-1,cv2.LINE_AA)
        a=cv2.resize(m,(N,N),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255; im=im*(1-a)+rgb(dot)*a
    return np.clip(im,0,1)
def cloth(color='#22304F',seed=5,N=N):
    rng=np.random.default_rng(seed); y,x=np.mgrid[0:N,0:N].astype(np.float32); p=N/190; h=np.sin(x*2*np.pi/p)*np.cos(y*2*np.pi/p)+.7*noise2(rng,N,N,3,40)+.7*noise2(rng,N,N,40,3); im=np.ones((N,N,3),np.float32)*rgb(color); im*=(1+.05*h)[...,None]; im*=(1.08-.22*(((x/N-.35)**2+(y/N-.25)**2)))[...,None]; return np.clip(im,0,1)
def save(im,name,s=1024): cv2.imwrite(name,cv2.cvtColor((cv2.resize(im,(s,s),interpolation=cv2.INTER_AREA)*255).round().astype(np.uint8),cv2.COLOR_RGB2BGR))
