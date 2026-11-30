(function () {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const meals = /^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|มื้อ [123]|หลังออกกำลังกาย)\s*/;
  const normalize = value => value.normalize('NFC').toLowerCase().replace(/\s+/g, '');
  const canonicalUnit = value => ({ 'กรัม': 'g', 'ก.': 'g', 'ฟ.': 'ฟอง' })[normalize(value)] || normalize(value);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn secondary';
  button.textContent = 'บันทึกมื้อด้วยเสียง';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const area = document.createElement('div');
  area.className = 'card';
  area.append(button, status);
  document.querySelector('main').before(area);

  function record(text) {
    if (localStorage.getItem(KEY) !== lastSavedData) throw Error('ข้อมูลคลังเปลี่ยนแล้ว กรุณาเปิด NutriCost ใหม่ก่อนบันทึก');
    const command = text.replace(/[๐-๙]/g, digit => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit))).trim();
    if (!command.startsWith('บันทึก')) throw Error('เริ่มคำสั่งด้วยคำว่า “บันทึก”');
    const spoken = command.slice('บันทึก'.length).trim();
    const meal = spoken.match(meals);
    if (!meal) throw Error('ระบุชื่อมื้อก่อนรายการอาหาร เช่น “บันทึกมื้อเช้า”');
    const items = spoken.slice(meal[0].length).trim().split(/\s*(?:กับ|และ|[,，+])\s*/);
    const requested = new Map();
    for (const item of items) {
      const match = item.match(/^(.+?)\s*(\d+(?:\.\d+)?)\s*([^\d]+?)\s*$/);
      if (!match) throw Error('ระบุชื่อ ปริมาณ และหน่วยของทุกรายการ');
      const [, name, quantity, spokenUnit] = match;
      const qty = Number(quantity);
      if (!Number.isFinite(qty) || qty <= 0) throw Error('ปริมาณต้องมากกว่า 0');
      const candidates = db.foods.filter(entry => normalize(entry.name) === normalize(name));
      if (candidates.length !== 1) throw Error('ระบุชื่อวัตถุดิบในคลังให้ตรงและไม่ซ้ำกัน: ' + name.trim());
      const entry = candidates[0];
      if (canonicalUnit(unit(entry)) !== canonicalUnit(spokenUnit)) throw Error('หน่วยในคลังของ ' + entry.name + ' คือ ' + unit(entry));
      const total = (requested.get(entry.id) || 0) + qty;
      if (total > stock(entry.id) + 1e-7) throw Error('สต็อกไม่พอสำหรับ ' + entry.name);
      requested.set(entry.id, total);
    }
    if (draft.length) throw Error('กรุณาจัดการมื้อที่กำลังแก้ไขก่อนบันทึกด้วยเสียง');
    const previous = { draft, mealDate, mealName };
    draft = Array.from(requested, ([foodId, qty]) => ({ foodId, qty }));
    mealDate = localDate();
    mealName = meal[1];
    // Use the existing save and stock-allocation path, independently of the form.
    const saved = commitMeal({ useForm: false, notify: false });
    if (!saved) {
      ({ draft, mealDate, mealName } = previous);
      throw Error('บันทึกมื้ออาหารไม่สำเร็จ');
    }
    return 'บันทึก' + meal[1] + 'แล้ว — ' + Array.from(requested, ([id, qty]) => food(id).name + ' ' + num(qty) + ' ' + unit(food(id))).join(' และ ');
  }

  if (!Recognition) {
    button.disabled = true;
    status.textContent = 'เบราว์เซอร์นี้ยังไม่รองรับการรับคำสั่งเสียง';
    return;
  }
  button.onclick = () => {
    const recognition = new Recognition();
    recognition.lang = 'th-TH';
    recognition.interimResults = false;
    recognition.continuous = false;
    button.disabled = true;
    status.textContent = 'พูด เช่น “บันทึกมื้อเช้า อกไก่ดิบ 100 กรัม กับไข่ไก่ 2 ฟอง”';
    recognition.onresult = event => {
      recognition.onresult = null;
      const transcript = event.results[0][0].transcript;
      try { status.textContent = record(transcript); }
      catch (error) { status.textContent = error.message; }
    };
    recognition.onerror = () => { status.textContent = 'รับเสียงไม่สำเร็จ กรุณาตรวจสิทธิ์ไมโครโฟนแล้วลองอีกครั้ง'; };
    recognition.onend = () => { button.disabled = false; };
    try { recognition.start(); }
    catch {
      button.disabled = false;
      status.textContent = 'เปิดไมโครโฟนไม่สำเร็จ';
    }
  };
})();
