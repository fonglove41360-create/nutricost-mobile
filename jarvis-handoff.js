(() => {
  const prefix = '#jarvis?';
  const mealNames = new Set([
    'มื้อเช้า', 'มื้อกลางวัน', 'มื้อเย็น', 'ของว่าง', 'มื้อ 1',
    'มื้อ 2', 'มื้อ 3', 'หลังออกกำลังกาย',
  ]);

  function handleHandoff() {
    if (!location.hash.startsWith(prefix)) return;
    const params = new URLSearchParams(location.hash.slice(prefix.length));
    history.replaceState(history.state, '', location.pathname + location.search);
    if (params.get('action') === 'summary') {
      show('dashboard');
      const meals = db.meals.filter(meal => meal.date === localDate());
      const sum = totals(meals.flatMap(meal => meal.lines));
      const values = [
        `NutriCost ${localDate()} · ${meals.length} มื้อ`,
        `พลังงาน ${num(sum.k)} kcal`,
        `โปรตีน ${num(sum.p)} g`,
        `คาร์บ ${num(sum.c)} g`,
        `ไขมัน ${num(sum.f)} g`,
        `ต้นทุน ${money(sum.cost)}`,
      ].join(' · ');
      const card = document.createElement('div');
      card.className = 'card';
      card.id = 'jarvis-summary';
      const summary = document.createElement('p');
      summary.textContent = values;
      const copy = document.createElement('button');
      copy.className = 'btn secondary small';
      copy.textContent = 'คัดลอกสรุป';
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(values);
          copy.textContent = 'คัดลอกแล้ว';
        } catch {
          copy.textContent = 'คัดลอกไม่ได้ แตะค้างที่ข้อความเพื่อเลือก';
        }
      };
      card.append(summary, copy);
      document.getElementById('dashboard').prepend(card);
      return;
    }
    if (params.get('action') !== 'meal') return;
    const name = params.get('food')?.trim().normalize('NFC');
    const qty = Number(params.get('qty'));
    const units = params.get('unit');
    const meal = params.get('meal');
    if (!name || name.length > 100 || !Number.isFinite(qty) || qty <= 0 ||
        !units || !mealNames.has(meal)) {
      alert('รายละเอียดมื้อจาก JARVIS ไม่ครบ');
      return;
    }
    if (draft.length) {
      alert('กรุณาบันทึกหรือล้างมื้อที่กำลังแก้ก่อนเปิดคำขอจาก JARVIS อีกครั้ง');
      return;
    }
    const matches = db.foods.filter(item => item.name.trim().normalize('NFC') === name);
    if (matches.length !== 1 || unit(matches[0]) !== units) {
      alert('กรุณาตรวจสอบชื่อและหน่วยวัตถุดิบในคลัง');
      return;
    }
    const item = matches[0];
    if (qty > stock(item.id) + 1e-7) {
      alert('สต็อกไม่เพียงพอ: ' + item.name);
      return;
    }
    mealDate = localDate();
    mealName = meal;
    draft = [{ foodId: item.id, qty }];
    show('meals');
  }

  window.addEventListener('hashchange', handleHandoff);
  handleHandoff();
})();
