import json,time,urllib.request,concurrent.futures as cf,os,io,random
from PIL import Image
os.makedirs('out',exist_ok=True)
def get(u,t=60): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Longbox personal comic app (github.com/Tenjino/longbox)'}),timeout=t).read()
M={'dfine_n.onnx':'https://huggingface.co/onnx-community/dfine_n_coco-ONNX/resolve/main/onnx/model.onnx','dfine_s.onnx':'https://huggingface.co/onnx-community/dfine_s_coco-ONNX/resolve/main/onnx/model.onnx','dino_q8.onnx':'https://huggingface.co/Xenova/dinov2-small/resolve/main/onnx/model_quantized.onnx','dino.onnx':'https://huggingface.co/Xenova/dinov2-small/resolve/main/onnx/model.onnx','mnv4s.safetensors':'https://huggingface.co/timm/mobilenetv4_conv_small.e2400_r224_in1k/resolve/main/model.safetensors'}
for n,u in M.items():
    try: b=get(u,300);open('out/'+n,'wb').write(b);print(n,round(len(b)/1e6,1),'MB')
    except Exception as e: print(n,'FAILED',e)
urls=json.load(open('sample.json'));res={}
for size in ('scale_small','scale_avatar'):
    t=time.time();ok=0;tot=0;dims=[];err=[]
    def one(u):
        try: b=get(u.replace('scale_medium',size),30);return len(b),Image.open(io.BytesIO(b)).size
        except Exception as e: return None,str(e)[:80]
    with cf.ThreadPoolExecutor(8) as x:
        for n,d in x.map(one,urls):
            if n: ok+=1;tot+=n;dims.append(d)
            else: err.append(d)
    print(size,ok,'of',len(urls),'in',round(time.time()-t,1),'s, avg',round(tot/max(ok,1)/1e3,1),'KB',dims[:4],err[:4])
