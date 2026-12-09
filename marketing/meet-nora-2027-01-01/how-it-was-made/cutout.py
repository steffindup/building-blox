import sys, numpy as np
from PIL import Image, ImageFilter
from collections import deque
src,box,out=sys.argv[1],tuple(map(int,sys.argv[2].split(','))),sys.argv[3]
im=Image.open(src).convert('RGB').crop(box); a=np.asarray(im).astype(int); light=(a.min(2)>225)
H,W=light.shape; bg=np.zeros_like(light); q=deque()
for x in range(W):
    for y in (0,H-1):
        if light[y,x] and not bg[y,x]: bg[y,x]=1; q.append((y,x))
for y in range(H):
    for x in (0,W-1):
        if light[y,x] and not bg[y,x]: bg[y,x]=1; q.append((y,x))
while q:
    y,x=q.popleft()
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        ny,nx=y+dy,x+dx
        if 0<=ny<H and 0<=nx<W and light[ny,nx] and not bg[ny,nx]: bg[ny,nx]=1; q.append((ny,nx))
fg=(1-bg).astype(bool)
from scipy import ndimage
lab,nl=ndimage.label(fg); sizes=ndimage.sum(fg,lab,range(1,nl+1)); keep=1+int(np.argmax(sizes)); fg=lab==keep
fg=ndimage.binary_fill_holes(fg)&(fg|~light)
alpha=Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.7))
o=im.convert('RGBA'); o.putalpha(alpha); o=o.crop(o.getbbox()); o.save(out)
c=Image.new('RGB',o.size,(247,243,232)); c.paste(o,(0,0),o); c.save(out.replace('.png','-check.png'))
