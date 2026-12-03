const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('voice-inventory.js','utf8');
function setup(){
 const db={foods:[{id:'egg',name:'ไข่ไก่',unit:'ฟอง',base:1,k:72,p:6,c:0,f:5},{id:'chicken',name:'อกไก่',unit:'g',base:100,k:120,p:23,c:0,f:3}],lots:[],meals:[]};
 const notices=[],ctx={db,window:{},alert:s=>notices.push(s),confirm:()=>true,unit:f=>f.unit,uid:()=>String(db.lots.length+db.foods.length+1),save:()=>{},show:()=>{},Date,JSON,Number,Error,Math,String};
 vm.runInNewContext(src,ctx);return {ctx,db,notices,run:s=>ctx.window.ncVoiceManage(s)};
}
test('stock intake',()=>{const x=setup();x.run('เพิ่มอกไก่เข้าคลัง 1 กิโลกรัม ราคา 120 บาท');assert.equal(x.db.lots.length,1);assert.equal(x.db.lots[0].qty,1000);assert.equal(x.db.lots[0].price,120)});
test('edit nutrient',()=>{const x=setup();x.run('แก้ไขไข่ไก่ โปรตีนเป็น 7 กรัม');assert.equal(x.db.foods[0].p,7)});
test('create ingredient',()=>{const x=setup();x.run('เพิ่มวัตถุดิบใหม่ กล้วยหอม หน่วย กรัม ต่อ 100 กรัม แคลอรี 89 โปรตีน 1 คาร์บ 23 ไขมัน 0');assert.equal(x.db.foods.length,3)});
test('unknown stock item rejected',()=>{const x=setup();x.run('เพิ่มมังกรเข้าคลัง 10 ฟอง ราคา 10 บาท');assert.equal(x.db.lots.length,0)});
test('wrong stock unit rejected',()=>{const x=setup();x.run('เพิ่มไข่ไก่เข้าคลัง 100 กรัม ราคา 10 บาท');assert.equal(x.db.lots.length,0)});
test('negative price rejected',()=>{const x=setup();x.run('เพิ่มไข่ไก่เข้าคลัง 2 ฟอง ราคา -5 บาท');assert.equal(x.db.lots.length,0)});
test('cancel confirmation preserves data',()=>{const x=setup();x.ctx.confirm=()=>false;x.run('แก้ไขไข่ไก่ โปรตีนเป็น 7 กรัม');assert.equal(x.db.foods[0].p,6)});
test('duplicate ingredient rejected',()=>{const x=setup();x.run('เพิ่มวัตถุดิบใหม่ ไข่ไก่ หน่วย ฟอง ต่อ 1 ฟอง แคลอรี 89 โปรตีน 1 คาร์บ 23 ไขมัน 0');assert.equal(x.db.foods.length,2)});
