// Общее для всех разделов: хранение, форматы, мелкие помощники.
(function (root) {
  'use strict';

  function $(id) { return document.getElementById(id); }

  function element(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  function showWarning(text) {
    $('storageWarning').textContent = text;
    $('storageWarning').hidden = false;
  }

  var stores = {};

  // Список записей в браузере.
  function createStore(key, isValid, what) {
    var store = {
      key: key,
      items: [],
      canSave: true,
      load: function () {
        try {
          store.items = read();
          store.canSave = true;
        } catch (e) {
          // Повреждённые данные не перезаписываем, чтобы их можно было восстановить.
          store.canSave = false;
          showWarning('Не удалось прочитать сохранённые ' + what + '. Чтобы их не потерять, сохранение для них отключено. Не очищайте данные браузера.');
        }
      },
      // Меняет список и сразу записывает его. Возвращает false, если записать не вышло.
      update: function (change) {
        if (!store.canSave) return false;
        try {
          var next = change(read()); // свежие данные: приложение может быть открыто в двух вкладках
          localStorage.setItem(key, JSON.stringify(next));
          store.items = next;
          return true;
        } catch (e) {
          showWarning('Браузер не дал сохранить изменения. Проверьте, не открыта ли страница в режиме инкогнито и есть ли место на диске.');
          return false;
        }
      }
    };

    function read() {
      var raw = localStorage.getItem(key);
      if (raw === null) return [];
      var data = JSON.parse(raw);
      if (!Array.isArray(data) || !data.every(isValid)) throw new Error('bad data');
      return data;
    }

    return store;
  }

  var money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

  function formatMoney(kopecks) {
    var text = kopecks % 100 === 0
      ? money.format(kopecks / 100)
      : (kopecks / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return text + ' ₽';
  }

  // "1 250,50" -> копейки, а если это не сумма больше нуля — null
  function parseAmount(text) {
    var raw = text.replace(/\s/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
    var value = Number(raw);
    return value <= 0 || value > 1000000000 ? null : Math.round(value * 100);
  }

  function toIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function today() { return toIso(new Date()); }

  // Если такого числа в месяце нет, берётся последний день.
  function addMonths(iso, n) {
    var p = iso.split('-');
    var index = +p[0] * 12 + (+p[1] - 1) + n;
    var year = Math.floor(index / 12), month = index % 12;
    var last = new Date(year, month + 1, 0).getDate();
    return year + '-' + String(month + 1).padStart(2, '0') + '-' + String(Math.min(+p[2], last)).padStart(2, '0');
  }

  function addDays(iso, n) {
    var d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function plain(s) { return s.toLowerCase().replace(/ё/g, 'е'); }

  // Место находки в тексте; пустой запрос подходит всегда.
  function search(text, query) { return plain(text).indexOf(plain(query.trim())); }

  // "2026-11" -> "Ноябрь 2026"
  function monthTitle(month) {
    var p = month.split('-');
    var name = new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('ru-RU', { month: 'long' });
    return name.charAt(0).toUpperCase() + name.slice(1) + ' ' + p[0];
  }

  function dayTitle(iso) {
    var now = new Date();
    if (iso === toIso(now)) return 'Сегодня';
    var p = iso.split('-');
    var options = { day: 'numeric', month: 'long' };
    if (+p[0] !== now.getFullYear()) options.year = 'numeric';
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('ru-RU', options);
  }

  var ICONS = {
    'Продукты': '🛒', 'Хозтовары': '🧽', 'Кафе': '☕', 'Транспорт': '🚕', 'Дом': '🏠', 'Дом и связь': '🏠', 'Услуги': '💡', 'Здоровье и красота': '💅', 'Здоровье': '💊', 'Кредиты и долги': '🏦', 'Одежда': '👕',
    'Развлечения': '🎬', 'Зарплата': '💰', 'Подработка': '💼', 'Возврат': '↩️', 'Подарок': '🎁'
  };

  function icon(op) { return ICONS[op.category] || (op.type === 'income' ? '💵' : '🧾'); }

  function total(items, type) {
    return items.reduce(function (sum, op) { return op.type === type ? sum + op.kopecks : sum; }, 0);
  }

  root.Common = {
    stores: stores,
    $: $, element: element, newId: newId, createStore: createStore, formatMoney: formatMoney, parseAmount: parseAmount,
    addMonths: addMonths, addDays: addDays, search: search, toIso: toIso, today: today, monthTitle: monthTitle, dayTitle: dayTitle, icon: icon, total: total
  };
})(this);
