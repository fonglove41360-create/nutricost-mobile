const fs=require('node:fs/promises'),assert=require('node:assert/strict');
const base=new URL('https://fonglove41360-create.github.io/nutricost-mobile/');
const assets=['features-20261102.js','features-20261102.css'];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function published(path){
 const response=await fetch(new URL(path,base),{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(path+': HTTP '+response.status);
 return Buffer.from(await response.arrayBuffer());
}
(async()=>{
 const expectedIndex=await fs.readFile('index.html');
 const refs=[...expectedIndex.toString('utf8').matchAll(/\b(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
 const checks=await Promise.all(assets.map(async asset=>{
  const ref=refs.find(s=>s===asset||s.startsWith(asset+'?'));
  assert(ref,'No published reference in index.html for '+asset);
  return {asset,ref,bytes:await fs.readFile(asset)};
 }));
 const deadline=Date.now()+240000;
 let reason='';
 do {
  try {
   const index=await published('?verify='+Date.now());
   assert(index.equals(expectedIndex),'index.html differs from the current release');
   await Promise.all(checks.map(async({asset,ref,bytes})=>{
    assert((await published(ref)).equals(bytes),asset+' differs at '+ref);
   }));
   console.log('Pages serves the current index and exact assets: '+assets.join(', '));
   return;
  } catch(e){reason=e.message;}
  await sleep(5000);
 } while(Date.now()<deadline);
 throw Error('GitHub Pages did not serve the current release: '+reason);
})().catch(e=>{console.error(e);process.exitCode=1});
