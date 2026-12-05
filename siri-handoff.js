/* Siri Shortcut handoff: validated voice input commits via existing meal writer. */
(function(){
'use strict';
const PREFIX='voice=';
let lastToken=null;
function norm(s){return String(s||'').toLowerCase().replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u200B\s\-_.]/gu,'');}
function normalizeQuantity(s){
 const digits={'ศูนย์':0,'หนึ่ง':1,'เอ็ด':1,'สอง':2,'ยี่':2,'สาม':3,'สี่':4,'ห้า':5,'หก':6,'เจ็ด':7,'แปด':8,'เก้า':9};
 const scales={'สิบ':10,'ร้อย':100,'พัน':1000,'หมื่น':10000,'แสน':100000};
 return s.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-3664)).replace(/((?:ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน)+)(?=\s*(?:กิโลกรัม|มิลลิลิตร|กรัม|กก\.?|ฟอง|ชิ้น|ml|kg|g))/gi,word=>{
 let total=0,n=null;
 for(const t of word.match(/ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน/g)){
 if(t in scales){total+=(n===null?1:n)*scales[t];n=null;}else n=digits[t];
 }
 return String(total+(n??0));
 });
}
function parse(raw){
 const text=String(raw||'').trim();
 if(!text||text.length>600)throw Error('คำสั่งว่างหรือยาวเกินไป');
 const cues=[
  {label:'มื้อเช้า',re:/(?:มื้อ|อาหาร|ตอน|ช่วง|เมื่อ|วันนี้ตอน|วันนี้ช่วง)?\s*เช้า|เช้านี้/g},
  {label:'มื้อเที่ยง',re:/(?:มื้อ|อาหาร|ตอน|ช่วง|เมื่อ)?\s*(?:เที่ยง|กลางวัน)|เที่ยงนี้/g},
  {label:'มื้อเย็น',re:/(?:มื้อ|อาหาร|ตอน|ช่วง|เมื่อ)?\s*(?:เย็น|ค่ำ)|เย็นนี้/g},
  {label:'ของว่าง',re:/(?:ของว่าง|มื้อว่าง|อาหารว่าง)/g},
  {label:'หลังออกกำลังกาย',re:/(?:หลัง(?:จาก)?(?:ออกกำลัง(?:กาย)?|เล่นเวท|เวท))/g}
 ];
 const found=[];
 for(const cue of cues)for(const m of text.matchAll(cue.re))found.push({label:cue.label,index:m.index,length:m[0].length});
 const unique=[...new Set(found.map(x=>x.label))];
 if(unique.length>1)throw Error('พบชื่อมื้อหลายช่วงเวลา กรุณาระบุมื้อเดียว');
 const hour=new Date().getHours();
 const selectedMeal=unique[0]||(hour>=4&&hour<11?'มื้อเช้า':hour>=11&&hour<16?'มื้อเที่ยง':'มื้อเย็น');
 let body=text;
 for(const m of found.sort((x,y)=>y.index-x.index))body=body.slice(0,m.index)+ ' '+body.slice(m.index+m.length);
 body=body.replace(/(?:วันนี้|เมื่อวาน|กินไป|กินแล้ว|กิน|ทานไป|ทานแล้ว|ทาน|รับประทาน|บันทึก|อาหาร|ให้หน่อย|ด้วยนะ|ไปแล้ว|ไป|หน่อย|นะครับ|ครับ|ค่ะ|คะ)/g,' ');
 body=normalizeQuantity(body.trim());
 const matches=[...body.matchAll(/(\d+(?:\.\d+)?)\s*(กิโลกรัม|มิลลิลิตร|กรัม|กก\.?|ฟอง|ชิ้น|ml|kg|g)/gi)];
 if(!matches.length)throw Error('ไม่พบปริมาณอาหาร');
 let cursor=0,items=[];
 for(const m of matches){
  const start=m.index;
  let name=body.slice(cursor,start).trim().replace(/^(?:(?:และ|กับ)\s*)+/,'').replace(/[\s,，+]+$/g,'').trim();
  if(!name)throw Error('ไม่พบชื่อวัตถุดิบก่อนปริมาณ');
  const quantity=Number(m[1]), spokenUnit=m[2].toLowerCase();
  if(!Number.isFinite(quantity)||quantity<=0)throw Error('ปริมาณไม่ถูกต้อง');
  // Prefer exact names; accept a short spoken prefix only when it identifies one food.
  // Never guess when two catalog items share the same short name.
  const spoken=norm(name);
  const exact=db.foods.filter(f=>norm(f.name)===spoken);
  const candidates=exact.length?exact:db.foods.filter(f=>spoken.length>=3&&norm(f.name).startsWith(spoken));
  if(candidates.length!==1)throw Error(candidates.length?'ชื่อเรียกไม่ชัดเจน มีวัตถุดิบหลายรายการ: '+name:'ไม่พบชื่อวัตถุดิบตรงกัน: '+name);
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
 return {meal:mealLabel(selectedMeal),items};
}
function clearHash(){history.replaceState(null,'',location.pathname+location.search);}
function handoff(){
 const hash=location.hash.slice(1);if(!hash.startsWith(PREFIX))return;
 clearHash();
 const token=hash.slice(PREFIX.length);
 if(token===lastToken)return;lastToken=token;
 try{
  const raw=decodeURIComponent(token);
  if(window.ncVoiceManage&&window.ncVoiceManage(raw))return;
  const parsed=parse(raw);
  if(draft.length&&!confirm('มีรายการที่ยังไม่บันทึกอยู่ ต้องการแทนที่ด้วยรายการจาก Siri หรือไม่?'))return;
  // Only a validated, complete command may reach the existing transactional meal writer.
  // Prevent accidental repeated Siri handoffs during a short retry window.
  const signature=JSON.stringify({date:localDate(),meal:parsed.meal,items:parsed.items});
  const key='nutricost.siri.lastCommitted';
  let previous=null;
  try{previous=JSON.parse(sessionStorage.getItem(key)||'null')}catch(_){}
  if(previous&&previous.signature===signature&&Date.now()-previous.at<30000){
   alert('คำสั่งนี้เพิ่งบันทึกไปแล้ว กรุณารอสักครู่ก่อนบันทึกซ้ำ');
   return;
  }
  mealName=parsed.meal;mealDate=localDate();draft=parsed.items;
  show('meals');
  const before=JSON.stringify(db);
  // commitMeal uses the same FIFO lot allocation, nutrition, and localStorage
  // persistence path as the normal save button.
  commitMeal();
  if(JSON.stringify(db)===before||draft.length){
   alert('ยังบันทึกไม่สำเร็จ กรุณาตรวจสอบข้อความแจ้งเตือนและรายการอาหาร');
   return;
  }
  try{sessionStorage.setItem(key,JSON.stringify({signature,at:Date.now()}))}catch(_){}
  show('dashboard');
 }catch(e){alert('ไม่สามารถรับรายการจาก Siri: '+e.message);}
}
window.addEventListener('hashchange',handoff);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',handoff);else handoff();
})();