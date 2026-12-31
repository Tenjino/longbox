import json,os,urllib.request,concurrent.futures as cf,io,re
from PIL import Image
os.makedirs('out',exist_ok=True);P=json.load(open('pick.json'))
def g(u,h={'User-Agent':'Longbox personal comic app (github.com/Tenjino/longbox)'}): return urllib.request.urlopen(urllib.request.Request(u,headers=h),timeout=60).read()
def one(a):
    n,r=a
    try: im=Image.open(io.BytesIO(g('https://comicvine.gamespot.com/a/uploads/scale_medium/'+urllib.request.quote(urllib.request.unquote(r[4]))))).convert('RGB');q=im.width/im.height;im.thumbnail((520,800));im.save(f'out/{n}.jpg',quality=88);return [n,q,r]
    except Exception as e: print(n,e);return None
with cf.ThreadPoolExecutor(6) as x: json.dump([r for r in x.map(one,enumerate(P)) if r],open('out/truth.json','w'))
for i in (7809122,7809123,7524996,8811520,7768661,20085947,6654169):
    try: b=g(f'https://images.pexels.com/photos/{i}/pexels-photo-{i}.jpeg?auto=compress&w=1600',{'User-Agent':'Mozilla/5.0'});open(f'out/real-{i}.jpg','wb').write(b);print(i,len(b))
    except Exception as e: print(i,e)
