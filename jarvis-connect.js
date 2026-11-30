(() => {
  const bridge = 'https://jarvis-voice-probe.fonglove41360.chatgpt.site';
  const allowedMeals = new Set(['มื้อเช้า', 'มื้อกลางวัน', 'มื้อเย็น', 'ของว่าง', 'มื้อ 1', 'มื้อ 2', 'มื้อ 3', 'หลังออกกำลังกาย']);
  const normalized = text => text.normalize('NFC').trim().toLowerCase();
  const canonicalUnit = text => {
    const value = normalized(text);
    return value === 'กรัม' || value === 'ก.' ? 'g' : value;
  };
  const area = document.createElement('div');
  area.className = 'card';
  area.innerHTML = '<button type="button" class="btn secondary">เชื่อม JARVIS กับคลังนี้</button><p role="status"></p>';
  document.querySelector('main').before(area);
  const button = area.querySelector('button');
  const status = area.querySelector('p');
  let popup, session, expiry, timer;
  const pending = new Map();

  function request(body) {
    return new Promise((resolve, reject) => {
      if (!popup || popup.closed) return reject(Error('แท็บ JARVIS ปิดแล้ว'));
      const requestId = crypto.randomUUID();
      const timeout = setTimeout(() => {
        pending.delete(requestId);
        reject(Error('JARVIS ยังไม่ตอบกลับ'));
      }, 5000);
      pending.set(requestId, response => {
        clearTimeout(timeout);
        if (response.status === 200) resolve(response.data);
        else reject(Error('JARVIS เชื่อมต่อไม่สำเร็จ'));
      });
      popup.postMessage({ type: 'nutricost-request', requestId, body }, bridge);
    });
  }

  function run(command) {
    if (localStorage.getItem(KEY) !== lastSavedData) throw Error('คลังถูกแก้ในอีกแท็บ กรุณาเปิด NutriCost ใหม่');
    if (command.action === 'inventory') {
      const items = db.foods.filter(entry => stock(entry.id) > 0);
      return JSON.stringify({
        inventory: items.slice(0, 75).map(entry => ({ name: entry.name.slice(0, 100), qty: stock(entry.id), unit: unit(entry).slice(0, 24) })),
        total: items.length,
      });
    }
    if (command.action !== 'save' || !allowedMeals.has(command.meal) ||
        !Array.isArray(command.items) || !command.items.length || command.items.length > 12) throw Error('คำสั่งไม่ครบ');
    if (db.jarvisReceipts?.[command.id]) return db.jarvisReceipts[command.id];
    if (draft.length) throw Error('มีมื้อที่กำลังแก้ไข');
    const requested = new Map();
    for (const item of command.items) {
      if (typeof item?.food !== 'string' || typeof item.unit !== 'string' ||
          !Number.isFinite(item.qty) || item.qty <= 0) throw Error('รายละเอียดวัตถุดิบไม่ครบ');
      const matches = db.foods.filter(entry => normalized(entry.name) === normalized(item.food));
      if (matches.length !== 1) throw Error('ตรวจสอบชื่อวัตถุดิบในคลัง: ' + item.food);
      const entry = matches[0];
      if (canonicalUnit(unit(entry)) !== canonicalUnit(item.unit)) throw Error('หน่วยไม่ตรงกับคลัง: ' + entry.name);
      const qty = (requested.get(entry.id) || 0) + item.qty;
      if (qty > stock(entry.id) + 1e-7) throw Error('สต็อกไม่พอ: ' + entry.name);
      requested.set(entry.id, qty);
    }
    const previous = { draft, mealDate, mealName };
    draft = [...requested].map(([foodId, qty]) => ({ foodId, qty }));
    mealDate = localDate();
    mealName = command.meal;
    const receipt = 'บันทึก' + mealName + 'แล้ว · ' + mealDate + ' · ' + draft.map(line => food(line.foodId).name.slice(0, 100) + ' ' + num(line.qty) + ' ' + unit(food(line.foodId))).join(' และ ');
    if (!commitMeal({ useForm: false, notify: false, jarvisReceipt: { id: command.id, text: receipt } })) {
      ({ draft, mealDate, mealName } = previous);
      throw Error('บันทึกไม่สำเร็จ');
    }
    return receipt;
  }

  function reset(message) {
    clearTimeout(expiry);
    clearTimeout(timer);
    session = null;
    popup?.close();
    popup = null;
    button.disabled = false;
    button.textContent = 'เชื่อม JARVIS กับคลังนี้';
    status.textContent = message;
  }

  async function poll(active) {
    if (active !== session) return;
    if (Date.now() >= active.expiresAt || popup?.closed) {
      reset('การเชื่อมต่อ JARVIS สิ้นสุดแล้ว');
      return;
    }
    try {
      if (!document.hidden && !draft.length) {
        const command = await request({ action: 'claim', token: active.token });
        if (active !== session) return;
        if (command) {
          let receipt;
          try { receipt = run(command); }
          catch (error) { receipt = 'คำสั่งไม่สำเร็จ · ' + error.message; }
          status.textContent = command.action === 'inventory' && !receipt.startsWith('คำสั่งไม่สำเร็จ')
            ? 'ส่งรายการคลังตามคำขอแล้ว' : receipt;
          await request({ action: 'receipt', token: active.token, id: command.id, receipt: receipt.slice(0, 16000) });
        }
      }
    } catch {
      if (active === session) status.textContent = 'JARVIS ขาดการเชื่อมต่อชั่วคราว กำลังลองใหม่';
    }
    if (active === session) timer = setTimeout(() => poll(active), 2000);
  }

  window.addEventListener('message', async event => {
    if (event.origin !== bridge || event.source !== popup) return;
    if (event.data?.type === 'nutricost-response') {
      const complete = pending.get(event.data.requestId);
      pending.delete(event.data.requestId);
      complete?.(event.data);
      return;
    }
    if (event.data?.type !== 'nutricost-ready' || session) return;
    clearTimeout(expiry);
    try {
      session = await request({ action: 'pair' });
      button.disabled = false;
      button.textContent = 'ยกเลิกการเชื่อมต่อ JARVIS';
      status.textContent = 'รหัสจับคู่ ' + session.code + ' · ใช้ได้ 15 นาที';
      poll(session);
    } catch (error) {
      reset(error.message);
    }
  });

  button.onclick = async () => {
    if (session) {
      const token = session.token;
      session = null;
      button.disabled = true;
      try { await request({ action: 'close', token }); }
      finally { reset('หยุดรับคำสั่งจาก JARVIS แล้ว'); }
      return;
    }
    if (!confirm('อนุญาตให้ JARVIS ขออ่านสต็อกและส่งคำสั่งบันทึกมื้อจริงในคลังนี้เป็นเวลา 15 นาทีหรือไม่')) return;
    popup = window.open(bridge + '/nutricost-connect/', '_blank');
    if (!popup) {
      status.textContent = 'เปิดแท็บจับคู่ไม่ได้ กรุณาอนุญาตให้เปิดแท็บใหม่';
      return;
    }
    button.disabled = true;
    status.textContent = 'กำลังเชื่อมต่อกับ JARVIS…';
    expiry = setTimeout(() => reset('แท็บ JARVIS ไม่ตอบกลับ กรุณาตรวจว่าเปิดและลงชื่อเข้าใช้แล้ว'), 30000);
  };
})();
