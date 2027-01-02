"""Sheets spoiled in two ways, to try the question before the first vote: a judge who knows what the game wants turns both down.
python scripts/verify/vfx/hong.py DIR OUT  writes the sheets of DIR to OUT/cu, and to OUT/moi the same with every other one burnt out by
its own light (chay) and the rest under a grey veil (nhat), named as bo-phieu.mjs wants them."""
import os,sys
from PIL import Image,ImageChops,ImageEnhance,ImageFilter
src,out=sys.argv[1:3]
for d in ('cu','moi'): os.makedirs(f'{out}/{d}',exist_ok=True)
for k,n in enumerate(sorted(n for n in os.listdir(src) if n.endswith('.jpg'))):
    im=Image.open(f'{src}/{n}').convert('RGB');kind=('chay','nhat')[k%2];name=f"{kind}.{n.replace('.','-',n.count('.')-1)}"
    if kind=='chay':
        hot=im.point(lambda v:max(0,min(255,int((v-88)*2.6))))
        bad=ImageChops.screen(ImageChops.screen(im,hot),hot.filter(ImageFilter.GaussianBlur(11))).filter(ImageFilter.UnsharpMask(2,160,0))
    else: bad=Image.blend(ImageEnhance.Contrast(im).enhance(0.62),Image.new('RGB',im.size,(96,100,104)),0.28).filter(ImageFilter.GaussianBlur(1.0))
    im.save(f'{out}/cu/{name}',quality=93);bad.save(f'{out}/moi/{name}',quality=93)
