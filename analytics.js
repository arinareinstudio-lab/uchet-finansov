// Раздел «Аналитика»: итоги за период, кольцо по категориям, операции категории.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element, formatMoney = Common.formatMoney;
  var SVG = 'http://www.w3.org/2000/svg';

  // Цвет закреплён за категорией и не зависит от её места в списке.
  var COLORS = {
    'Продукты': '#2a78d6', 'Хозтовары': '#eb6834', 'Кафе': '#1baf7a', 'Транспорт': '#eda100', 'Дом': '#e87ba4',
    'Услуги': '#008300', 'Здоровье и красота': '#6250d6', 'Здоровье': '#6250d6', 'Кредиты и долги': '#8a5a2b', 'Одежда': '#e34948', 'Развлечения': '#0b8fa8',
    'Зарплата': '#2a78d6', 'Подработка': '#eb6834', 'Возврат': '#1baf7a', 'Подарок': '#eda100',
    'Другое': '#93a1b1', 'Дом и связь': '#5b6b80'
  };

  var state = { period: 'month', offset: 0, type: 'expense', category: null };
  var lastItems = [];

  function color(name) { return COLORS[name] || COLORS['Дом и связь']; }

  // Какой период показываем: префикс даты и подпись.
  function range() {
    var now = new Date();
    if (state.period === 'all') return { prefix: '', title: 'Всё время' };
    if (state.period === 'year') {
      var year = String(now.getFullYear() + state.offset);
      return { prefix: year, title: year + ' год' };
    }
    var d = new Date(now.getFullYear(), now.getMonth() + state.offset, 1);
    var month = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    return { prefix: month, title: Common.monthTitle(month) };
  }

  // Целые проценты, которые в сумме дают ровно 100.
  function percents(values) {
    var whole = values.reduce(function (a, b) { return a + b; }, 0);
    var exact = values.map(function (v) { return v / whole * 100; });
    var result = exact.map(Math.floor);
    var left = 100 - result.reduce(function (a, b) { return a + b; }, 0);
    exact.map(function (x, i) { return { i: i, rest: x - Math.floor(x) }; })
      .sort(function (a, b) { return b.rest - a.rest; })
      .slice(0, left)
      .forEach(function (x) { result[x.i]++; });
    return result;
  }

  function plural(n) {
    var tail = n % 10, teen = n % 100 > 10 && n % 100 < 20;
    if (!teen && tail === 1) return n + ' операция';
    if (!teen && tail > 1 && tail < 5) return n + ' операции';
    return n + ' операций';
  }

  // ---------- Среднее за 3 полных месяца и подушка ----------

  // Три последних полных месяца. null — если записей за них ещё нет целиком.
  function lastThreeMonths(items) {
    var now = new Date();
    var from = new Date(now.getFullYear(), now.getMonth() - 3, 1), to = new Date(now.getFullYear(), now.getMonth(), 0);
    var start = Common.toIso(from), end = Common.toIso(to);
    var first = items.reduce(function (min, op) { return !min || op.date < min ? op.date : min; }, '');
    if (!first || first > start) return null;
    var spent = Common.total(items.filter(function (op) { return op.date >= start && op.date <= end; }), 'expense');
    var days = Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), 1)) / 86400000) + 1;
    var name = function (d) { return d.toLocaleDateString('ru-RU', { month: 'long' }); };
    return { spent: spent, perDay: Math.round(spent / days / 100) * 100, perMonth: Math.round(spent / 3 / 100) * 100, title: name(from) + '–' + name(to) };
  }

  function months(n) {
    var rounded = Math.round(n * 10) / 10;
    var text = rounded.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
    if (rounded % 1) return text + ' месяца';
    var tail = rounded % 10, teen = rounded % 100 > 10 && rounded % 100 < 20;
    return text + (!teen && tail === 1 ? ' месяц' : !teen && tail > 1 && tail < 5 ? ' месяца' : ' месяцев');
  }

  function renderAverage(items, savings) {
    var three = lastThreeMonths(items);
    $('averageWait').hidden = !!three;
    $('averageBox').hidden = !three;
    if (!three) return;
    $('averageSum').textContent = formatMoney(three.perDay);
    $('averageNote').textContent = 'за ' + three.title + ', в месяц ' + formatMoney(three.perMonth);
    if (savings === null) {
      $('cushionSum').textContent = '—';
      $('cushionNote').textContent = 'Укажите сумму в разделе «Накопления».';
    } else if (!three.perMonth) {
      $('cushionSum').textContent = '—';
      $('cushionNote').textContent = 'Расходов за эти месяцы нет.';
    } else {
      var n = savings / three.perMonth;
      $('cushionSum').textContent = '≈ ' + months(n);
      $('cushionNote').textContent = formatMoney(savings) + ' хватит примерно на ' + months(n) + ' при средних расходах ' +
        formatMoney(three.perMonth) + ' в месяц, без учёта роста цен.';
    }
  }

  // ---------- Кольцо ----------

  function svg(tag, attrs, text) {
    var el = document.createElementNS(SVG, tag);
    Object.keys(attrs).forEach(function (name) { el.setAttribute(name, attrs[name]); });
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function renderDonut(groups, whole) {
    var box = $('donut');
    box.textContent = '';
    var picked = groups.filter(function (g) { return g.name === state.category && g.sum; })[0];
    box.classList.toggle('picked', !!picked);

    var R = 88, WIDTH = 34, C = 2 * Math.PI * R;
    var picture = svg('svg', { viewBox: '0 0 320 270', role: 'img',
      'aria-label': 'Доли категорий. Суммы и проценты перечислены ниже.' });
    function ring(attrs) {
      return svg('circle', Object.assign({ cx: 160, cy: 135, r: R, fill: 'none', 'stroke-width': WIDTH }, attrs));
    }
    function point(turn, radius) {
      var angle = turn * 2 * Math.PI - Math.PI / 2;
      return { x: 160 + radius * Math.cos(angle), y: 135 + radius * Math.sin(angle) + 5 };
    }

    if (!whole) picture.appendChild(ring({ stroke: '#e9eef3' }));

    var shown = groups.filter(function (g) { return g.sum; });
    var gap = shown.length > 1 ? 2 : 0;
    var turn = 0, lastLabel = -1;
    shown.forEach(function (g) {
      var part = g.sum / whole;
      var length = Math.max(part * C - gap, 1);
      var slice = ring({ stroke: color(g.name), 'stroke-dasharray': length + ' ' + (C - length),
        transform: 'rotate(' + (turn * 360 - 90) + ' 160 135)', 'class': 'slice' + (g === picked ? ' on' : '') });
      slice.dataset.category = g.name;
      slice.appendChild(svg('title', {}, g.name + ': ' + formatMoney(g.sum) + ', ' + g.share));
      picture.appendChild(slice);

      var middle = turn + part / 2;
      if (part >= 0.07) {
        var inside = point(middle, R);
        picture.appendChild(svg('text', { x: inside.x, y: inside.y, 'class': 'mark' }, Common.icon({ category: g.name, type: state.type })));
      }
      // подписи мелких соседних долей налезали бы друг на друга: они есть в списке ниже
      if (part >= 0.03 && middle - lastLabel >= 0.045) {
        var outside = point(middle, R + WIDTH / 2 + 18);
        picture.appendChild(svg('text', { x: outside.x, y: outside.y }, g.share));
        lastLabel = middle;
      }
      turn += part;
    });

    var sumText = formatMoney(picked ? picked.sum : whole);
    var center = svg('text', { x: 160, y: 140, 'class': 'center-sum' }, sumText);
    if (sumText.length > 10) center.style.fontSize = Math.floor(235 / sumText.length) + 'px';
    picture.appendChild(center);
    picture.appendChild(svg('text', { x: 160, y: 160 }, picked ? picked.name : state.type === 'expense' ? 'Расходы' : 'Доходы'));
    box.appendChild(picture);
  }

  function renderLegend(groups) {
    var list = $('legend');
    list.textContent = '';
    groups.forEach(function (g) {
      var li = element('li');
      var button = element('button', g.sum ? '' : 'zero');
      button.type = 'button';
      button.dataset.category = g.name;
      button.setAttribute('aria-pressed', String(g.name === state.category));
      var picture = element('span', 'legend-icon', Common.icon({ category: g.name, type: state.type }));
      picture.style.background = color(g.name) + '33';
      picture.style.boxShadow = 'inset 0 0 0 3px ' + color(g.name);
      picture.setAttribute('aria-hidden', 'true');
      button.appendChild(picture);
      var main = element('span');
      main.appendChild(element('span', 'legend-name', g.name));
      main.appendChild(element('span', 'legend-note', g.sum ? g.share + ', ' + plural(g.count) : 'нет операций'));
      button.appendChild(main);
      button.appendChild(element('span', 'legend-sum', formatMoney(g.sum)));
      li.appendChild(button);
      list.appendChild(li);
    });
  }

  // ---------- Списки операций ----------

  function operationItem(op, title, details) {
    var li = element('li', 'item compact ' + op.type);
    var picture = element('span', 'item-icon', Common.icon(op));
    picture.setAttribute('aria-hidden', 'true');
    li.appendChild(picture);
    var main = element('div', 'item-main');
    main.appendChild(element('span', 'item-title', title));
    main.appendChild(element('span', 'item-details', details));
    li.appendChild(main);
    li.appendChild(element('span', 'item-sum', formatMoney(op.kopecks)));
    return li;
  }

  function renderCategory(ofType, title) {
    $('categoryPanel').hidden = !state.category;
    if (!state.category) return;
    var items = ofType.filter(function (op) { return op.category === state.category; })
      .sort(function (a, b) { return b.date.localeCompare(a.date) || b.created - a.created; });
    $('categoryTitle').textContent = state.category + ', ' + title.charAt(0).toLowerCase() + title.slice(1);
    $('categorySum').textContent = formatMoney(Common.total(items, state.type));
    $('categoryEmpty').hidden = items.length > 0;
    var list = $('categoryList');
    list.textContent = '';
    items.forEach(function (op) {
      list.appendChild(operationItem(op, op.comment || op.category, Common.dayTitle(op.date)));
    });
  }

  // ---------- Экран ----------

  function render(items) {
    lastItems = items;
    var r = range();
    var ofPeriod = items.filter(function (op) { return op.date.indexOf(r.prefix) === 0; });
    var income = Common.total(ofPeriod, 'income');
    var expense = Common.total(ofPeriod, 'expense');
    var rest = income - expense;

    $('periodTitle').textContent = r.title;
    $('periodPrev').hidden = $('periodNext').hidden = state.period === 'all';
    $('periodSelect').value = state.period;
    var savings = root.Savings ? Savings.total() : null;
    $('sumSavings').textContent = savings === null ? 'не указаны' : formatMoney(savings);
    $('sumSavings').classList.toggle('none', savings === null);
    renderAverage(items, savings);
    $('sumIncome').textContent = formatMoney(income);
    $('sumExpense').textContent = formatMoney(expense);
    $('sumRest').textContent = (rest < 0 ? '−' : '') + formatMoney(Math.abs(rest));

    document.querySelectorAll('#structureTabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.type === state.type));
    });

    var isExpense = state.type === 'expense';
    var ofType = ofPeriod.filter(function (op) { return op.type === state.type; });
    var whole = isExpense ? expense : income;

    $('structureTitle').textContent = isExpense ? 'Структура расходов' : 'Структура доходов';
    $('structureEmpty').hidden = ofType.length > 0;
    $('structureEmpty').textContent = (isExpense ? 'Расходов' : 'Доходов') + ' за этот период нет.';
    $('analyticsDetails').hidden = ofType.length === 0;

    // все категории списка плюс прежние, если они встречаются в записях
    var groups = new Map();
    Parser.CATEGORIES[state.type].forEach(function (name) { groups.set(name, { name: name, sum: 0, count: 0 }); });
    ofType.forEach(function (op) {
      var g = groups.get(op.category) || { name: op.category, sum: 0, count: 0 };
      g.sum += op.kopecks;
      g.count++;
      groups.set(op.category, g);
    });
    groups = Array.from(groups.values()).sort(function (a, b) { return b.sum - a.sum; });
    if (whole) {
      percents(groups.map(function (g) { return g.sum; })).forEach(function (p, i) {
        groups[i].share = p === 0 ? 'меньше 1%' : p + '%';
      });
    }

    renderDonut(groups, whole);
    renderLegend(groups);
    renderCategory(ofType, r.title);

    if (!ofType.length) return;

    $('largestTitle').textContent = isExpense ? 'Самые крупные покупки' : 'Самые крупные поступления';
    var largest = $('largest');
    largest.textContent = '';
    ofType.slice().sort(function (a, b) { return b.kopecks - a.kopecks; }).slice(0, 3).forEach(function (op) {
      largest.appendChild(operationItem(op, op.category, Common.dayTitle(op.date) + (op.comment ? ', ' + op.comment : '')));
    });
  }

  function pick(name) {
    state.category = state.category === name ? null : name;
    render(lastItems);
    var button = Array.from($('legend').querySelectorAll('button')).filter(function (b) { return b.dataset.category === name; })[0];
    if (button) button.focus({ preventScroll: true });
    if (state.category) $('categoryPanel').scrollIntoView({ block: 'nearest' });
  }

  function move(step) {
    if (state.period === 'all') return;
    state.offset += step;
    render(lastItems);
  }

  // ---------- Свайп по кольцу ----------

  var start = null, swiped = false;
  $('donut').addEventListener('pointerdown', function (event) {
    if (!event.isPrimary) return;
    start = { x: event.clientX, y: event.clientY };
    swiped = false;
  });
  window.addEventListener('pointerup', function (event) {
    if (!start || !event.isPrimary) return;
    var dx = event.clientX - start.x, dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped = true;
    move(dx > 0 ? -1 : 1); // вправо — предыдущий период
  });
  window.addEventListener('pointercancel', function () { start = null; });

  $('donut').addEventListener('click', function (event) {
    if (!swiped && event.target.dataset.category) pick(event.target.dataset.category);
  });
  $('legend').addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (button) pick(button.dataset.category);
  });

  $('periodSelect').addEventListener('change', function () {
    state.period = this.value;
    state.offset = 0;
    render(lastItems);
  });
  $('structureTabs').addEventListener('click', function (event) {
    if (!event.target.dataset.type) return;
    state.type = event.target.dataset.type;
    state.category = null;
    render(lastItems);
  });
  $('periodPrev').addEventListener('click', function () { move(-1); });
  $('periodNext').addEventListener('click', function () { move(1); });

  root.Analytics = { render: render };
})(this);
