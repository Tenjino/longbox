import fs from 'fs';
const K=process.env.COMICVINE_KEY,ids=JSON.parse(fs.readFileSync('ids.json'));
const cv=async(l,f,lim,sort)=>{const t=Date.now();try{const r=await fetch(`https://comicvine.gamespot.com/api/issues/?${new URLSearchParams({api_key:K,format:'json',filter:'volume:'+l.join('|'),limit:lim,...(sort?{sort}:{}),field_list:f})}`,{headers:{'User-Agent':'Longbox personal collection app'},signal:AbortSignal.timeout(100000)});const x=await r.text();let j={};try{j=JSON.parse(x)}catch{}console.log(l.length,'series limit',lim,sort||'nosort',f.includes('assoc')?'+images':'',r.status,j.error||x.slice(0,80),Date.now()-t,'ms',x.length,'bytes total',j.number_of_total_results)}catch(e){console.log(l.length,'series limit',lim,sort||'nosort',f.includes('assoc')?'+images':'','FAILED',e.message,Date.now()-t)}await new Promise(r=>setTimeout(r,4000))};
const A='id,issue_number,name,cover_date,image,associated_images,volume',B='id,issue_number,name,cover_date,image,volume';
for(const n of [1,5,10,20,40,60]){await cv(ids.big.slice(0,n),A,100,'id:asc')}
await cv(ids.big.slice(0,20),B,100,'id:asc');await cv(ids.big.slice(0,20),A,100);await cv(ids.big.slice(0,20),A,50,'id:asc');
for(const n of [20,60])await cv(ids.small.slice(0,n),A,100,'id:asc');
