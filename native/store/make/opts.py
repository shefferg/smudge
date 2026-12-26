from paint import *
S=[(.725,.262),(.615,.205),(.47,.190),(.345,.245),(.318,.355),(.40,.448),(.53,.505),(.655,.58),(.69,.69),(.60,.79),(.45,.812),(.31,.775),(.215,.715)]
W=N*.195
ST=[(0,'#F6C32F'),(.16,'#F39A2B'),(.34,'#E8506A'),(.52,'#D92C6B'),(.68,'#7A3B9A'),(.80,'#1F8FA6'),(1,'#22B5AA')]
a=stroke(paper(),S,W,ST,seed=4,dry=.80); save(a,'a.png')
b=stroke(cloth(),S,W,[(0,'#FFD75A'),(.2,'#FFB13B'),(.42,'#FF6B5E'),(.62,'#F0407F'),(.82,'#35C3BB'),(1,'#7FE0D2')],seed=8,dry=.80,shadow=.75); save(b,'b.png')
c=paper(); 
for y,(st),sd in ((.29,[(0,'#17867F'),(.5,'#27B3A9'),(1,'#6FD3C6')],11),(.50,[(0,'#C21F5C'),(.5,'#E03A73'),(1,'#F27A9C')],12),(.71,[(0,'#EFA31C'),(.5,'#F8C63A'),(1,'#FBDD7C')],13)): c=stroke(c,[(.14,y+.05),(.34,y+.015),(.56,y-.01),(.86,y-.06)],N*.185,st,seed=sd,dry=.62)
save(c,'c.png')

from PIL import Image,ImageDraw,ImageFilter
def rr(im,s,r):
    im=im.resize((s,s),Image.LANCZOS).convert('RGBA'); m=Image.new('L',(s*4,s*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,s*4-1,s*4-1),int(r*s*4),fill=255); im.putalpha(m.resize((s,s),Image.LANCZOS)); return im
sheet=Image.new('RGBA',(1800,1010),'#E9E4DC')
import random
def put(im,x,y,s,r):
    a=rr(im,s,r); sh=Image.new('RGBA',sheet.size,(0,0,0,0)); sh.paste((40,30,20,70),(x,y+int(s*.03)),a.getchannel('A')); sheet.alpha_composite(sh.filter(ImageFilter.GaussianBlur(s*.03))); sheet.alpha_composite(a,(x,y))
from PIL import ImageFont
for i,n in enumerate('abc'):
    im=Image.open(n+'.png'); x=60+i*590; put(im,x,60,500,.225)
    d=ImageDraw.Draw(sheet); d.rounded_rectangle((x,620,x+245,850),28,fill='#F7F5F2'); d.rounded_rectangle((x+255,620,x+500,850),28,fill='#1B1D22')
    for bx in (x,x+255): put(im,bx+20,650,110,.225); put(im,bx+150,650,72,.5); put(im,bx+150,750,44,.225); put(im,bx+45,780,58,.5)
    d.ellipse((x+222,905,x+278,961),fill='#2D2A28'); 
    f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',32); d.text((x+250,933),str(i+1),font=f,fill='white',anchor='mm')
sheet.convert('RGB').save('sheet.png')
