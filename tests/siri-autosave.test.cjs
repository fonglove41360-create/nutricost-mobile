const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('siri-handoff.js','utf8');
function setup(command,opts={}){
 const foods=[{id:'egg',name:'ไข่ไก่',unit:'ฟอง'},{id:'chicken',name:'อกไก่',unit:'g'}];
 const db={foods,lots:[{foodId:'egg',qty:10,used:0},{foodId:'chicken',qty:500,used:0}],meals:[]};
 const alerts=[],listeners={},storage=new Map(),state={commits:0};
 const document={readyState:'complete',getElementById:()=>({prepend(){}}),createElement:()=>({})};
 const location={hash:'#voice='+encodeURIComponent(command),pathname:'/',search:''};
 const context={db,document,location,history:{replaceState(){}},sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},window:{addEventListener:(k,f)=>listeners[k]=f},alert:m=>alerts.push(m),confirm:()=>true,Date,JSON,Number,Error,Set,Object,String,Math,decodeURIComponent,console,
  draft:[],mealName:'มื้อเช้า',mealDate:'2026-12-04',localDate:()=> '2026-12-04',mealLabel:x=>x==='มื้อกลางวัน'?'มื้อเที่ยง':x,
  unit:f=>f.unit,food:id=>foods.find(f=>f.id===id),stock:id=>db.lots.filter(l=>l.foodId===id).reduce((s,l)=>s+l.qty-l.used,0),show:()=>{},
  commitMeal(){state.commits++;const requested={};for(const d of context.draft)requested[d.foodId]=(requested[d.foodId]||0)+d.qty;
   for(const [id,qty] of Object.entries(requested))if(qty>context.stock(id))return alerts.push('insufficient');
   for(const d of context.draft)db.lots.find(l=>l.foodId===d.foodId).used+=d.qty;
   db.meals.push({meal:context.mealName,items:context.draft.map(d=>({...d}))});context.draft=[];}
 };
 vm.runInNewContext(source,context,{filename:'siri-handoff.js'});
 return {context,db,alerts,listeners,storage,state,location,send(text){location.hash='#voice='+encodeURIComponent(text);listeners.hashchange();}};
}
test('one egg auto-saves and deducts stock',()=>{const x=setup('มื้อเช้า ไข่ไก่ 1 ฟอง');assert.equal(x.db.meals.length,1);assert.equal(x.db.lots[0].used,1);});
test('two ingredients with natural Thai lunch cue',()=>{const x=setup('ตอนเที่ยงกินอกไก่ 100 กรัมกับไข่ไก่ 1 ฟอง');assert.equal(x.db.meals.length,1);assert.equal(x.db.meals[0].meal,'มื้อเที่ยง');assert.equal(x.db.lots[1].used,100);assert.equal(x.db.lots[0].used,1);});
test('Thai number words',()=>{const x=setup('เมื่อเช้ากินไข่ไก่สองฟอง');assert.equal(x.db.meals.length,1);assert.equal(x.db.lots[0].used,2);});
test('unknown ingredient does not write',()=>{const x=setup('มื้อเช้า มังกร 1 ฟอง');assert.equal(x.db.meals.length,0);assert.equal(x.db.lots[0].used,0);assert.match(x.alerts.join(' '),/ไม่พบชื่อวัตถุดิบ/);});
test('insufficient stock does not write',()=>{const x=setup('มื้อเช้า ไข่ไก่ 11 ฟอง');assert.equal(x.db.meals.length,0);assert.equal(x.db.lots[0].used,0);});
test('conflicting meal cues do not write',()=>{const x=setup('มื้อเช้า มื้อเย็น ไข่ไก่ 1 ฟอง');assert.equal(x.db.meals.length,0);assert.equal(x.db.lots[0].used,0);});
test('unit mismatch does not write',()=>{const x=setup('มื้อเช้า ไข่ไก่ 1 กรัม');assert.equal(x.db.meals.length,0);assert.equal(x.db.lots[0].used,0);});
test('repeated identical command within 30 seconds is blocked',()=>{const x=setup('มื้อเช้า ไข่ไก่ 1 ฟอง');x.send('มื้อเช้า ไข่ไก่ 1 ฟอง');assert.equal(x.db.meals.length,1);assert.equal(x.db.lots[0].used,1);});
test('repeated ingredient stock is checked in aggregate',()=>{const x=setup('มื้อเช้า ไข่ไก่ 6 ฟองกับไข่ไก่ 6 ฟอง');assert.equal(x.db.meals.length,0);assert.equal(x.db.lots[0].used,0);});
test('missing quantity does not write',()=>{const x=setup('มื้อเช้า ไข่ไก่');assert.equal(x.db.meals.length,0);});
