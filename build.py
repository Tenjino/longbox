# Makes a fingerprint of every cover in the library. Only numbers are kept, never the pictures. usage: build.py <part> <parts> <main folder>
import json,glob,io,sys,time,urllib.request,concurrent.futures as cf,numpy as np,onnxruntime as o
from PIL import Image
k,n,main=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
rows=[]
for f in sorted(glob.glob(main+'/data/series/*.json')):
    d=json.load(open(f));slug=f.split('/')[-1][:-5]
    for x in d['issues']:
        if x[4]: rows.append((x[0],slug,x[1],(x[3] or '')[:4],d['base']+x[4]))
rows=rows[k::n];print(len(rows),'covers in this part',flush=True)
so=o.SessionOptions();so.intra_op_num_threads=4;s=o.InferenceSession('models/dino.onnx',so)
M=np.array([.485,.456,.406],np.float32)[:,None,None];D=np.array([.229,.224,.225],np.float32)[:,None,None]
def get(r):
    u=r[4].replace('scale_medium','scale_avatar')
    for a in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Longbox personal comic app (github.com/Tenjino/longbox)'}),timeout=30).read()
            im=Image.open(io.BytesIO(b)).convert('RGB')
            if im.width<40: return None
            return (np.asarray(im.resize((224,224),Image.BICUBIC),np.float32).transpose(2,0,1)/255-M)/D
        except Exception as e:
            if '404' in str(e): return None
            time.sleep(2*(a+1))
    return None
ids,A,B=[],[],[];t=time.time()
with cf.ThreadPoolExecutor(5) as x:
    for i in range(0,len(rows),32):
        if time.time()-t>5.4*3600: print('time is up at',i);break
        part=rows[i:i+32];im=list(x.map(get,part));ok=[j for j,v in enumerate(im) if v is not None]
        if not ok: continue
        h=s.run(None,{'pixel_values':np.stack([im[j] for j in ok])})[0]
        for v,l in((h[:,0],A),(h[:,1:].mean(1),B)): v=v/np.linalg.norm(v,axis=1,keepdims=True);l.append(v.astype(np.float16))
        ids+=[part[j][:4] for j in ok]
        if i%3200==0: print(i,len(ids),round(time.time()-t),'s',flush=True)
import os;os.makedirs('out',exist_ok=True)
np.savez(f'out/part{k}.npz',cls=np.concatenate(A),avg=np.concatenate(B));json.dump(ids,open(f'out/part{k}.json','w'));print('done',len(ids),round(time.time()-t))
