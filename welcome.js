// Первый запуск: знакомство, подсказки по разделам и инструкция в Блокноте.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element;
  var WELCOME_KEY = 'uchet-finansov-welcome';
  var TIPS_KEY = 'uchet-finansov-tips';
  var GUIDE_KEY = 'uchet-finansov-guide';

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* не критично */ } }

  // Есть ли у человека свои записи (инструкция не считается).
  function hasData() {
    return ['operations', 'debts', 'savings', 'tasks', 'notes'].some(function (name) {
      var s = Common.stores[name];
      return s && s.items.some(function (x) { return !x.guide; });
    });
  }

  // ---------- Инструкция в Блокноте ----------

  // Версия текста инструкции: при увеличении у всех обновляется запись в Блокноте.
  var GUIDE_VERSION = '4';
  var GUIDE = [
    'Коротко, как пользоваться приложением. Эту запись можно удалить: вернуть её можно в Настройках (шестерёнка вверху) → «Инструкция».',
    'Голосу нужен интернет и браузер Chrome. Нажмите микрофон, скажите фразу и нажмите «Готово». Всё остальное работает без интернета.',
    '',
    '🏠 ГЛАВНАЯ — доходы и расходы',
    'Нажмите «Сказать» и назовите траты с суммами: «яйца 250 рублей, стрижка 1500, бензин 2000». Можно назвать сразу категорию: «продукты 2570 рублей, расход транспорт 1700 рублей». Нажмите «Готово» — каждая трата запишется в историю отдельно и попадёт в свою категорию.',
    'Доход скажите так: «зарплата 50 тысяч», «ЗП 85 тысяч рублей», «приход от мамы 5000», «поступление 15 тысяч рублей».',
    'Под микрофоном видно, что записано. Если голос ошибся, нажмите «Отменить эти записи».',
    'Исправить запись можно кнопкой ✎ в истории, удалить — кнопкой ×. Незнакомое слово попадает в «Другое», категорию можно сменить там же.',
    'Без голоса: плюсик «+» внизу справа → заполните сумму, дату и категорию → «Сохранить». Кнопка ✎ в истории открывает то же окно.',
    'Вверху — остаток и доходы с расходами за месяц. В истории сразу видны последние 10 записей, остальные — под «Показать ещё». Можно выбрать месяц, показать только расходы или доходы и найти запись по слову или сумме.',
    '',
    '💳 ДОЛГИ — платежи месяца и кто должен вам',
    'Здесь ваши обязательные платежи на месяц и суммы, которые должны вам. Сверху видно, сколько ещё осталось оплатить в этом месяце.',
    'Кнопкой «+» запишите счета месяца (квартплата, связь, садик), кредиты и долги наличными. Можно голосом по схеме: кому — сумма — за что — дата — как платить. Например: «ВТБ 2200 рублей платёж по кредиту 20 декабря ежемесячно на 6 месяцев» или «ЖКХ 7590 рублей ком. услуги до 25 декабря». После голоса проверьте поля и нажмите «Добавить».',
    'Ежемесячный платёж (например, кредит на 9 месяцев) сам переходит на следующий месяц, вносить его заново не нужно. Счёт, который приходит каждый месяц без конца, отметьте «Бессрочно» или скажите «каждый месяц».',
    'Оплатили — поставьте галочку: расход сам появится на Главной. Сняли галочку — запись из истории уберётся. Кредит можно погасить целиком кнопкой «Закрыть досрочно».',
    'Если вы дали в долг, запишите и это: «Дала в долг Пете 3500 рублей на подарок маме, вернёт 28 декабря» или «Ольга должна мне 3000 до 25 декабря». Вернули — поставьте галочку, и сумма появится в доходах.',
    'Внизу — история по месяцам: сколько было платежей, сколько оплачено и сколько осталось. Нажмите на месяц, чтобы увидеть все записи.',
    '',
    '💎 НАКОПЛЕНИЯ — сколько отложено и где',
    'Нажмите «+» внизу и укажите, где и сколько лежит: банк, наличные, карта, вклад. Общая сумма складывается сама. Убрали место или поставили 0 — общая сумма уменьшится.',
    'Голосом: «у меня 300 тысяч, из них 150 тысяч в банке и 150 тысяч наличными», «сняла 20 тысяч с карты», «положила 10 тысяч на вклад», «внесла на карту 35 тысяч рублей». Порядок слов любой: «5000 наличные сняла» тоже поймётся. Проверьте суммы и нажмите «Сохранить».',
    'Каждое изменение видно в «Истории изменений»: последние 8 сразу, остальные под «Показать ещё».',
    'Когда накоплений становится больше, появляются алмазы 💎: +1, а если прибавилось 10 000 ₽ и больше — +2. Нажмите на значок, чтобы увидеть звания.',
    '',
    '📊 АНАЛИТИКА — куда уходят деньги',
    'Период (месяц, год, всё время) выбирается вверху, месяцы листаются стрелками или свайпом по кольцу. Нажмите на категорию, чтобы увидеть её траты.',
    'Здесь же ваши сбережения. Средние траты в день и подушка безопасности (на сколько месяцев хватит накоплений) появятся, когда накопятся записи за 3 полных месяца.',
    '',
    '✅ ДЕЛА — список дел и напоминания',
    'Кнопка с карандашом внизу: впишите или скажите дело. Можно вести весь список, чтобы ничего не забыть.',
    'Чтобы получить напоминание, нажмите «Добавить напоминание», выберите дату, время и повтор: один раз, каждый день, по дням недели (например, спортзал во вторник и пятницу), раз в неделю, месяц или год.',
    'Напоминание появляется, пока приложение открыто. Пропущенные покажутся при следующем открытии.',
    '',
    '📒 БЛОКНОТ — записи, списки, дневник',
    'Переключатель «Дела | Блокнот» вверху вкладки «Дела». Кнопка с карандашом создаёт запись: текст, пункты с галочкой, фото и голос.',
    'Фон записи меняется кнопкой с палитрой в любой момент. По умолчанию фон новой записи меняется сам по очереди.',
    'Записи можно вести по темам, как личный дневник или ежедневник: укажите в названии дату (например, «03.12.2026» или «25 февраля»). Поиск находит и по словам, и по названиям.',
    'Удержите запись или нажмите «Выбрать», чтобы закрепить её наверху или удалить. Кнопка «Поделиться» отправляет текст и фото.',
    '',
    '⚙ НАСТРОЙКИ — шестерёнка вверху',
    'Тема: светлая, тёмная или как в телефоне. Резервная копия, эта инструкция, знакомство с приложением, политика конфиденциальности и удаление всех данных.',
    '',
    '🔒 ВАШИ ДАННЫЕ',
    'Записи хранятся только в этом браузере на этом устройстве. Никто, кроме вас, их не видит.'
  ];
  var GUIDE_CHECKS = [
    'Раз в месяц сохраняйте копию: Настройки → Резервная копия → «Сохранить копию в файл».',
    'Новый телефон: сохраните копию, перенесите файл и нажмите «Восстановить из файла».'
  ];

  function guideBlocks() {
    return GUIDE.map(function (text) { return { kind: 'text', text: text }; })
      .concat(GUIDE_CHECKS.map(function (text) { return { kind: 'check', text: text, done: false }; }));
  }

  function ensureGuide() {
    var store = Common.stores.notes;
    var found = store.items.filter(function (n) { return n.guide; })[0];
    if (found) return found;
    var now = Date.now();
    var note = {
      id: 'guide-' + Common.newId(), created: now, updated: now, title: '📖 Инструкция', bg: 1, pinned: true, guide: true,
      blocks: guideBlocks()
    };
    if (!store.update(function (items) { return items.concat(note); })) return null;
    Notes.render();
    return note;
  }

  // ---------- Знакомство ----------
  // Пошагово по разделам: человек сразу вносит свои первые записи, а в конце видит результат.
  // Любой шаг можно пропустить.

  var MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"></path></svg>';
  var BLOB = '<path d="M30 120C10 70 60 20 120 26s110 20 104 80-70 86-130 74S44 150 30 120z" fill="#E2F1F4"/>';
  var ART = {
    home: BLOB + '<rect x="70" y="40" width="100" height="120" rx="18" fill="#16263F"/><rect x="86" y="62" width="20" height="20" rx="6" fill="#79E0A8"/><rect x="114" y="68" width="42" height="8" rx="4" fill="#7F93AE"/><rect x="86" y="96" width="20" height="20" rx="6" fill="#79E0A8"/><rect x="114" y="102" width="32" height="8" rx="4" fill="#7F93AE"/><circle cx="170" cy="140" r="34" fill="#0B7285" stroke="#fff" stroke-width="6"/><rect x="163" y="120" width="14" height="26" rx="7" fill="#fff"/><path d="M154 140a16 16 0 0 0 32 0M170 156v6" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="48" cy="60" r="14" fill="#FFD774"/><text x="48" y="66" text-anchor="middle" font-size="16" font-weight="700" fill="#16263F">₽</text><circle cx="210" cy="56" r="10" fill="#79E0A8"/>',
    debts: BLOB + '<rect x="56" y="36" width="128" height="132" rx="16" fill="#fff" stroke="#C9D3DF" stroke-width="3"/><rect x="56" y="36" width="128" height="30" rx="16" fill="#0B7285"/><rect x="56" y="52" width="128" height="14" fill="#0B7285"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return '<rect x="' + (72 + i % 4 * 26) + '" y="' + (80 + Math.floor(i / 4) * 24) + '" width="18" height="16" rx="4" fill="' + (i === 5 ? '#79E0A8' : '#E2F1F4') + '"/>'; }).join('') +
      '<circle cx="186" cy="150" r="28" fill="#79E0A8" stroke="#fff" stroke-width="5"/><path d="M174 150l8 8 16-17" stroke="#16263F" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    savings: BLOB + '<ellipse cx="120" cy="150" rx="70" ry="14" fill="#C9D3DF"/>' +
      [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect x="80" y="' + (136 - i * 14) + '" width="80" height="14" rx="7" fill="' + (i % 2 ? '#79E0A8' : '#4FC98A') + '"/>'; }).join('') +
      '<path d="M178 40l16 18-16 18-16-18z" fill="#7ADCF0" stroke="#0B7285" stroke-width="3" stroke-linejoin="round"/><path d="M52 70l10 11-10 11-10-11z" fill="#B5F5D2" stroke="#0B7285" stroke-width="3" stroke-linejoin="round"/>',
    analytics: BLOB + '<circle cx="110" cy="100" r="56" fill="none" stroke="#E2F1F4" stroke-width="26"/><circle cx="110" cy="100" r="56" fill="none" stroke="#0B7285" stroke-width="26" stroke-dasharray="230 400" transform="rotate(-90 110 100)"/><circle cx="110" cy="100" r="56" fill="none" stroke="#79E0A8" stroke-width="26" stroke-dasharray="70 400" stroke-dashoffset="-232" transform="rotate(-90 110 100)"/><rect x="180" y="110" width="16" height="50" rx="5" fill="#0B7285"/><rect x="202" y="86" width="16" height="74" rx="5" fill="#79E0A8"/>',
    tasks: BLOB + '<rect x="40" y="44" width="100" height="120" rx="14" fill="#fff" stroke="#C9D3DF" stroke-width="3" transform="rotate(-6 90 104)"/><rect x="58" y="74" width="16" height="16" rx="5" fill="#0B7285" transform="rotate(-6 90 104)"/><rect x="82" y="78" width="44" height="8" rx="4" fill="#C9D3DF" transform="rotate(-6 90 104)"/><rect x="58" y="104" width="16" height="16" rx="5" fill="#E2F1F4" stroke="#0B7285" stroke-width="2" transform="rotate(-6 90 104)"/><rect x="82" y="108" width="34" height="8" rx="4" fill="#C9D3DF" transform="rotate(-6 90 104)"/><rect x="118" y="56" width="96" height="116" rx="14" fill="#E9F2FA" stroke="#9DBFDC" stroke-width="3" transform="rotate(6 166 114)"/><text x="166" y="112" text-anchor="middle" font-size="40" transform="rotate(6 166 114)">📖</text>'
  };

  var STEPS = ['home', 'debts', 'savings', 'result', 'tasks'];
  var step = 0, homeDone = false, autoNext = null;
  var fields = {}; // поля текущего шага

  function setError(text) {
    $('welcomeError').textContent = text || '';
    $('welcomeError').hidden = !text;
  }

  function capital(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

  // Поле, которое можно заполнить голосом или руками.
  function voiceField(name, label, placeholder, onSpoken) {
    var box = element('div', 'wf');
    var id = 'wf-' + name;
    var l = element('label', '', label);
    l.htmlFor = id;
    box.appendChild(l);
    var row = element('div', 'wf-row');
    var area = element('textarea');
    area.id = id;
    area.rows = 2;
    area.maxLength = 300;
    area.placeholder = placeholder;
    row.appendChild(area);
    var mic = element('button', 'mic mini');
    mic.type = 'button';
    mic.setAttribute('aria-pressed', 'false');
    mic.innerHTML = MIC_SVG; // своя картинка из констант выше
    var micLabel = element('span', 'visually-hidden', 'Сказать');
    mic.appendChild(micLabel);
    row.appendChild(mic);
    box.appendChild(row);
    var status = element('p', 'status wf-status', 'Нажмите на микрофон и скажите или напишите.');
    status.setAttribute('role', 'status');
    box.appendChild(status);
    var cancel = element('button', 'link', 'Отмена');
    cancel.type = 'button';
    cancel.hidden = true;
    box.appendChild(cancel);
    Voice.create({
      button: mic, label: micLabel, status: status, cancel: cancel,
      stopHint: 'нажмите на микрофон ещё раз',
      getText: function () { return area.value; },
      setText: function (text) { area.value = text; },
      silence: function () { return 6000; },
      onDone: function (text) {
        area.value = text;
        setError('');
        return onSpoken ? onSpoken(text) : { text: 'Проверьте текст и нажмите «Дальше».' };
      }
    });
    fields[name] = area;
    return box;
  }

  // ---------- Шаг 1: трата и доход ----------

  function saveHome(text) {
    var items = Parser.parseMany(text);
    if (!items.length) return false;
    var now = Date.now(), day = Common.today();
    var ops = items.map(function (item, i) {
      return { id: Common.newId(), created: now + i, type: item.type, kopecks: Math.round(item.amount * 100),
        category: item.category, comment: capital(item.text).slice(0, 200), date: day };
    }).filter(function (op) { return op.kopecks > 0 && op.kopecks <= 100000000000; });
    if (!ops.length || !Common.stores.operations.update(function (list) { return list.concat(ops); })) return false;
    document.dispatchEvent(new Event('operations-changed'));
    showSaved(ops);
    return true;
  }

  function showSaved(ops) {
    Voice.stop();
    homeDone = true;
    fields = {};
    paintHead('home', 'Готово! Это уже в истории', 'Так будет выглядеть каждая запись на Главной.');
    var body = $('welcomeBody');
    body.textContent = '';
    var list = element('ul', 'welcome-saved');
    ops.forEach(function (op) {
      var li = element('li');
      li.appendChild(element('span', '', Common.icon(op) + ' ' + op.category));
      li.appendChild(element('strong', op.type, (op.type === 'income' ? '+' : '−') + Common.formatMoney(op.kopecks)));
      list.appendChild(li);
    });
    body.appendChild(list);
    body.appendChild(element('p', 'welcome-ok', '✓ Записано. Дальше — через 3 секунды…'));
    clearTimeout(autoNext);
    autoNext = setTimeout(function () { go(1); }, 3000);
  }

  // ---------- Шаг 2: платёж и долг ----------

  function debtFrom(text, lent) {
    var r = Parser.parseDebt(text, Common.today());
    var direction = lent ? 'lent' : (r.direction || 'owe');
    var who = r.who || (lent ? 'Мне должны' : 'Платёж');
    var monthly = null, kopecks, due = r.date || '';
    if (r.monthly || (r.endless && r.payment)) {
      var pay = Math.round((r.payment || r.sum || 0) * 100);
      if (!pay) return null;
      var count = r.endless ? null : (r.count || null);
      monthly = { kopecks: pay, count: count };
      kopecks = count ? (r.sum ? Math.round(r.sum * 100) : pay * count) : pay;
      if (!count) monthly.count = null;
      due = due || Common.today();
    } else {
      if (!r.sum) return null;
      kopecks = Math.round(r.sum * 100);
    }
    if (!Number.isSafeInteger(kopecks) || kopecks <= 0) return null;
    return { id: Common.newId(), created: Date.now(), direction: direction, who: who, kopecks: kopecks,
      currency: r.currency || 'RUB', comment: r.comment || '', due: due, monthly: monthly, payments: [], closed: false };
  }

  function saveDebts() {
    var list = [];
    var pairs = [['pay', false], ['lent', true]];
    for (var i = 0; i < pairs.length; i++) {
      var text = fields[pairs[i][0]].value.trim();
      if (!text) continue;
      var d = debtFrom(text, pairs[i][1]);
      if (!d) return 'Не нашла сумму в «' + text + '». Допишите её, например «ЖКХ 6000 до 20 числа».';
      list.push(d);
    }
    if (list.length && !Common.stores.debts.update(function (items) { return items.concat(list); })) return 'Не удалось записать.';
    return '';
  }

  // ---------- Шаг 3: накопления ----------

  function placeRow(name) {
    var row = element('div', 'place-row');
    var n = element('input');
    n.type = 'text';
    n.maxLength = 40;
    n.placeholder = name;
    n.setAttribute('aria-label', 'Где лежат');
    var sum = element('input');
    sum.type = 'text';
    sum.inputMode = 'decimal';
    sum.placeholder = '0 ₽';
    sum.setAttribute('aria-label', 'Сумма');
    row.appendChild(n);
    row.appendChild(sum);
    $('welcomePlaces').appendChild(row);
    return row;
  }

  function saveSavings() {
    var places = [];
    var rows = Array.from($('welcomePlaces').children);
    for (var i = 0; i < rows.length; i++) {
      var name = rows[i].children[0].value.trim() || rows[i].children[0].placeholder;
      var text = rows[i].children[1].value.trim();
      if (!text) continue;
      var k = Common.parseAmount(text);
      if (k === null) return 'Проверьте сумму: например 15000 или 99,90.';
      places.push({ name: name, kopecks: k });
    }
    if (!places.length) return '';
    var store = Common.stores.savings;
    var last = store.items.slice().sort(function (a, b) { return a.created - b.created; }).pop();
    var merged = last ? last.places.filter(function (p) {
      return !places.some(function (x) { return x.name === p.name; });
    }).concat(places) : places;
    var before = last ? last.total : 0;
    var total = merged.reduce(function (s, p) { return s + p.kopecks; }, 0);
    var diff = total - before;
    var entry = { id: Common.newId(), created: Date.now(), date: Common.today(), before: before, total: total,
      places: merged, comment: last ? last.comment : '', gems: diff <= 0 ? 0 : diff >= 1000000 ? 2 : 1 };
    if (!store.update(function (items) { return items.concat(entry); })) return 'Не удалось записать.';
    return '';
  }

  // ---------- Шаг 4: результат ----------

  function resultBody(body) {
    var month = Common.today().slice(0, 7);
    var income = 0, expense = 0;
    Common.stores.operations.items.forEach(function (op) {
      if (op.date.slice(0, 7) !== month) return;
      if (op.type === 'income') income += op.kopecks; else expense += op.kopecks;
    });
    var last = Common.stores.savings.items.slice().sort(function (a, b) { return a.created - b.created; }).pop();
    var saved = last ? last.total : 0;
    var cards = element('div', 'welcome-cards');
    [['Доходы', income, 'income'], ['Расходы', expense, 'expense'], ['Остаток', income - expense, 'dark'], ['Сбережения', saved, 'dark']].forEach(function (c) {
      var div = element('div', c[2]);
      div.appendChild(element('small', '', c[0]));
      div.appendChild(element('strong', '', (c[1] < 0 ? '−' : '') + Common.formatMoney(Math.abs(c[1]))));
      cards.appendChild(div);
    });
    body.appendChild(cards);
    if (!income && !expense && !saved) {
      body.appendChild(element('p', 'welcome-note', 'Пока здесь нули — вы пропустили шаги. Ничего страшного: внесите записи в любой момент, и Аналитика всё посчитает.'));
    } else body.appendChild(element('p', 'welcome-note', 'Подробности — во вкладке «Аналитика»: куда уходят деньги и на сколько хватит запаса.'));
  }

  // ---------- Шаг 5: дела и блокнот ----------

  function saveTask() {
    var text = fields.task.value.trim();
    if (!text) return '';
    var task = { id: Common.newId(), created: Date.now(), text: capital(text).slice(0, 300), done: false };
    if (!Common.stores.tasks.update(function (items) { return items.concat(task); })) return 'Не удалось записать.';
    return '';
  }

  // ---------- Показ шагов ----------

  function paintHead(art, title, text) {
    $('welcomeArt').innerHTML = '<svg viewBox="0 0 240 190" aria-hidden="true">' + ART[art] + '</svg>'; // своя картинка из констант
    $('welcomeTitle').textContent = title;
    $('welcomeText').textContent = text;
    var dots = $('welcomeDots');
    dots.textContent = '';
    STEPS.forEach(function (x, i) { dots.appendChild(element('i', i === step ? 'on' : i < step ? 'done' : '')); });
    var last = step === STEPS.length - 1;
    $('welcomeNext').textContent = last ? 'Начать пользоваться' : 'Дальше';
    $('welcomeSkip').hidden = STEPS[step] === 'result';
    setError('');
  }

  function paint() {
    Voice.stop();
    clearTimeout(autoNext);
    fields = {};
    var body = $('welcomeBody');
    body.textContent = '';
    var name = STEPS[step];
    if (name === 'home') {
      paintHead('home', 'Запишите первую трату и доход', 'Нажмите на микрофон и назовите, например: «продукты 1500, доход 35 000». Каждая запись сама попадёт в историю.');
      body.appendChild(voiceField('home', 'Трата и доход', 'продукты 1500, доход 35 000', function (text) {
        return saveHome(text) ? { text: '' } : { text: 'Не услышала сумму. Скажите ещё раз, например «продукты 1500».', problem: true };
      }));
    } else if (name === 'debts') {
      paintHead('debts', 'Платежи и долги', 'Внесите один регулярный платёж и, если есть, кто вам должен и когда вернёт. Можно пропустить.');
      body.appendChild(voiceField('pay', 'Мой платёж', 'ЖКХ 6000 рублей до 20 числа'));
      body.appendChild(voiceField('lent', 'Мне должны', 'Ольга 3000 до 25 декабря'));
    } else if (name === 'savings') {
      paintHead('savings', 'Сколько у вас отложено?', 'Укажите сумму и где она лежит. Можно примерно — потом поправите.');
      var places = element('div', 'welcome-places');
      places.id = 'welcomePlaces';
      body.appendChild(places);
      placeRow('Банк');
      placeRow('Наличные');
      var add = element('button', 'link', '+ добавить место');
      add.type = 'button';
      add.addEventListener('click', function () { placeRow('Где лежат').children[0].focus(); });
      body.appendChild(add);
    } else if (name === 'result') {
      paintHead('analytics', 'Ваш первый результат', 'Это всё, что вы внесли за пару минут:');
      resultBody(body);
    } else {
      paintHead('tasks', 'Дела и блокнот', 'Добавьте одно дело на сегодня. А в Блокноте (вкладка «Дела») уже лежит инструкция ко всему приложению.');
      body.appendChild(voiceField('task', 'Дело на сегодня', 'Не забыть купить продукты'));
      body.appendChild(element('p', 'welcome-guide', '📖 Инструкция — в Блокноте, закреплена сверху.'));
    }
    $('welcome').querySelector('.welcome-card').scrollTop = 0;
  }

  function go(by) {
    clearTimeout(autoNext);
    var next = step + by;
    if (next >= STEPS.length) return finish();
    if (next < 0) return;
    step = next;
    homeDone = false;
    paint();
  }

  // «Дальше»: сохранить то, что вписано, и перейти дальше
  function next() {
    Voice.stop();
    var name = STEPS[step], problem = '';
    if (name === 'home' && !homeDone) {
      var text = fields.home.value.trim();
      if (text) {
        if (!saveHome(text)) setError('Не нашла сумму. Напишите, например: «продукты 1500, доход 35 000».');
        return;
      }
    }
    if (name === 'debts') problem = saveDebts();
    if (name === 'savings') problem = saveSavings();
    if (name === 'tasks') problem = saveTask();
    if (problem) return setError(problem);
    go(1);
  }

  function show() {
    step = 0;
    homeDone = false;
    paint();
    $('welcome').hidden = false;
    document.body.classList.add('welcome-open');
    $('welcomeNext').focus();
  }

  function finish() {
    Voice.stop();
    clearTimeout(autoNext);
    $('welcome').hidden = true;
    document.body.classList.remove('welcome-open');
    write(WELCOME_KEY, '1');
    document.dispatchEvent(new Event('data-restored')); // перерисовать все разделы
    var home = document.querySelector('.nav [data-view="home"]');
    if (home) home.click();
    showTip(currentView());
  }

  $('welcomeNext').addEventListener('click', next);
  $('welcomeSkip').addEventListener('click', function () { Voice.stop(); go(1); });
  $('welcomeClose').addEventListener('click', finish);
  $('welcome').addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { event.preventDefault(); finish(); }
  });

  // ---------- Подсказки по разделам ----------

  var TIPS = {
    home: 'Нажмите «Сказать» и назовите траты с суммами: «хлеб 60, такси 300». Каждая запишется в историю сама. Без голоса — плюсик «+» внизу.',
    debts: 'Запишите счета и платежи месяца кнопкой «+». Оплатили — поставьте галочку: расход сам появится на Главной.',
    savings: 'Укажите, где и сколько у вас отложено. Меняйте цифры кнопкой «+» внизу. За рост накоплений — алмазы 💎.',
    analytics: 'Итоги за месяц, год или всё время. Нажмите на категорию, чтобы увидеть её траты; проведите по кольцу, чтобы сменить месяц.',
    tasks: 'Дела с напоминаниями и Блокнот. Инструкция к приложению лежит в Блокноте.'
  };

  function seenTips() {
    try { return JSON.parse(read(TIPS_KEY) || '[]'); } catch (e) { return []; }
  }

  function currentView() {
    var b = document.querySelector('.nav [aria-current="page"]');
    return b ? b.dataset.view : 'home';
  }

  function showTip(view) {
    if (!$('welcome').hidden || !TIPS[view] || seenTips().indexOf(view) >= 0) return;
    var box = $('view-' + view);
    if (!box || box.querySelector('.tip')) return;
    var tip = element('div', 'tip');
    tip.setAttribute('role', 'note');
    tip.appendChild(element('p', '', TIPS[view]));
    var ok = element('button', '', 'Понятно');
    ok.type = 'button';
    ok.addEventListener('click', function () {
      var seen = seenTips();
      if (seen.indexOf(view) < 0) seen.push(view);
      write(TIPS_KEY, JSON.stringify(seen));
      tip.remove();
    });
    tip.appendChild(ok);
    box.insertBefore(tip, box.firstChild);
  }

  document.querySelector('.nav').addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (button) showTip(button.dataset.view);
  });

  // ---------- Старт ----------

  var isNew = !hasData();
  // Инструкция: добавить один раз, а при новой версии текста — обновить ту, что уже есть
  var guideSeen = read(GUIDE_KEY);
  if (guideSeen !== GUIDE_VERSION && Common.stores.notes.canSave) {
    var notes = Common.stores.notes;
    if (!guideSeen) {
      if (ensureGuide()) write(GUIDE_KEY, GUIDE_VERSION);
    } else if (notes.update(function (items) {
      return items.map(function (n) { return n.guide ? Object.assign({}, n, { blocks: guideBlocks(), updated: Date.now() }) : n; });
    })) {
      write(GUIDE_KEY, GUIDE_VERSION); // если инструкцию удалили, заново её не добавляем
      Notes.render();
    }
  }
  if (!read(WELCOME_KEY)) {
    if (isNew) show();
    else write(WELCOME_KEY, '1');
  }
  showTip(currentView());

  root.Welcome = { show: show, ensureGuide: ensureGuide };
})(this);
