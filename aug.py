# Fake phone photos of covers, to learn which part of a fingerprint survives a real camera. Only numbers are kept. usage: aug.py <part> <parts> <main folder>
import json,glob,io,sys,time,random,urllib.request,concurrent.futures as cf,numpy as np,onnxruntime as o,os,cv2
from PIL import Image
k,n,main=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];random.seed(7)
rows=[]
for f in sorted(glob.glob(main+'/data/series/*.json')):
    d=json.load(open(f))
    for x in d['issues']:
        if x[4]: rows.append((x[0],d['base']+x[4]))
random.shuffle(rows);rows=rows[15000:63000][k::n];rng=np.random.default_rng(k);random.seed(k)
so=o.SessionOptions();so.intra_op_num_threads=4;s=o.InferenceSession('models/dino.onnx',so)
M=np.array([.485,.456,.406],np.float32);D=np.array([.229,.224,.225],np.float32)
def get(r):
    for a in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request(r[1].replace('scale_medium','scale_small'),headers={'User-Agent':'Longbox personal comic app (github.com/Tenjino/longbox)'}),timeout=30).read();im=np.asarray(Image.open(io.BytesIO(b)).convert('RGB'));return im if im.shape[1]>150 else None
        except Exception: time.sleep(2*(a+1))
def back(h,w,near):
    t=random.random()
    if t<.45 and near:
        g=np.zeros((h,w,3),np.uint8);y=0
        c=[cv2.resize(random.choice(near),(random.randint(w//4,w//2),random.randint(h//3,h//2))) for _ in range(9)]
        for q in c: yy=random.randint(0,h-q.shape[0]);xx=random.randint(0,w-q.shape[1]);g[yy:yy+q.shape[0],xx:xx+q.shape[1]]=q
        return g
    a=rng.integers(0,255,3);b=rng.integers(0,255,3);sc=random.randint(4,60)
    if t<.6: yy,xx=np.mgrid[:h,:w];m=((yy//sc+xx//sc)%2)[...,None];return (a*m+b*(1-m)).astype(np.uint8)
    z=cv2.resize(rng.random((h//sc+2,w//sc+2,1)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)[...,None];return np.clip(a*z+b*(1-z),0,255).astype(np.uint8)
def phone(im,near):
    H,W=im.shape[:2]
    if random.random()<.12: # graded case
        t=int(H*.16);p=int(W*.07);c=np.full((H+t+p,W+2*p,3),225,np.uint8);c[:t-6]=random.choice([(60,110,190),(235,200,60),(240,240,240)]);c[t:t+H,p:p+W]=im;im=c;H,W=im.shape[:2]
    cw,ch=int(W*2),int(H*1.8);bg=back(ch,cw,near);x0,y0=cw//2-W//2,ch//2-H//2;t=random.choice([.03,.07,.13]);A=np.float32([[0,0],[W,0],[W,H],[0,H]]);a=random.gauss(0,random.choice([2,6,11]));R=cv2.getRotationMatrix2D((cw/2,ch/2),a,1)
    B=A+[x0,y0]+rng.uniform(-t,t,(4,2))*[W,H];B=(np.c_[B,np.ones(4)]@R.T).astype(np.float32);P=cv2.getPerspectiveTransform(A,B)
    w=cv2.warpPerspective(im,P,(cw,ch),flags=cv2.INTER_AREA);m=cv2.warpPerspective(np.full((H,W),255,np.uint8),P,(cw,ch))[...,None]/255.;f=(w*m+bg*(1-m)).astype(np.float32)
    if random.random()<.45: # a neighbour or a hand over the edge
        e=random.choice(near) if near else im;eh,ew=int(H*random.uniform(.3,1)),int(W*random.uniform(.1,.35));e=cv2.resize(e,(ew,eh));xx=int(B[:,0].min()) if random.random()<.5 else int(B[:,0].max()-ew);yy=int(B[:,1].min()+random.random()*(H-eh));xx=max(0,min(cw-ew,xx+random.randint(-ew//2,ew//2)));yy=max(0,min(ch-eh,yy));f[yy:yy+eh,xx:xx+ew]=e
    if random.random()<.5: # glare from the plastic bag
        yy,xx=np.mgrid[:ch,:cw];g=np.zeros((ch,cw),np.float32)
        for _ in range(random.randint(1,3)): px,py=B[0]+(B[2]-B[0])*rng.random(2);sx,sy=random.uniform(.03,.3)*W,random.uniform(.03,.3)*H;g+=np.exp(-((xx-px)/sx)**2-((yy-py)/sy)**2)
        f+=g[...,None]*random.uniform(60,220)
    f=f*rng.uniform(.85,1.15,3)*random.uniform(.45,1.35)+random.uniform(-25,25);c=random.uniform(.65,1.15);f=(f-128)*c+128
    j=lambda z:rng.uniform(-.05,.08)*z;l,r_=B[:,0].min(),B[:,0].max();u,d_=B[:,1].min(),B[:,1].max();l,r_,u,d_=max(0,l-j(W)),min(cw,r_+j(W)),max(0,u-j(H)),min(ch,d_+j(H));f=np.clip(f[int(u):int(d_),int(l):int(r_)],0,255).astype(np.uint8)
    hh=random.choice([90,120,160,220,320,480]);f=cv2.resize(f,(max(30,int(hh*f.shape[1]/f.shape[0])),hh),interpolation=cv2.INTER_AREA)
    if random.random()<.4: q=random.choice([3,5]);f=cv2.GaussianBlur(f,(q,q),0) if random.random()<.6 else cv2.blur(f,(q,1))
    f=np.clip(f+rng.normal(0,random.uniform(0,9),f.shape),0,255).astype(np.uint8);return cv2.imdecode(cv2.imencode('.jpg',f,[1,random.randint(35,90)])[1],1)
def fit(i): return ((cv2.resize(i,(224,224),interpolation=cv2.INTER_CUBIC)/255-M)/D).astype(np.float32).transpose(2,0,1)
C,P1,ids=[],[],[];near=[];t0=time.time();V=4
def run(b): h=s.run(None,{'pixel_values':np.stack(b)})[0];return h[:,0].astype(np.float16),h[:,1:].mean(1).astype(np.float16)
with cf.ThreadPoolExecutor(5) as x:
    for i in range(0,len(rows),16):
        if time.time()-t0>5.3*3600: break
        part=rows[i:i+16]
        for r,im in zip(part,x.map(get,part)):
            if im is None: continue
            small=cv2.resize(im,(max(40,int(160*im.shape[1]/im.shape[0])),160),interpolation=cv2.INTER_AREA)
            try: a,b=run([fit(small)]+[fit(phone(im,near)) for _ in range(V)])
            except Exception as e: print('skip',e);continue
            C.append(a);P1.append(b);ids.append(r[0]);near.append(small);near=near[-60:]
        if i%800==0: print(i,round(time.time()-t0),flush=True)
os.makedirs('out',exist_ok=True);np.savez(f'out/aug{k}.npz',cls=np.stack(C),avg=np.stack(P1),ids=np.array(ids));print('done',len(ids))
