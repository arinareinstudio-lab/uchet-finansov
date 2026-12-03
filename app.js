// Главная страница: остаток, новая операция, история. И переключение разделов.
(function () {
  'use strict';

  var $ = Common.$, element = Common.element, formatMoney = Common.formatMoney, today = Common.today;

  var store = Common.createStore('uchet-finansov-v1', function (op) {
    return op && (op.type === 'income' || op.type === 'expense') &&
      Number.isInteger(op.kopecks) && op.kopecks > 0 && /^\d{4}-\d{2}-\d{2}$/.test(op.date);
  }, 'операции');

  var form = $('form');
  var phrase = $('phrase');
  var amountInput = $('amount');
  var dateInput = $('date');
  var categorySelect = $('category');
  var commentInput = $('comment');

  Common.stores.operations = store;

  var editingId = null;
  var categoryTouched = false; // категорию выбрали руками
  var filter = { month: today().slice(0, 7), type: 'all', search: '' };
  var currentView = 'home';

  // ---------- Экран ----------

  function renderBalance() {
    var month = today().slice(0, 7);
    var ofMonth = store.items.filter(function (op) { return op.date.slice(0, 7) === month; });
    var income = Common.total(ofMonth, 'income');
    var expense = Common.total(ofMonth, 'expense');

    $('balance').textContent = formatMoney(Common.total(store.items, 'income') - Common.total(store.items, 'expense'));
    $('monthIncome').textContent = formatMoney(income);
    $('monthExpense').textContent = formatMoney(expense);
    $('monthName').textContent = 'За ' + new Date().toLocaleDateString('ru-RU', { month: 'long' }) + ':';

    $('spent').hidden = income === 0;
    if (income > 0) {
      var percent = Math.round(expense / income * 100);
      $('spentPercent').textContent = percent + '%';
      $('spentBar').style.width = Math.min(percent, 100) + '%';
      $('spentBar').classList.toggle('over', percent > 100);
    }
  }

  function renderMonthOptions() {
    var months = store.items.map(function (op) { return op.date.slice(0, 7); });
    months.push(today().slice(0, 7));
    if (filter.month !== 'all') months.push(filter.month);
    var select = $('historyMonth');
    select.textContent = '';
    Array.from(new Set(months)).sort().reverse().forEach(function (month) {
      select.appendChild(new Option(Common.monthTitle(month), month));
    });
    select.appendChild(new Option('Всё время', 'all'));
    select.value = filter.month;
  }

  function matchesSearch(op, query) {
    var text = (op.category + ' ' + (op.comment || '') + ' ' + op.kopecks / 100).toLowerCase().replace(/ё/g, 'е');
    return text.indexOf(query) >= 0;
  }

  var historyMoreOpen = false; // «Показать ещё» остаётся открытым после правок

  function renderHistory() {
    renderMonthOptions();
    var query = filter.search.trim().toLowerCase().replace(/ё/g, 'е');
    var shown = store.items.filter(function (op) {
      return (filter.month === 'all' || op.date.slice(0, 7) === filter.month) &&
        (filter.type === 'all' || op.type === filter.type) &&
        (!query || matchesSearch(op, query));
    }).sort(function (a, b) { return b.date.localeCompare(a.date) || b.created - a.created; });

    var box = $('history');
    box.textContent = '';
    $('empty').hidden = shown.length > 0;
    $('empty').textContent = store.items.length
      ? 'За выбранный период ничего не найдено. Измените месяц, вкладку или поиск.'
      : 'Записей пока нет. Нажмите «Сказать» и назовите сумму или нажмите «+» внизу.';

    var list = null, day = null, target = box;
    var SHOWN = 10; // остальное — под «Показать ещё»
    shown.forEach(function (op, i) {
      if (i === SHOWN) {
        var more = element('details', 'history-more');
        more.appendChild(element('summary', '', 'Показать ещё (' + (shown.length - SHOWN) + ')'));
        more.open = historyMoreOpen;
        more.addEventListener('toggle', function () { historyMoreOpen = more.open; });
        box.appendChild(more);
        target = more;
        day = null; // день продолжается — заголовок повторится
      }
      if (op.date !== day) {
        day = op.date;
        var ofDay = shown.filter(function (x) { return x.date === day; });
        var net = Common.total(ofDay, 'income') - Common.total(ofDay, 'expense');
        var head = element('div', 'day');
        head.appendChild(element('h3', '', Common.dayTitle(day)));
        head.appendChild(element('span', 'day-sum', (net > 0 ? '+' : net < 0 ? '−' : '') + formatMoney(Math.abs(net))));
        target.appendChild(head);
        list = element('ul', 'list');
        target.appendChild(list);
      }
      list.appendChild(historyItem(op));
    });
  }

  function iconButton(className, symbol, label, onClick) {
    var button = element('button', className, symbol);
    button.type = 'button';
    button.title = label.split(':')[0];
    button.setAttribute('aria-label', label);
    button.addEventListener('click', onClick);
    return button;
  }

  function historyItem(op) {
    var name = op.category + ', ' + formatMoney(op.kopecks);
    var item = element('li', 'item ' + op.type);
    var picture = element('span', 'item-icon', Common.icon(op));
    picture.setAttribute('aria-hidden', 'true');
    item.appendChild(picture);

    var main = element('div', 'item-main');
    main.appendChild(element('span', 'item-title', op.category));
    var time = op.created ? new Date(op.created).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
    main.appendChild(element('span', 'item-details', op.comment || (time && 'Добавлено в ' + time)));
    item.appendChild(main);

    item.appendChild(element('span', 'item-sum', (op.type === 'income' ? '+' : '−') + formatMoney(op.kopecks)));

    var actions = element('div', 'item-actions');
    actions.appendChild(iconButton('small', '✎', 'Изменить: ' + name, function () { startEdit(op); }));
    actions.appendChild(iconButton('small', '×', 'Удалить: ' + name, function () {
      if (!confirm('Удалить запись «' + name + '»?')) return;
      if (!store.update(function (items) { return items.filter(function (x) { return x.id !== op.id; }); })) return;
      if (editingId === op.id) resetForm();
      render();
    }));
    item.appendChild(actions);
    return item;
  }

  function render() {
    renderBalance();
    renderHistory();
    if (currentView === 'debts') Debts.render();
    if (currentView === 'tasks') {
      Todo.render();
      Notes.render();
    }
    if (currentView === 'savings') Savings.render();
    if (currentView === 'analytics') Analytics.render(store.items);
  }

  // ---------- Форма ----------

  function currentType() {
    return form.querySelector('input[name="type"]:checked').value;
  }

  function setType(type) {
    form.querySelector('input[name="type"][value="' + type + '"]').checked = true;
  }

  function fillCategories(selected) {
    var names = Parser.CATEGORIES[currentType()].slice();
    // у старых записей категория может быть из прежнего списка
    if (editingId && selected && names.indexOf(selected) < 0) names.push(selected);
    categoryTouched = false;
    categorySelect.textContent = '';
    names.forEach(function (name) { categorySelect.appendChild(new Option(name, name)); });
    categorySelect.value = names.indexOf(selected) >= 0 ? selected : names[0];
  }

  // Категория: сначала та, что выбирали руками для такого же названия, иначе по словам.
  function suggestCategory(text, type) {
    var key = Parser.nameKey(text);
    var best = null;
    if (key) store.items.forEach(function (op) {
      if (op.chosenAt && op.type === type && (!best || op.chosenAt > best.chosenAt) &&
        Parser.CATEGORIES[type].indexOf(op.category) >= 0 && Parser.nameKey(op.comment) === key) best = op;
    });
    return best ? best.category : Parser.categoryOf(text, type);
  }

  var manualDialog = $('manualDialog');

  function clearMessages() { $('formError').hidden = true; }

  function showError(text) {
    $('formError').textContent = text;
    $('formError').hidden = false;
  }

  function applyPhrase() {
    var text = phrase.value.trim();
    clearMessages();
    if (!text) {
      amountInput.value = '';
      commentInput.value = '';
      return;
    }
    var result = Parser.parsePhrase(text);
    setType(result.type);
    fillCategories(suggestCategory(text, result.type));
    amountInput.value = result.amount === null ? '' : String(result.amount).replace('.', ',');
    commentInput.value = text.slice(0, 200);
    if (result.severalNumbers) showError('Во фразе несколько чисел. Вручную сохраняется одна операция: проверьте сумму. Голосом каждая трата записывается отдельно.');
  }

  function setEditMode(on) {
    $('saveButton').textContent = on ? 'Сохранить изменения' : 'Сохранить';
    $('manualTitle').textContent = on ? 'Изменить запись' : 'Новая запись';
  }

  // Окно ручного ввода: плюсик внизу или ✎ в истории
  function openManual() {
    $('formDone').textContent = '';
    if (!manualDialog.open) manualDialog.showModal();
    manualDialog.scrollTop = 0;
  }

  function resetForm() {
    editingId = null;
    setEditMode(false);
    phrase.value = '';
    amountInput.value = '';
    commentInput.value = '';
    dateInput.value = today();
    setType('expense');
    fillCategories();
    clearMessages();
  }

  function startEdit(op) {
    voice.discard();
    resetForm();
    hideSaved();
    editingId = op.id;
    setEditMode(true);
    setType(op.type);
    fillCategories(op.category);
    amountInput.value = String(op.kopecks / 100).replace('.', ',');
    dateInput.value = op.date;
    commentInput.value = op.comment || '';
    openManual();
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    voice.discard();
    clearMessages();

    var kopecks = Common.parseAmount(amountInput.value);
    if (kopecks === null) {
      showError('Введите сумму больше нуля, например 500 или 99,90.');
      amountInput.focus();
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput.value)) {
      showError('Укажите дату.');
      dateInput.focus();
      return;
    }

    var fields = {
      type: currentType(),
      kopecks: kopecks,
      category: categorySelect.value,
      comment: commentInput.value.trim(),
      date: dateInput.value
    };
    if (categoryTouched) fields.chosenAt = Date.now();
    var id = editingId;
    var missing = false;

    var saved = store.update(function (items) {
      if (!id) return items.concat(Object.assign({ id: Common.newId(), created: Date.now() }, fields));
      missing = !items.some(function (x) { return x.id === id; });
      return items.map(function (x) { return x.id === id ? Object.assign({}, x, fields) : x; });
    });

    if (!saved || missing) {
      showError(missing ? 'Эта запись уже удалена. Нажмите «Отмена».' : 'Запись не сохранена.');
      return;
    }

    // чтобы сохранённая запись была видна в истории
    if (filter.month !== 'all') filter.month = fields.date.slice(0, 7);
    if (filter.type !== 'all') filter.type = fields.type;
    filter.search = '';
    $('search').value = '';
    syncTabs();

    manualDialog.close();
    resetForm();
    voice.reset();
    render();
    $('formDone').textContent = (id ? 'Изменено: ' : 'Сохранено: ') + fields.category + ', ' + formatMoney(kopecks);
  });

  $('cancelEdit').addEventListener('click', function () { manualDialog.close(); });
  manualDialog.addEventListener('close', function () {
    voice.discard();
    resetForm();
  });
  $('manualAdd').addEventListener('click', function () {
    Voice.stop();
    resetForm();
    openManual();
  });

  form.addEventListener('change', function (event) {
    if (event.target.name === 'type') {
      var text = commentInput.value.trim();
      fillCategories(text ? suggestCategory(text, currentType()) : undefined);
    }
    if (event.target === categorySelect) categoryTouched = true;
  });

  commentInput.addEventListener('input', function () {
    var text = commentInput.value.trim();
    if (!editingId && !categoryTouched && !phrase.value.trim() && text) {
      fillCategories(suggestCategory(text, currentType()));
    }
  });

  phrase.addEventListener('input', function () {
    voice.discard(); // ручная правка важнее того, что ещё распознаётся
    applyPhrase();
  });

  // ---------- Голос: сразу в историю ----------

  var lastSaved = [];

  function hideSaved() {
    lastSaved = [];
    $('voiceSaved').hidden = true;
  }

  function showHeard(text) {
    $('voiceHeard').hidden = !text;
    $('voiceHeard').textContent = text ? '«' + text + '»' : '';
  }

  function saveSpoken(text) {
    var items = Parser.parseMany(text);
    if (!items.length) {
      // суммы нет: отдаём фразу в ручной ввод
      resetForm();
      phrase.value = text;
      applyPhrase();
      setTimeout(openManual, 0);
      return { text: 'Не услышала сумму, поэтому ничего не записано. Повторите или допишите сумму в окне ручного ввода.', problem: true };
    }
    var now = Date.now(), day = today();
    var ops = items.map(function (item, i) {
      return { id: Common.newId(), created: now + i, type: item.type, kopecks: Math.round(item.amount * 100),
        category: suggestCategory(item.text, item.type), comment: capital(item.text).slice(0, 200), date: day };
    }).filter(function (op) { return op.kopecks > 0 && op.kopecks <= 100000000000; });
    if (!ops.length || !store.update(function (list) { return list.concat(ops); })) {
      return { text: 'Не удалось записать. Повторите или введите вручную.', problem: true };
    }
    filter = { month: day.slice(0, 7), type: 'all', search: '' };
    $('search').value = '';
    syncTabs();
    render();
    lastSaved = ops.map(function (op) { return op.id; });
    var list = $('voiceSavedList');
    list.textContent = '';
    ops.forEach(function (op) {
      var li = element('li', op.type);
      li.appendChild(element('span', '', Common.icon(op) + ' ' + op.category));
      li.appendChild(element('strong', '', (op.type === 'income' ? '+' : '−') + formatMoney(op.kopecks)));
      list.appendChild(li);
    });
    $('voiceUndo').textContent = ops.length > 1 ? 'Отменить эти записи' : 'Отменить эту запись';
    $('voiceSaved').hidden = false;
    return ops.length > 1
      ? { text: 'Во фразе несколько чисел. Проверьте внесённые суммы в истории и при необходимости откорректируйте вручную.' }
      : { text: 'Записано в историю. Проверьте сумму и категорию. Если есть ошибка, исправьте вручную в истории.' };
  }

  function capital(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

  $('voiceUndo').addEventListener('click', function () {
    var ids = lastSaved;
    if (!ids.length) return;
    store.update(function (items) { return items.filter(function (op) { return ids.indexOf(op.id) < 0; }); });
    hideSaved();
    showHeard('');
    $('voiceStatus').textContent = 'Запись отменена, в истории её больше нет.';
    $('voiceStatus').classList.remove('problem');
    render();
  });

  var voice = Voice.create({
    button: $('micButton'),
    label: $('micLabel'),
    status: $('voiceStatus'),
    cancel: $('micCancel'),
    getText: function () { return ''; },
    setText: function (text) { showHeard(text); },
    onStart: function () { hideSaved(); showHeard(''); $('formDone').textContent = ''; },
    onDone: saveSpoken,
    // пока суммы нет, ждём дольше: человек может подбирать слова
    silence: function (text) { return Parser.parsePhrase(text).amount === null ? 9000 : 5000; }
  });

  // ---------- Фильтры истории ----------

  function syncTabs() {
    document.querySelectorAll('#historyTabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.type === filter.type));
    });
  }

  $('historyTabs').addEventListener('click', function (event) {
    var type = event.target.dataset.type;
    if (!type) return;
    filter.type = type;
    syncTabs();
    renderHistory();
  });
  $('historyMonth').addEventListener('change', function () {
    filter.month = this.value;
    renderHistory();
  });
  $('search').addEventListener('input', function () {
    filter.search = this.value;
    renderHistory();
  });

  // ---------- Разделы ----------

  function showView(name) {
    if (name === currentView) return;
    Voice.stop();
    currentView = name;
    ['home', 'debts', 'savings', 'analytics', 'tasks'].forEach(function (view) { $('view-' + view).hidden = view !== name; });
    document.querySelectorAll('.nav button').forEach(function (b) {
      if (b.dataset.view === name) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    render();
    window.scrollTo(0, 0);
  }

  document.querySelector('.nav').addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (button) showView(button.dataset.view);
  });

  // ---------- Старт ----------

  document.addEventListener('data-restored', function () {
    filter = { month: 'all', type: 'all', search: '' }; // чтобы восстановленное было видно
    $('search').value = '';
    syncTabs();
    render();
  });

  window.addEventListener('storage', function (event) {
    if (event.key !== store.key || !store.canSave) return;
    store.load();
    render();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) render(); // мог смениться день или месяц
  });

  // «Здоровье» стало «Здоровье и красота»
  function renameOld() {
    if (!store.canSave || !store.items.some(function (op) { return op.category === 'Здоровье'; })) return;
    store.update(function (items) {
      return items.map(function (op) { return op.category === 'Здоровье' ? Object.assign({}, op, { category: 'Здоровье и красота' }) : op; });
    });
  }
  document.addEventListener('data-restored', renameOld, true);
  document.addEventListener('operations-changed', render);

  resetForm();
  store.load();
  renameOld();
  syncTabs();
  render();
})();
