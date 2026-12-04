// Раздел «Накопления»: только текущий снимок — сколько сейчас есть в запасе и где.
// Цифры меняются одной кнопкой «+» внизу. Без целей, напоминаний и оценок.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element, formatMoney = Common.formatMoney;
  var DEFAULT_PLACES = ['Банк', 'Наличные', 'Под проценты', 'На карте'];
  var RANKS = [[1, 'Первый кристалл'], [3, 'Алмазный добытчик'], [10, 'Алмазный стратег'], [25, 'Хранитель сокровищ'], [50, 'Кубок с алмазами']];
  var BIG = 1000000; // 10 000 ₽ в копейках
  var FRESH_KEY = 'uchet-finansov-gems-fresh';

  function isSum(v) { return Number.isSafeInteger(v) && v >= 0; }

  // Одна корректировка: что было, что стало, раскладка и алмазы за неё.
  function isEntry(e) {
    return !!e && typeof e.id === 'string' && e.id !== '' && Number.isFinite(e.created) &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.date) && isSum(e.before) && isSum(e.total) && typeof e.comment === 'string' &&
      (e.gems === 0 || e.gems === 1 || e.gems === 2) && Array.isArray(e.places) &&
      e.places.every(function (p) { return p && typeof p.name === 'string' && p.name !== '' && isSum(p.kopecks); });
  }

  var store = Common.createStore('uchet-finansov-savings-v1', isEntry, 'накопления');
  Common.stores.savings = store;

  function sorted() { return store.items.slice().sort(function (a, b) { return a.created - b.created; }); }
  function current() { var list = sorted(); return list[list.length - 1] || null; }
  function gems() { return store.items.reduce(function (s, e) { return s + e.gems; }, 0); }
  function rankIndex(count) {
    var index = -1;
    RANKS.forEach(function (r, i) { if (count >= r[0]) index = i; });
    return index;
  }

  function gemsFor(before, total) {
    var diff = total - before;
    return diff <= 0 ? 0 : diff >= BIG ? 2 : 1;
  }

  function shortDate(iso) {
    var p = iso.split('-');
    return p[2] + '.' + p[1] + (p[0] === Common.today().slice(0, 4) ? '' : '.' + p[0]);
  }

  function signed(kopecks) { return (kopecks > 0 ? '+' : kopecks < 0 ? '−' : '±') + formatMoney(Math.abs(kopecks)); }

  function placesSum(places) { return places.reduce(function (s, p) { return s + p.kopecks; }, 0); }

  // ---------- Экран ----------

  function render() {
    var now = current();
    $('savingsTotal').textContent = now ? formatMoney(now.total) : '0 ₽';
    $('savingsHint').hidden = !!now;
    var places = now ? now.places : [];
    $('savingsPlacesBox').hidden = !places.length;
    $('savingsNote').textContent = now && now.comment ? now.comment : '';
    $('savingsNote').hidden = !(now && now.comment);
    var list = $('savingsPlaces');
    list.textContent = '';
    places.forEach(function (p) {
      var li = element('li');
      li.appendChild(element('span', '', p.name));
      li.appendChild(element('strong', '', formatMoney(p.kopecks)));
      list.appendChild(li);
    });
    var history = sorted().reverse();
    var SHOWN = 8; // остальное — под «Показать ещё»
    var box = $('savingsHistory'), more = $('savingsHistoryMore');
    box.textContent = '';
    more.textContent = '';
    $('savingsMore').hidden = history.length <= SHOWN;
    $('savingsMoreTitle').textContent = 'Показать ещё (' + (history.length - SHOWN) + ')';
    history.forEach(function (e, i) {
      var older = history[i + 1];
      var li = element('li', 'saving-row');
      li.appendChild(element('span', 'saving-date', shortDate(e.date)));
      var main = element('span', 'saving-main');
      main.appendChild(element('span', 'saving-change', formatMoney(e.before) + ' → ' + formatMoney(e.total) + ' (' + signed(e.total - e.before) + ')'));
      // комментарий переходит из записи в запись — в истории показываем, только когда он изменился
      if (e.comment && (!older || older.comment !== e.comment)) main.appendChild(element('span', 'item-details', e.comment));
      li.appendChild(main);
      (i < SHOWN ? box : more).appendChild(li);
    });
    $('savingsHistoryEmpty').hidden = history.length > 0;
    $('gemCount').textContent = gems();
    $('gemBadge').setAttribute('aria-label', 'Алмазы: ' + gems() + '. Открыть витрину');
  }

  // ---------- Корректировка ----------
  // Общая сумма — всегда сумма по местам.

  var dialog = $('savingsDialog');
  var form = $('savingsForm');
  var zeroRow = null; // место, где сняли больше, чем было

  function amount(text) {
    var t = text.replace(/\s/g, '');
    if (/^0+([.,]0{1,2})?$/.test(t)) return 0;
    return Common.parseAmount(text);
  }

  function money(kopecks) { return String(kopecks / 100).replace('.', ','); }

  function setError(text) {
    $('savingsError').textContent = text || '';
    $('savingsError').hidden = !text;
  }

  function rows() { return Array.from($('savingsPlaceRows').children); }
  function rowName(row) { return row.children[0].value.trim(); }
  function rowSum(row) { var t = row.children[1].value.trim(); return t ? amount(t) : 0; }

  function placeRow(name, kopecks) {
    var row = element('div', 'place-row');
    var nameInput = element('input');
    nameInput.type = 'text';
    nameInput.maxLength = 40;
    nameInput.placeholder = 'Где (банк, наличные…)';
    nameInput.setAttribute('list', 'savingsPlaceNames');
    nameInput.setAttribute('aria-label', 'Место хранения');
    nameInput.value = name || '';
    var sumInput = element('input');
    sumInput.type = 'text';
    sumInput.inputMode = 'decimal';
    sumInput.placeholder = '0';
    sumInput.setAttribute('aria-label', 'Сумма в этом месте');
    sumInput.value = kopecks === undefined ? '' : money(kopecks);
    var remove = element('button', 'small', '×');
    remove.type = 'button';
    remove.title = 'Убрать место';
    remove.setAttribute('aria-label', 'Убрать место');
    remove.addEventListener('click', function () {
      row.remove();
      if (!rows().length) placeRow();
      syncSum();
    });
    row.appendChild(nameInput);
    row.appendChild(sumInput);
    row.appendChild(remove);
    $('savingsPlaceRows').appendChild(row);
    return row;
  }

  // Места из формы. null — если какая-то сумма записана неверно.
  function readPlaces() {
    var result = [], bad = false;
    rows().forEach(function (row) {
      var name = rowName(row), text = row.children[1].value.trim();
      if (!name && !text) return;
      var kopecks = text ? amount(text) : 0;
      if (kopecks === null) { bad = true; return; }
      result.push({ name: name || 'Без названия', kopecks: kopecks });
    });
    return bad ? null : result;
  }

  function syncSum() {
    var places = readPlaces();
    $('savingsNewSum').textContent = places ? formatMoney(placesSum(places)) : 'проверьте суммы';
    $('savingsZero').hidden = !zeroRow;
  }

  function fillPlaces(places) {
    $('savingsPlaceRows').textContent = '';
    places.forEach(function (p) { placeRow(p.name, p.kopecks); });
    if (!places.length) placeRow();
    syncSum();
  }

  function openForm() {
    var now = current();
    form.reset();
    setError('');
    zeroRow = null;
    $('savingsMessage').textContent = '';
    $('savingsHeard').hidden = true;
    voice.reset();
    var places = now ? now.places.slice() : [];
    // в прежних версиях общая сумма могла не совпадать с местами
    if (now && !places.length && now.total) places = [{ name: 'Накопления', kopecks: now.total }];
    fillPlaces(places);
    $('savingsComment').value = now ? now.comment : '';
    var names = $('savingsPlaceNames');
    names.textContent = '';
    var known = DEFAULT_PLACES.slice();
    store.items.forEach(function (e) { e.places.forEach(function (p) { if (known.indexOf(p.name) < 0) known.push(p.name); }); });
    known.forEach(function (n) { names.appendChild(new Option(n)); });
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function save(places, comment) {
    var now = current();
    var before = now ? now.total : 0;
    var total = placesSum(places);
    var entry = { id: Common.newId(), created: Date.now(), date: Common.today(), before: before, total: total,
      places: places, comment: comment.slice(0, 200), gems: gemsFor(before, total) };
    var oldRank = rankIndex(gems());
    if (!store.update(function (items) { return items.concat(entry); })) {
      setError('Не сохранено: браузер не дал записать данные.');
      return;
    }
    if (rankIndex(gems()) > oldRank) {
      try { localStorage.setItem(FRESH_KEY, String(rankIndex(gems()))); } catch (e) { /* не критично */ }
    }
    dialog.close();
    render();
    $('savingsMessage').textContent = 'Сохранено: ' + formatMoney(total) + '.' + (entry.gems ? ' Алмазов: +' + entry.gems + '.' : '');
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    Voice.stop();
    setError('');
    var places = readPlaces();
    if (places === null) return setError('Проверьте суммы по местам: например 150000 или 99,90.');
    var now = current();
    if (!now && !places.length) return setError('Укажите, где лежат накопления и сколько, например «Банк — 150000».');
    var comment = $('savingsComment').value.trim().slice(0, 200);
    if (now && placesSum(places) === now.total && JSON.stringify(places) === JSON.stringify(now.places) && comment === now.comment) {
      return setError('Ничего не изменилось.');
    }
    save(places, comment);
  });

  $('savingsZero').addEventListener('click', function () {
    if (zeroRow && zeroRow.parentNode) zeroRow.children[1].value = '0';
    zeroRow = null;
    setError('');
    syncSum();
  });

  $('savingsAddPlace').addEventListener('click', function () { placeRow().children[0].focus(); });
  $('savingsPlaceRows').addEventListener('input', function () { zeroRow = null; syncSum(); });
  $('savingsEdit').addEventListener('click', openForm);
  $('savingsCancel').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('close', function () { Voice.stop(); });

  // ---------- Голос ----------

  function filled() { return rows().filter(function (r) { return rowName(r) || r.children[1].value.trim(); }); }

  function findRow(name) {
    var key = name.toLowerCase();
    return rows().filter(function (r) { return rowName(r).toLowerCase() === key; })[0] || null;
  }

  function emptyRow() {
    return rows().filter(function (r) { return !rowName(r) && !r.children[1].value.trim(); })[0] || placeRow();
  }

  function applySpoken(text) {
    var r = Parser.parseSavings(text);
    zeroRow = null;
    if (r.total === null) return { text: 'Не расслышала сумму. Скажите ещё раз или введите вручную.', problem: true };
    var done = { text: 'Проверьте места и суммы и нажмите «Сохранить». Ошибку можно исправить вручную.' };

    if (r.places.length) { // полная раскладка
      fillPlaces(r.places);
      return done;
    }
    var list = filled();
    var row = r.place ? findRow(r.place) : list.length === 1 ? list[0] : null;
    if (r.mode === 'set') {
      if (list.length > 1) { syncSum(); return { text: 'Мест несколько. Скажите, где лежит сумма: например «150 тысяч в банке».', problem: true }; }
      row = row || emptyRow();
      if (!rowName(row)) row.children[0].value = 'Накопления';
      row.children[1].value = money(r.total);
      syncSum();
      return done;
    }
    if (!row && r.mode === 'add' && (r.place || !list.length)) {
      row = emptyRow();
      row.children[0].value = r.place || 'Накопления';
    }
    if (!row) {
      syncSum();
      return { text: r.place ? 'Места «' + r.place + '» нет в списке. Скажите, откуда сняли, или исправьте вручную.'
        : 'Мест несколько. Скажите, где изменилось: например «сняла 20 тысяч с карты».', problem: true };
    }
    var was = rowSum(row) || 0;
    var next = r.mode === 'add' ? was + r.total : was - r.total;
    if (next < 0) {
      zeroRow = row;
      syncSum();
      return { text: 'Сумма больше указанных сбережений (' + (rowName(row) || 'это место') + ': ' + formatMoney(was) + '). Можно сохранить 0,00.', problem: true };
    }
    row.children[1].value = money(next);
    syncSum();
    return done;
  }

  var voice = Voice.create({
    button: $('savingsMic'),
    label: $('savingsMicLabel'),
    status: $('savingsVoiceStatus'),
    cancel: $('savingsVoiceCancel'),
    stopHint: 'нажмите на микрофон ещё раз',
    getText: function () { return ''; },
    setText: function (text) {
      $('savingsHeard').hidden = !text;
      $('savingsHeard').textContent = text ? '«' + text + '»' : '';
    },
    onDone: applySpoken,
    silence: function () { return 5000; }
  });

  // ---------- Алмазы ----------

  function openGems() {
    var count = gems();
    var fresh = -1;
    try { fresh = Number(localStorage.getItem(FRESH_KEY) || -1); localStorage.removeItem(FRESH_KEY); } catch (e) { /* не критично */ }
    $('gemsTotal').textContent = '💎 ' + count;
    var reached = rankIndex(count);
    $('gemsRank').textContent = reached >= 0 ? 'Звание: ' + RANKS[reached][1] : 'Званий пока нет';
    var list = $('gemsRanks');
    list.textContent = '';
    RANKS.forEach(function (r, i) {
      var li = element('li', 'rank' + (count >= r[0] ? ' got' : '') + (i === fresh && count >= r[0] ? ' fresh' : ''));
      li.appendChild(element('span', 'rank-gem', count >= r[0] ? '💎' : '◇'));
      var main = element('span', 'rank-main');
      main.appendChild(element('strong', '', r[1]));
      main.appendChild(element('span', 'item-details', r[0] + ' ' + (r[0] === 1 ? 'алмаз' : r[0] < 5 ? 'алмаза' : 'алмазов')));
      li.appendChild(main);
      list.appendChild(li);
    });
    $('gemsDialog').showModal();
  }

  $('gemBadge').addEventListener('click', openGems);
  $('gemsClose').addEventListener('click', function () { $('gemsDialog').close(); });

  window.addEventListener('storage', function (event) {
    if (event.key !== store.key || !store.canSave) return;
    store.load();
    render();
  });
  document.addEventListener('data-restored', render);

  store.load();
  render();

  root.Savings = {
    render: render, isEntry: isEntry,
    total: function () { var now = current(); return now ? now.total : null; }
  };
})(this);
