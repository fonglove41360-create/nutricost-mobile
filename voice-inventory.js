/* Voice inventory and ingredient commands. No writes without confirmation. */
(function(){
'use strict';
function normalized(s){return String(s||'').toLowerCase().replace(/[\s\u200b_.-]/g,'');}
function quantity(s){
 s=String(s).trim().replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-3664));
 if(/^\d+(?:\.\d+)?$/.test(s))return Number(s);
 const d={'ศูนย์':0,'หนึ่ง':1,'เอ็ด':1,'สอง':2,'ยี่':2,'สาม':3,'สี่':4,'ห้า':5,'หก':6,'เจ็ด':7,'แปด':8,'เก้า':9};
 const tokens=s.match(/ศูนย์|หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน/g);
 if(!tokens||tokens.join('')!==s)return NaN;
 let total=0,section=0,pending=null;
 for(const t of tokens){
  if(t in d){pending=d[t];continue;}
  if(t==='สิบ'){section+=(pending===null||pending===1||pending===2?pending===null?10:pending*10:pending*10);pending=null;continue;}
  const scale={ร้อย:100,พัน:1000,หมื่น:10000,แสน:100000}[t];
  section+=(pending===null?1:pending)*scale;pending=null;
 }
 total+=section+(pending===null?0:pending);return total;
}
function uniqueFood(name){
 const matches=db.foods.filter(f=>normalized(f.name)===normalized(name));
 if(matches.length!==1)throw Error(matches.length?'พบชื่อวัตถุดิบซ้ำ':'ไม่พบวัตถุดิบ: '+name);
 return matches[0];
}
function validNumber(raw,label,positive){
 const x=quantity(raw);
 if(!Number.isFinite(x)||(positive?x<=0:x<0))throw Error(label+'ไม่ถูกต้อง');
 return x;
}
function convert(q,spoken,f){
 const u=normalized(unit(f)),v=normalized(spoken);
 if(v==='กิโลกรัม'||v==='กก'||v==='kg'){
  if(u!=='g'&&u!=='กรัม')throw Error('หน่วยไม่ตรงกับวัตถุดิบ');return q*1000;
 }
 if(v==='กรัม'||v==='g'){if(u!=='g'&&u!=='กรัม')throw Error('หน่วยไม่ตรงกับวัตถุดิบ');return q;}
 if(v==='มิลลิลิตร'||v==='ml'){if(u!=='ml'&&u!=='มิลลิลิตร')throw Error('หน่วยไม่ตรงกับวัตถุดิบ');return q;}
 if(v!==u)throw Error('หน่วยไม่ตรงกับวัตถุดิบ');
 return q;
}
function parse(raw){
 const text=String(raw||'').trim();
 if(text.length>350)throw Error('คำสั่งยาวเกินไป');
 const num='(\\d+(?:\\.\\d+)?|[ศูนย์หนึ่งเอ็ดสองยี่สามสี่ห้าหกเจ็ดแปดเก้าสิบร้อยพันหมื่นแสน]+)';
 const measure='(กิโลกรัม|มิลลิลิตร|กรัม|กก\\.?|ฟอง|ชิ้น|ลูก|ช้อนชา|ml|kg|g)';
 let m;
 const stockRe=new RegExp('^(?:เพิ่ม|นำ|เอา)(.+?)(?:เข้า|ลง)(?:ใน)?คลัง\\s*'+num+'\\s*'+measure+'\\s*(?:ราคา|ซื้อมา|เป็นเงิน)\\s*'+num+'\\s*บาท$','i');
 if((m=text.match(stockRe))){
  const name=m[1].trim(),rawQty=validNumber(m[2],'จำนวน',true),price=validNumber(m[4],'ราคา',false);
  if(!db.foods.some(f=>normalized(f.name)===normalized(name))&&window.ncUsdaAuto)return {type:'auto',name,qty:rawQty,spoken:m[3],price};
  const f=uniqueFood(name),qty=convert(rawQty,m[3],f);
  return {type:'stock',f,qty,price};
 }
 const editRe=new RegExp('^(?:แก้ไข|เปลี่ยน|ปรับ)(?:ข้อมูล)?\\s*(.+?)\\s*(แคลอรี|โปรตีน|คาร์บ|ไขมัน|น้ำตาล|โซเดียม|ใยอาหาร|ปริมาณอ้างอิง|กินครั้งละ)\\s*(?:เป็น|เท่ากับ)?\\s*'+num+'\\s*(?:กรัม|กิโลแคลอรี|แคลอรี|มิลลิกรัม|มก\\.|ฟอง|ชิ้น|g|kcal)?$','i');
 if((m=text.match(editRe))){
  const f=uniqueFood(m[1].trim()),field={'แคลอรี':'k','โปรตีน':'p','คาร์บ':'c','ไขมัน':'f','น้ำตาล':'sugar','โซเดียม':'sodium','ใยอาหาร':'fiber','ปริมาณอ้างอิง':'base','กินครั้งละ':'portion'}[m[2]];
  const value=validNumber(m[3],m[2],field==='base'||field==='portion');
  return {type:'edit',f,field,value,label:m[2]};
 }
 const createRe=new RegExp('^(?:เพิ่ม|สร้าง)วัตถุดิบ(?:ใหม่)?\\s+(.+?)\\s+หน่วย\\s*'+measure+'\\s+ต่อ\\s*'+num+'\\s*(?:กรัม|ฟอง|ชิ้น|ml|ลูก|ช้อนชา)?\\s+แคลอรี\\s*'+num+'\\s+โปรตีน\\s*'+num+'\\s+คาร์บ\\s*'+num+'\\s+ไขมัน\\s*'+num+'$','i');
 if((m=text.match(createRe))){
  const name=m[1].trim(),unitName=m[2],base=validNumber(m[3],'ปริมาณอ้างอิง',true);
  if(db.foods.some(f=>normalized(f.name)===normalized(name)))throw Error('มีวัตถุดิบชื่อนี้แล้ว');
  if(!['กรัม','g','ฟอง','ชิ้น','ml','มิลลิลิตร','ลูก','ช้อนชา'].includes(unitName))throw Error('หน่วยไม่รองรับ');
  return {type:'create',name,unitName:unitName==='กรัม'?'g':unitName==='มิลลิลิตร'?'ml':unitName,base,k:validNumber(m[4],'แคลอรี',false),p:validNumber(m[5],'โปรตีน',false),c:validNumber(m[6],'คาร์บ',false),fat:validNumber(m[7],'ไขมัน',false)};
 }
 throw Error('รูปแบบคำสั่งยังไม่รองรับ กรุณาระบุรายการและตัวเลขให้ครบ');
}
function apply(action){
 if(action.type==='auto'){window.ncUsdaAuto(action.name,action.qty,action.spoken,action.price);return;}
 let message;
 if(action.type==='stock')message='เพิ่ม '+action.f.name+' '+action.qty+' '+unit(action.f)+' เข้าคลัง ราคา '+action.price+' บาท?';
 if(action.type==='edit')message='แก้ไข '+action.f.name+' '+action.label+' เป็น '+action.value+'?';
 if(action.type==='create')message='สร้างวัตถุดิบ '+action.name+' พร้อมข้อมูลสารอาหารที่ระบุ?';
 if(!confirm(message))return;
 const before=JSON.stringify(db);
 try{
  if(action.type==='stock')db.lots.push({id:uid(),foodId:action.f.id,qty:action.qty,price:action.price,used:0,expiry:'',created:new Date().toISOString()});
  if(action.type==='edit')action.f[action.field]=action.value;
  if(action.type==='create')db.foods.push({id:uid(),name:action.name,group:'อื่น ๆ',unit:action.unitName,base:action.base,k:action.k,p:action.p,c:action.c,f:action.fat});
  save();
 }catch(e){try{db=JSON.parse(before)}catch(_){}throw e;}
 show(action.type==='stock'?'inventory':'catalog');
 alert('บันทึกคำสั่งเสียงสำเร็จ');
}
window.ncVoiceManage=function(raw){
 const lookup=String(raw).trim().match(/^(?:ค้นหาสารอาหาร|หาข้อมูลสารอาหาร|ค้นหาข้อมูลวัตถุดิบ)\\s*(.+)$/);
 if(lookup){if(window.ncUsdaOpen)window.ncUsdaOpen(lookup[1].trim());else alert('ระบบค้นหาออนไลน์ยังไม่พร้อม');return true;}
 if(!/^(?:เพิ่มวัตถุดิบ|สร้างวัตถุดิบ|แก้ไข|เปลี่ยน|ปรับ|เพิ่ม.+(?:เข้า|ลง)คลัง|นำ.+(?:เข้า|ลง)คลัง|เอา.+(?:เข้า|ลง)คลัง)/.test(String(raw).trim()))return false;
 try{apply(parse(raw));}catch(e){alert('คำสั่งจัดการวัตถุดิบ: '+e.message);}
 return true;
};
window.ncVoiceManageParse=parse;
})();
