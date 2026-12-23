import os,sys
from PIL import Image,ImageDraw,ImageFilter
who=sys.argv[1];D=f'{os.environ.get("OUT","apps/app/assets/character")}/{who}/'
S=(760,855)
def load(n):
    p=f'/tmp/character/{n}.png'
    if not os.path.exists(p):print('missing',n);return Image.new('RGBA',S,(0,0,0,0))
    i=Image.open(p).convert('RGBA')
    if i.size!=S:print('draft',n,i.size)
    return i.resize(S,Image.LANCZOS)
for k in range(1,6):
    load(f'{who}{k}-rest-open').save(f'{D}{k}.webp',quality=86,method=6)
    load(f'{who}{k}-cheer-happy').save(f'{D}{k}-cheer.webp',quality=86,method=6)
    # only the eyes of the shut picture, fading out into the fur around them
    b=load(f'{who}{k}-rest-shut');m=Image.new('L',S,0);x0,x1,y0,y1=[(.27,.73,.27,.47),(.27,.73,.27,.47),(.36,.64,.24,.36),(.36,.64,.24,.36),(.36,.64,.24,.36)][k-1]
    ImageDraw.Draw(m).rounded_rectangle([x0*760,y0*855,x1*760,y1*855],40,fill=255);m=m.filter(ImageFilter.GaussianBlur(9))
    a=Image.composite(b.getchannel('A'),Image.new('L',S,0),m) if 0 else Image.eval(m,lambda v:v)
    from PIL import ImageChops
    b.putalpha(ImageChops.multiply(b.getchannel('A'),m));b.save(f'{D}{k}-shut.webp',quality=86,method=6)
