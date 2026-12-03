/* USDA FoodData Central lookup. Candidate selection and explicit confirmation required. */
(function(){
'use strict';
const API='https://api.nal.usda.gov/fdc/v1';
const keys={1008:'k',1003:'p',1005:'c',1004:'f',2000:'sugar',1093:'sodium',1079:'fiber'};
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','&quot;':"&quot;","'":'&#39;'}[c]));
let candidates=[],selected=null,requestId=0;
function nutrient(food,id){
 const rows=food.foodNutrients||[];
 const row=rows.find(n=>Number(n.nutrientId??n.nutrient?.id)===id);
 const value=Number(row?.value??row?.amount);
 return Number.isFinite(value)&&row!=null?value:null;
}
function mapNutrients(food){
 const out={};for(const [id,key] of Object.entries(keys))out[key]=nutrient(food,Number(id));
 // 1008 = Energy kcal, not energy in kJ (1062).
 return out;
}
function panel(){
 let root=document.getElementById('nc-usda-panel');
 if(root)return root;
 root=document.createElement('section');root.id='nc-usda-panel';
 root.style.cssText='position:fixed;inset:0;background:#000b;z-index:999999;overflow:auto;padding:20px 12px';
 root.innerHTML='<div style="max-width:550px;margin:20px auto;background:#18283a;color:#fff;padding:20px;border-radius:20px;font:inherit"><div style="display:flex;justify-content:space-between;gap:10px"><strong>ค้นหาสารอาหารออนไลน์ · USDA</strong><button id="nc-usda-close" type="button">ปิด</button></div><p style="font-size:13px">เลือกข้อมูลอาหารที่ตรงกับส่วนเนื้อและสภาพดิบ/สุกจริง ข้อมูลอ้างอิงต่อ 100 กรัม</p><label>ชื่ออาหารภาษาอังกฤษ</label><input id="nc-usda-query" placeholder="เช่น beef ribeye raw"><button id="nc-usda-search" type="button">ค้นหา USDA</button><div id="nc-usda-results" aria-live="polite"></div></div>';
 document.body.append(root);
 root.querySelector('#nc-usda-close').onclick=()=>root.remove();
 root.querySelector('#nc-usda-search').onclick=()=>lookup(root.querySelector('#nc-usda-query').value);
 return root;
}
function setMessage(msg){const root=panel();root.querySelector('#nc-usda-results').textContent=msg;}
async function lookup(query){
 query=String(query||'').trim();
 if(!query||query.length>100)return setMessage('กรุณาระบุชื่ออาหารเพื่อค้นหา');
 const id=++requestId;selected=null;candidates=[];
 setMessage('กำลังค้นหาจาก USDA...');
 try{
  const url=API+'/foods/search?api_key=DEMO_KEY&query='+encodeURIComponent(query)+'&pageSize=12&dataType=Foundation,SR%20Legacy';
  const response=await fetch(url);
  if(!response.ok)throw Error(response.status===429?'เกินโควตาค้นหาฟรี กรุณาลองใหม่ภายหลัง':'USDA ตอบกลับ HTTP '+response.status);
  const data=await response.json();if(id!==requestId)return;
  candidates=(data.foods||[]).filter(x=>x.fdcId&&x.description);
  const root=panel(),out=root.querySelector('#nc-usda-results');out.replaceChildren();
  if(!candidates.length){out.textContent='ไม่พบรายการที่ตรงกัน ลองชื่อส่วนเนื้อหรือชื่ออาหารภาษาอังกฤษ';return;}
  const list=document.createElement('div');list.style.cssText='display:grid;gap:8px;margin-top:12px';
  candidates.forEach((f,i)=>{
   const b=document.createElement('button');b.type='button';b.style.cssText='text-align:left;padding:12px;border-radius:10px;background:#263c51;color:white;border:1px solid #5c7186';
   b.textContent=f.description+' · '+f.dataType+' · FDC '+f.fdcId;
   b.onclick=()=>choose(i);list.append(b);
  });out.append(list);
 }catch(e){if(id===requestId)setMessage('ค้นหาไม่สำเร็จ: '+e.message);}
}
async function choose(i){
 const f=candidates[i];if(!f)return;
 selected=null;setMessage('กำลังอ่านข้อมูลสารอาหาร...');
 try{
  const res=await fetch(API+'/food/'+encodeURIComponent(f.fdcId)+'?api_key=DEMO_KEY');
  if(!res.ok)throw Error('USDA HTTP '+res.status);
  const detail=await res.json(),nutrients=mapNutrients(detail);
  if(!Number.isFinite(nutrients.k)||!Number.isFinite(nutrients.p)||!Number.isFinite(nutrients.c)||!Number.isFinite(nutrients.f))throw Error('รายการนี้ไม่มีข้อมูลสารอาหารหลักครบ กรุณาเลือกอีกรายการ');
  selected={fdcId:f.fdcId,description:f.description,nutrients};
  const root=panel(),out=root.querySelector('#nc-usda-results');out.replaceChildren();
  const title=document.createElement('p');title.textContent=f.description+' · ต่อ 100 กรัม';out.append(title);
  for(const [label,key,unit] of [['พลังงาน','k','kcal'],['โปรตีน','p','g'],['คาร์บ','c','g'],['ไขมัน','f','g'],['น้ำตาล','sugar','g'],['โซเดียม','sodium','mg'],['ใยอาหาร','fiber','g']]){
   const p=document.createElement('p');p.textContent=label+': '+(nutrients[key]===null?'ไม่มีข้อมูล':nutrients[key]+' '+unit);out.append(p);
  }
  const label=document.createElement('label');label.textContent='ชื่อวัตถุดิบที่จะบันทึก';out.append(label);
  const input=document.createElement('input');input.id='nc-usda-name';input.value=window.ncUsdaRequestedName||f.description;out.append(input);
  const stock=document.createElement('p');stock.textContent='เพิ่มสต็อกพร้อมกันได้ (เว้นว่างหากต้องการเพิ่มเฉพาะวัตถุดิบ)';out.append(stock);
  for(const [id,placeholder] of [['nc-usda-qty','ปริมาณซื้อ (กรัม)'],['nc-usda-price','ราคารวม (บาท)']]){
   const field=document.createElement('input');field.id=id;field.type='number';field.min='0';field.step='any';field.placeholder=placeholder;
   if(id==='nc-usda-qty'&&window.ncUsdaRequestedQty)field.value=window.ncUsdaRequestedQty;
   if(id==='nc-usda-price'&&window.ncUsdaRequestedPrice!=null)field.value=window.ncUsdaRequestedPrice;
   out.append(field);
  }
  const button=document.createElement('button');button.type='button';button.textContent='ตรวจสอบและบันทึก';button.onclick=saveSelection;out.append(button);
  const link=document.createElement('p');link.innerHTML='<a target="_blank" rel="noopener noreferrer" href="https://fdc.nal.usda.gov/">แหล่งข้อมูล USDA FoodData Central</a>';out.append(link);
 }catch(e){setMessage('อ่านข้อมูลไม่สำเร็จ: '+e.message);}
}
function saveSelection(){
 if(!selected)return;
 const root=panel(),name=root.querySelector('#nc-usda-name').value.trim(),qtyRaw=root.querySelector('#nc-usda-qty').value,priceRaw=root.querySelector('#nc-usda-price').value;
 if(!name||name.length>100)return alert('ชื่อวัตถุดิบไม่ถูกต้อง');
 const qty=qtyRaw===''?null:Number(qtyRaw),price=priceRaw===''?null:Number(priceRaw);
 if((qty===null)!==(price===null)||qty!==null&&(!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<0))return alert('กรุณาระบุปริมาณและราคารวมให้ครบและถูกต้อง');
 if(db.foods.some(f=>f.name.trim().toLowerCase()===name.toLowerCase()))return alert('มีชื่อวัตถุดิบนี้แล้ว กรุณาเพิ่มเข้าคลังผ่านรายการเดิมเพื่อไม่ให้ข้อมูลซ้ำ');
 const n=selected.nutrients;
 if(!confirm('ยืนยันใช้ข้อมูล '+selected.description+' จาก USDA สำหรับ '+name+' ต่อ 100 กรัม'+(qty===null?'':' และเพิ่มสต็อก '+qty+' กรัม ราคา '+price+' บาท')+'?'))return;
 const snapshot=JSON.stringify(db);
 try{
  const id=uid(),f={id,name,group:'เนื้อสัตว์',unit:'g',base:100,k:n.k,p:n.p,c:n.c,f:n.f,source:'USDA FoodData Central',fdcId:selected.fdcId};
  for(const key of ['sugar','sodium','fiber'])if(n[key]!==null)f[key]=n[key];
  db.foods.push(f);
  if(qty!==null)db.lots.push({id:uid(),foodId:id,qty,price,used:0,expiry:'',created:new Date().toISOString()});
  save();root.remove();show(qty===null?'catalog':'inventory');alert('เพิ่มข้อมูลจาก USDA สำเร็จ');
 }catch(e){db=JSON.parse(snapshot);alert('บันทึกไม่สำเร็จ: '+e.message);}
}
window.ncUsdaOpen=function(name,qty,price){
 window.ncUsdaRequestedName=name||'';
 window.ncUsdaRequestedQty=qty??null;
 window.ncUsdaRequestedPrice=price??null;
 const root=panel();root.querySelector('#nc-usda-query').value=name||'';
 if(name&&/^[a-zA-Z\s,-]+$/.test(name))lookup(name);
};

const autoFoods={
 'ไข่นกกระทา':{query:'Egg, quail, whole, fresh, raw',match:/^egg, quail, whole, fresh, raw$/i,group:'ไข่',piece:true},
 'ไข่ไก่':{query:'Egg, whole, raw, fresh',match:/^egg, whole, raw, fresh$/i,group:'ไข่',piece:true},
 'อกไก่':{query:'Chicken, broilers or fryers, breast, meat only, raw',match:/^chicken, broilers or fryers, breast, meat only, raw$/i,group:'เนื้อสัตว์'},
 'สันในหมู':{query:'Pork, fresh, loin, tenderloin, separable lean only, raw',match:/^pork, fresh, loin, tenderloin, separable lean only, raw$/i,group:'เนื้อสัตว์'},
 'กล้วยหอม':{query:'Bananas, raw',match:/^bananas, raw$/i,group:'ผลไม้'}
};
let autoBusy=false;
window.ncUsdaAuto=async function(name,qty,spoken,price){
 if(autoBusy){alert('กำลังค้นหาวัตถุดิบอยู่');return;}
 autoBusy=true;
 const norm=s=>String(s).replace(/\s/g,'').toLowerCase();
 try{
  const spec=autoFoods[norm(name)];
  if(!spec)throw Error('ยังไม่มีชื่ออาหารที่จับคู่ได้อย่างมั่นใจ: '+name+' กรุณาใช้ระบบค้นหา USDA');
  const get=async path=>{const res=await fetch(API+path);if(!res.ok)throw Error('USDA HTTP '+res.status);return res.json();};
  const results=await get('/foods/search?api_key=DEMO_KEY&dataType=SR%20Legacy&pageSize=25&query='+encodeURIComponent(spec.query));
  const matches=(results.foods||[]).filter(x=>spec.match.test(x.description));
  if(matches.length!==1)throw Error('ไม่พบข้อมูล USDA ที่ตรงกันเพียงรายการเดียว');
  const detail=await get('/food/'+matches[0].fdcId+'?api_key=DEMO_KEY');
  const n=mapNutrients(detail);
  if(!['k','p','c','f'].every(k=>Number.isFinite(n[k])&&n[k]>=0))throw Error('สารอาหารหลักไม่ครบ');
  let u='g',base=100,factor=1,gramsPerUnit;
  if(spoken==='ฟอง'){
   if(!spec.piece)throw Error('หน่วยไม่ตรงกับอาหาร');
   const portion=(detail.foodPortions||[]).find(p=>Number(p.amount)===1&&/^(egg|egg, whole|egg without shell)$/i.test(String(p.modifier||p.portionDescription||p.measureUnit?.name||'').trim())&&Number(p.gramWeight)>0);
   if(!portion)throw Error('USDA ไม่มีน้ำหนักต่อฟองที่ยืนยันได้');
   gramsPerUnit=Number(portion.gramWeight);u='ฟอง';base=1;factor=gramsPerUnit/100;
  }else if(/^(kg|กิโลกรัม|กก\.?)$/i.test(spoken))qty*=1000;
  else if(!/^(g|กรัม)$/i.test(spoken))throw Error('หน่วยไม่รองรับ');
  if(!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<0)throw Error('จำนวนหรือราคาไม่ถูกต้อง');
  if(db.foods.some(f=>norm(f.name)===norm(name)))throw Error('มีวัตถุดิบนี้แล้ว กรุณาเพิ่มผ่านรายการเดิม');
  const id=uid(),f={id,name,group:spec.group,unit:u,base,source:'USDA FoodData Central',fdcId:matches[0].fdcId,sourceDescription:matches[0].description};
  if(gramsPerUnit)f.gramsPerUnit=gramsPerUnit;
  for(const k of Object.keys(n))if(n[k]!==null)f[k]=n[k]*factor;
  if(!confirm('พบข้อมูล USDA: '+matches[0].description+'\n'+name+' ต่อ '+base+' '+u+'\nพลังงาน '+f.k.toFixed(1)+' kcal โปรตีน '+f.p.toFixed(1)+' g ไขมัน '+f.f.toFixed(1)+' g คาร์บ '+f.c.toFixed(1)+' g\nเพิ่ม '+qty+' '+u+' ราคา '+price+' บาท?'))return;
  const before=JSON.stringify(db);
  try{db.foods.push(f);db.lots.push({id:uid(),foodId:id,qty,price,used:0,expiry:'',created:new Date().toISOString()});save();}
  catch(e){db=JSON.parse(before);throw e;}
  show('inventory');alert('เพิ่มวัตถุดิบและสต็อกจาก USDA สำเร็จ');
 }catch(e){alert('ยังไม่ได้บันทึก: '+e.message);}
 finally{autoBusy=false;}
};

window.ncUsdaLookup=lookup;
window.ncUsdaNutrients=mapNutrients;
const init=()=>{
 const add=()=>{
  const root=document.getElementById('catalog');
  if(!root||root.querySelector('#nc-usda-entry'))return;
  const b=document.createElement('button');
  b.id='nc-usda-entry';b.type='button';b.className='btn secondary';
  b.textContent='🔎 ค้นหาสารอาหารออนไลน์ (USDA)';
  b.style.cssText='display:block;width:100%;margin:12px 0 16px;min-height:48px';
  b.onclick=()=>window.ncUsdaOpen();
  const header=root.querySelector('.nc-catalog-top');
  if(header)header.insertAdjacentElement('afterend',b);else root.prepend(b);
 };
 if(typeof drawCatalog==='function'){
  const original=drawCatalog;
  drawCatalog=function(){original();add();};
 }
 add();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
