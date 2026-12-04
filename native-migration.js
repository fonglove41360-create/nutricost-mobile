/* NutriCost native migration helper. Does not run in the hosted PWA. */
(function(){
  'use strict';
  if(!window.Capacitor?.isNativePlatform?.())return;
  const KEY='nutricost.v1';
  const required=['foods','lots','meals'];
  function validate(d){
    const errors=[];
    if(!d||typeof d!=='object'||Array.isArray(d))return ['ไฟล์ไม่ใช่ข้อมูล NutriCost'];
    for(const k of required)if(!Array.isArray(d[k]))errors.push('ไม่มีข้อมูล '+k);
    if(!d.goals||typeof d.goals!=='object')errors.push('ไม่มีเป้าหมายสารอาหาร');
    if(errors.length)return errors;
    const foods=new Set(),lots=new Set();
    d.foods.forEach((f,i)=>{
      if(!f||typeof f.id!=='string'||!f.id||typeof f.name!=='string'||!f.name.trim()||!Number.isFinite(f.base)||f.base<=0||foods.has(f.id))errors.push('วัตถุดิบรายการ '+(i+1)+' ไม่ถูกต้องหรือซ้ำ');
      else foods.add(f.id);
    });
    d.lots.forEach((l,i)=>{
      if(!l||typeof l.id!=='string'||!l.id||lots.has(l.id)||!foods.has(l.foodId)||!Number.isFinite(l.qty)||l.qty<=0||!Number.isFinite(l.used)||l.used<0||l.used>l.qty||!Number.isFinite(l.price)||l.price<0)errors.push('ล็อตรายการ '+(i+1)+' ไม่ถูกต้องหรือซ้ำ');
      else lots.add(l.id);
    });
    d.meals.forEach((m,i)=>{
      if(!m||typeof m.id!=='string'||!m.id||!Array.isArray(m.lines))errors.push('มื้อรายการ '+(i+1)+' ไม่ถูกต้อง');
      else m.lines.forEach((line,j)=>{
        if(!foods.has(line.foodId)||!Number.isFinite(line.qty)||line.qty<=0)errors.push('วัตถุดิบในมื้อ '+(i+1)+' บรรทัด '+(j+1)+' ไม่ถูกต้อง');
        (line.allocations||[]).forEach(a=>{if(!lots.has(a.lotId))errors.push('มื้ออ้างอิงล็อตที่ไม่มีอยู่')});
      });
    });
    for(const k of ['k','p','c','f'])if(!Number.isFinite(d.goals[k])||d.goals[k]<0)errors.push('เป้าหมาย '+k+' ไม่ถูกต้อง');
    return errors;
  }
  function mount(){
    const settings=document.getElementById('settings');
    if(!settings||!settings.children.length||document.getElementById('nc-native-import'))return;
    const section=document.createElement('div');
    section.id='nc-native-import';section.className='card';
    const title=document.createElement('h3');title.textContent='ย้ายข้อมูลจาก NutriCost เดิม';
    const help=document.createElement('p');help.textContent='เลือกไฟล์ JSON ที่สำรองจากแอปเดิม ระบบจะแสดงจำนวนรายการก่อนนำเข้า และจะไม่เปลี่ยนข้อมูลจนกว่าคุณยืนยัน';
    const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
    const status=document.createElement('p');status.setAttribute('role','status');
    const button=document.createElement('button');button.className='btn';button.textContent='ยืนยันนำเข้าข้อมูล';button.disabled=true;
    let candidate=null;
    input.addEventListener('change',async()=>{
      candidate=null;button.disabled=true;
      try{
        const file=input.files?.[0];if(!file)return;
        if(file.size>20*1024*1024)throw Error('ไฟล์ใหญ่เกิน 20 MB');
        const data=JSON.parse(await file.text()),errors=validate(data);
        if(errors.length)throw Error(errors.slice(0,4).join(' / '));
        const existing=localStorage.getItem(KEY);
        if(existing){const old=JSON.parse(existing);if((old.meals?.length||0)||(old.lots?.length||0))throw Error('แอปปลายทางมีข้อมูลอยู่แล้ว กรุณาสำรองข้อมูลปลายทางก่อน ไม่อนุญาตให้เขียนทับอัตโนมัติ');}
        candidate=data;
        status.textContent='ตรวจสอบผ่าน: วัตถุดิบ '+data.foods.length+' รายการ, ล็อต '+data.lots.length+' รายการ, มื้อ '+data.meals.length+' มื้อ';
        button.disabled=false;
      }catch(e){status.textContent='นำเข้าไม่ได้: '+e.message;}
    });
    button.addEventListener('click',()=>{
      if(!candidate)return;
      if(!confirm('ยืนยันย้ายข้อมูลจากไฟล์สำรองเข้าแอปนี้? ข้อมูลในไฟล์จะเป็นข้อมูลหลักของแอปใหม่'))return;
      try{
        const previous=localStorage.getItem(KEY);
        if(previous){const d=JSON.parse(previous);if((d.meals?.length||0)||(d.lots?.length||0))throw Error('พบข้อมูลปลายทางแล้ว จึงยกเลิกเพื่อป้องกันข้อมูลสูญหาย');}
        localStorage.setItem(KEY,JSON.stringify(candidate));
        status.textContent='นำเข้าสำเร็จ กรุณาปิดและเปิดแอปใหม่เพื่อโหลดข้อมูล';
        button.disabled=true;candidate=null;
      }catch(e){status.textContent='บันทึกไม่สำเร็จ: '+e.message;}
    });
    section.append(title,help,input,status,button);
    settings.append(section);
  }
  function init(){mount();const root=document.getElementById('settings');if(root)new MutationObserver(mount).observe(root,{childList:true});}\n  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
