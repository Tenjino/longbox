# Packs DINOv2 small for js/turbo.js: weights as 8-bit numbers (one scale per output), everything else as floats. usage: gpupack.py <out file>
import onnx,sys,numpy as np,onnxruntime as o
from onnx import numpy_helper as h,helper
m=onnx.load('/home/claude/models/dino.onnx');g=m.graph;I={i.name:h.to_array(i) for i in g.initializer};use={}
for n in g.node:
    if n.op_type=='MatMul' and n.input[1] in I: use[n.name.split('/MatMul')[0]]=I[n.input[1]]
g.output.append(helper.make_tensor_value_info('/embeddings/Add_output_0',1,None));s=o.InferenceSession(m.SerializeToString())
P=I['embeddings.patch_embeddings.projection.weight'].reshape(384,588);pb=I['embeddings.patch_embeddings.projection.bias']
e=s.run(['/embeddings/Add_output_0'],{'pixel_values':np.zeros((1,3,224,224),np.float32)})[0][0].copy();e[1:]-=pb
out=[];f=lambda *a:[out.append(np.asarray(x,np.float32).tobytes()) for x in a]
def lin(W,b): # W [out,in]
    sc=np.abs(W).max(1)/127;Q=np.clip(np.round(W/sc[:,None]),-127,127).astype(np.int8);out.append(Q.tobytes());f(sc*127,b);return Q*sc[:,None]
Pq=lin(P,pb);f(e);L=[]
for i in range(12):
    r=f'encoder.layer.{i}.';u=f'/encoder/layer.{i}/';w=[lin(use[u+p].T,I[r+q+'.bias']) for p,q in (('attention/attention/query','attention.attention.query'),('attention/attention/key','attention.attention.key'),('attention/attention/value','attention.attention.value'),('attention/output/dense','attention.output.dense'),('mlp/fc1','mlp.fc1'),('mlp/fc2','mlp.fc2'))]
    v=[I[r+x] for x in ('norm1.weight','norm1.bias','layer_scale1.lambda1','norm2.weight','norm2.bias','layer_scale2.lambda1')];f(*v);L.append((w,v,[I[r+x+'.bias'] for x in ('attention.attention.query','attention.attention.key','attention.attention.value','attention.output.dense','mlp.fc1','mlp.fc2')]))
fl=[I['layernorm.weight'],I['layernorm.bias']];f(*fl)
from scipy.special import erf
def net(x): # x [3,224,224] -> cls, mean : the same sums as on the phone
    p=x.reshape(3,16,14,16,14).transpose(1,3,0,2,4).reshape(256,588);t=e.copy();t[1:]+=p@Pq.T+pb;ln=lambda t,a,b:(t-t.mean(-1,keepdims=True))/np.sqrt(t.var(-1,keepdims=True)+1e-6)*a+b
    for w,v,b in L:
        n=ln(t,v[0],v[1]);q,k,va=[(n@w[j].T+b[j]).reshape(257,6,64).transpose(1,0,2) for j in range(3)];a=q@k.transpose(0,2,1)/8;a=np.exp(a-a.max(-1,keepdims=True));a/=a.sum(-1,keepdims=True);y=(a@va).transpose(1,0,2).reshape(257,384);t=t+(y@w[3].T+b[3])*v[2]
        n=ln(t,v[3],v[4]);z=n@w[4].T+b[4];z=z*.5*(1+erf(z/np.sqrt(2)));t=t+(z@w[5].T+b[5])*v[5]
    t=ln(t,*fl);return np.concatenate([t[0],t[1:].mean(0)])
yy,xx=np.mgrid[:224,:224];test=np.stack([np.sin(xx/9)+np.cos(yy/17),np.sin((xx+yy)/23),np.cos(xx*yy/3000)]).astype(np.float32);T=net(test).astype(np.float32);f(T)
open(sys.argv[1],'wb').write(b''.join(out));print('MB',sum(map(len,out))/1e6)
if len(sys.argv)>2:
    exec(open('/home/claude/crops.py').read().split("def emb")[0].split("M=np.array")[0]);import glob;from PIL import Image
    M=np.array([.485,.456,.406],np.float32)[:,None,None];D=np.array([.229,.224,.225],np.float32)[:,None,None];q8=o.InferenceSession('/home/claude/models/dino_q8.onnx')
    im=Image.open('/tmp/covers.jpg').convert('RGB');c=[]
    for k in range(8):
        x=((np.asarray(im.crop((k*130,0,k*130+130,198)).resize((224,224),3),np.float32).transpose(2,0,1)/255-M)/D);a=s.run(None,{'pixel_values':x[None]})[0][0];a=np.concatenate([a[0],a[1:].mean(0)]);b=net(x);d=q8.run(None,{'pixel_values':x[None]})[0][0];d=np.concatenate([d[0],d[1:].mean(0)]);cs=lambda a,b:float(a@b/np.linalg.norm(a)/np.linalg.norm(b));c.append((cs(a,b),cs(a,d)))
    print('same as the full model: mine',np.round([x[0] for x in c],4),'the one in the app now',np.round([x[1] for x in c],4))
