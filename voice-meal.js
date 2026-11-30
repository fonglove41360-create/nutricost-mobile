(function () {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const meals = /^(มื้อเช้า|มื้อกลางวัน|มื้อเย็น|ของว่าง|มื้อ [123]|หลังออกกำลังกาย)\s*/;
  const normalize = value => value.normalize('NFC').toLowerCase().replace(/\s+/g, '');
  const ingredientKey = value => normalize(value).replace(/^(?:\p{Extended_Pictographic}|[\uFE0F\u200D])+/u, '');
  const canonicalUnit = value => ({ 'กรัม': 'g', 'ก.': 'g', 'ฟ.': 'ฟอง' })[normalize(value)] || normalize(value);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn secondary';
  button.textContent = 'บันทึกมื้อด้วยเสียง';
  const stockButton = document.createElement('button');
  stockButton.type = 'button';
  stockButton.className = 'btn secondary';
  stockButton.textContent = 'เติมสต็อกด้วยเสียง';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const area = document.createElement('div');
  area.className = 'card';
  const purchaseExample = 'ซื้อเพิ่ม ไข่เป็ด 6 ฟอง ราคา 30 บาท';
  const example = 'บันทึกมื้อเช้า อกไก่ดิบ 100 กรัม กับไข่ไก่ 2 ฟอง';
  const transcript = document.createElement('p');
  const fallback = document.createElement('details');
  fallback.innerHTML = `<summary>ใช้ไมค์บนแป้นพิมพ์ iPhone</summary>
    <p>แตะช่องคำสั่ง แล้วแตะไมค์บนแป้นพิมพ์ พูดคำสั่งและตรวจข้อความก่อนบันทึก</p>
    <form><label for="voice-command">คำสั่งเสียง</label>
    <input id="voice-command" type="text" autocomplete="off" required>
    <button type="submit" class="btn">ส่งคำสั่ง</button></form>`;
  const field = fallback.querySelector('input');
  field.placeholder = example;
  area.append(button, stockButton, status, transcript, fallback);
  document.querySelector('main').before(area);

  const spokenNumbers = new Map(
    'ศูนย์ หนึ่ง สอง สาม สี่ ห้า หก เจ็ด แปด เก้า สิบ'.split(' ').map((word, value) => [word, value])
  );
  const quantitySource = '\\d+(?:\\.\\d+)?|' + [...spokenNumbers.keys()].join('|');
  const quantityPattern = new RegExp('^(.+?)(' + quantitySource + ')([^\\d]+?)$');
  const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const alternatives = values => [...new Set(values)].filter(Boolean)
    .sort((a, b) => b.length - a.length).map(escapePattern).join('|');

  function splitItems(text) {
    const units = alternatives(['กรัม', 'ก.', 'ฟ.', ...db.foods.map(entry => normalize(unit(entry)))]);
    const implicitBoundary = new RegExp(
      '(' + quantitySource + ')(' + units + ')(?!กับ|และ)(?=[^0-9,，+]+?(?:' + quantitySource + '))', 'g'
    );
    return normalize(text).replace(implicitBoundary, '$1$2,').split(/กับ|และ|[,，+]/);
  }

  function recordPurchase(command) {
    const pattern = new RegExp('^ซื้อเพิ่ม\\s*(.+?)\\s*(' + quantitySource +
      ')\\s*([^\\d]+?)\\s*ราคา\\s*(' + quantitySource + ')\\s*บาท(?:ถ้วน)?$');
    const match = command.match(pattern);
    if (!match) throw Error('พูดว่า ซื้อเพิ่ม ตามด้วยชื่อ จำนวน หน่วย และราคารวมเป็นบาท');
    const [, name, quantity, spokenUnit, totalPrice] = match;
    const qty = spokenNumbers.get(quantity) ?? Number(quantity);
    const price = spokenNumbers.get(totalPrice) ?? Number(totalPrice);
    const matches = db.foods.filter(entry => ingredientKey(entry.name) === ingredientKey(name));
    if (matches.length !== 1) throw Error('กรุณาเลือกชื่อวัตถุดิบที่มีอยู่และไม่ซ้ำในคลัง: ' + name);
    const [entry] = matches;
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) throw Error('จำนวนหรือราคาไม่ถูกต้อง');
    if (canonicalUnit(unit(entry)) !== canonicalUnit(spokenUnit)) throw Error('หน่วยของ ' + entry.name + ' คือ ' + unit(entry));
    const summary = entry.name + ' ' + num(qty) + ' ' + unit(entry) + ' ราคารวม ' + num(price) + ' บาท';
    if (!confirm('เพิ่มเข้าคลัง: ' + summary + '?')) return 'ยกเลิกการเพิ่มเข้าคลังแล้ว';
    if (localStorage.getItem(KEY) !== lastSavedData) throw Error('ข้อมูลคลังเปลี่ยนแล้ว กรุณาเปิด NutriCost ใหม่ก่อนบันทึก');
    show('inventory');
    const fields = ['lotFood', 'lotQty', 'lotPrice', 'lotExpiry'].map(id => document.getElementById(id));
    if (fields.some(field => !field)) throw Error('เปิดแบบฟอร์มเพิ่มล็อตไม่ได้');
    const [foodField, qtyField, priceField, expiryField] = fields;
    foodField.value = entry.id;
    qtyField.value = qty;
    priceField.value = price;
    expiryField.value = '';
    if (foodField.value !== String(entry.id)) throw Error('เลือกวัตถุดิบนี้ในคลังไม่ได้');
    const before = db.lots.length;
    const previousSave = lastSavedData;
    try { addLot(); }
    catch (error) {
      if (lastSavedData === previousSave) db.lots.splice(before);
      else return 'เพิ่มเข้าคลังแล้ว · ' + summary;
      throw error;
    }
    if (db.lots.length !== before + 1 || lastSavedData === previousSave) throw Error('เพิ่มเข้าคลังไม่สำเร็จ');
    return 'เพิ่มเข้าคลังแล้ว · ' + summary;
  }

  function record(text) {
    const command = text.replace(/[๐-๙]/g, digit => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit))).trim();
    if (command.startsWith('ซื้อเพิ่ม')) return recordPurchase(command);
    if (!command.startsWith('บันทึก')) throw Error('เริ่มคำสั่งด้วยคำว่า “บันทึก”');
    const spoken = command.slice('บันทึก'.length).trim();
    const meal = spoken.match(meals);
    if (!meal) throw Error('ระบุชื่อมื้อก่อนรายการอาหาร เช่น “บันทึกมื้อเช้า”');
    const items = splitItems(spoken.slice(meal[0].length)).map(item => {
      const match = item.match(quantityPattern);
      if (!match) throw Error('ระบุชื่อ ปริมาณ และหน่วยของทุกรายการ');
      const [, food, quantity, unit] = match;
      return { food, qty: spokenNumbers.get(quantity) ?? Number(quantity), unit };
    });
    return recordItems(meal[1], items);
  }

  function recordItems(meal, items) {
    if (localStorage.getItem(KEY) !== lastSavedData) throw Error('ข้อมูลคลังเปลี่ยนแล้ว กรุณาเปิด NutriCost ใหม่ก่อนบันทึก');
    const requested = new Map();
    for (const { food: name, qty, unit: spokenUnit } of items) {
      if (!Number.isFinite(qty) || qty <= 0) throw Error('ปริมาณต้องมากกว่า 0');
      const candidates = db.foods.filter(entry => ingredientKey(entry.name) === ingredientKey(name));
      const inStock = candidates.filter(entry => stock(entry.id) > 0);
      const matches = inStock.length ? inStock : candidates;
      if (!matches.length) throw Error('ไม่พบวัตถุดิบชื่อ ' + name.trim());
      if (matches.length !== 1) throw Error('พบชื่อ ' + name.trim() + ' มากกว่าหนึ่งรายการ กรุณาเลือกจากหน้ามื้ออาหาร');
      const [entry] = matches;
      if (canonicalUnit(unit(entry)) !== canonicalUnit(spokenUnit)) throw Error('หน่วยในคลังของ ' + entry.name + ' คือ ' + unit(entry));
      const total = (requested.get(entry.id) || 0) + qty;
      const available = stock(entry.id);
      if (total > available + 1e-7) throw Error(
        'สต็อก ' + entry.name + ' เหลือ ' + num(available) + ' ' + unit(entry) + ' แต่สั่ง ' + num(total) + ' ' + unit(entry)
      );
      requested.set(entry.id, total);
    }
    if (draft.length) throw Error('กรุณาจัดการมื้อที่กำลังแก้ไขก่อนบันทึกด้วยเสียง');
    const previous = { draft, mealDate, mealName };
    draft = Array.from(requested, ([foodId, qty]) => ({ foodId, qty }));
    mealDate = localDate();
    mealName = meal;
    // Use the existing save and stock-allocation path, independently of the form.
    const saved = commitMeal({ useForm: false, notify: false });
    if (!saved) {
      ({ draft, mealDate, mealName } = previous);
      throw Error('บันทึกมื้ออาหารไม่สำเร็จ');
    }
    return 'บันทึก' + meal + 'แล้ว — ' + Array.from(requested, ([id, qty]) => food(id).name + ' ' + num(qty) + ' ' + unit(food(id))).join(' และ ');
  }

  function submitCommand(command) {
    transcript.textContent = 'คำสั่งที่ได้รับ: ' + command;
    try {
      status.textContent = record(command);
      return true;
    } catch (error) {
      status.textContent = error.message;
      return false;
    }
  }

  fallback.querySelector('form').onsubmit = event => {
    event.preventDefault();
    if (submitCommand(field.value)) field.value = '';
  };

  if (!Recognition) {
    button.disabled = true;
    stockButton.disabled = true;
    status.textContent = 'หน้านี้เปิดไมค์โดยตรงไม่ได้ ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง';
    fallback.open = true;
    return;
  }

  const errors = {
    'not-allowed': 'ไม่ได้รับสิทธิ์ใช้ไมค์ในหน้านี้ ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง',
    'service-not-allowed': 'เบราว์เซอร์ไม่อนุญาตให้ถอดเสียง ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง',
    'audio-capture': 'เปิดไมค์ไม่สำเร็จ ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง',
    'no-speech': 'ยังไม่ได้ยินคำสั่ง ลองพูดใหม่หลังเห็นข้อความ “กำลังฟัง”',
    'network': 'บริการถอดเสียงเชื่อมต่อไม่ได้ ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง',
  };

  function listen(example) {
    let recognition;
    let finished = false;
    let receivedFinal = false;
    let timeout;
    const finish = () => {
      finished = true;
      clearTimeout(timeout);
      button.disabled = false;
      stockButton.disabled = false;
    };
    button.disabled = true;
    stockButton.disabled = true;
    transcript.textContent = '';
    field.value = '';
    status.textContent = 'กำลังขอเปิดไมค์…';
    try {
      recognition = new Recognition();
      recognition.lang = 'th-TH';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => {
        if (!finished) status.textContent = 'กำลังฟัง… พูดว่า “' + example + '”';
      };
      recognition.onresult = event => {
        if (finished || receivedFinal) return;
        const result = event.results[event.resultIndex];
        const command = result?.[0]?.transcript?.trim();
        if (!command) return;
        if (!result.isFinal) {
          transcript.textContent = 'กำลังถอดเสียง: ' + command;
          return;
        }
        receivedFinal = true;
        clearTimeout(timeout);
        // A single-shot session normally ends itself. Wait for the microphone
        // to release before allowing another tap.
        timeout = setTimeout(() => {
          if (finished) return;
          try { recognition.abort(); }
          finally { finish(); }
        }, 3000);
        if (!submitCommand(command)) {
          field.value = command;
          fallback.open = true;
        }
      };
      recognition.onerror = event => {
        if (finished) return;
        finish();
        if (receivedFinal) return;
        status.textContent = errors[event.error] || 'ถอดเสียงไม่สำเร็จ ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง';
        fallback.open = true;
      };
      recognition.onend = () => {
        if (finished) return;
        finish();
        if (receivedFinal) return;
        status.textContent = 'ไมค์หยุดแล้วโดยยังไม่ได้รับคำสั่ง ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง';
        fallback.open = true;
      };
      timeout = setTimeout(() => {
        finish();
        status.textContent = 'รอคำสั่งนานเกินไป ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง';
        fallback.open = true;
        recognition.abort();
      }, 15000);
      recognition.start();
    } catch {
      finish();
      status.textContent = 'เปิดไมค์ไม่สำเร็จ ลองใช้ไมค์บนแป้นพิมพ์ด้านล่าง';
      fallback.open = true;
    }
  }
  button.onclick = () => listen(example);
  stockButton.onclick = () => listen(purchaseExample);
})();
