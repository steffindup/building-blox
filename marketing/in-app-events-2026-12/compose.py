from PIL import Image, ImageDraw, ImageFilter
R='/home/claude/ev/raw/'; O='/home/claude/ev/out/'
# Winter Wonderland: card (16:9) and details page (9:16) from the clean snowy island shots
a=Image.open(R+'card-island-clean.png').convert('RGB')
a.crop((400,425,2200,1437)).resize((1920,1080),Image.LANCZOS).save(O+'winter-card-1920x1080.png')
t=Image.open(R+'tall-island-clean.png').convert('RGB')
t.crop((135,480,1161,2304)).resize((1080,1920),Image.LANCZOS).save(O+'winter-details-1080x1920.png')
# Weekly: Bibi with the next four Weekly pictures, on Bibi's orange
def grad(w,h,c1,c2):
    g=Image.new('RGB',(w,h)); d=ImageDraw.Draw(g)
    for y in range(h):
        k=y/(h-1); d.line([(0,y),(w,y)],fill=tuple(int(c1[i]+(c2[i]-c1[i])*k) for i in range(3)))
    return g
bibi=Image.open(R+'bibi-3d.png').convert('RGBA'); bibi=bibi.crop(bibi.getbbox())
pics=[Image.open(R+f'w-{w}.png').convert('RGBA') for w in ['2026-12-21','2026-12-28','2027-01-04','2027-01-11']]
def tile(im,box):
    s=min((box-60)/im.width,(box-60)/im.height); im=im.resize((round(im.width*s),round(im.height*s)),Image.NEAREST)
    card=Image.new('RGBA',(box,box),(0,0,0,0)); m=Image.new('L',(box,box),0); ImageDraw.Draw(m).rounded_rectangle((0,0,box-1,box-1),radius=box//9,fill=255)
    card.paste(Image.new('RGBA',(box,box),(255,255,255,255)),(0,0),m); card.paste(im,((box-im.width)//2,(box-im.height)//2),im); return card
def shadow(base,card,x,y):
    sh=Image.new('RGBA',base.size,(0,0,0,0)); m=card.split()[3].point(lambda v:int(v*.28)); sh.paste((120,45,0,255),(x+10,y+16),m)
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14))); base.alpha_composite(card,(x,y))
# card 1920x1080
c=grad(1920,1080,(250,176,72),(232,105,42)).convert('RGBA')
bh=900; b=bibi.resize((round(bibi.width*bh/bibi.height),bh),Image.LANCZOS); c.alpha_composite(b,(150,1080-bh-40))
box=330; xs=[820,1200]; ys=[90,470]
for i,p in enumerate(pics): shadow(c,tile(p,box),[960,1340][i%2],[110,490][i//2])
c.convert('RGB').save(O+'weekly-card-1920x1080.png')
# details 1080x1920: Bibi up top, the four pictures in a row below him; Apple prints the text over the bottom
d=grad(1080,1920,(250,176,72),(232,105,42)).convert('RGBA')
bh=780; b=bibi.resize((round(bibi.width*bh/bibi.height),bh),Image.LANCZOS); d.alpha_composite(b,((1080-b.width)//2,60))
box=225; gap=26; x0=(1080-(4*box+3*gap))//2
for i,p in enumerate(pics): shadow(d,tile(p,box),x0+i*(box+gap),860)
d.convert('RGB').save(O+'weekly-details-1080x1920.png')
print('ok')
