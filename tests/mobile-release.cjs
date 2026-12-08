const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline=execFileSync('git',['show','c56760bef62a3dca21ccbba258ede549320c99ab:index.html'],{encoding:'utf8'});
const fixture={foods:[{id:'chicken',name:'อกไก่',group:'เนื้อสัตว์',unit:'g',base:100,k:120,p:23,c:0,f:2.6},{id:'eggs',name:'ไข่ไก่',group:'ไข่',unit:'ฟอง',base:1,k:72,p:6.3,c:.4,f:4.8},{id:'empty',name:'ผักไม่มีสต็อก',group:'ผัก',unit:'g',base:100,k:25,p:2,c:3,f:.1}],lots:[{id:'a',foodId:'chicken',qty:200,used:50,price:40,created:'2026-01-01',expiry:'2026-12-01'},{id:'b',foodId:'chicken',qty:500,used:0,price:150,created:'2026-01-02',expiry:'2027-01-01'},{id:'egg-lot',foodId:'eggs',qty:12,used:0,price:60,created:'2026-01-02',expiry:'2027-01-01'}],meals:[],goals:{k:2200,p:150,c:220,f:70},version:1,stockAdjustments:[],customUnknownField:{preserved:true}};
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Bangkok'});
fixture.meals=[{id:'old',date:today(),name:'มื้อ 1',lines:[{foodId:'chicken',qty:50,cost:10,allocations:[{lotId:'a',qty:50,cost:10}]}]}];
const stored={
 'nutricost.v1':JSON.stringify(fixture,null,2),
 'nutricost.appearance.v2':'{ "theme": "forest", "accent": "#6be3b3", "font": "system", "compact": false }',
 'nutricost.sound.enabled.v1':'false',
 'nutricost.favorites.v1':JSON.stringify([{id:'fav1',name:'โปรดเดิม',lines:[{foodId:'chicken',qty:30}]}],null,2),
 'nutricost.meal.presets.v1':JSON.stringify([{id:'preset1',name:'สูตรเดิม',lines:[{foodId:'eggs',qty:1}]}],null,2),
 'nutricost.lastSeenRelease':'2026.11.01.1',
 'nutricost.inventory.adjustment.enabled.v1':'true',
 'unknown-user-key':'keep every byte  ภาษาไทย  '
};
(async()=>{
 const server=http.createServer((req,res)=>{try{
  const url=new URL(req.url,'http://localhost');if(url.pathname==='/baseline'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(baseline)}
  const file=url.pathname==='/'?'index.html':url.pathname.slice(1);if(file.includes('..'))throw Error('path');
  const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html; charset=utf-8';res.setHeader('content-type',type);res.end(fs.readFileSync(file));
 }catch(e){res.statusCode=404;res.end('Not found')}}).listen(8137);
 const browser=await require('playwright')[process.env.NC_BROWSER||'chromium'].launch({headless:true});const consoleErrors=[];let activePage;
 async function pageFor(reduceMotion='no-preference',handleDialog=dialog=>dialog.accept()){
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:reduceMotion,timezoneId:'Asia/Bangkok'});
  await context.addInitScript(data=>{if(!sessionStorage.getItem('fixture-loaded')){for(const [k,v] of Object.entries(data))localStorage.setItem(k,v);sessionStorage.setItem('fixture-loaded','true')}},stored);
  await context.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  const page=await context.newPage();page.on('pageerror',e=>consoleErrors.push(e.message));page.on('console',msg=>{if(msg.type()==='error')consoleErrors.push(msg.text())});page.on('dialog',handleDialog);
  activePage=page;return page;
 }
 async function navigate(p,tab){await p.locator('.tabs [data-tab="'+tab+'"]').click();await p.waitForTimeout(500)}
 function snapshot(p){return p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])))}
 async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow')}
 try{
  // Use a disposable mobile-size inventory; never touch the user's stock.
  const purchasePage=await pageFor('reduce');
  try {
   await purchasePage.setViewportSize({width:390,height:420});
   await purchasePage.goto(process.env.NUTRICOST_URL||'http://localhost:8137/');
   await purchasePage.locator('#nc-release-overlay').evaluate(el=>el.hidden=true);
   await navigate(purchasePage,'inventory');
   const before=await snapshot(purchasePage);
   const openPurchase=purchasePage.locator('button[onclick="ncOpenPurchaseModal()"]');
   const modal=purchasePage.locator('body > #nc-stock-form.nc-purchase-modal[open]');
   const content=modal.locator('#nc-stock-original');
   const cancel=purchasePage.getByRole('button',{name:'ยกเลิกและปิดหน้าต่างซื้อเพิ่ม'});
   const groups=modal.locator('#nc-purchase-group');
   const foods=modal.locator('#lotFood');
   const stockGroups=await purchasePage.locator('#inventory [data-pantry-main]').evaluateAll(nodes=>nodes.map(node=>node.dataset.pantryMain).filter(group=>group!=='ทั้งหมด'));
   await openPurchase.click();
   await modal.waitFor({state:'visible'});
   assert.deepEqual(stockGroups,['โปรตีน','คาร์โบไฮเดรต','วิตามิน','ผลไม้','ไขมัน','อาหารเซ็ต','เครื่องปรุง']);
   assert.deepEqual(await groups.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value)),stockGroups);
   for(const group of ['ไขมัน','เครื่องปรุง']){
    await groups.selectOption(group);
    assert.deepEqual(await foods.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),[''],'empty '+group+' stays selectable');
   }
   await groups.selectOption('โปรตีน');
   assert.deepEqual((await foods.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value))).sort(),['chicken','eggs']);
   await modal.locator('#lotQty').fill('10');
   await content.evaluate(el=>el.scrollTop=el.scrollHeight);
   assert(await content.evaluate(el=>el.scrollTop>0),'form scrolls within the overlay');
   await cancel.click();
   await modal.waitFor({state:'hidden'});
   assert.equal(await purchasePage.locator('body').evaluate(el=>el.classList.contains('nc-purchase-modal-open')),false);
   assert.deepEqual(await snapshot(purchasePage),before,'cancelling a purchase must not write');

   await openPurchase.click();
   await modal.waitFor({state:'visible'});
   await foods.selectOption('chicken');
   await modal.locator('#lotQty').fill('10');
   await modal.locator('#lotPrice').fill('30');
   await modal.locator('button[onclick="addLot()"]').click();
   const dbBefore=JSON.parse(before['nutricost.v1']);
   await purchasePage.waitForFunction(count=>JSON.parse(localStorage.getItem('nutricost.v1')).lots.length===count+1,dbBefore.lots.length);
   assert.equal(await modal.count(),0,'the successful save must close the purchase popup');
   assert.equal(await purchasePage.locator('#nc-stock-form').count(),1,'redraw must not leave a duplicate form');
   assert.equal(await purchasePage.locator('body').evaluate(el=>el.classList.contains('nc-purchase-modal-open')),false);
   await purchasePage.reload();
   const saved=JSON.parse((await snapshot(purchasePage))['nutricost.v1']);
   const lot=saved.lots.at(-1);
   assert.deepEqual([lot.foodId,lot.qty,lot.price,lot.used],['chicken',10,30,0]);
   assert.deepEqual({...saved,lots:saved.lots.slice(0,-1)},dbBefore);
   console.log('PASS: purchase groups match stock including empty groups, scrolls, cancels without writes, and saves one lot before closing.');
  } finally { await purchasePage.context().close(); }

  // Test manual units and label-based meal packs in an independent inventory.
  let portionReply=null;
  const u=await pageFor('reduce',dialog=>{
   if(dialog.type()==='prompt')return portionReply===null?dialog.dismiss():dialog.accept(portionReply);
   return dialog.accept();
  });
  try {
   await u.goto(process.env.NUTRICOST_URL||'http://localhost:8137/');
   await u.locator('#nc-release-overlay').evaluate(el=>el.hidden=true);
   await navigate(u,'catalog');
   const fold=u.locator('.nc-create-fold');
   const basis=u.locator('#newBase');
   const unitButton=unit=>u.locator('[data-nc-unit="'+unit+'"]');
   assert.equal(await fold.evaluate(el=>el.open),false);
   await fold.locator('summary').click();
   await u.locator('#nc-main-group').selectOption('ผลไม้');
   for(const unit of ['ml','g','ฟอง','ชิ้น','ชุด','ลูก']){
    await unitButton(unit).click();
    assert.equal(await basis.inputValue(),['g','ml'].includes(unit)?'100':'1',unit);
   }
   await u.locator('#newName').fill('กล้วยนับทดสอบ');
   assert.match(await u.locator('#nc-unit-preview').innerText(),/สำหรับ 1 ลูก/);
   assert.equal(await u.locator('#nc-grams-per-unit').inputValue(),'');
   await u.locator('#nc-new-portion').fill('1');
   for(const [key,value] of [['k',90],['p',1],['c',23],['f',0]])await u.locator('#new'+key).fill(String(value));
   await u.locator('button[onclick="addFood()"]').click();
   const banana=await u.evaluate(()=>db.foods.find(f=>f.name==='กล้วยนับทดสอบ'));
   assert(banana);
   assert.deepEqual([banana.unit,banana.base,banana.k,banana.portion,banana.gramsPerUnit],['ลูก',1,90,1,undefined]);

   await fold.locator('summary').click();
   await u.locator('#newName').fill('ขนมปังทดสอบ');
   await unitButton('ชิ้น').click();
   await basis.fill('2');
   await unitButton('ชิ้น').click();
   assert.equal(await basis.inputValue(),'2','an explicit two-piece label basis must stay intact');
   await u.locator('#newk').fill('150');
   await u.locator('button[onclick="addFood()"]').click();
   assert.equal(await u.evaluate(()=>db.foods.find(f=>f.name==='ขนมปังทดสอบ').base),2);
   await u.evaluate(()=>{
    db.foods.push({id:'rice-ci',name:'ข้าวสารทดสอบ',group:'ข้าวและธัญพืช',unit:'g',base:100,k:130,p:2,c:28,f:0,portion:100});save();
   });
   await navigate(u,'inventory');
   const modal=u.locator('body > #nc-stock-form[open]');
   async function open(group,id){
    await u.locator('button[onclick="ncOpenPurchaseModal()"]').click();
    await modal.locator('#nc-purchase-group').selectOption(group);
    if(id)await modal.locator('#lotFood').selectOption(id);
   }
   const pick=modal.locator('.nc-convert-unit'),qty=modal.locator('#lotQty'),price=modal.locator('#lotPrice');
   const submit=modal.locator('button[onclick="addLot()"]');
   const read=async()=>JSON.parse((await snapshot(u))['nutricost.v1']);
   async function buy(amount,baht){
    await qty.fill(String(amount));await price.fill(String(baht));await submit.click();
    await modal.waitFor({state:'hidden'});
   }
   await open('คาร์โบไฮเดรต','rice-ci');await pick.selectOption('kg');await buy(1,60);
   assert.equal((await read()).lots.at(-1).qty,1000);
   await open('ผลไม้',banana.id);assert.equal(await pick.inputValue(),'ลูก');
   await buy(2,14);
   assert.deepEqual((await read()).lots.slice(-1).map(l=>[l.qty,l.price]),[[2,14]]);
   await open('อาหารเซ็ต');
   await modal.getByRole('button',{name:/เพิ่มอาหารเซ็ตใหม่/}).click();
   await modal.locator('[data-set-name]').fill('อาหารชุดทดสอบ');
   for(const [key,value] of [['k',450],['p',30],['c',60],['f',10]])await modal.locator('[data-set="'+key+'"]').fill(String(value));
   await modal.locator('[data-create-set]').click();
   const pack=await modal.locator('#lotFood').inputValue();
   assert(pack);
   assert.equal(await pick.inputValue(),'ชุด');
   await buy(21,1142);
   const packBefore=(await read()).foods.find(f=>f.id===pack);
   assert.deepEqual([packBefore.unit,packBefore.base,packBefore.k,packBefore.p,packBefore.c,packBefore.f],['ชุด',1,450,30,60,10]);
   await navigate(u,'meals');
   await u.locator('.nc-meal-select summary').click();
   await u.locator('[data-meal-choice="มื้อเที่ยง"]').click();
   async function addMealFood(query,amount){
    await u.locator('#nc-meal-query').fill(query);
    await u.locator('.nc-picker-food').click();
    const sheet=u.locator('.nc-quantity-sheet[open]');
    await sheet.locator('#eatQty').fill(String(amount));
    await sheet.locator('button[onclick="addDraft()"]').click();
    await sheet.waitFor({state:'hidden'});
   }
   await addMealFood('ข้าวสารทดสอบ',200);await addMealFood('อาหารชุดทดสอบ',1);await addMealFood('กล้วยนับทดสอบ',1);
   await u.locator('button[onclick="commitMeal()"]').first().click();
   saved=await read();
   const meal=saved.meals.find(m=>m.name==='มื้อเที่ยง');
   assert(meal);
   assert.equal(saved.lots.find(l=>l.foodId==='rice-ci').used,200);
   assert.equal(saved.lots.find(l=>l.foodId===pack).used,1);
   const line=meal.lines.find(l=>l.foodId===pack);
   assert.equal(line.qty,1);assert.equal(line.cost.toFixed(2),'54.38');
   const nutrition=await u.evaluate(l=>totals([l]),line);
   assert.deepEqual([nutrition.k,nutrition.p,nutrition.c,nutrition.f],[450,30,60,10]);

   const bananaLine=meal.lines.find(l=>l.foodId===banana.id);
   assert.equal(bananaLine.cost,7);
   assert.equal((await u.evaluate(l=>totals([l]),bananaLine)).k,90);
   await navigate(u,'inventory');
   const eggs=u.locator('#inventory [data-food-id="eggs"]');
   assert.match(await eggs.innerText(),/ยังไม่กำหนด/);
   const beforePortion=await read();
   await eggs.click();
   assert.deepEqual(await read(),beforePortion,'cancelling first portion must not write');
   portionReply='2';
   await eggs.click();
   assert.equal((await read()).foods.find(f=>f.id==='eggs').portion,2);
   for(const [id,expected] of [['eggs',6],['rice-ci',8],[pack,20],[banana.id,1]]){
    const card=u.locator('#inventory [data-food-id="'+id+'"]');
    const servings=card.locator('.nc-stock-field').filter({has: u.getByText('กินได้อีก',{exact:true})}).locator('b');
    assert.equal(await servings.innerText(),expected+' มื้อ');
   }

   await navigate(u,'dashboard');
   await u.locator('.nc-edit-today[data-meal-name="มื้อเที่ยง"]').click();
   const editor=u.locator('#nc-today-edit[open]');
   await editor.locator('.nc-edit-line').filter({hasText:'อาหารชุดทดสอบ'}).locator('[data-trash]').click();
   await editor.locator('.nc-edit-line').filter({hasText:'กล้วยนับทดสอบ'}).locator('[data-trash]').click();
   await editor.locator('[data-save]').click();
   saved=await read();
   assert.equal(saved.lots.find(l=>l.foodId===pack).used,0);
   assert.equal(saved.lots.find(l=>l.foodId===pack).qty,21);
   assert.equal(saved.lots.find(l=>l.foodId==='rice-ci').qty-saved.lots.find(l=>l.foodId==='rice-ci').used,800);
   assert.equal(saved.lots.find(l=>l.foodId===banana.id).used,0);
   assert(!saved.meals.some(m=>m.lines.some(l=>l.foodId===pack||l.foodId===banana.id)));
   console.log('PASS: count nutrition without weighing, explicit two-piece reference, rice and ready meal units, and serving counts before/after editing.');
  } finally { await u.context().close(); }

  const oldPage=await pageFor();await oldPage.goto('http://localhost:8137/baseline');const originalTotals=await oldPage.evaluate(()=>totals(db.meals.flatMap(m=>m.lines)));await oldPage.context().close();
  const p=await pageFor();await p.goto(process.env.NUTRICOST_URL||'http://localhost:8137/');await p.waitForFunction(()=>typeof ncMergeMealLines==='function');
  // No key that existed before upgrading may change, even whitespace or unknown keys.
  const loaded=await snapshot(p);for(const [k,v] of Object.entries(stored))assert.equal(loaded[k],v,'storage byte changed: '+k);
  assert.deepEqual(await p.evaluate(()=>totals(db.meals.flatMap(m=>m.lines))),originalTotals);
  await p.evaluate(()=>document.getElementById('nc-release-overlay').hidden=true);
  assert.equal(await p.locator('#nc-favorites [data-load],button[onclick^="saveFavorite"]').count(),0,'removed Favorites actions stay hidden');
  assert.equal(await p.locator('#nc-period').count(),1,'statistics retained');
  await navigate(p,'settings');assert.equal(await p.locator('#nc-sound-switch').count(),1);assert.equal(await p.locator('.nc-theme-button').count(),1);
  await p.locator('[data-feature=presets]').uncheck();await navigate(p,'meals');assert.equal(await p.locator('#nc-presets').count(),0);assert.equal((await snapshot(p))['nutricost.meal.presets.v1'],stored['nutricost.meal.presets.v1']);
  await navigate(p,'settings');await p.locator('[data-feature=presets]').check();await navigate(p,'meals');assert.equal(await p.locator('#nc-presets').count(),0,'removed preset panel stays hidden');assert.equal((await snapshot(p))['nutricost.meal.presets.v1'],stored['nutricost.meal.presets.v1']);await p.locator('.nc-meal-select summary').click();await p.locator('[data-meal-choice="มื้อเที่ยง"]').click();assert((await p.locator('.nc-meal-select summary').innerText()).includes('มื้อเที่ยง'));await p.locator('.nc-meal-select summary').click();await p.locator('[data-meal-choice="มื้อเช้า"]').click();
  // Category tabs are visible even when empty; only in-stock items are selectable.
  assert.match(await p.locator('.nc-picker-groups').innerText(),/ผัก/);
  assert.equal(await p.locator('.nc-picker-food').filter({hasText:'ผักไม่มีสต็อก'}).count(),0);
  const mealQuery=p.locator('#nc-meal-query'), pickerResult=p.locator('.nc-picker-food');
  const quantitySheet=p.locator('.nc-quantity-sheet[open]');
  await mealQuery.fill('ไข่');
  assert.equal(await pickerResult.count(),1);
  assert.match(await pickerResult.innerText(),/ฟอง/);
  await pickerResult.click();
  await quantitySheet.waitFor({state:'visible'});
  assert.match(await quantitySheet.innerText(),/ไข่ไก่/);
  const eggQty=quantitySheet.locator('#eatQty');
  await eggQty.fill('1');
  assert.equal(await eggQty.inputValue(),'1');
  await quantitySheet.getByRole('button',{name:/ปิด/}).click();
  await quantitySheet.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>draft.length),0,'closing the quantity sheet must not add food');
  await mealQuery.fill('อกไก่');
  await pickerResult.click();
  await quantitySheet.waitFor({state:'visible'});
  await quantitySheet.locator('#eatQty').fill('200');
  await quantitySheet.locator('button[onclick="addDraft()"]').click();
  await quantitySheet.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>draft.length),1);
  assert.equal(await p.locator('#nc-merge-notice').isVisible(),true);
  await p.locator('button[onclick="commitMeal()"]').first().click();await p.waitForTimeout(700);
  const merged=await p.evaluate(()=>({count:db.meals.length,lines:db.meals[0].lines,stock:stock('chicken'),totals:totals(db.meals[0].lines)}));
  assert.equal(merged.count,1);assert.equal(merged.lines.length,1);assert.equal(merged.lines[0].qty,250);assert.equal(merged.totals.cost,55);assert.equal(merged.totals.k,300);assert.equal(merged.totals.p,57.5);assert.equal(merged.stock,450);assert.equal(merged.lines[0].allocations.reduce((s,x)=>s+x.qty,0),250);
  await navigate(p,'meals');await p.locator('.nc-meal-history > summary').click();await p.locator('[data-delete-meal=old]').click();assert.equal(await p.evaluate(()=>stock('chicken')),700);assert.equal(await p.evaluate(()=>db.meals.length),0);
  // Different names and different dates remain separate; duplicate draft lines coalesce.
  await p.evaluate(()=>{mealName='มื้อ 2';mealDate=localDate();draft=[{foodId:'chicken',qty:10},{foodId:'chicken',qty:20}];show('meals');commitMeal()});
  assert.equal(await p.evaluate(()=>db.meals[0].lines.length),1);assert.equal(await p.evaluate(()=>db.meals[0].lines[0].qty),30);
  await p.evaluate(()=>{mealName='มื้อ 3';draft=[{foodId:'chicken',qty:10}];show('meals');commitMeal()});assert.equal(await p.evaluate(()=>db.meals.length),2);
  await p.evaluate(()=>{mealDate='2026-01-01';mealName='มื้อ 2';draft=[{foodId:'chicken',qty:10}];show('meals');commitMeal()});assert.equal(await p.evaluate(()=>db.meals.length),3);
  await p.evaluate(()=>{for(const m of [...db.meals])deleteMeal(m.id)});assert.equal(await p.evaluate(()=>stock('chicken')),700);
  await navigate(p,'catalog');assert.equal(await p.locator('.nc-create-fold').getAttribute('open'),null);await noOverflow(p);
  await p.locator('#nc-catalog-query').fill('วัตถุดิบใหม่ทดสอบ');assert.equal(await p.locator('.nc-food-card').count(),0);await p.locator('.nc-search-empty button').click();assert.equal(await p.locator('#newName').inputValue(),'วัตถุดิบใหม่ทดสอบ');assert.equal(await p.locator('.nc-create-fold').evaluate(el=>el.open),true);
  const count=await p.evaluate(()=>db.foods.length);await p.locator('button[onclick="addFood()"]').click();assert.equal(await p.evaluate(()=>db.foods.length),count+1);assert.equal(await p.locator('.nc-create-fold').evaluate(el=>el.open),false);
  await p.locator('#nc-catalog-query').fill('อกไก่');await p.locator('.nc-food-card[data-food-id=chicken]').click();await p.locator('.nc-detail-edit').click();await p.locator('#nc-edit-name').fill('อกไก่แก้ชื่อ');await p.locator('button[onclick="ncSaveIngredient()"]').click();assert.equal(await p.evaluate(()=>food('chicken').name),'อกไก่แก้ชื่อ');
  assert.equal(await p.locator('#nc-food-dialog').evaluate(el=>el.open),false);await p.waitForTimeout(250);assert.equal(await p.locator('.nc-create-fold').evaluate(el=>el.open),false,'create form stays folded after editing');
  await p.locator('#nc-catalog-query').fill('');await p.waitForTimeout(700);await noOverflow(p);fs.mkdirSync('test-results',{recursive:true});await p.screenshot({path:'test-results/catalog-390.png',fullPage:true});
  await navigate(p,'inventory');assert.equal(await p.locator('.nc-adjust-option').isVisible(),false);await p.locator('.nc-inventory-options').click();await p.locator('.nc-inventory-menu button').click();assert.equal(await p.locator('#nc-stock-adjust-food').isVisible(),true);
  await p.locator('#nc-stock-adjust-food').selectOption('chicken');await p.locator('#nc-stock-adjust-qty').fill('10');await p.locator('#nc-stock-adjust-save').click();assert.equal(await p.evaluate(()=>stock('chicken')),690);assert.equal(await p.locator('.nc-adjust-option').isVisible(),false);await noOverflow(p);await p.waitForTimeout(700);
  await p.screenshot({path:'test-results/inventory-390.png',fullPage:true});
  const foodBytes=(await snapshot(p))['nutricost.v1'];await navigate(p,'settings');
  await p.locator('[data-feature=motion]').uncheck();assert.equal(await p.locator('html').getAttribute('data-motion'),'false');assert.equal(await p.locator('html').getAttribute('data-rainbow'),'true');await p.locator('[data-feature=rainbow]').uncheck();assert.equal(await p.locator('html').getAttribute('data-rainbow'),'false');assert.equal((await snapshot(p))['nutricost.v1'],foodBytes);
  await p.reload();await p.evaluate(()=>document.getElementById('nc-release-overlay').hidden=true);assert.equal(await p.locator('html').getAttribute('data-motion'),'false');assert.equal((await snapshot(p))['nutricost.v1'],foodBytes);
  await navigate(p,'settings');await p.locator('[data-feature=motion]').check();await p.locator('[data-feature=rainbow]').check();await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.documentElement.dataset.motion==='false');assert.equal(await p.locator('html').getAttribute('data-motion'),'false');assert.equal(await p.locator('html').getAttribute('data-rainbow'),'false');assert.equal(await p.locator('[data-feature=motion]').isDisabled(),true);assert.equal(await p.locator('[data-feature=rainbow]').isChecked(),false);
  await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForFunction(()=>document.documentElement.dataset.motion==='true');assert.equal(await p.locator('html').getAttribute('data-motion'),'true');await navigate(p,'dashboard');await p.screenshot({path:'test-results/home-390.png',fullPage:true});
  for(const tab of ['meals','catalog','inventory','settings']){await navigate(p,tab);await noOverflow(p)}
  await navigate(p,'meals');await p.screenshot({path:'test-results/meals-390.png',fullPage:true});

  // Visual release: compact views, persistent summary and independent presentation-only storage.
  const untouched=(await snapshot(p))['nutricost.v1'];
  await navigate(p,'dashboard');assert.equal(await p.locator('.nc-home-macro .nc-macro-food').count(),3);
  assert.equal(await p.locator('.nc-energy-heading svg').count(),1);await p.waitForTimeout(750);await p.screenshot({path:'test-results/home-390.png',fullPage:true});
  await navigate(p,'inventory');
  const stockGrid=p.locator('#inventory .nc-stock-horizontal');
  assert.equal(await stockGrid.getAttribute('data-layout'),'rows');
  assert.equal(await stockGrid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
  assert.equal(await p.locator('#inventory .nc-layout-picker').count(),0,'stock uses the fixed horizontal layout');
  const summary=p.locator('.nc-stock-summary-fold');
  assert.equal(await summary.evaluate(el=>el.open),false);
  await summary.locator('summary').click();
  assert.equal(await summary.evaluate(el=>el.open),true);
  await navigate(p,'dashboard');await navigate(p,'inventory');
  assert.equal(await summary.evaluate(el=>el.open),true);
  await summary.locator('summary').click();
  await noOverflow(p);await p.waitForTimeout(700);
  await p.screenshot({path:'test-results/inventory-390.png',fullPage:true});
  await navigate(p,'catalog');
  const grid=p.locator('#catalog .nc-compact-grid');
  const chooseLayout=layout=>p.locator('#catalog .nc-layout-picker [data-layout="'+layout+'"]').click();
  assert.equal(await grid.getAttribute('data-layout'),'mini');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3);
  const miniHeight=await grid.locator('.nc-food-card').first().evaluate(el=>el.getBoundingClientRect().height);
  await chooseLayout('cards');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
  const cardHeight=await grid.locator('.nc-food-card').first().evaluate(el=>el.getBoundingClientRect().height);
  assert(miniHeight<cardHeight,'mini cards must be shorter');
  await chooseLayout('rows');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
  await noOverflow(p);await p.reload();await p.evaluate(()=>document.getElementById('nc-release-overlay').hidden=true);
  await navigate(p,'catalog');assert.equal(await grid.getAttribute('data-layout'),'rows');
  await chooseLayout('mini');await p.waitForTimeout(700);
  await p.screenshot({path:'test-results/catalog-390.png',fullPage:true});
  await p.evaluate(()=>document.documentElement.dataset.ncTheme='ivory');await noOverflow(p);await p.screenshot({path:'test-results/light-catalog-390.png',fullPage:true});console.log('REVIEW_light:'+fs.readFileSync('test-results/light-catalog-390.png').toString('base64'));
  assert.equal((await snapshot(p))['nutricost.v1'],untouched,'presentation must not alter food bytes');

  const weightPage=await pageFor('reduce');
  await weightPage.goto(process.env.NUTRICOST_URL||'http://localhost:8137/');
  await weightPage.locator('#nc-release-overlay').evaluate(el=>el.hidden=true);
  assert.equal(await weightPage.locator('html').getAttribute('data-nc-theme'),'ivory');
  assert.equal(await weightPage.locator('.nc-today-meal summary strong').first().innerText(),'มื้อเช้า');
  await weightPage.locator('.nc-today-meal summary').first().click();
  assert(await weightPage.locator('.nc-today-meal .nc-food-row').first().isVisible());
  assert.equal(await weightPage.locator('#nc-weight-card').count(),0);
  await weightPage.context().close();
  assert.deepEqual(consoleErrors,[],'console/page errors');
  for(const name of ['home','catalog','inventory','meals'])console.log('REVIEW_'+name+':'+fs.readFileSync('test-results/'+name+'-390.png').toString('base64'));
  console.log('PASS: original storage byte preservation; baseline nutrition/cost; presets and favorites; search and create fold; card details/edit; picker units/categories; merge allocations and cross-lot cost; deletion fully restores stock; inventory adjustment; independent effect preferences; Reduce Motion; 390px layout; zero console errors.');
 }catch(error){if(activePage&&!activePage.isClosed()){fs.mkdirSync('test-results',{recursive:true});const shot=await activePage.screenshot({path:'test-results/failure.png',fullPage:true});console.log('SCREENSHOT_BASE64:'+shot.toString('base64'));console.log('STATE:'+JSON.stringify(await activePage.evaluate(()=>({tab,mealName,mealDate,merge:document.getElementById('nc-merge-notice')?.outerHTML}))));}throw error}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
