/* Optional Siri Shortcut clipboard bridge for the installed PWA.
   Does not read clipboard until the user taps a button. No network transfer. */
(function(){
'use strict';
function setup(){
  const target=document.getElementById('meals');
  if(!target||document.getElementById('nc-siri-paste'))return;
  const wrap=document.createElement('div');
  wrap.id='nc-siri-paste';wrap.className='card';
  const title=document.createElement('strong');title.textContent='บันทึกอาหารจาก Siri';
  const info=document.createElement('p');info.className='muted';
  info.textContent='ให้คำสั่งลัด Siri คัดลอกคำพูดไว้ จากนั้นเปิด NutriCost บนหน้าจอโฮม แล้วแตะปุ่มนี้';
  const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.textContent='วางคำสั่งเสียงและตรวจสอบ';
  const fallback=document.createElement('textarea');fallback.rows=2;fallback.placeholder='หรือแตะค้างเพื่อวางข้อความที่ Siri คัดลอกไว้';fallback.style.cssText='display:block;width:100%;margin-top:10px';
  const manual=document.createElement('button');manual.type='button';manual.className='btn';manual.textContent='ตรวจสอบข้อความที่วาง';manual.style.marginTop='8px';
  const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');
  function submit(raw){
    raw=String(raw||'').trim();
    if(!raw){status.textContent='ยังไม่มีข้อความ กรุณาพูดกับ Siri หรือวางข้อความก่อน';return}
    if(raw.length>600){status.textContent='ข้อความยาวเกินไป';return}
    if(!confirm('ตรวจสอบคำสั่งก่อนบันทึกอาหาร:\n\n'+raw+'\n\nดำเนินการต่อ?'))return;
    // Reuse the existing strict food-name/unit/stock validation and meal writer.
    // The hash is handled only in the installed app's current storage context.
    location.hash='voice='+encodeURIComponent(raw);
  }
  btn.addEventListener('click',async()=>{
    try{
      if(!navigator.clipboard?.readText)throw Error('clipboard unavailable');
      const text=await navigator.clipboard.readText();
      fallback.value=text;submit(text);
    }catch(_){status.textContent='iPhone ไม่อนุญาตให้อ่านคลิปบอร์ดอัตโนมัติ กรุณาแตะค้างในช่องข้อความ เลือก วาง แล้วกดตรวจสอบ';fallback.focus()}
  });
  manual.addEventListener('click',()=>submit(fallback.value));
  wrap.append(title,info,btn,fallback,manual,status);
  target.prepend(wrap);
}
function init(){setup();const meals=document.getElementById('meals');if(meals)new MutationObserver(setup).observe(meals,{childList:true});}\nif(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
