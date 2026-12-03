// Раздел «Дела»: список дел, поиск и напоминания внутри приложения.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element;
  var REPEATS = { once: 'Один раз', day: 'Каждый день', days: 'По дням недели', week: 'Еженедельно', month: 'Ежемесячно', year: 'Ежегодно' };
  var DAY_NAMES = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  var MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

  function isMoment(value) {
    return typeof value === 'string' && MOMENT.test(value) && !isNaN(new Date(value)) &&
      new Date(value + 'Z').toISOString().slice(0, 16) === value;
  }

  // remind: start — первая дата, at — ближайшее невыполненное, shown — последнее скрытое напоминание
  function isTask(task) {
    var r = task && task.remind;
    return !!task && typeof task.id === 'string' && task.id !== '' && typeof task.text === 'string' && typeof task.done === 'boolean' &&
      (!r || (isMoment(r.start) && isMoment(r.at) && Object.prototype.hasOwnProperty.call(REPEATS, r.repeat) &&
        (r.shown === '' || isMoment(r.shown)) && (r.repeat !== 'days' || isDays(r.days))));
  }

  // Дни недели: 1 — понедельник … 7 — воскресенье, по возрастанию, без повторов.
  function isDays(days) {
    return Array.isArray(days) && days.length > 0 && days.every(function (d, i) {
      return Number.isInteger(d) && d >= 1 && d <= 7 && (i === 0 || d > days[i - 1]);
    });
  }

  function weekday(date) { return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7 + 1; }

  var store = Common.createStore('uchet-finansov-tasks-v1', isTask, 'дела');
  Common.stores.tasks = store;

  var editing = null;
  var query = '';

  // ---------- Время ----------

  function now() {
    var d = new Date();
    return Common.today() + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  // Дата номер n от начала. Месяцы считаются от первой даты, чтобы 31-е число не сползало.
  function occurrence(r, n) {
    var date = r.start.slice(0, 10), time = r.start.slice(10);
    if (r.repeat === 'day') return Common.addDays(date, n) + time;
    if (r.repeat === 'days') {
      // start всегда приходится на отмеченный день; считаем от понедельника его недели
      var k = r.days.length, first = weekday(date);
      var m = n + r.days.filter(function (d) { return d < first; }).length;
      var monday = Common.addDays(date, 1 - first);
      return Common.addDays(monday, 7 * Math.floor(m / k) + r.days[m % k] - 1) + time;
    }
    if (r.repeat === 'week') return Common.addDays(date, n * 7) + time;
    if (r.repeat === 'month') return Common.addMonths(date, n) + time;
    if (r.repeat === 'year') return Common.addMonths(date, n * 12) + time;
    return r.start;
  }

  // Номер первой даты, которая позже указанной.
  function indexAfter(r, moment) {
    var low = 0, high = 1;
    while (occurrence(r, high) <= moment) high *= 2;
    while (low < high) {
      var middle = Math.floor((low + high) / 2);
      if (occurrence(r, middle) > moment) high = middle;
      else low = middle + 1;
    }
    return low;
  }

  function nextAfter(r, moment) { return occurrence(r, indexAfter(r, moment)); }

  // Последнее наступившее и ещё не выполненное напоминание.
  function latestDue(r) {
    var t = now();
    if (r.at > t) return '';
    return r.repeat === 'once' ? r.at : occurrence(r, indexAfter(r, t) - 1);
  }

  function repeatTitle(r) {
    if (r.repeat === 'once') return '';
    if (r.repeat === 'days') return ', ' + r.days.map(function (d) { return DAY_NAMES[d]; }).join(', ');
    return ', ' + REPEATS[r.repeat].toLowerCase();
  }

  function momentTitle(moment) { return Common.dayTitle(moment.slice(0, 10)) + ', ' + moment.slice(11); }

  // ---------- Изменения ----------

  function change(id, patch) {
    var ok = store.update(function (items) {
      return items.map(function (t) { return t.id === id ? Object.assign({}, t, patch(t)) : t; });
    });
    render();
    return ok;
  }

  // Повторяющееся дело не завершается, а переходит на следующую дату.
  function setDone(task, done) {
    var r = task.remind;
    var repeats = done && r && r.repeat !== 'once';
    var next = repeats && nextAfter(r, r.at > now() ? r.at : now());
    var saved = change(task.id, function (t) {
      return repeats && t.remind ? { remind: Object.assign({}, t.remind, { at: next }) } : { done: done };
    });
    $('taskMessage').textContent = saved && repeats
      ? 'Выполнено. Следующий раз: ' + momentTitle(next) + '. Чтобы убрать дело совсем, удалите его.' : '';
  }

  // ---------- Список ----------

  function button(className, symbol, label, onClick) {
    var b = element('button', className, symbol);
    b.type = 'button';
    b.title = label.split(':')[0];
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  function taskItem(task) {
    var li = element('li', 'task' + (task.done ? ' completed' : ''));
    var label = element('label', 'task-label');
    var box = element('input', 'task-check');
    box.type = 'checkbox';
    box.checked = task.done;
    box.addEventListener('change', function () { setDone(task, box.checked); });
    label.appendChild(box);
    var main = element('span', 'task-main');
    main.appendChild(element('span', 'task-text', task.text));
    if (task.remind) {
      var late = !task.done && task.remind.at < now();
      main.appendChild(element('span', 'task-remind' + (late ? ' late' : ''),
        '⏰ ' + momentTitle(task.remind.at) + repeatTitle(task.remind)));
    }
    label.appendChild(main);
    li.appendChild(label);

    var actions = element('div', 'item-actions');
    actions.appendChild(button('small', '✎', 'Изменить: ' + task.text, function () { openForm(task); }));
    actions.appendChild(button('small', '×', 'Удалить: ' + task.text, function () {
      if (!confirm('Удалить дело «' + task.text + '»?')) return;
      store.update(function (items) { return items.filter(function (t) { return t.id !== task.id; }); });
      render();
    }));
    li.appendChild(actions);
    return li;
  }

  function groupOf(task) {
    if (task.done) return 'done';
    if (!task.remind) return 'none';
    if (task.remind.at < now()) return 'late';
    return task.remind.at.slice(0, 10) === Common.today() ? 'today' : 'later';
  }

  function render() {
    var found = store.items.filter(function (t) { return Common.search(t.text, query) >= 0; });
    var groups = { late: [], today: [], later: [], none: [], done: [] };
    found.slice().reverse().forEach(function (t) { groups[groupOf(t)].push(t); }); // новые сверху
    ['late', 'today', 'later'].forEach(function (name) {
      groups[name].sort(function (a, b) { return a.remind.at.localeCompare(b.remind.at); });
    });

    Object.keys(groups).forEach(function (name) {
      var list = $('tasks-' + name);
      list.textContent = '';
      groups[name].forEach(function (task) { list.appendChild(taskItem(task)); });
      $('tasksGroup-' + name).hidden = groups[name].length === 0;
    });
    if (query) $('tasksGroup-done').open = true;
    $('doneTitle').textContent = 'Завершено: ' + groups.done.length;

    var left = store.items.filter(function (t) { return !t.done; }).length;
    $('tasksEmpty').hidden = found.length > groups.done.length || (!!query && found.length > 0);
    $('tasksEmpty').textContent = query ? 'Ничего не найдено.'
      : store.items.length ? 'Все дела выполнены.'
      : 'Дел пока нет. Нажмите кнопку с карандашом, чтобы добавить.';
    $('tasksCount').textContent = store.items.length ? 'Осталось: ' + left : '';
    renderBanner();
  }

  // ---------- Баннер напоминания ----------

  function dueTasks() {
    return store.items.filter(function (t) {
      if (t.done || !t.remind) return false;
      var due = latestDue(t.remind);
      return due && due > t.remind.shown;
    }).sort(function (a, b) { return latestDue(a.remind).localeCompare(latestDue(b.remind)); });
  }

  var bannerKey = '';

  function renderBanner() {
    var due = dueTasks();
    $('banner').hidden = due.length === 0;
    var key = due.map(function (t) { return t.id + t.remind.at + t.text; }).join('|');
    if (key === bannerKey) return; // чтобы программа чтения с экрана не повторяла одно и то же
    bannerKey = key;
    if (!due.length) return;
    $('bannerText').textContent = due[0].text;
    $('bannerTime').textContent = 'Напоминание: ' + momentTitle(latestDue(due[0].remind)) +
      (due.length > 1 ? '. Ещё напоминаний: ' + (due.length - 1) : '');
  }

  $('bannerDone').addEventListener('click', function () {
    var task = dueTasks()[0];
    if (task) setDone(task, true);
  });
  $('bannerHide').addEventListener('click', function () {
    var task = dueTasks()[0];
    if (!task) return;
    var due = latestDue(task.remind);
    change(task.id, function (t) { return t.remind ? { remind: Object.assign({}, t.remind, { shown: due }) } : {}; });
  });

  var lastMinute = now();
  setInterval(function () {
    if (now() === lastMinute) return;
    lastMinute = now();
    render();
  }, 5000);

  // ---------- Окно дела ----------

  var dialog = $('taskDialog');
  var form = $('taskForm');
  var input = $('taskInput');

  function showRemind(on) {
    $('remindBlock').hidden = !on;
    $('remindToggle').textContent = on ? '⏰ Убрать напоминание' : '⏰ Добавить напоминание';
    $('remindToggle').setAttribute('aria-expanded', String(on));
  }

  function setDefaultMoment() {
    var d = new Date(Date.now() + 3600000); // через час, ровно
    $('remindDate').value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    $('remindTime').value = String(d.getHours()).padStart(2, '0') + ':00';
    $('remindRepeat').value = 'once';
    setDays([weekday($('remindDate').value)]);
  }

  // ---------- Дни недели ----------

  function setDays(days) {
    document.querySelectorAll('#remindDays button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(days.indexOf(Number(b.dataset.day)) >= 0));
    });
    syncDays();
  }

  function readDays() {
    return Array.from(document.querySelectorAll('#remindDays button[aria-pressed="true"]'))
      .map(function (b) { return Number(b.dataset.day); }).sort(function (a, b) { return a - b; });
  }

  function syncDays() { $('remindDays').hidden = $('remindRepeat').value !== 'days'; }

  $('remindRepeat').addEventListener('change', syncDays);
  $('remindDays').addEventListener('click', function (event) {
    var b = event.target.closest('button');
    if (!b) return;
    b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
  });

  function openForm(task) {
    editing = task || null;
    $('taskError').hidden = true;
    $('taskTitle').textContent = task ? 'Редактировать дело' : 'Новое дело';
    input.value = task ? task.text : '';
    setDefaultMoment();
    if (task && task.remind) {
      $('remindDate').value = task.remind.at.slice(0, 10);
      $('remindTime').value = task.remind.at.slice(11);
      $('remindRepeat').value = task.remind.repeat;
      setDays(task.remind.days || [weekday(task.remind.at.slice(0, 10))]);
    }
    showRemind(!!(task && task.remind));
    voice.reset();
    $('taskMessage').textContent = '';
    dialog.showModal();
    input.focus();
  }

  function fail(text, field) {
    $('taskError').textContent = text;
    $('taskError').hidden = false;
    field.focus();
  }

  $('remindToggle').addEventListener('click', function () { showRemind($('remindBlock').hidden); });

  var voice = Voice.create({
    button: $('taskMic'),
    label: $('taskMicLabel'),
    status: $('taskStatus'),
    cancel: $('taskVoiceCancel'),
    stopHint: 'нажмите на микрофон ещё раз',
    doneText: 'Проверьте текст и нажмите «Готово» внизу.',
    getText: function () { return input.value; },
    setText: function (text) { input.value = text.charAt(0).toUpperCase() + text.slice(1); },
    silence: function () { return 5000; }
  });

  input.addEventListener('input', function () { voice.discard(); });
  input.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    voice.discard();
    $('taskError').hidden = true;
    var text = input.value.trim().slice(0, 300);
    if (!text) return fail('Напишите, что нужно сделать.', input);

    var remind = null;
    if (!$('remindBlock').hidden) {
      var at = $('remindDate').value + 'T' + $('remindTime').value;
      var repeat = $('remindRepeat').value;
      var days = repeat === 'days' ? readDays() : null;
      if (!isMoment(at)) return fail('Укажите дату и время напоминания.', $('remindDate'));
      if (days && !days.length) return fail('Отметьте хотя бы один день недели.', $('remindRepeat'));
      if (days) {
        // первое напоминание — ближайший отмеченный день, начиная с выбранной даты
        var date = at.slice(0, 10);
        while (days.indexOf(weekday(date)) < 0) date = Common.addDays(date, 1);
        at = date + at.slice(10);
      }
      var old = editing && editing.remind;
      if (old && old.at === at && old.repeat === repeat && String(old.days) === String(days || undefined)) remind = old;
      else if (days && at <= now()) {
        var probe = { start: at, repeat: 'days', days: days };
        at = occurrence(probe, indexAfter(probe, now()));
        remind = { start: at, at: at, repeat: repeat, days: days, shown: '' };
      } else if (at <= now()) return fail('Это время уже прошло. Выберите время позже.', $('remindTime'));
      else {
        remind = { start: at, at: at, repeat: repeat, shown: '' };
        if (days) remind.days = days;
      }
    }

    var id = editing && editing.id;
    var saved = store.update(function (items) {
      if (!id) {
        var task = { id: Common.newId(), created: Date.now(), text: text, done: false };
        if (remind) task.remind = remind;
        return items.concat(task);
      }
      return items.map(function (t) {
        if (t.id !== id) return t;
        var copy = Object.assign({}, t, { text: text });
        delete copy.remind;
        if (remind) copy.remind = remind;
        return copy;
      });
    });
    if (!saved) return fail('Дело не сохранено: браузер не дал записать данные.', input);
    if (query && Common.search(text, query) < 0) {
      query = '';
      $('taskSearch').value = '';
    }
    dialog.close();
    render();
  });

  dialog.addEventListener('close', function () { voice.discard(); });
  $('taskClose').addEventListener('click', function () { dialog.close(); });
  $('taskAdd').addEventListener('click', function () { openForm(); });
  $('taskSearch').addEventListener('input', function () {
    query = this.value;
    render();
  });

  window.addEventListener('storage', function (event) {
    if (event.key !== store.key || !store.canSave) return;
    store.load();
    render();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) render();
  });
  document.addEventListener('data-restored', render);

  store.load();
  render();

  root.Todo = { render: render, isTask: isTask };
})(this);
