// Раздел «Долги»: мои платежи (счета, кредиты, долги) и кто должен мне.
// Галочка «оплачено» сразу записывает расход или доход в историю на Главной.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element, addMonths = Common.addMonths, addDays = Common.addDays;
  var SYMBOLS = { RUB: '₽', USD: '$', EUR: '€' };
  var MAX_MONTHS = 600;

  function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var d = new Date(value + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === value;
  }

  function isSum(value) { return Number.isSafeInteger(value) && value >= 0; }

  // kopecks — сколько осталось отдать. Для ежемесячного долга due — дата первого платежа.
  // monthly.count === null — бессрочный счёт: каждый месяц одна и та же сумма.
  function isDebt(d) {
    return !!d && typeof d.id === 'string' && d.id !== '' && Number.isFinite(d.created) &&
      (d.direction === 'owe' || d.direction === 'lent') && typeof d.who === 'string' && isSum(d.kopecks) &&
      Object.prototype.hasOwnProperty.call(SYMBOLS, d.currency) && typeof d.comment === 'string' &&
      (d.due === '' || isDate(d.due)) && typeof d.closed === 'boolean' &&
      Array.isArray(d.payments) && d.payments.every(function (p) {
        return p && isSum(p.kopecks) && isDate(p.date) && (p.opId === undefined || typeof p.opId === 'string');
      }) &&
      (d.monthly === null || (!!d.monthly && d.due !== '' && isSum(d.monthly.kopecks) && d.monthly.kopecks > 0 &&
        (d.monthly.count === null || (Number.isInteger(d.monthly.count) && d.monthly.count > 0 && d.monthly.count <= MAX_MONTHS))));
  }

  var store = Common.createStore('uchet-finansov-debts-v1', isDebt, 'долги');
  Common.stores.debts = store;

  // ---------- Даты и суммы ----------

  function monthsUntil(first, until) {
    var n = 0;
    while (n <= MAX_MONTHS && addMonths(first, n) <= until) n++;
    return n;
  }

  function longDate(iso) {
    var p = iso.split('-');
    return p[2] + '.' + p[1] + '.' + p[0];
  }

  function format(kopecks, currency) { return Common.formatMoney(kopecks).replace('₽', SYMBOLS[currency]); }

  function monthStart() { return Common.today().slice(0, 7) + '-01'; }
  function monthEnd() { return Common.today().slice(0, 7) + '-31'; }

  function endless(d) { return !!d.monthly && d.monthly.count === null; }

  function scheduleEnded(d) { return !!d.monthly && !endless(d) && d.payments.length >= d.monthly.count; }

  // Ближайшая дата платежа. График закончился, а остаток есть — дата последнего платежа.
  function nextDate(d) {
    if (!d.monthly) return d.due;
    if (endless(d)) return addMonths(d.due, d.payments.length);
    return addMonths(d.due, Math.min(d.payments.length, d.monthly.count - 1));
  }

  function paymentSum(d) {
    if (!d.monthly || scheduleEnded(d)) return d.kopecks;
    return endless(d) ? d.monthly.kopecks : Math.min(d.monthly.kopecks, d.kopecks);
  }

  // Платёж за этот месяц уже внесён, следующий — позже.
  function paidForNow(d) { return !!d.monthly && !d.closed && !scheduleEnded(d) && nextDate(d) > monthEnd(); }

  function checked(d) { return d.closed || paidForNow(d); }

  // Долг по месяцам. У обычного долга сумма всех частей равна всему долгу.
  function parts(d) {
    function part(date, kopecks, done, note) {
      return { debt: d, date: date, kopecks: kopecks, done: done, note: note };
    }
    var paidAll = d.payments.reduce(function (s, p) { return s + p.kopecks; }, 0);
    if (!d.monthly) {
      var text = d.closed ? 'Оплачено' + (d.payments.length ? ' ' + longDate(d.payments[d.payments.length - 1].date) : '') : '';
      return d.due ? [part(d.due, d.kopecks + paidAll, d.closed, text || 'Оплатить до ' + longDate(d.due))]
        : [part(Common.toIso(new Date(d.created)), d.kopecks + paidAll, d.closed, text || 'Без срока')];
    }
    var count = d.monthly.count;
    var of = count === null ? '' : ' из ' + count;
    var result = d.payments.map(function (p, n) {
      return part(addMonths(d.due, n), p.kopecks, true, 'Платёж ' + (n + 1) + of + ', внесён ' + longDate(p.date));
    });
    var n = d.payments.length;
    if (count === null) {
      // бессрочный счёт: неоплаченные по этот месяц и один следующий
      for (var guard = 0; guard < MAX_MONTHS; guard++, n++) {
        var date = addMonths(d.due, n);
        result.push(part(date, d.monthly.kopecks, false, 'Платёж до ' + longDate(date)));
        if (date > monthEnd()) break;
      }
      return result;
    }
    var left = d.kopecks;
    for (; n < count && left > 0; n++) {
      var sum = Math.min(d.monthly.kopecks, left), when = addMonths(d.due, n);
      left -= sum;
      result.push(part(when, sum, d.closed, 'Платёж ' + (n + 1) + of + (d.closed ? ', долг закрыт' : ' до ' + longDate(when))));
    }
    if (left > 0) result.push(part(addMonths(d.due, count - 1), left, d.closed, 'Остаток сверх графика'));
    return result;
  }

  function full(d) { return parts(d).reduce(function (s, p) { return s + p.kopecks; }, 0); }

  // Итоги по каждой валюте отдельно.
  function showTotals(target, list, amount) {
    target.textContent = '';
    var lines = Object.keys(SYMBOLS).map(function (currency) {
      var sum = list.reduce(function (s, x) { return x.currency === currency ? s + amount(x) : s; }, 0);
      return { currency: currency, sum: sum };
    }).filter(function (x) { return x.sum > 0; });
    if (!lines.length) lines = [{ currency: 'RUB', sum: 0 }];
    lines.forEach(function (x) { target.appendChild(element('span', 'debt-total', format(x.sum, x.currency))); });
  }

  function asMoney(list) { return list.map(function (x) { return { currency: x.debt.currency, kopecks: x.kopecks }; }); }
  function kopecksOf(x) { return x.kopecks; }

  // ---------- Запись в историю на Главной ----------

  function message(text, isProblem) {
    $('debtMessage').textContent = text;
    $('debtMessage').classList.toggle('problem', !!isProblem);
  }

  function categoryFor(d) {
    if (d.direction === 'lent') return 'Возврат';
    var category = Parser.categoryOf(d.who + ' ' + d.comment, 'expense');
    return category === 'Другое' && d.monthly && !endless(d) ? 'Кредиты и долги' : category;
  }

  function addOperation(d, kopecks, note) {
    var operations = Common.stores.operations;
    var op = {
      id: Common.newId(), created: Date.now(), type: d.direction === 'owe' ? 'expense' : 'income', kopecks: kopecks,
      category: categoryFor(d), comment: (d.who + (d.comment ? ', ' + d.comment : '') + note).slice(0, 200),
      date: Common.today(), debtId: d.id
    };
    return operations && operations.update(function (items) { return items.concat(op); }) ? op : null;
  }

  function removeOperation(id) {
    var operations = Common.stores.operations;
    if (!id || !operations) return null;
    var removed = null;
    operations.update(function (items) {
      return items.filter(function (op) {
        if (op.id !== id) return true;
        removed = op;
        return false;
      });
    });
    return removed;
  }

  function change(id, patch) {
    var ok = store.update(function (items) {
      return items.map(function (d) { return d.id === id ? Object.assign({}, d, patch(d)) : d; });
    });
    render();
    document.dispatchEvent(new Event('operations-changed'));
    return ok;
  }

  // Отметить оплату: платёж этого месяца или весь разовый долг.
  function pay(debt, sum, note) {
    var op = null;
    if (debt.currency === 'RUB') {
      op = addOperation(debt, sum, note);
      if (!op) { message('Оплата не записана: браузер не дал сохранить историю.', true); render(); return; }
    }
    var ok = change(debt.id, function (d) {
      if (d.payments.length !== debt.payments.length || d.closed) return {}; // изменили в другой вкладке
      var left = endless(d) ? d.kopecks : d.kopecks - sum;
      var payment = { date: Common.today(), kopecks: sum };
      if (op) payment.opId = op.id;
      return { kopecks: left, closed: !endless(d) && left === 0, payments: d.payments.concat(payment) };
    });
    if (!ok && op) removeOperation(op.id);
    if (!ok) return;
    message(op ? (debt.direction === 'owe' ? 'Записано в расходы: ' : 'Записано в доходы: ') + debt.who + ', ' + format(sum, debt.currency) + '.'
      : 'Отмечено. В историю не записано: она ведётся в рублях.');
    document.dispatchEvent(new Event('operations-changed'));
  }

  function undoPayment(debt) {
    var last = debt.payments[debt.payments.length - 1];
    if (!last) {
      change(debt.id, function () { return { closed: false }; });
      message('Отметка снята.');
      return;
    }
    var ok = change(debt.id, function (d) {
      if (d.payments.length !== debt.payments.length) return {};
      return { kopecks: endless(d) ? d.kopecks : d.kopecks + last.kopecks, payments: d.payments.slice(0, -1), closed: false };
    });
    if (!ok) return;
    var removed = removeOperation(last.opId);
    document.dispatchEvent(new Event('operations-changed'));
    message(removed ? 'Отметка снята, запись «' + removed.comment + '» убрана из истории.' : 'Отметка снята.');
  }

  function toggle(d) {
    if (checked(d)) {
      // закрыт галочкой в прежней версии, без платежа
      if (d.closed && (!d.payments.length || d.kopecks > 0)) {
        change(d.id, function () { return { closed: false }; });
        message('Отметка снята.');
      } else undoPayment(d);
      return;
    }
    var note = d.monthly && !endless(d) && !scheduleEnded(d) ? ' (платёж ' + (d.payments.length + 1) + ' из ' + d.monthly.count + ')' : '';
    pay(d, paymentSum(d), note);
  }

  function payAll(d) {
    if (!confirm('Закрыть «' + d.who + '» досрочно? Остаток ' + format(d.kopecks, d.currency) +
      (d.currency === 'RUB' ? ' запишется в расходы сегодняшним числом.' : ' будет отмечен оплаченным.'))) return;
    pay(d, d.kopecks, ' (досрочно)');
  }

  // ---------- Список ----------

  function button(className, text, label, onClick) {
    var b = element('button', className, text);
    b.type = 'button';
    if (label) {
      b.title = label.split(':')[0];
      b.setAttribute('aria-label', label);
    }
    b.addEventListener('click', onClick);
    return b;
  }

  function monthName(iso) {
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('ru-RU', { month: 'long' });
  }

  function termText(d) {
    if (d.closed) return d.payments.length ? 'Оплачено ' + longDate(d.payments[d.payments.length - 1].date) : 'Закрыт';
    var late = nextDate(d) && nextDate(d) < Common.today();
    if (scheduleEnded(d)) return 'Срок закончился, остаток не погашен';
    if (paidForNow(d)) return 'За ' + monthName(Common.today()) + ' оплачено. Следующий платёж до ' + longDate(nextDate(d));
    if (d.monthly) {
      return (late ? 'Просрочен платёж ' : 'Платёж ') + format(paymentSum(d), d.currency) + (late ? ' за ' : ' до ') + longDate(nextDate(d));
    }
    if (!d.due) return 'Без срока';
    return (late ? 'Просрочено: оплатить до ' : 'Оплатить до ') + longDate(d.due);
  }

  function debtItem(d) {
    var li = element('li', 'debt ' + d.direction + (d.closed ? ' closed' : paidForNow(d) ? ' paid' : ''));
    var box = element('input', 'task-check');
    box.type = 'checkbox';
    box.checked = checked(d);
    box.setAttribute('aria-label', (d.direction === 'owe' ? 'Оплачено: ' : 'Вернули: ') + d.who);
    box.addEventListener('change', function () { toggle(d); });
    li.appendChild(box);

    var main = element('div', 'debt-main');
    var head = element('div', 'debt-head');
    head.appendChild(element('span', 'item-title debt-who', d.who));
    var shown = d.closed ? d.payments.reduce(function (s, p) { return s + p.kopecks; }, d.kopecks)
      : endless(d) ? d.monthly.kopecks : d.kopecks;
    head.appendChild(element('span', 'item-sum debt-sum', format(shown, d.currency)));
    main.appendChild(head);
    if (d.comment) main.appendChild(element('span', 'item-details', d.comment));

    var late = !d.closed && !paidForNow(d) && nextDate(d) && (scheduleEnded(d) || nextDate(d) < Common.today());
    main.appendChild(element('span', 'debt-term' + (late ? ' late' : ''), termText(d)));
    if (endless(d)) {
      main.appendChild(element('span', 'item-details', 'Каждый месяц, бессрочно. Оплачено раз: ' + d.payments.length));
    } else if (d.monthly) {
      main.appendChild(element('span', 'item-details', 'Внесено ' + d.payments.length + ' из ' + d.monthly.count +
        ', последний платёж ' + longDate(addMonths(d.due, d.monthly.count - 1)) +
        (d.closed ? '' : '. Осталось ' + format(d.kopecks, d.currency))));
    }

    var actions = element('div', 'debt-actions');
    if (d.monthly && !endless(d) && !d.closed && d.kopecks > paymentSum(d)) {
      actions.appendChild(button('small wide', 'Закрыть досрочно', '', function () { payAll(d); }));
    }
    if (!d.closed) actions.appendChild(button('small', '✎', 'Изменить: ' + d.who, function () { openForm(d); }));
    actions.appendChild(button('small', '×', 'Удалить: ' + d.who, function () {
      if (!confirm('Удалить «' + d.who + '»?' + (d.payments.length ? ' Записи об оплатах в истории на Главной останутся.' : ''))) return;
      store.update(function (items) { return items.filter(function (x) { return x.id !== d.id; }); });
      message('');
      render();
    }));
    li.appendChild(main);
    li.appendChild(actions);
    return li;
  }

  // Платежи этого месяца и просроченные; без срока не входят.
  function monthParts() {
    var start = monthStart(), end = monthEnd(), all = [];
    store.items.forEach(function (d) {
      if (d.direction !== 'owe' || !d.due) return;
      parts(d).forEach(function (p) { if (p.date <= end && (p.date >= start || !p.done)) all.push(p); });
    });
    return all;
  }

  function render() {
    var now = monthParts();
    showTotals($('debtToPay'), asMoney(now.filter(function (p) { return !p.done; })), kopecksOf);
    showTotals($('debtMonthAll'), asMoney(now), kopecksOf);
    $('debtMonthName').textContent = 'За ' + monthName(Common.today()) + ':';
    showTotals($('debtLent'), store.items.filter(function (d) { return d.direction === 'lent' && !d.closed; }), function (d) { return d.kopecks; });

    $('debtsEmpty').hidden = store.items.length > 0;
    ['owe', 'lent'].forEach(function (direction) {
      var list = $('debtList-' + direction);
      list.textContent = '';
      var items = store.items.filter(function (d) { return d.direction === direction; }).sort(function (a, b) {
        return checked(a) - checked(b) || a.closed - b.closed ||
          (nextDate(a) || '9999').localeCompare(nextDate(b) || '9999') || a.created - b.created;
      });
      items.forEach(function (d) { list.appendChild(debtItem(d)); });
      $('debtPanel-' + direction).hidden = items.length === 0;
    });
    renderHistory();
  }

  // ---------- История ----------

  var shownHistory = { month: Common.today().slice(0, 7), direction: 'owe' };

  function historyItem(x) {
    var li = element('li', 'debt-part ' + x.debt.direction + (x.done ? ' closed' : ''));
    var mark = element('span', 'debt-mark', x.done ? '✓' : '');
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', x.done ? 'Оплачено' : 'Не оплачено');
    li.appendChild(mark);
    var main = element('div', 'item-main');
    main.appendChild(element('span', 'item-title', x.debt.who));
    if (x.debt.comment) main.appendChild(element('span', 'item-details', x.debt.comment));
    main.appendChild(element('span', 'item-details debt-part-note' + (!x.done && x.late ? ' late' : ''), x.note));
    li.appendChild(main);
    li.appendChild(element('span', 'item-sum debt-sum', format(x.kopecks, x.debt.currency)));
    return li;
  }

  function renderHistory() {
    var all = [], now = Common.today();
    store.items.forEach(function (d) { all = all.concat(parts(d)); });

    var months = all.map(function (x) { return x.date.slice(0, 7); }).concat(now.slice(0, 7));
    if (shownHistory.month !== 'all') months.push(shownHistory.month);
    var select = $('debtHistoryMonth');
    select.textContent = '';
    Array.from(new Set(months)).sort().reverse().forEach(function (m) { select.appendChild(new Option(Common.monthTitle(m), m)); });
    select.appendChild(new Option('Всё время', 'all'));
    select.value = shownHistory.month;

    var shown = all.filter(function (x) {
      return x.debt.direction === shownHistory.direction && (shownHistory.month === 'all' || x.date.slice(0, 7) === shownHistory.month);
    });
    showTotals($('debtHistorySum'), asMoney(shown), kopecksOf);
    showTotals($('debtHistoryDone'), asMoney(shown.filter(function (x) { return x.done; })), kopecksOf);
    showTotals($('debtHistoryLeft'), asMoney(shown.filter(function (x) { return !x.done; })), kopecksOf);
    $('debtHistoryName').textContent = shownHistory.month === 'all' ? 'Всё время' : Common.monthTitle(shownHistory.month);
    document.querySelectorAll('#debtHistoryTabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.direction === shownHistory.direction));
    });

    var rows = shown;
    if (shownHistory.month === 'all') {
      // за всё время — одна строка на запись, а не на каждый платёж
      rows = store.items.filter(function (d) { return d.direction === shownHistory.direction; }).map(function (d) {
        var list = parts(d), sum = full(d);
        var paid = list.filter(function (p) { return p.done; }).reduce(function (s, p) { return s + p.kopecks; }, 0);
        return { debt: d, date: nextDate(d) || '9999', kopecks: sum, done: d.closed,
          note: d.closed ? 'Оплачено полностью' : endless(d) ? 'Каждый месяц, оплачено раз: ' + d.payments.length
            : 'Оплачено ' + format(paid, d.currency) + ', осталось ' + format(sum - paid, d.currency) };
      });
    } else {
      rows.forEach(function (x) { x.late = x.debt.due !== '' && x.date < now; });
    }
    rows = rows.slice().sort(function (a, b) {
      return a.done - b.done || a.date.localeCompare(b.date) || a.debt.created - b.debt.created;
    });
    var box = $('debtHistoryList');
    box.textContent = '';
    rows.forEach(function (x) { box.appendChild(historyItem(x)); });
    $('debtHistoryEmpty').hidden = rows.length > 0;
    $('debtHistory').hidden = store.items.length === 0;
  }

  $('debtHistoryMonth').addEventListener('change', function () {
    shownHistory.month = this.value;
    renderHistory();
  });
  $('debtHistoryTabs').addEventListener('click', function (event) {
    if (!event.target.dataset.direction) return;
    shownHistory.direction = event.target.dataset.direction;
    renderHistory();
  });

  // ---------- Форма ----------

  var dialog = $('debtDialog');
  var form = $('debtForm');
  var editing = null;

  function field(name) { return form.elements[name]; }

  function readCount() {
    var n = Number(field('count').value);
    return Number.isInteger(n) && n > 0 && n <= MAX_MONTHS ? n : 0;
  }

  function syncForm() {
    var monthly = field('term').value === 'monthly';
    var owe = field('direction').value === 'owe';
    var forever = monthly && field('endless').checked;
    $('debtOnce').hidden = monthly;
    $('debtMonthly').hidden = !monthly;
    $('debtCountRow').hidden = forever;
    field('sum').parentNode.hidden = forever;
    $('debtWhoLabel').textContent = owe ? 'Кому платить (банк, счёт, имя)' : 'Кто вам должен (имя, организация)';
    $('debtSumLabel').textContent = monthly ? 'Весь остаток долга' : 'Сумма';
    var payment = Common.parseAmount(field('payment').value);
    var count = readCount();
    var months = count - (editing ? editing.payments.length : 0);
    var sum = Common.parseAmount(field('sum').value);
    var currency = field('currency').value;
    $('debtSumHint').hidden = !monthly || forever;
    $('debtSumHint').textContent = payment && sum && months > 0 && sum < payment * months
      ? 'Проверьте: по графику ' + months + ' × ' + format(payment, currency) + ' = ' + format(payment * months, currency) +
        ', а остаток долга ' + format(sum, currency) + '. Если записан один платёж, а не весь долг, очистите поле суммы: она посчитается сама.'
      : payment && count && !field('sum').value.trim()
        ? 'Сумма не указана, будет записано ' + format(payment * months, currency) + ' (платёж × число месяцев).'
        : 'Остаток долга целиком. Если не указать, посчитается как платёж × число месяцев. Проценты не рассчитываются.';
  }

  function syncUntil() {
    var n = readCount();
    field('until').value = n && isDate(field('first').value) ? addMonths(field('first').value, n - 1) : '';
  }

  function fail(text, name) {
    $('debtError').textContent = text;
    $('debtError').hidden = false;
    if (name) field(name).focus();
  }

  function amountText(kopecks) { return String(kopecks / 100).replace('.', ','); }

  function openForm(debt) {
    editing = debt || null;
    form.reset();
    $('debtError').hidden = true;
    $('debtHeard').hidden = true;
    voice.reset();
    $('debtTitle').textContent = debt ? 'Изменить запись' : 'Новая запись';
    $('debtSave').textContent = debt ? 'Сохранить изменения' : 'Добавить';
    field('first').value = Common.today();
    if (debt) {
      field('direction').value = debt.direction;
      field('who').value = debt.who;
      field('sum').value = amountText(debt.kopecks);
      field('currency').value = debt.currency;
      field('comment').value = debt.comment;
      field('term').value = debt.monthly ? 'monthly' : 'once';
      if (debt.monthly) {
        field('payment').value = amountText(debt.monthly.kopecks);
        field('first').value = debt.due;
        field('endless').checked = endless(debt);
        if (!endless(debt)) {
          field('count').value = debt.monthly.count;
          syncUntil();
        }
      } else field('due').value = debt.due;
    }
    syncForm();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  form.addEventListener('input', function (event) {
    var name = event.target.name;
    if (name === 'count' || name === 'first') syncUntil();
    if (name === 'until' && isDate(field('first').value) && isDate(field('until').value)) {
      field('count').value = monthsUntil(field('first').value, field('until').value) || '';
    }
    syncForm();
  });
  form.addEventListener('change', syncForm);

  $('debtQuick').addEventListener('click', function (event) {
    var term = event.target.dataset.term;
    if (!term) return;
    var today = Common.today();
    field('due').value = { week: addDays(today, 7), month: addMonths(today, 1), quarter: addMonths(today, 3), none: '' }[term];
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    Voice.stop();
    $('debtError').hidden = true;
    var paid = editing ? editing.payments.length : 0;
    var who = field('who').value.trim();
    var sumText = field('sum').value.trim();
    var sum = sumText ? Common.parseAmount(sumText) : null;
    var monthly = null, due = field('due').value;

    if (!who) return fail('Напишите, кому платить или кто должен.', 'who');

    if (field('term').value === 'monthly') {
      var payment = Common.parseAmount(field('payment').value);
      var forever = field('endless').checked;
      var count = forever ? null : readCount();
      due = field('first').value;
      if (payment === null) return fail('Введите платёж в месяц больше нуля.', 'payment');
      if (!isDate(due)) return fail('Укажите дату первого платежа.', 'first');
      if (!forever) {
        if (sumText && sum === null) return fail('Введите сумму больше нуля, например 5000 или 99,90.', 'sum');
        if (!count) return fail('Укажите число месяцев (от 1 до ' + MAX_MONTHS + '), дату, до которой платите, или «Бессрочно».', 'count');
        if (count < paid) return fail('Уже внесено платежей: ' + paid + '. Число месяцев не может быть меньше.', 'count');
        if (sum === null) sum = payment * (count - paid);
      } else sum = payment;
      monthly = { kopecks: payment, count: count };
    } else {
      if (sumText && sum === null) return fail('Введите сумму больше нуля, например 5000 или 99,90.', 'sum');
      if (field('due').validity.badInput || (due && !isDate(due))) return fail('Проверьте дату.', 'due');
      if (paid) return fail('По этой записи отмечены платежи. Чтобы сделать её разовой, сначала снимите отметки.');
    }
    if (!sum || !Number.isSafeInteger(sum)) return fail('Введите сумму больше нуля, например 5000 или 99,90.', 'sum');

    var fields = {
      direction: field('direction').value, who: who, kopecks: sum, currency: field('currency').value,
      comment: field('comment').value.trim(), due: due, monthly: monthly
    };
    var id = editing && editing.id;
    var stale = false;
    var saved = store.update(function (items) {
      if (!id) return items.concat(Object.assign({ id: Common.newId(), created: Date.now(), payments: [], closed: false }, fields));
      var now = items.filter(function (d) { return d.id === id; })[0];
      stale = !now || now.closed || now.payments.length !== paid;
      return stale ? items : items.map(function (d) { return d.id === id ? Object.assign({}, d, fields) : d; });
    });
    render();
    if (!saved) return fail('Запись не сохранена: браузер не дал записать данные.');
    if (stale) return fail('Эта запись уже изменена в другой вкладке. Закройте окно и откройте его снова.');
    message(id ? 'Изменено: ' + who + '.' : 'Добавлено: ' + who + '. Когда оплатите, поставьте галочку — оплата запишется в историю.');
    dialog.close();
  });

  // ---------- Голос ----------

  function applySpoken(text) {
    var r = Parser.parseDebt(text, Common.today());
    if (r.direction) field('direction').value = r.direction;
    if (r.who) field('who').value = r.who;
    if (r.comment) field('comment').value = r.comment;
    if (r.currency) field('currency').value = r.currency;
    if (r.monthly || (r.endless && r.payment)) {
      field('term').value = 'monthly';
      field('payment').value = r.payment ? amountText(Math.round(r.payment * 100)) : '';
      field('first').value = r.date || Common.today();
      field('endless').checked = r.endless;
      field('count').value = r.count || '';
      field('sum').value = r.sum ? amountText(Math.round(r.sum * 100)) : '';
      syncUntil();
    } else {
      field('term').value = 'once';
      field('sum').value = r.sum ? amountText(Math.round(r.sum * 100)) : '';
      field('due').value = r.date;
    }
    syncForm();
    var missing = [];
    if (!r.who) missing.push('кому');
    if (!r.sum && !r.payment) missing.push('сумму');
    return missing.length
      ? { text: 'Не расслышала ' + missing.join(' и ') + '. Допишите вручную или скажите ещё раз.', problem: true }
      : { text: 'Проверьте поля. Если всё верно, нажмите «' + $('debtSave').textContent + '». Ошибку можно исправить вручную.' };
  }

  var voice = Voice.create({
    button: $('debtMic'),
    label: $('debtMicLabel'),
    status: $('debtVoiceStatus'),
    cancel: $('debtVoiceCancel'),
    stopHint: 'нажмите на микрофон ещё раз',
    getText: function () { return ''; },
    setText: function (text) {
      $('debtHeard').hidden = !text;
      $('debtHeard').textContent = text ? '«' + text + '»' : '';
    },
    onDone: applySpoken,
    silence: function () { return 6000; }
  });

  $('debtAdd').addEventListener('click', function () { openForm(); });
  $('debtCancel').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('close', function () { Voice.stop(); });

  window.addEventListener('storage', function (event) {
    if (event.key !== store.key || !store.canSave) return;
    store.load();
    render();
  });
  document.addEventListener('data-restored', render);

  store.load();
  render();

  root.Debts = { render: render, isDebt: isDebt };
})(this);
