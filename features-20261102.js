/* NutriCost additive UI release. Food storage and nutrition formulas remain in index.html. */
'use strict';
function ncMergeMealLines(lines){
 const map=new Map();
 for(const line of lines){
  const old=map.get(line.foodId);
  if(!old){map.set(line.foodId,{...line,qty:Number(line.qty),cost:Number(line.cost)||0,allocations:(line.allocations||[]).map(a=>({...a}))});continue}
  old.qty+=Number(line.qty);old.cost+=Number(line.cost)||0;
  for(const a of line.allocations||[]){
   const allocation=old.allocations.find(x=>x.lotId===a.lotId);
   if(allocation){allocation.qty+=Number(a.qty);if(a.cost!=null||allocation.cost!=null)allocation.cost=(Number(allocation.cost)||0)+(Number(a.cost)||0)}
   else old.allocations.push({...a});
  }
 }
 return [...map.values()];
}
(function(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const enabled=name=>!reduced.matches&&ncFeatureEnabled(name,true);
 const $=(s,r=document)=>r.querySelector(s);
 const $$=(s,r=document)=>[...r.querySelectorAll(s)];
 let toastTimer,searchText='',mealQuery='',mealCategory='ทั้งหมด',chosenFood='',createOpen=false;
 function toast(message){
  let el=$('#nc-toast');if(!el){el=document.createElement('div');el.id='nc-toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.append(el)}
  (document.querySelector('dialog[open]')||document.body).append(el);el.textContent=String(message);el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),4500);
 }
 window.alert=toast;window.ncToast=toast;
 function applyEffects(){
  document.documentElement.dataset.motion=String(enabled('motion'));
  document.documentElement.dataset.rainbow=String(enabled('rainbow'));
  if(!enabled('motion')){$$('[data-nc-animate]').forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.removeAttribute('data-nc-animate')});$$('.nc-particle,.nc-tap-star').forEach(el=>el.remove())}
  if(!enabled('rainbow'))$$('.nc-tap-star').forEach(el=>el.remove());
 }
 applyEffects();reduced.addEventListener('change',()=>{applyEffects();if(tab==='settings')drawSettings()});
 const oldSettings=drawSettings;
 drawSettings=function(){
  oldSettings();
  const panel=document.createElement('div');panel.className='card nc-feature-settings';
  panel.innerHTML='<h2>การแสดงผล</h2>'+[['presets','แสดงมื้อประจำ','ซ่อนหรือแสดง โดยไม่ลบสูตรที่บันทึก'],['motion','แอนิเมชัน','การเคลื่อนไหว เมนู และการฉลอง'],['rainbow','เอฟเฟกต์สีรุ้ง','แสง ขอบการ์ด และประกายดาว']].map(([key,title,help])=>'<label class="nc-switch-row"><span><strong>'+title+'</strong><small>'+help+'</small></span><input type="checkbox" role="switch" data-feature="'+key+'" aria-label="'+title+'" '+((key==='presets'||!reduced.matches)&&ncFeatureEnabled(key,true)?'checked':'')+' '+(reduced.matches&&key!=='presets'?'disabled':'')+'></label>').join('')+(reduced.matches?'<p class="sub">ระบบเปิด Reduce Motion อยู่ แอนิเมชันและสีรุ้งจึงปิดอัตโนมัติ</p>':'');
  $('#settings').prepend(panel);decorateIcons($('#settings'));
  $$('[data-feature]',panel).forEach(input=>input.onchange=()=>{
   try{localStorage.setItem('nutricost.ui.'+input.dataset.feature+'.v1',String(input.checked));applyEffects()}
   catch(e){input.checked=!input.checked;toast('บันทึกการตั้งค่าไม่สำเร็จ')}
  });
 };

 function decorateIcons(root=document){
  const rules=[['ค้นหา','search'],['โปรตีน','p'],['คาร์บ','c'],['ไขมัน','f'],['พลังงาน','k'],['แคลอรี','k'],['ต้นทุน','money'],['ราคา','money'],['หมวด','grid'],['วัตถุดิบ','stock'],['คลัง','stock'],['วันที่','date'],['หมดอายุ','date'],['ค้นหา','search'],['มื้อ','meal'],['ตั้งค่า','settings']];
  $$('label,h2,h3,.nc-detail-grid small,.nc-card-more,.nc-extra-title',root).forEach(el=>{
   if(el.querySelector('svg')||el.querySelector('input,select,button'))return;
   const key=rules.find(([word])=>el.textContent.includes(word))?.[1];if(key){const first=el.firstChild;if(first?.nodeType===Node.TEXT_NODE)first.textContent=first.textContent.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u,'');el.insertAdjacentHTML('afterbegin',ncUiIcon(key));}
  });
 }
 function layoutPicker(grid,scope){
  const key='nutricost.ui.'+scope+'-layout.v1';
  let selected='mini';try{const value=localStorage.getItem(key);if(['mini','cards','rows'].includes(value))selected=value}catch(e){}
  const bar=document.createElement('div');bar.className='nc-layout-picker';bar.setAttribute('role','group');bar.setAttribute('aria-label','รูปแบบการแสดง'+(scope==='inventory'?'คลัง':'วัตถุดิบ'));
  function apply(){
   grid.dataset.layout=selected;
   $$('button',bar).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===selected)));
  }
  for(const [value,label,icon] of [['mini','จิ๋ว','mini'],['cards','การ์ด','grid'],['rows','รายการ','rows']]){
   const button=document.createElement('button');button.type='button';button.dataset.layout=value;button.innerHTML=ncUiIcon(icon)+'<span>'+label+'</span>';
   button.onclick=()=>{try{localStorage.setItem(key,value);selected=value;apply()}catch(e){toast('บันทึกรูปแบบไม่สำเร็จ')}};bar.append(button);
  }
  if(scope==='inventory'){
   const header=document.querySelector('#inventory .nc-stock-header'),buy=header?.querySelector('button');
   if(buy){
    const actions=document.createElement('div');actions.className='nc-stock-actions';actions.style.cssText='display:flex;align-items:center;gap:6px;flex-shrink:0;position:relative';
    const trigger=document.createElement('button');trigger.type='button';trigger.className='btn secondary small nc-layout-trigger';trigger.setAttribute('aria-label','เลือกรูปแบบคลัง');trigger.setAttribute('aria-expanded','false');trigger.style.cssText='padding:6px;min-width:36px;min-height:36px';
    function refresh(){trigger.innerHTML=ncUiIcon(({mini:'mini',cards:'grid',rows:'rows'})[selected])+' ▾'}
    function close(){bar.hidden=true;bar.style.display='none';trigger.setAttribute('aria-expanded','false')}
    buy.before(actions);actions.append(buy,trigger,bar);
    bar.style.cssText='position:absolute;right:0;top:100%;z-index:30;display:none;flex-direction:column;min-width:120px;margin:4px 0 0;padding:5px;background:var(--card,#fff);box-shadow:0 6px 18px #0002';
    close();refresh();
    trigger.onclick=()=>{if(!bar.hidden){close();return}bar.hidden=false;bar.style.display='flex';trigger.setAttribute('aria-expanded','true')};
    $$('button',bar).forEach(button=>button.addEventListener('click',()=>{refresh();close()}));
    header.style.cssText='display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:6px';
    header.firstElementChild.style.cssText='min-width:0;flex:1';
    const heading=header.querySelector('h2');if(heading)heading.style.fontSize='clamp(16px,5vw,22px)';
    buy.style.cssText='white-space:nowrap;padding:6px 8px;font-size:12px';
   }else grid.before(bar);
  }else grid.before(bar);
  apply();
 }
 function foldStockSummary(root){
  const title=$$('.nc-extra-title',root).find(el=>el.textContent.includes('สรุปคลัง'));
  const card=title?.closest('.nc-extra-card');if(!card)return;
  const fold=document.createElement('details');fold.className='nc-stock-summary-fold';fold.open=ncFeatureEnabled('inventory-summary',false);
  fold.innerHTML='<summary>'+ncUiIcon('stock')+'<span>สรุปคลัง</span><small>แตะเพื่อเปิด / ปิด</small></summary>';
  card.before(fold);title.remove();fold.append(card);
  fold.ontoggle=()=>{if(!fold.isConnected)return;try{localStorage.setItem('nutricost.ui.inventory-summary.v1',String(fold.open))}catch(e){toast('บันทึกการแสดงสรุปไม่สำเร็จ')}};
 }

 // Keep the original preset implementation and its storage key. Visibility is read at render time.
 const originalSaveIngredient=window.ncSaveIngredient;
 window.ncSaveIngredient=function(){const before=JSON.stringify(db.foods);originalSaveIngredient();if(before!==JSON.stringify(db.foods))$('#nc-food-dialog')?.close()};
 function closeFoodDialog(){
  const dialog=$('#nc-food-dialog');if(dialog?.open)dialog.close();
 }
 function openFood(f){
  closeFoodDialog();$('#nc-food-dialog')?.remove();
  const dialog=document.createElement('dialog');dialog.id='nc-food-dialog';dialog.className='nc-food-dialog';
  dialog.innerHTML='<div class="nc-dialog-title"><h2></h2><button type="button" class="btn secondary small" aria-label="ปิดรายละเอียด">ปิด ×</button></div><div class="nc-food-body"></div>';
  $('h2',dialog).innerHTML=ingredientName(f);$('.nc-dialog-title button',dialog).onclick=()=>dialog.close();
  const body=$('.nc-food-body',dialog);
  body.innerHTML='<p class="sub">'+esc(f.group)+' · ต่อ '+num(f.base)+' '+esc(unit(f))+'</p><div class="nc-detail-grid">'+[['พลังงาน',num(f.k)+' kcal'],['โปรตีน',num(f.p)+' g'],['คาร์บ',num(f.c)+' g'],['ไขมัน',num(f.f)+' g'],['น้ำตาล',f.sugar==null?'ยังไม่มีข้อมูล':num(f.sugar)+' g'],['โซเดียม',f.sodium==null?'ยังไม่มีข้อมูล':num(f.sodium)+' mg'],['ใยอาหาร',f.fiber==null?'ยังไม่มีข้อมูล':num(f.fiber)+' g'],['คงเหลือ',num(stock(f.id))+' '+esc(unit(f))]].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div><button type="button" class="btn full nc-detail-edit">แก้ไขวัตถุดิบ</button>';
  $('.nc-detail-edit',body).onclick=()=>{
   const editor=window.ncOpenIngredient(f.id);
   if(!editor)return toast('เปิดแบบฟอร์มไม่สำเร็จ');
   body.replaceChildren(editor);editor.classList.add('nc-active-editor');decorateIcons(editor);
   const cancel=editor.querySelector('button[onclick="ncCloseIngredient()"]');
   if(cancel){cancel.className='btn secondary';cancel.onclick=()=>{window.ncCloseIngredient();dialog.close()}}
   $('h2',dialog).textContent='แก้ไข '+f.name;
  };
  const purchases=db.lots.filter(l=>l.foodId===f.id).sort((a,b)=>String(b.created||'').localeCompare(String(a.created||'')));
  if(purchases.length){
   const panel=document.createElement('section');panel.style.cssText='margin-top:14px';const heading=document.createElement('h3');heading.textContent='แก้ไขราคาซื้อ';panel.append(heading);
   purchases.forEach(l=>{const row=document.createElement('div');row.style.cssText='padding:10px 0;border-bottom:1px solid #dfcde9';row.innerHTML='<div class="sub">'+esc(l.created?new Date(l.created).toLocaleDateString('th-TH'):'ไม่ระบุวันที่')+' · ซื้อ '+num(l.qty)+' '+esc(unit(f))+' · เหลือ '+num(remaining(l))+'</div><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>'+money(l.price)+'</strong><button type="button" class="btn secondary small">แก้ไขราคา</button></div>';
   row.querySelector('button').onclick=()=>{const raw=prompt('ราคาซื้อรวม (บาท) สำหรับ '+num(l.qty)+' '+unit(f),String(l.price));if(raw===null)return;const price=Number(raw);if(!raw.trim()||!Number.isFinite(price)||price<0||!(Number(l.qty)>0))return alert('กรุณากรอกราคาที่ถูกต้อง');if(price===Number(l.price))return;
   const changes=[];const old=l.price;try{l.price=price;for(const m of db.meals)for(const line of m.lines||[]){if(!Array.isArray(line.allocations))continue;const matches=line.allocations.filter(a=>a.lotId===l.id);if(!matches.length)continue;changes.push([line,line.cost,matches.map(a=>[a,a.cost])]);let delta=0;for(const a of matches){const next=Number(a.qty)*price/Number(l.qty);delta+=next-Number(a.cost||0);a.cost=next}line.cost=Number(line.cost||0)+delta}save()}catch(e){l.price=old;for(const [line,cost,allocs] of changes){line.cost=cost;for(const [a,v] of allocs)a.cost=v}return alert('บันทึกราคาไม่สำเร็จ')}dialog.close();drawInventory();openFood(f);toast('แก้ไขราคาซื้อแล้ว')};panel.append(row)});body.append(panel);
  }
  decorateIcons(dialog);document.body.append(dialog);dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>window.ncCloseIngredient?.(),{once:true});dialog.showModal();
 }
 const oldCatalog=drawCatalog;
 drawCatalog=function(){
  oldCatalog();
  const root=$('#catalog'),list=$('.list',root),form=$('#newName',root)?.closest('.card');
  if(!list||!form)return;
  // Reuse the current form and handlers, moving it out of the old hidden drawer.
  const fold=document.createElement('details');fold.className='nc-create-fold';fold.open=createOpen;
  fold.innerHTML='<summary>＋ เพิ่มวัตถุดิบใหม่</summary>';
  fold.append(form);form.style.display='block';form.querySelectorAll('.nc-catalog-edit').forEach(el=>el.remove());
  root.append(fold);fold.ontoggle=()=>{if(fold.isConnected)createOpen=fold.open};
  const createAction=root.querySelector('[data-action="add"]');
  if(createAction)createAction.onclick=()=>{fold.open=!fold.open;createOpen=fold.open;$('.nc-manage-options',root).hidden=true;if(fold.open)$('#newName',fold).focus()};
  const editAction=root.querySelector('[data-action="edit"]');if(editAction)editAction.onclick=()=>{root.querySelector('.nc-manage-options').hidden=true;toast('แตะการ์ดวัตถุดิบ แล้วเลือกแก้ไขได้เลย');document.getElementById('nc-catalog-query')?.focus()};
  const search=document.createElement('div');search.className='nc-catalog-search';
  search.innerHTML='<label for="nc-catalog-query">ค้นหาวัตถุดิบ</label><input id="nc-catalog-query" type="search" autocomplete="off" placeholder="พิมพ์ชื่อ เช่น อกไก่"><div class="sub nc-result-count" aria-live="polite"></div>';
  list.before(search);
  const input=$('input',search);input.value=searchText;
  // IDs are attached by the original renderer; duplicate names cannot open the wrong food.
  const filters=Array.from(root.querySelectorAll('.nc-groups button[data-main-filter]'));
  let selected=filters.find(b=>b.classList.contains('active'))?.dataset.mainFilter||'ทั้งหมด';
  function results(){
   const q=searchText.trim().toLocaleLowerCase('th');
   const foods=db.foods.filter(f=>(selected==='ทั้งหมด'||(window.ncIngredientMainGroup?.(f)||f.mainGroup||f.group)===selected)&&(!q||f.name.toLocaleLowerCase('th').includes(q)));
   list.className='list nc-compact-grid';list.replaceChildren();
   $('.nc-result-count',search).textContent=foods.length+' รายการ';
   for(const f of foods){
    const b=document.createElement('button');b.type='button';b.className='nc-food-card';b.dataset.foodId=f.id;b.dataset.ncCategory=window.ncIngredientMainGroup?.(f)||f.mainGroup||f.group||'';
    b.innerHTML=ingredientCategory(f)+'<strong>'+ingredientName(f)+'</strong><span class="nc-card-numbers">'+ncUiIcon('k')+num(f.k)+' <small>kcal</small><span>'+ncUiIcon('p')+num(f.p)+' g โปรตีน</span></span><small>ต่อ '+num(f.base)+' '+esc(unit(f))+' · คงเหลือ '+num(stock(f.id))+'</small><span class="nc-card-more">รายละเอียด ↗</span>';
    b.onclick=()=>openFood(f);list.append(b);
   }
   if(!foods.length){
    const empty=document.createElement('div');empty.className='nc-search-empty';
    empty.innerHTML='<p>ไม่พบวัตถุดิบ</p><button type="button" class="btn"></button>';
    $('button',empty).textContent=searchText.trim()?"เพิ่ม '"+searchText.trim()+"' เป็นวัตถุดิบใหม่":"เพิ่มวัตถุดิบใหม่";
    $('button',empty).onclick=()=>{fold.open=true;createOpen=true;$('#newName',fold).value=searchText.trim();$('#newName',fold).dispatchEvent(new Event('input',{bubbles:true}));$('#newName',fold).focus();fold.scrollIntoView({block:'nearest',behavior:enabled('motion')?'smooth':'auto'})};
    list.append(empty);
   }
   observeCards(list);
  }
  filters.forEach(b=>{b.onclick=()=>{selected=b.dataset.mainFilter;filters.forEach(x=>x.classList.toggle('active',x===b));window.ncSetCatalogCategory?.(selected);results()}});layoutPicker(list,'catalog');input.oninput=()=>{searchText=input.value;results()};results();decorateIcons(root);
 };
 const originalAdd=addFood;
 addFood=function(){
  const count=db.foods.length;originalAdd();
  if(db.foods.length>count){createOpen=false;searchText='';drawCatalog();toast('เพิ่มวัตถุดิบแล้ว')}
 };
 // Compact inventory: replace tile contents, retaining the current category filtering.
 const oldInventory=drawInventory;
 drawInventory=function(){
  oldInventory();const root=$('#inventory'),grid=$('.nc-stock-grid',root);foldStockSummary(root);
  if(grid){
   const foods=db.foods.filter(f=>stock(f.id)>0);
   const tiles=$$('.nc-stock-tile',grid);
   tiles.forEach((tile,i)=>{
    const f=foods[i];if(!f)return;
    const button=document.createElement('button');button.type='button';button.className='nc-food-card';button.style.display=tile.style.display;button.dataset.foodId=f.id;button.dataset.ncCategory=window.ncIngredientMainGroup?.(f)||f.mainGroup||f.group||'';
    const lots=db.lots.filter(l=>l.foodId===f.id&&remaining(l)>0),expiry=lots.map(l=>l.expiry).filter(Boolean).sort()[0];
    const available=stock(f.id);
    const portion=unit(f)==='ชุด'?1:Number(f.portion),valid=Number.isFinite(portion)&&portion>0,meals=valid?Math.floor(available/portion+1e-9):0,protein=Number(f.p||0)/Number(f.base||1)*(unit(f)==='g'||unit(f)==='ml'?100:1);
    button.dataset.protein=String(protein);
    const field=(label,value)=>'<span class="nc-stock-field"><span>'+label+'</span><b>'+value+'</b></span>';
    button.innerHTML='<span class="nc-stock-title"><strong>'+ingredientName(f)+'</strong>'+ingredientCategory(f)+'</span><span class="nc-stock-fields">'+field('คงเหลือ',num(available)+' '+esc(unit(f)))+field('กินครั้งละ',valid?num(portion)+' '+esc(unit(f)):'แตะเพื่อตั้งค่า')+field('กินได้อีก',valid?num(meals)+' มื้อ':'ยังไม่กำหนด')+field('ระยะเวลา (วันละ 1 มื้อ)',valid?num(meals)+' วัน':'—')+(expiry?field('หมดอายุ',esc(expiry)):'')+'</span>';
    button.onclick=()=>{if(unit(f)!=='ชุด'&&!(Number(f.portion)>0)){const raw=prompt('กิน '+f.name+' ครั้งละเท่าไหร่ ('+unit(f)+')');if(raw===null)return;const v=Number(raw);if(!raw.trim()||!Number.isFinite(v)||v<=0)return alert('กรุณากรอกปริมาณมากกว่า 0');const old=f.portion;f.portion=v;try{save()}catch(e){f.portion=old;return}drawInventory();return}openFood(f)};tile.replaceWith(button);
   });grid.className='nc-compact-grid nc-inventory-grid nc-stock-horizontal';Array.from(grid.children).sort((a,b)=>Number(b.dataset.protein||0)-Number(a.dataset.protein||0)).forEach(el=>grid.append(el));grid.dataset.layout='rows';observeCards(grid);
  }
  decorateIcons(root);
  const option=$('.nc-adjust-option',root);
  if(option){
   const trigger=document.createElement('button');trigger.type='button';trigger.className='btn secondary small nc-inventory-options';trigger.textContent='ตัวเลือก ⋯';trigger.setAttribute('aria-expanded','false');
   const menu=document.createElement('div');menu.className='nc-inventory-menu';menu.hidden=true;
   const action=document.createElement('button');action.type='button';action.className='btn secondary';action.textContent='ปรับยอดวัตถุดิบในคลัง';menu.append(action);
   option.before(menu);option.hidden=true;option.style.display='none';
   $('.nc-stock-header',root).append(trigger);
   trigger.onclick=()=>{menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden))};
   action.onclick=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');option.hidden=false;option.style.display='';option.open=true;option.scrollIntoView({block:'nearest',behavior:enabled('motion')?'smooth':'auto'})};
   const close=document.createElement('button');close.type='button';close.className='btn secondary small';close.textContent='ปิดการปรับยอด';close.onclick=()=>{option.hidden=true;option.style.display='none';option.open=false};option.append(close);
  }
 };
function ingredientIcon(f){
 const custom=String(f.name||'').match(/^\s*((?:\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)+)/u);if(custom)return '<span aria-hidden="true" style="font-size:25px;line-height:1;display:inline-block;vertical-align:middle">'+esc(custom[1])+'</span>';
 if((f.mainGroup||f.group)==='อาหารเซ็ต')return '<span aria-hidden="true" style="font-size:25px">🍱</span>';
 const name=String(f.name||'').toLowerCase();
 const svg=(body)=>'<svg aria-hidden="true" viewBox="0 0 32 32" width="28" height="28" style="display:inline-block;vertical-align:middle;flex:none">'+body+'</svg>';
 const egg=(x,y,scale)=>'<g transform="translate('+x+' '+y+') scale('+scale+')"><path d="M0 9C0 3 4 -5 8 -5S16 3 16 9a8 8 0 1 1-16 0" fill="#ead4aa" stroke="#a98157" stroke-width="1"/><g fill="#79513a"><circle cx="5" cy="2" r="1.6"/><circle cx="10" cy="6" r="1.3"/><circle cx="4" cy="11" r="1.5"/><circle cx="11" cy="13" r="1.8"/><circle cx="8" cy="-1" r="1"/></g></g>';
 if(/ไข่นกกระทา|quail egg/.test(name))return svg(egg(2,10,.85)+egg(15,7,.85));
 if(/อกไก่|chicken breast/.test(name))return svg('<path d="M4 20C1 14 7 4 16 3c8-1 13 4 12 11-1 8-10 15-18 14-4 0-6-3-6-8Z" fill="#efa69c" stroke="#b76e69" stroke-width="1.4"/><path d="M7 21c6-3 12-9 17-13M10 25c6-2 11-6 14-10" fill="none" stroke="#ffd0bd" stroke-width="2" stroke-linecap="round"/>');
 if(/หมู|pork/.test(name))return svg('<path d="M3 12C6 4 21 3 27 9c6 7-1 18-12 19C5 29 0 20 3 12Z" fill="#f3c4ae" stroke="#b98275" stroke-width="1.4"/><path d="M6 13c5-6 16-6 19-1 4 7-5 13-12 12-6 0-9-5-7-11Z" fill="#df8d8b"/><path d="M8 16l13-5M10 21l13-5" stroke="#f5b8a8" stroke-width="1.4"/>');
 const rules=[
 [/ไข่|egg/,'🥚'],[/ไก่|chicken/,'🍗'],[/เนื้อวัว|วัว|beef|สเต๊ก|สเต็ก/,'🥩'],[/แซลมอน|salmon|ปลา|fish/,'🐟'],[/กุ้ง|shrimp/,'🦐'],[/ปู|crab/,'🦀'],[/ปลาหมึก|squid/,'🦑'],[/กล้วย|banana/,'🍌'],[/แอปเปิ้ล|แอปเปิล|apple/,'🍎'],[/ส้ม|orange/,'🍊'],[/องุ่น|grape/,'🍇'],[/แตงโม/,'🍉'],[/สับปะรด/,'🍍'],[/มะม่วง/,'🥭'],[/สตรอว์เบอร์รี|สตรอเบอร์รี่/,'🍓'],[/อะโวคาโด/,'🥑'],[/มะเขือเทศ/,'🍅'],[/แครอท/,'🥕'],[/บรอกโคลี|บล็อกโคลี่|บร็อคโคลี่/,'🥦'],[/แตงกวา/,'🥒'],[/เห็ด/,'🍄'],[/มันฝรั่ง/,'🥔'],[/มันหวาน/,'🍠'],[/ข้าวโพด/,'🌽'],[/กระเทียม/,'🧄'],[/หอมใหญ่|หัวหอม/,'🧅'],[/พริก/,'🌶️'],[/ขนมปัง/,'🍞'],[/ข้าว|rice/,'🍚'],[/เส้น|พาสต้า|สปาเกตตี/,'🍝'],[/ชีส/,'🧀'],[/นม|โยเกิร์ต/,'🥛'],[/ถั่ว/,'🫘'],[/น้ำมัน/,'🫒'],[/เนย/,'🧈'],[/เกลือ/,'🧂'],[/น้ำผึ้ง/,'🍯']
 ];
 const found=rules.find(([re])=>re.test(name));
 const fallback={'ไข่':'🥚','เนื้อสัตว์':'🥩','โปรตีน':'🥩','ปลาและอาหารทะเล':'🐟','ผัก':'🥬','ผลไม้':'🍎','ข้าวและธัญพืช':'🍚','นมและผลิตภัณฑ์นม':'🥛','ไขมัน':'🫒','เครื่องปรุง':'🧂'};
 return '<span aria-hidden="true" style="font-size:25px;line-height:1;display:inline-block;vertical-align:middle">'+(found?found[1]:fallback[f.group]||fallback[f.mainGroup]||'🍽️')+'</span>';
}
function ingredientName(f){return '<span style="display:inline-flex;align-items:center;gap:6px;max-width:100%;vertical-align:middle">'+ingredientIcon(f)+'<span style="min-width:0;overflow-wrap:anywhere">'+esc(String(f.name).replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u,''))+'</span></span>';}
window.ncSharedIngredientName=ingredientName;
function ingredientCategory(f){
 const main=typeof ncIngredientMainGroup==='function'?ncIngredientMainGroup(f):(f.mainGroup||f.group);
 const groups={'โปรตีน':'โปรตีน','ไข่':'โปรตีน','เนื้อสัตว์':'โปรตีน','ปลาและอาหารทะเล':'โปรตีน','นมและผลิตภัณฑ์นม':'โปรตีน','ถั่วและผลิตภัณฑ์จากถั่ว':'โปรตีน','คาร์โบไฮเดรต':'คาร์โบไฮเดรต','ข้าวและธัญพืช':'คาร์โบไฮเดรต','หัวและอาหารประเภทแป้ง':'คาร์โบไฮเดรต','ขนมปังและเส้น':'คาร์โบไฮเดรต','วิตามิน':'วิตามิน','ผัก':'วิตามิน','ผลไม้':'วิตามิน','ไขมัน':'ไขมัน','น้ำมันและไขมัน':'ไขมัน','ถั่วและเมล็ดพืช':'ไขมัน','เครื่องปรุง':'เครื่องปรุง','ซอสและน้ำจิ้ม':'เครื่องปรุง','เครื่องเทศ':'เครื่องปรุง'};
 const group=main==='อาหารเซ็ต'?'อาหารเซ็ต':groups[main]||groups[f.group]||'อื่น ๆ';
 return '<span class="nc-card-category">'+esc(group)+'</span>';
}
function servingSummary(available,portion,measure){
 if(!Number.isFinite(portion)||portion<=0)return '<small style="font-weight:700;color:#71439a">จำนวนมื้อ: ยังไม่กำหนด<br>แตะเพื่อตั้งปริมาณต่อมื้อ</small>';
 const ratio=available/portion;
 const nearest=Math.round(ratio);
 const meals=Math.abs(ratio-nearest)<=Number.EPSILON*Math.max(1,ratio)*4?nearest:Math.floor(ratio);
 const leftover=available-meals*portion;
 const format=value=>Number(value.toPrecision(12)).toLocaleString('th-TH',{maximumFractionDigits:12});
 return '<small>ครั้งละ '+format(portion)+' '+esc(measure)+' · '+format(meals)+' มื้อเต็ม'+(leftover>Number.EPSILON*Math.max(available,portion)*4?' · เหลือ '+format(leftover)+' '+esc(measure):'')+'</small>';
}
 const oldMeals=drawMeals;
 drawMeals=function(){
  oldMeals();
  const root=$('#meals'),select=$('#addFood',root),qty=$('#eatQty',root);
  if(!select||!qty)return;
  select.hidden=true;
  const label=select.previousElementSibling;if(label?.tagName==='LABEL')label.textContent='ค้นหาและเลือกวัตถุดิบจากคลัง';
  const block=document.createElement('section');block.className='nc-meal-picker';
  block.innerHTML='<input id="nc-meal-query" type="search" aria-label="ค้นหาวัตถุดิบในคลัง" autocomplete="off" placeholder="ค้นหาชื่อวัตถุดิบ"><div class="nc-picker-groups" role="group" aria-label="หมวดที่มีในคลัง"></div><div class="nc-picker-results" aria-live="polite"></div><p class="sub nc-selected-food"></p>';
  select.after(block);
  const quantityCard=qty.closest('.nc-meal-v3-card');
  const sheet=document.createElement('dialog');sheet.className='nc-quantity-sheet';sheet.style.cssText='position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-width:100%;max-height:min(80dvh,650px);overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;border:2px solid #8353a5;border-radius:22px 22px 0 0;padding:18px 18px calc(24px + env(safe-area-inset-bottom));background:#fff4ff;color:#2b193c';
  const sheetTitle=document.createElement('div');sheetTitle.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px';
  const foodTitle=document.createElement('strong'),dismiss=document.createElement('button');dismiss.type='button';dismiss.className='btn secondary small';dismiss.textContent='ปิด ×';dismiss.onclick=()=>sheet.close();sheetTitle.append(foodTitle,dismiss);
  const quick=document.createElement('button');quick.type='button';quick.className='btn secondary small';quick.style.margin='8px 0';quick.onclick=()=>{const f=food(select.value);if(f&&Number(f.portion)>0)qty.value=f.portion};
  if(quantityCard){sheet.append(sheetTitle,quantityCard);qty.after(quick);quantityCard.style.cssText='display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;border:0!important;padding:0!important;margin:0!important;box-shadow:none!important;background:transparent!important';quantityCard.querySelector('.nc-meal-v3-step')?.remove();root.append(sheet)}
  function openQuantity(f){if(!quantityCard){qty.focus();return}foodTitle.innerHTML=ingredientName(f);quick.hidden=!(Number(f.portion)>0);quick.style.display=quick.hidden?'none':'';quick.textContent='ปริมาณประจำ '+num(f.portion||0)+' '+unit(f);qty.value=Number(f.portion)>0?f.portion:'';if(!sheet.open)sheet.showModal()}
  block.style.cssText='padding:0;margin:8px 0';
  const pickerCard=select.closest('.nc-meal-v3-card');if(pickerCard)pickerCard.style.cssText='padding:10px;border:0;box-shadow:none';
  $('.nc-selected-food',block).style.display='none';
  const availHint=$('#avail',root);if(availHint)availHint.style.display='none';

  const available=db.foods.filter(f=>stock(f.id)>0),getMain=f=>typeof window.ncIngredientMainGroup==='function'?window.ncIngredientMainGroup(f):(f.mainGroup||f.group),labels={'ทั้งหมด':'✨ ทั้งหมด','โปรตีน':'🥩 โปรตีน','คาร์โบไฮเดรต':'🍚 คาร์โบไฮเดรต','วิตามิน':'🥦 ผัก','ผลไม้':'🍎 ผลไม้','ไขมัน':'🥑 ไขมัน','อาหารเซ็ต':'🍱 อาหารเซ็ต','เครื่องปรุง':'🧂 เครื่องปรุง','อื่น ๆ':'📦 อื่น ๆ'},categories=['ทั้งหมด','โปรตีน','คาร์โบไฮเดรต','วิตามิน','ผลไม้','ไขมัน','อาหารเซ็ต','เครื่องปรุง',...(available.some(f=>getMain(f)==='อื่น ๆ')?['อื่น ๆ']:[])];
  if(!categories.includes(mealCategory))mealCategory='ทั้งหมด';
  if(!available.some(f=>f.id===chosenFood))chosenFood=available[0]?.id||'';
  select.value=chosenFood;select.dispatchEvent(new Event('change'));
  function chosenLabel(){const f=food(select.value);$('.nc-selected-food',block).textContent=f?'เลือก: '+f.name+' · ใส่ปริมาณเป็น '+unit(f):'ยังไม่มีวัตถุดิบในคลัง'}
  function results(){
   const items=available.filter(f=>(mealCategory==='ทั้งหมด'||getMain(f)===mealCategory)&&f.name.toLocaleLowerCase('th').includes(mealQuery.trim().toLocaleLowerCase('th')));
   const list=$('.nc-picker-results',block);list.replaceChildren();
   for(const f of items){
    const b=document.createElement('button');b.type='button';b.className='nc-picker-food';b.dataset.ncCategory=window.ncIngredientMainGroup?.(f)||f.mainGroup||f.group||'';b.setAttribute('aria-pressed',String(select.value===f.id));
    b.style.cssText='padding:8px 10px;min-height:52px;border-radius:10px;gap:8px';b.innerHTML='<span><strong>'+ingredientName(f)+'</strong><small>'+num(f.k)+' kcal / '+num(f.base)+' '+esc(unit(f))+'</small></span><span>'+num(stock(f.id))+' '+esc(unit(f))+'<small>คงเหลือ</small></span>';
    b.onclick=()=>{chosenFood=f.id;select.value=f.id;select.dispatchEvent(new Event('change'));chosenLabel();results();openQuantity(f)};
    list.append(b);
   }
   if(!items.length)list.innerHTML='<p class="sub">ไม่พบวัตถุดิบที่มีของในคลัง</p>';
  }
  const groupRoot=$('.nc-picker-groups',block);
  function groups(){groupRoot.replaceChildren();categories.forEach(g=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=labels[g]||g;b.setAttribute('aria-pressed',String(g===mealCategory));b.onclick=()=>{mealCategory=g;groups();results()};groupRoot.append(b)})}
  const search=$('#nc-meal-query',block);search.value=mealQuery;search.oninput=()=>{mealQuery=search.value;results()};groups();results();chosenLabel();
  // Current forms include multiple legacy meal selectors; only the live fields drive the notice.
  const notice=document.createElement('div');notice.id='nc-merge-notice';notice.className='notice';notice.setAttribute('role','status');
  const saveButton=root.querySelector('button[onclick="commitMeal()"]');saveButton?.before(notice);
  function mergeNotice(){
   const name=$('#nc-custom-meal',root)?.value.trim()||mealName;
   const date=$('#mealDate',root)?.value||mealDate;
   const match=db.meals.some(m=>m.date===date&&mealLabel(m.name)===mealLabel(name));
   notice.hidden=!match;notice.textContent='มี '+name+' ในวันที่ '+date+' แล้ว บันทึกครั้งนี้จะรวมเข้ามื้อเดิม และรวมวัตถุดิบที่ซ้ำกันอัตโนมัติ';
  }
  ['#mealName','#nc-custom-meal','#mealDate'].forEach(id=>{const field=$(id,root);field?.addEventListener('input',mergeNotice);field?.addEventListener('change',mergeNotice)});mergeNotice();
  const history=document.createElement('details');history.className='nc-meal-history';
  history.innerHTML='<summary>ประวัติมื้ออาหารและคืนสต็อก</summary><label for="nc-history-date">วันที่</label><input id="nc-history-date" type="date"><div class="list nc-history-list"></div>';
  root.append(history);const historyDate=$('input',history);historyDate.value=filterDate;
  function renderHistory(){
   filterDate=historyDate.value;const list=$('.nc-history-list',history);list.replaceChildren();
   for(const m of db.meals.filter(m=>m.date===filterDate)){
    const row=document.createElement('article');row.className='item';
    row.innerHTML='<strong>'+esc(mealLabel(m.name))+'</strong><p class="sub">'+num(totals(m.lines).k)+' kcal · '+money(totals(m.lines).cost)+'</p>'+mealFoodList(m.lines)+'<div class="actions"><button type="button" class="btn secondary small">☆ รายการโปรด</button><button type="button" class="btn danger small">ลบและคืนสต็อก</button></div>';
    const buttons=$$('button',row);buttons[0].onclick=()=>window.ncSaveFavorite(m.id);
    buttons[1].dataset.deleteMeal=m.id;buttons[1].onclick=()=>deleteMeal(m.id);list.append(row);
   }
   if(!list.children.length)list.innerHTML='<p class="sub">ไม่มีมื้ออาหารในวันที่เลือก</p>';
  }
  historyDate.onchange=renderHistory;renderHistory();decorateIcons(root);

 };
 const previousCommit=commitMeal;
 commitMeal=function(){
  const before=JSON.stringify(db.meals);previousCommit();
  if(before!==JSON.stringify(db.meals)){mealQuery='';chosenFood='';show('dashboard');celebrate();toast('บันทึกมื้ออาหารแล้ว พร้อมปรับยอดคลัง')}
 };
 // Retain favorites and statistics on the latest home renderer.
 const oldDashboard=drawDashboard;
 drawDashboard=function(){
  oldDashboard();
  const root=$('#dashboard');root.insertAdjacentHTML('beforeend','<details class="nc-home-extras"><summary>สถิติและรายการโปรด</summary><div id="nc-stats"></div><div id="nc-favorites"></div></details>');
  window.ncRenderStats?.();window.ncRenderFavorites?.();decorateIcons(root);
 };
 // Motion is decorative; model mutations stay synchronous and use the original actions.
 let observer;
 function observeCards(root=document){
  if(!observer)observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('nc-revealed');observer.unobserve(e.target)}},{threshold:.08});
  $$('.nc-food-card,.nc-home-hero,.nc-home-macro,.nc-home-meal',root).forEach((el,i)=>{el.style.setProperty('--nc-stagger',Math.min(i,8)*35+'ms');observer.observe(el)});
 }
 const oldRender=render;
 render=function(){oldRender();observeCards();animateProgress();};
 function animateProgress(){
  if(!enabled('motion'))return;
  $$('.progress span,.nc-stock-progress i',document.getElementById(tab)).forEach(el=>el.animate([{transform:'scaleX(0)',transformOrigin:'left'},{transform:'scaleX(1)',transformOrigin:'left'}],{duration:600,easing:'cubic-bezier(.2,.8,.2,1)'}));
  // Text-only numeric fields preserve their final value and accessibility label.
  $$('.nc-home-energy,.nc-home-macro b',document.getElementById(tab)).forEach(el=>{
   const node=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&/[0-9]/.test(n.textContent));if(!node)return;
   const final=node.textContent,value=Number(final.replace(/,/g,'').trim());if(!Number.isFinite(value))return;
   const begun=performance.now();el.setAttribute('aria-label',el.textContent);
   function step(now){if(!enabled('motion')||!el.isConnected){node.textContent=final;return}const t=Math.min(1,(now-begun)/650);node.textContent=t===1?final:num(value*(1-Math.pow(1-t,3)))+' ';if(t<1)requestAnimationFrame(step)}
   requestAnimationFrame(step);
  });
 }
 const originalShow=show;
 let transitionId=0;
 show=function(next){
  const previous=document.getElementById(tab),changing=tab!==next,id=++transitionId;
  if(changing&&enabled('motion')&&previous){
   // Clone only for the exit animation; hidden clone cannot submit actions or duplicate IDs.
   const ghost=previous.cloneNode(true);ghost.removeAttribute('id');$$('[id]',ghost).forEach(x=>x.removeAttribute('id'));ghost.inert=true;ghost.setAttribute('aria-hidden','true');ghost.classList.add('nc-exit-ghost');ghost.classList.remove('hidden');
   const box=previous.getBoundingClientRect();Object.assign(ghost.style,{top:box.top+'px',left:box.left+'px',width:box.width+'px'});document.body.append(ghost);
   ghost.animate([{opacity:.65,transform:'translateX(0)'},{opacity:0,transform:'translateX(-28px)'}],{duration:180,easing:'ease-out'}).finished.catch(()=>{}).finally(()=>ghost.remove());
  }
  originalShow(next);if(changing)window.scrollTo({top:0,behavior:'instant'});slideNav(next);
  if(changing&&enabled('motion')){const el=document.getElementById(next);el.dataset.ncAnimate='true';el.animate([{opacity:0,transform:'translateX(24px) scale(.985)'},{opacity:1,transform:'translateX(-3px) scale(1)'},{opacity:1,transform:'translateX(0) scale(1)'}],{duration:430,easing:'cubic-bezier(.2,.8,.2,1)'});}
 };
 let navBlob;
 function slideNav(next){
  const nav=$('.tabs'),button=$('.tabs [data-tab="'+next+'"]');if(!nav||!button)return;
  if(!navBlob){navBlob=document.createElement('span');navBlob.className='nc-nav-blob';navBlob.setAttribute('aria-hidden','true');nav.prepend(navBlob)}
  const x=button.offsetLeft,width=button.offsetWidth;
  navBlob.style.width=width+'px';navBlob.style.transform='translateX('+x+'px)';
 }
 addEventListener('resize',()=>slideNav(tab));
 function burst(x,y,count,kind){
  if(kind==='nc-particle'?!enabled('motion'):!enabled('rainbow'))return;
  for(let i=0;i<count;i++){
   const el=document.createElement('span');el.className=kind;el.textContent=kind==='nc-tap-star'?'✦':'';el.style.left=x+'px';el.style.top=y+'px';el.style.setProperty('--angle',i*360/count+'deg');el.style.setProperty('--hue',i*360/count);document.body.append(el);
   const a=i*2*Math.PI/count,d=kind==='nc-particle'?80+Math.random()*80:20+Math.random()*25;
   el.animate([{opacity:1,transform:'translate(0,0) rotate(0)'},{opacity:0,transform:'translate('+Math.cos(a)*d+'px,'+(Math.sin(a)*d+40)+'px) rotate(160deg)'}],{duration:kind==='nc-particle'?1000:600,easing:'ease-out'}).finished.catch(()=>{}).finally(()=>el.remove());
  }
 }
 function celebrate(){burst(innerWidth/2,Math.min(innerHeight*.4,300),24,'nc-particle')}
 document.addEventListener('pointerdown',e=>burst(e.clientX,e.clientY,5,'nc-tap-star'),{passive:true});
 let scrollPending=false;
 addEventListener('scroll',()=>{
  if(scrollPending||!enabled('rainbow'))return;scrollPending=true;
  requestAnimationFrame(()=>{document.documentElement.style.setProperty('--nc-scroll-hue',Math.round(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)*160)+'deg');scrollPending=false})
 },{passive:true});
 // Animate deletion only after the original confirmation and successful mutation.
 const originalDelete=deleteMeal;
 deleteMeal=function(id){
  const before=db.meals.length;let ghost;
  const button=$$('button[data-delete-meal],button[onclick^="deleteMeal("]').find(b=>b.dataset.deleteMeal===id||(b.getAttribute('onclick')||'').includes(id));
  if(enabled('motion')&&button){const row=button.closest('.item');if(row){ghost=row.cloneNode(true);const box=row.getBoundingClientRect();ghost.inert=true;ghost.classList.add('nc-exit-ghost');Object.assign(ghost.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px'});}}
  originalDelete(id);
  if(db.meals.length<before&&ghost){document.body.append(ghost);ghost.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'translateX(40px) scale(.95)'}],{duration:230}).finished.catch(()=>{}).finally(()=>ghost.remove())}
 };
 const oldAddDraft=addDraft;
 addDraft=function(){const count=draft.length;oldAddDraft();if(draft.length>count&&enabled('motion')){$$('.nc-easy-draft,.nc-meal-v3-line').slice(-1).forEach(el=>el.animate([{opacity:0,transform:'scale(.9) translateY(12px)'},{opacity:1,transform:'scale(1.02)'},{opacity:1,transform:'scale(1)'}],{duration:350}))}};
 show(tab);
})();
