"""Per segment of films taken by mo.mjs or thap.mjs: share of bright pixels around him, and how much of the picture flashes more than three times in a
second. python scripts/verify/vfx/sang.py DIR NAME… ; each NAME.mp4 has its NAME.log with the segments. Writes NAME.heat.png: where it flashes."""
import subprocess,sys,re,numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
LUT=np.array([(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in np.arange(256)/255],np.float32);K=np.array([.2126,.7152,.0722],np.float32)
def flashes(lin):
    # WCAG: a rise of 0.1 and the fall after it, the darker end below 0.8. How many at each place in the worst second, and the largest share of it all at once.
    n=len(lin);low=lin[0].copy();top=lin[0].copy();up=np.zeros(low.shape,bool);done=np.zeros((n,)+low.shape,np.int16)
    for k in range(1,n):
        x=lin[k];low=np.where(up,low,np.minimum(low,x));top=np.where(up,np.maximum(top,x),top)
        rise=~up&(x-low>=.1)&(low<.8);fall=up&(top-x>=.1)&(x<.8);done[k]=fall;top=np.where(rise,x,top);low=np.where(fall,x,low);up=(up|rise)&~fall
    c=np.cumsum(np.concatenate([np.zeros((1,)+low.shape,np.int16),done]),0);some=done.mean((1,2))
    return max((c[min(n,k+60)]-c[k] for k in range(0,n,3)),key=lambda m:(m>3).mean()),max(some[k:k+4].sum() for k in range(n))
def one(path):
    w,h=160,180;p=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-i',path+'.mp4','-vf',f'scale={w}:{h}:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
    A,L=[],[]
    while len(d:=p.stdout.read(w*h*3))==w*h*3:
        u=np.frombuffer(d,np.uint8).reshape(h,w,3)[:157];A.append(100*(u.astype(np.float32)@K>205).mean());L.append(LUT[u]@K)
    head=open(path+'.log',encoding='utf8').read().split('\n')[0];segs=[(a,float(b)) for a,b in re.findall(r'(\w+)@([\d.]+)',head)];out=[];heat=[]
    for i,(name,t) in enumerate(segs):
        r=slice(int(t*60),int(segs[i+1][1]*60) if i+1<len(segs) else len(A));lin=np.array(L[r])
        worst,_=flashes(lin);b=lin[:,:155,:160].reshape(len(lin),31,5,32,5).mean((2,4));big,now=flashes(b)
        out.append((name,max(A[r]),float(np.median(A[r])),int(worst.max()),100*(worst>3).mean(),int(big.max()),100*(big>3).mean(),100*now));heat.append(np.clip(worst*36,0,255).astype(np.uint8))
    Image.fromarray(np.concatenate(heat,1)).resize((320*len(heat),314),Image.NEAREST).save(path+'.heat.png')
    return out
if __name__=='__main__':
    names=sys.argv[2:]
    with ProcessPoolExecutor(3) as ex: got=dict(zip(names,ex.map(one,[sys.argv[1]+'/'+n for n in names])))
    for n in names:
        for s in got[n]: print(f'{n:18} {s[0]:8} bright max {s[1]:5.2f} mid {s[2]:5.2f} | most {s[3]} a second, more than 3 on {s[4]:4.1f}% | in patches: most {s[5]}, more than 3 on {s[6]:4.1f}%, at once {s[7]:4.1f}%')
