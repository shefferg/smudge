from paint import *
from PIL import Image
def alpha(size,pts,w,st,seed,name,out,**k):
    W_,H_=size; on=lambda v: stroke(np.full((H_,W_,3),v,np.float32),pts,w,st,seed=seed,**k)
    a,b=on(1.),on(0.); al=np.clip(1-(a-b).mean(-1),0,1); c=np.where(al[...,None]>.004,b/np.maximum(al[...,None],.004),0)
    im=Image.fromarray((np.clip(np.dstack([c,al]),0,1)*255).round().astype(np.uint8),'RGBA').resize(out,Image.LANCZOS); im.save(f'/home/claude/smudge/icons/{name}.webp',quality=86,method=6)
R=[(0,'#F6C32F'),(.16,'#F39A2B'),(.34,'#E8506A'),(.52,'#D92C6B'),(.68,'#7A3B9A'),(.80,'#1F8FA6'),(1,'#22B5AA')]
alpha((1600,520),[(.03,.62),(.2,.42),(.4,.60),(.6,.42),(.8,.55),(.97,.36)],190,R,5,'welcome-smear',(1000,325),dry=.72)
f=Image.open('/home/claude/smudge/native/assets/icon-foreground.png'); bb=f.getbbox(); f.crop(bb).resize((round(560*(bb[2]-bb[0])/(bb[3]-bb[1])),560),Image.LANCZOS).save('/home/claude/smudge/icons/welcome-s.webp',quality=88,method=6)
