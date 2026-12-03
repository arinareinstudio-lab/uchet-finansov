// Резервная копия: все операции, долги, дела и блокнот с фото в один файл и обратно.
// Восстановление только добавляет недостающие записи: ничего не удаляет и не заменяет.
(function () {
  'use strict';

  var $ = Common.$, stores = Common.stores;

  var APP = 'uchet-finansov';
  var DATE_KEY = 'uchet-finansov-backup-date';
  var MAX_SIZE = 300 * 1024 * 1024;

  function setStatus(text, isProblem) {
    $('backupStatus').textContent = text;
    $('backupStatus').classList.toggle('problem', !!isProblem);
  }

  function showLastDate() {
    var saved = null;
    try { saved = localStorage.getItem(DATE_KEY); } catch (e) { /* хранилище недоступно */ }
    $('backupDate').textContent = saved
      ? 'Последний раз копию скачивали ' + saved + '.'
      : 'Копию ещё не скачивали.';
  }

  function readAll() {
    var list = [stores.operations, stores.tasks, stores.debts, stores.notes, stores.savings];
    list.forEach(function (s) { s.load(); });
    return list.every(function (s) { return s.canSave; });
  }

  // ---------- Сохранение ----------

  $('backupSave').addEventListener('click', function () {
    if (!readAll()) {
      setStatus('Записи не читаются, поэтому копия не создана: она получилась бы неполной.', true);
      return;
    }
    var operations = stores.operations.items;
    var tasks = stores.tasks.items;
    var debts = stores.debts.items;
    var notes = stores.notes.items;
    var savings = stores.savings.items;
    if (!operations.length && !tasks.length && !debts.length && !notes.length && !savings.length) {
      setStatus('Сохранять пока нечего: записей, долгов, накоплений, дел и заметок нет.', true);
      return;
    }
    var ids = Array.from(new Set(Notes.photoIds(notes)));
    if (!ids.length) return download([], 0);
    setStatus('Собираю фото…');
    Promise.all(ids.map(function (id) { return Photos.get(id); })).then(function (found) {
      var photos = found.filter(Photos.isPhoto);
      download(photos, ids.length - photos.length);
    }).catch(function () {
      setStatus('Фото не читаются, поэтому копия не создана: она получилась бы неполной.', true);
    });

    function download(photos, lost) {
      var content = JSON.stringify({
        app: APP, format: 1, savedAt: new Date().toISOString(),
        operations: operations, tasks: tasks, debts: debts, savings: savings, notes: notes, photos: photos
      }, null, 2);
      var url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
      var link = document.createElement('a');
      link.href = url;
      link.download = 'uchet-finansov-kopiya-' + Common.today() + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);

      try { localStorage.setItem(DATE_KEY, new Date().toLocaleDateString('ru-RU')); } catch (e) { /* не критично */ }
      showLastDate();
      setStatus('Копия: операций ' + operations.length + ', дел ' + tasks.length + ', долгов ' + debts.length +
        ', накоплений ' + savings.length + ', заметок ' + notes.length + ', фото ' + photos.length + '. Файл «' + link.download + '» обычно попадает в папку «Загрузки».' +
        (lost ? ' Внимание: не найдено фото: ' + lost + '.' : ''), lost > 0);
    }
  });

  // ---------- Восстановление ----------

  function isText(value) { return typeof value === 'string'; }

  function isRealDate(value) {
    if (!isText(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var d = new Date(value + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === value;
  }

  function isOperation(op) {
    return !!op && isText(op.id) && op.id !== '' && (op.type === 'income' || op.type === 'expense') &&
      Number.isSafeInteger(op.kopecks) && op.kopecks > 0 && isRealDate(op.date) && isText(op.category) &&
      (op.comment === undefined || isText(op.comment)) && Number.isFinite(op.created);
  }

  function parseCopy(text) {
    var data = JSON.parse(text.replace(/^﻿/, ''));
    if (!data || data.app !== APP || data.format !== 1 ||
      !Array.isArray(data.operations) || !data.operations.every(isOperation) ||
      !Array.isArray(data.tasks) || !data.tasks.every(Todo.isTask)) throw new Error('bad copy');
    if (data.debts === undefined) data.debts = []; // копия версии до 0.6
    if (data.savings === undefined) data.savings = []; // копия версии до 0.9
    if (!Array.isArray(data.savings) || !data.savings.every(Savings.isEntry)) throw new Error('bad copy');
    if (!Array.isArray(data.debts) || !data.debts.every(Debts.isDebt)) throw new Error('bad copy');
    // копии версий до 0.7
    if (data.notes === undefined) data.notes = [];
    if (data.photos === undefined) data.photos = [];
    if (!Array.isArray(data.notes) || !data.notes.every(Notes.isNote) ||
      !Array.isArray(data.photos) || !data.photos.every(Photos.isPhoto)) throw new Error('bad copy');
    return data;
  }

  // Записи из копии, которых сейчас нет.
  function missing(current, incoming) {
    var seen = new Set(current.map(function (x) { return x.id; }));
    return incoming.filter(function (x) {
      if (seen.has(x.id)) return false;
      seen.add(x.id);
      return true;
    });
  }

  function byCreated(a, b) { return (a.created || 0) - (b.created || 0); }

  function restore(data) {
    if (!readAll()) {
      setStatus('Нынешние записи не читаются, поэтому восстановление отменено.', true);
      return;
    }
    // хранилище фото трогаем, только если они есть в копии
    if (!data.photos.length) return merge(data, []);
    return Photos.ids().then(function (ids) {
      return merge(data, missing(ids.map(function (id) { return { id: id }; }), data.photos));
    }).catch(function () {
      setStatus('Фото не удалось записать: возможно, мало места. Восстановление остановлено.', true);
    });
  }

  function merge(data, newPhotos) {
    var pairs = [[stores.operations, data.operations], [stores.tasks, data.tasks], [stores.debts, data.debts], [stores.notes, data.notes],
      [stores.savings, data.savings]];
    var counts = pairs.map(function (pair) { return missing(pair[0].items, pair[1]).length; });
    var summary = 'операций ' + counts[0] + ', дел ' + counts[1] + ', долгов ' + counts[2] + ', заметок ' + counts[3] +
      ', изменений накоплений ' + counts[4] +
      ', фото ' + newPhotos.length;
    if (!newPhotos.length && counts.every(function (n) { return n === 0; })) {
      setStatus('Всё из этой копии уже есть в приложении. Ничего не изменено.');
      return;
    }
    var question = 'Добавить из копии: ' + summary + '?\n\n' +
      'Нынешние записи не удалятся и не изменятся. Если в копии есть то, что вы потом удалили, оно появится снова.';
    if (!confirm(question)) {
      setStatus('Восстановление отменено. Ничего не изменено.');
      return;
    }

    function finish() {
      var saved = pairs.every(function (pair) {
        return pair[0].update(function (items) {
          return items.concat(missing(items, pair[1])).sort(byCreated);
        });
      });
      document.dispatchEvent(new Event('data-restored'));
      setStatus(saved
        ? 'Готово. Добавлено: ' + summary + '.'
        : 'Восстановить всё не получилось. Проверьте историю, долги, накопления, дела и блокнот и повторите.', !saved);
    }
    // сначала фото, чтобы записи не остались без них
    return newPhotos.length ? Photos.put(newPhotos).then(finish) : finish();
  }

  $('backupOpen').addEventListener('click', function () { $('backupFile').click(); });

  $('backupFile').addEventListener('change', function () {
    var input = this;
    var file = input.files[0];
    if (!file) return;
    var wrong = 'Этот файл не похож на копию из приложения или он повреждён. Ничего не изменено.';
    if (file.size > MAX_SIZE) {
      input.value = '';
      setStatus(wrong, true);
      return;
    }
    file.text().then(function (text) {
      var data;
      try { data = parseCopy(text); } catch (e) { setStatus(wrong, true); return; }
      restore(data);
    }, function () {
      setStatus('Не удалось открыть файл. Ничего не изменено.', true);
    }).then(function () {
      input.value = ''; // чтобы тот же файл можно было выбрать снова
    });
  });

  showLastDate();
})();
