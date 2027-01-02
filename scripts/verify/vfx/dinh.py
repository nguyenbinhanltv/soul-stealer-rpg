"""The frames at which a film of mo.mjs or thap.mjs grows bright at once, so the blows in it: they have to be among the moments of nhip.mjs.
python scripts/verify/vfx/dinh.py FILM.mp4 [--thap] ; counted from the key of the first play, as on the sheets. With more plays in a film
the rest count on from there."""
import subprocess,sys,numpy as np
films=[a for a in sys.argv[1:] if a!='--thap'];lead=5 if '--thap' in sys.argv else 6
for f in films:
    w,h=map(int,subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',f],capture_output=True,text=True,check=True).stdout.strip().split(','))
    W,H=480,round(h*480/w/2)*2
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'scale={W}:{H},format=gray','-f','rawvideo','-'],capture_output=True,check=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(float);lit=np.clip(a-np.median(a,0)-30,0,None).sum((1,2))/1000
    jumps=[(i-lead,round(lit[i]-lit[i-1])) for i in range(3,len(lit)) if lit[i]-lit[i-1]>max(150,lit.max()*.08)]
    print(f.replace('\\','/').split('/')[-1],' '.join(f'+{i} ({v})' for i,v in jumps) or 'nothing flashes')
