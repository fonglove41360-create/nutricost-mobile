/* Siri Shortcut handoff: no storage writes until user confirms in existing meal UI. */
(function(){
'use strict';
const PREFIX='voice=';
let lastToken=null;
function norm(s){return String(s||'').toLowerCase().replace(/[\s\u200b\-_.]/g,'');}
function parse(raw){
 const text=String(raw||'').trim();
 if(!text||text.length>600)throw Error('คำสั่งว่างหรือยาวเกินไป');
 const meals=['มื้อเช้า','มื้อกลางวัน','มื้อเที่ยง','มื้อเย็น','ของว่าง','หลังออกกำลังกาย'];
 const meal=meals.find(m=>text.startsWith(m));
 if(!meal)throw Error('กรุณาเริ่มด้วยชื่อมื้อ เช่น มื้อเช้า');
 const body=text.slice(meal.length).trim();
 const matches=[...body.matchAll(/(\d+(?:\.\d+)?)\s*(กิโลกรัม|มิลลิลิตร|กรัม|กก\.?|ฟอง|ชิ้น|ml|kg|g)/gi)];
 if(!matches.length)throw Error('ไม่พบปริมาณอาหาร');
 let cursor=0,items=[];
 for(const m of matches){
  const start=m.index;
  let name=body.slice(cursor,start).trim().replace(/^(?:(?:และ|กับ)\s*)+/,'').replace(/[\s,，+]+$/g,'').trim();
  if(!name)throw Error('ไม่พบชื่อวัตถุดิบก่อนปริมาณ');
  const quantity=Number(m[1]), spokenUnit=m[2].toLowerCase();
  if(!Number.isFinite(quantity)||quantity<=0)throw Error('ปริมาณไม่ถูกต้อง');
  const candidates=db.foods.filter(f=>norm(f.name)===norm(name));
  if(candidates.length!==1)throw Error(candidates.length?'ชื่อวัตถุดิบซ้ำ: '+name:'ไม่พบชื่อวัตถุดิบตรงกัน: '+name);
  const f=candidates[0],u=norm(unit(f));
  let qty=quantity;
  if(['กิโลกรัม','กก.','กก','kg'].includes(spokenUnit)){if(u!=='g'&&u!=='กรัม')throw Error('หน่วยไม่ตรงกับ '+f.name);qty*=1000;}
  else if(['กรัม','g'].includes(spokenUnit)){if(u!=='g'&&u!=='กรัม')throw Error('หน่วยไม่ตรงกับ '+f.name);}
  else if(['มิลลิลิตร','ml'].includes(spokenUnit)){if(u!=='ml'&&u!=='มิลลิลิตร')throw Error('หน่วยไม่ตรงกับ '+f.name);}
  else if(u!==norm(spokenUnit))throw Error('หน่วยไม่ตรงกับ '+f.name);
  items.push({foodId:f.id,qty});
  cursor=start+m[0].length;
 }
 if(body.slice(cursor).replace(/(?:และ|กับ)|[\s,，+]/g,''))throw Error('มีข้อความที่ไม่เข้าใจท้ายคำสั่ง');
 const sum={};for(const x of items)sum[x.foodId]=(sum[x.foodId]||0)+x.qty;
 for(const [id,qty] of Object.entries(sum))if(qty>stock(id)+1e-7)throw Error('สต็อกไม่เพียงพอ: '+food(id).name);
 return {meal:mealLabel(meal),items};
}
function clearHash(){history.replaceState(null,'',location.pathname+location.search);}
function handoff(){
 const hash=location.hash.slice(1);if(!hash.startsWith(PREFIX))return;
 clearHash();
 const token=hash.slice(PREFIX.length);
 if(token===lastToken)return;lastToken=token;
 try{
  const raw=decodeURIComponent(token);
  const parsed=parse(raw);
  if(draft.length&&!confirm('มีรายการที่ยังไม่บันทึกอยู่ ต้องการแทนที่ด้วยรายการจาก Siri หรือไม่?'))return;
  mealName=parsed.meal;mealDate=localDate();draft=parsed.items;
  show('meals');
  const summary=parsed.items.map(x=>food(x.foodId).name+' '+x.qty+' '+unit(food(x.foodId))).join(', ');
  const banner=document.createElement('div');
  banner.className='notice';
  banner.textContent='รับรายการจาก Siri: '+summary+' — ตรวจสอบแล้วกดปุ่มบันทึกมื้ออาหารด้านล่าง';
  document.getElementById('meals').prepend(banner);
 }catch(e){alert('ไม่สามารถรับรายการจาก Siri: '+e.message);}
}
window.addEventListener('hashchange',handoff);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',handoff);else handoff();
})();