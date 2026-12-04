import {readFile} from 'node:fs/promises';
/**
 * Read-only backup validation. Never writes to the original file or to the app.
 * Usage: node scripts/check-backup.mjs /path/to/nutricost-backup.json
 */
export function validateBackup(data) {
  const errors=[];
  if (!data || typeof data!=='object' || Array.isArray(data)) return {ok:false,errors:['Backup must be a JSON object']};
  for(const key of ['foods','lots','meals']) if(!Array.isArray(data[key])) errors.push(key+' must be an array');
  if(!data.goals || typeof data.goals!=='object' || Array.isArray(data.goals)) errors.push('goals must be an object');
  if(errors.length) return {ok:false,errors};
  const ids=new Set();
  for(const [i,f] of data.foods.entries()){
    if(!f || typeof f.id!=='string' || !f.id || typeof f.name!=='string' || !f.name.trim() || !Number.isFinite(f.base) || f.base<=0) errors.push('Invalid food at index '+i);
    else if(ids.has(f.id)) errors.push('Duplicate food id at index '+i);
    else ids.add(f.id);
  }
  const lotIds=new Set();
  for(const [i,l] of data.lots.entries()){
    if(!l || !l.id || !ids.has(l.foodId) || !Number.isFinite(l.qty) || l.qty<=0 || !Number.isFinite(l.price) || l.price<0 || !Number.isFinite(l.used) || l.used<0 || l.used>l.qty) errors.push('Invalid lot at index '+i);
    else if(lotIds.has(l.id)) errors.push('Duplicate lot id at index '+i);
    else lotIds.add(l.id);
  }
  for(const [i,m] of data.meals.entries()) if(!m || typeof m!=='object' || Array.isArray(m)) errors.push('Invalid meal at index '+i);
  for(const key of ['k','p','c','f']) if(!Number.isFinite(data.goals[key]) || data.goals[key]<0) errors.push('Invalid goal '+key);
  return {ok:errors.length===0,errors,counts:{foods:data.foods.length,lots:data.lots.length,meals:data.meals.length}};
}
if(process.argv[1] && import.meta.url===new URL('file://'+process.argv[1]).href){
  const path=process.argv[2];
  if(!path){console.error('Usage: node scripts/check-backup.mjs /path/to/backup.json');process.exitCode=2}
  else {try{
    const data=JSON.parse(await readFile(path,'utf8'));
    const result=validateBackup(data);
    console.log(JSON.stringify(result,null,2));
    if(!result.ok) process.exitCode=1;
  }catch(e){console.error('Could not read or parse backup: '+e.message);process.exitCode=1}}
}
