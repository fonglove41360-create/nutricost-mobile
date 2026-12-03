/* Siri Shortcut handoff: no storage writes until user confirms in existing meal UI. */
(function(){
'use strict';
const PREFIX='voice=';
let lastToken=null;
function norm(s){return String(s||'').toLowerCase().replace(/[\s\u200b\-_.]/g,'');}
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
 const aliases=[
  {label:'หลังออกกำลังกาย',re:/^(?:หลังออกกำลังกาย|หลังออกกำลัง|หลังเล่นเวท|หลังเวท)/},
  {label:'มื้อเช้า',re:/^(?:มื้อเช้า|เมื่อเช้า|ตอนเช้า|ช่วงเช้า|เช้านี้|อาหารเช้า|มื้อเช้าๆ)/},
  {label:'มื้อเที่ยง',re:/^(?:มื้อกลางวัน|มื้อเที่ยง|ตอนกลางวัน|ตอนเที่ยง|ช่วงเที่ยง|เมื่อเที่ยง|เที่ยงนี้|อาหารกลางวัน|อาหารเที่ยง)/},
  {label:'มื้อเย็น',re:/^(?:มื้อเย็น|ตอนเย็น|ช่วงเย็น|เมื่อเย็น|เย็นนี้|อาหารเย็น|มื้อค่ำ|ตอนค่ำ|อาหารค่ำ)/},
  {label:'ของว่าง',re:/^(?:ของว่าง|มื้อว่าง|อาหารว่าง)/}
 ];
 const match=aliases.map(a=>({label:a.label,m:text.match(a.re)})).find(x=>x.m);
 const hour=new Date().getHours();
 const selectedMeal=match?match.label:(hour>=4&&hour<11?'มื้อเช้า':hour>=11&&hour<16?'มื้อเที่ยง':'มื้อเย็น');
 const body=normalizeQuantity(text.slice(match?match.m[0].length:0).trim());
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