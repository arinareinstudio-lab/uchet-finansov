// «Блокнот»: записи с обычным текстом, пунктами с галочкой и фото.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element;
  var BACKGROUNDS = 4;

  // blocks: {kind:'text', text} | {kind:'check', text, done} | {kind:'photo', photo: id}
  function isBlock(b) {
    if (!b) return false;
    if (b.kind === 'photo') return typeof b.photo === 'string' && b.photo !== '';
    return typeof b.text === 'string' && (b.kind === 'text' || (b.kind === 'check' && typeof b.done === 'boolean'));
  }

  function isNote(n) {
    return !!n && typeof n.id === 'string' && n.id !== '' && Number.isFinite(n.created) && Number.isFinite(n.updated) &&
      typeof n.title === 'string' && typeof n.pinned === 'boolean' &&
      Number.isInteger(n.bg) && n.bg >= 0 && n.bg < BACKGROUNDS && Array.isArray(n.blocks) && n.blocks.every(isBlock);
  }

  var store = Common.createStore('uchet-finansov-notes-v1', isNote, 'записи блокнота');
  Common.stores.notes = store;

  var query = '';
  var selected = null; // Set выбранных записей или null

  function photoIds(notes) {
    var ids = [];
    notes.forEach(function (n) { n.blocks.forEach(function (b) { if (b.kind === 'photo') ids.push(b.photo); }); });
    return ids;
  }

  function plainText(note) {
    return note.blocks.filter(function (b) { return b.text; }).map(function (b) { return b.text; }).join(' ');
  }

  function titleOf(note) { return note.title || 'Без названия'; }

  // ---------- Список ----------

  // Подсвечивает найденное. Длинный текст показывает вокруг находки.
  function highlighted(className, text, around) {
    var el = element('span', className);
    var length = query.trim().length;
    var at = length ? Common.search(text, query) : -1;
    if (at < 0) {
      el.textContent = text;
      return el;
    }
    var from = around && at > 20 ? at - 15 : 0;
    el.appendChild(document.createTextNode((from ? '…' : '') + text.slice(from, at)));
    el.appendChild(element('mark', '', text.slice(at, at + length)));
    el.appendChild(document.createTextNode(text.slice(at + length)));
    return el;
  }

  function card(note) {
    var isSelected = !!selected && selected.has(note.id);
    var li = element('li');
    var b = element('button', 'note-card bg' + note.bg + (isSelected ? ' selected' : ''));
    b.type = 'button';
    b.dataset.id = note.id;
    if (selected) b.setAttribute('aria-pressed', String(isSelected));

    var left = element('span', 'note-left');
    left.appendChild(highlighted('note-title', titleOf(note)));
    var text = plainText(note);
    if (text) left.appendChild(highlighted('note-snippet', text, true));
    var date = new Date(note.updated);
    left.appendChild(element('span', 'note-time', whenText(date)));
    b.appendChild(left);

    var right = element('span', 'note-right');
    var photo = photoIds([note])[0];
    var checks = note.blocks.filter(function (x) { return x.kind === 'check'; });
    if (photo) {
      var image = element('img', 'note-thumb');
      image.alt = 'Фото';
      Photos.get(photo).then(function (p) { if (p) image.src = p.thumb; }, function () {});
      right.appendChild(image);
    } else {
      checks.slice(0, 3).forEach(function (x) {
        right.appendChild(element('span', 'note-point' + (x.done ? ' done' : ''), x.text));
      });
    }
    b.appendChild(right);
    if (selected) b.appendChild(element('span', 'note-tick', isSelected ? '✓' : ''));
    li.appendChild(b);
    return li;
  }

  // сегодня — время, в этом году — день и месяц, раньше — полная дата
  function whenText(date) {
    var day = localDate(date.getTime());
    if (day === Common.today()) return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    var p = day.split('-');
    return p[2] + '.' + p[1] + (p[0] === Common.today().slice(0, 4) ? '' : '.' + p[0]);
  }

  function localDate(time) {
    var d = new Date(time);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function render() {
    var box = $('notesList');
    box.textContent = '';
    var found = store.items.filter(function (n) {
      return Common.search(titleOf(n), query) >= 0 || Common.search(plainText(n), query) >= 0;
    }).sort(function (a, b) { return b.pinned - a.pinned || b.updated - a.updated; });

    if (selected) selected.forEach(function (id) {
      if (!found.some(function (n) { return n.id === id; })) selected.delete(id);
    });

    var head = null, list = null;
    found.forEach(function (n) {
      var title = n.pinned ? 'Закреплённые' : 'Все записи';
      if (title !== head) {
        head = title;
        box.appendChild(element('h2', 'notes-day', title));
        list = element('ul', 'list');
        box.appendChild(list);
      }
      list.appendChild(card(n));
    });

    $('notesEmpty').hidden = found.length > 0;
    $('notesEmpty').textContent = store.items.length ? 'Ничего не найдено.'
      : 'Записей пока нет. Нажмите кнопку с карандашом, чтобы начать.';
    $('notesSelect').hidden = found.length === 0 || !!selected;
    $('notesDock').hidden = !!selected;
    $('selectBar').hidden = !selected;
    if (selected) {
      var chosen = chosenNotes();
      $('selectCount').textContent = 'Выбрано: ' + chosen.length;
      $('selectPin').disabled = $('selectDelete').disabled = chosen.length === 0;
      $('selectPin').textContent = chosen.length && chosen.every(function (n) { return n.pinned; }) ? 'Открепить' : 'Закрепить';
    }
  }

  // ---------- Выбор записей ----------

  function chosenNotes() { return store.items.filter(function (n) { return selected && selected.has(n.id); }); }

  function toggle(id) {
    if (!selected) selected = new Set();
    if (!selected.delete(id)) selected.add(id);
    render();
  }

  function stopSelecting() {
    selected = null;
    render();
  }

  var holdTimer = null, holdPoint = null, held = false;

  $('notesList').addEventListener('pointerdown', function (event) {
    var b = event.target.closest('.note-card');
    clearTimeout(holdTimer);
    held = false;
    if (!b || selected || event.button) return;
    holdPoint = { x: event.clientX, y: event.clientY };
    holdTimer = setTimeout(function () {
      held = true;
      toggle(b.dataset.id);
    }, 500);
  });
  $('notesList').addEventListener('pointermove', function (event) {
    if (holdPoint && Math.abs(event.clientX - holdPoint.x) + Math.abs(event.clientY - holdPoint.y) > 12) clearTimeout(holdTimer);
  });
  ['pointerup', 'pointercancel'].forEach(function (name) {
    window.addEventListener(name, function () { clearTimeout(holdTimer); });
  });
  $('notesList').addEventListener('contextmenu', function (event) {
    if (event.target.closest('.note-card')) event.preventDefault(); // удержание выбирает запись
  });
  $('notesList').addEventListener('click', function (event) {
    var b = event.target.closest('.note-card');
    if (held) { held = false; return; }
    if (!b) return;
    if (selected) return toggle(b.dataset.id);
    openEditor(store.items.filter(function (n) { return n.id === b.dataset.id; })[0]);
  });

  $('notesSelect').addEventListener('click', function () {
    selected = new Set();
    render();
  });
  $('selectCancel').addEventListener('click', stopSelecting);
  $('selectPin').addEventListener('click', function () {
    var ids = new Set(selected);
    var pin = !chosenNotes().every(function (n) { return n.pinned; });
    if (store.update(function (items) {
      return items.map(function (n) { return ids.has(n.id) ? Object.assign({}, n, { pinned: pin }) : n; });
    })) stopSelecting();
  });
  $('selectDelete').addEventListener('click', function () {
    var notes = chosenNotes();
    var what = notes.length === 1 ? 'запись «' + titleOf(notes[0]) + '»' : 'выбранные записи: ' + notes.length;
    if (!confirm('Удалить ' + what + '? Вместе с фото.')) return;
    if (removeNotes(notes)) stopSelecting();
  });

  function removeNotes(notes) {
    var ids = new Set(notes.map(function (n) { return n.id; }));
    var photos = photoIds(notes);
    var ok = store.update(function (items) { return items.filter(function (n) { return !ids.has(n.id); }); });
    if (ok) Photos.remove(photos).catch(function () {});
    return ok;
  }

  // ---------- Запись ----------

  var editor = $('noteEditor');
  var title = $('noteTitle');
  var body = $('noteBody');
  var current = null;   // открытая запись
  var isNew = false;
  var changed = false;
  var saveTimer = null;

  function setStatus(text) {
    $('noteStatus').textContent = text;
    $('noteStatus').classList.remove('problem');
  }

  function makeLine(block) {
    var line = element('div', 'line' + (block.kind === 'check' ? ' check' + (block.done ? ' done' : '') : ''));
    if (block.text) line.textContent = block.text;
    else line.appendChild(document.createElement('br'));
    return line;
  }

  function makePhoto(id, photo) {
    var figure = element('figure', 'note-photo');
    figure.contentEditable = 'false';
    figure.dataset.photo = id;
    var image = element('img');
    image.alt = 'Фото';
    figure.appendChild(image);
    var remove = element('button', 'small note-photo-remove', '×');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Убрать фото');
    figure.appendChild(remove);
    function show(p) {
      if (p) image.src = p.data;
      else figure.insertBefore(element('span', 'note-photo-lost', 'Фото не найдено в этом браузере'), image);
    }
    if (photo) show(photo);
    else Photos.get(id).then(show, function () { show(null); });
    return figure;
  }

  function lineText(node) {
    var copy = node.cloneNode(true);
    copy.querySelectorAll('br').forEach(function (br) { br.replaceWith('\n'); });
    return copy.textContent.replace(/ /g, ' ').replace(/\n$/, '');
  }

  // Читает страницу записи обратно в список строк.
  function readBlocks() {
    var blocks = [];
    (function walk(parent) {
      Array.from(parent.childNodes).forEach(function (node) {
        if (node.nodeType === 3) {
          if (node.data.trim()) blocks.push({ kind: 'text', text: node.data });
        } else if (node.nodeType !== 1 || node.tagName === 'BR') {
          return;
        } else if (node.dataset.photo) {
          blocks.push({ kind: 'photo', photo: node.dataset.photo });
        } else if (node.querySelector('div, figure')) {
          walk(node);
        } else if (node.classList.contains('check')) {
          blocks.push({ kind: 'check', text: lineText(node), done: node.classList.contains('done') });
        } else {
          blocks.push({ kind: 'text', text: lineText(node) });
        }
      });
    })(body);
    while (blocks.length) { // пустые строки в конце не нужны
      var last = blocks[blocks.length - 1];
      if (last.kind === 'photo' || last.text.trim()) break;
      blocks.pop();
    }
    return blocks;
  }

  function save() {
    clearTimeout(saveTimer);
    if (!current || !changed) return true;
    var blocks = readBlocks();
    var name = title.value.trim();
    if (isNew && !name && !blocks.length) return true;
    var note = Object.assign({}, current, { title: name, blocks: blocks, updated: Date.now() });
    var ok = store.update(function (items) {
      return items.some(function (n) { return n.id === note.id; })
        ? items.map(function (n) { return n.id === note.id ? Object.assign({}, note, { pinned: n.pinned }) : n; })
        : items.concat(note);
    });
    if (ok) {
      current = note;
      isNew = false;
      changed = false;
    } else {
      setStatus('Запись не сохранена: браузер не дал записать данные. Скопируйте текст.');
      $('noteStatus').classList.add('problem');
    }
    return ok;
  }

  function touch() {
    changed = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  }

  // Следующий фон по кругу после самой новой записи.
  function nextBackground() {
    var newest = store.items.reduce(function (a, n) { return !a || n.created > a.created ? n : a; }, null);
    return newest ? (newest.bg + 1) % BACKGROUNDS : 0;
  }

  function openEditor(note) {
    if (!store.canSave) return;
    isNew = !note;
    changed = false;
    current = note || { id: Common.newId(), created: Date.now(), updated: 0, title: '', blocks: [], bg: nextBackground(), pinned: false };
    title.value = current.title;
    body.textContent = '';
    current.blocks.forEach(function (b) { body.appendChild(b.kind === 'photo' ? makePhoto(b.photo) : makeLine(b)); });
    tidy();
    editor.className = 'note-editor bg' + current.bg;
    showPicker(false);
    editor.hidden = false;
    editor.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    setStatus('');
    history.pushState({ note: true }, ''); // кнопка «Назад» телефона закрывает запись, а не приложение
    if (isNew) title.focus();
  }

  function closeEditor() {
    if (!current) return;
    voice.discard();
    if (!save() && !confirm('Запись не сохранилась. Всё равно закрыть?')) {
      history.pushState({ note: true }, '');
      return;
    }
    current = null;
    editor.hidden = true;
    document.body.style.overflow = '';
    render();
  }

  window.addEventListener('popstate', closeEditor);
  $('noteBack').addEventListener('click', function () { history.back(); });
  $('notesAdd').addEventListener('click', function () { openEditor(); });
  $('noteToday').addEventListener('click', function () {
    title.value = new Date().toLocaleDateString('ru-RU');
    touch();
  });
  title.addEventListener('input', touch);
  title.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    caretAtEnd(body.querySelector('.line'));
  });
  $('noteDelete').addEventListener('click', function () {
    if (!confirm('Удалить запись «' + (title.value.trim() || 'Без названия') + '»? Вместе с фото.')) return;
    voice.discard();
    clearTimeout(saveTimer);
    var note = Object.assign({}, current, { blocks: current.blocks.concat(readBlocks()) });
    if (!removeNotes([note])) return;
    changed = false;
    history.back();
  });

  // ---------- Строки ----------

  // Приводит страницу в порядок: всегда есть строка для текста, чужое оформление убирается.
  function tidy() {
    Array.from(body.childNodes).forEach(function (node) {
      if (node.nodeType === 3 || (node.nodeType === 1 && node.tagName !== 'DIV' && node.tagName !== 'FIGURE')) {
        var line = element('div', 'line');
        body.replaceChild(line, node);
        line.appendChild(node);
      } else if (node.tagName === 'DIV' && !node.classList.contains('line')) node.classList.add('line');
    });
    body.querySelectorAll('[style]').forEach(function (el) { el.removeAttribute('style'); });
    if (!body.lastChild || body.lastChild.tagName === 'FIGURE') body.appendChild(makeLine({ kind: 'text', text: '' }));
    body.classList.toggle('blank', body.childNodes.length === 1 && !body.textContent && !body.firstChild.classList.contains('check'));
  }

  function lineOf(node) {
    while (node && node.parentNode !== body) node = node.parentNode;
    return node && node.classList && node.classList.contains('line') ? node : null;
  }

  function caretLine() {
    var s = getSelection();
    return s.rangeCount && body.contains(s.anchorNode) ? lineOf(s.anchorNode) : null;
  }

  function caretAtEnd(line) {
    if (!line) return;
    body.focus({ preventScroll: true });
    var range = document.createRange();
    range.selectNodeContents(line);
    if (line.textContent) range.collapse(false);
    else range.collapse(true);
    var s = getSelection();
    s.removeAllRanges();
    s.addRange(range);
    line.scrollIntoView({ block: 'nearest' });
  }

  function atLineStart(line) {
    var s = getSelection();
    if (!s.isCollapsed) return false;
    var range = document.createRange();
    range.selectNodeContents(line);
    range.setEnd(s.anchorNode, s.anchorOffset);
    return range.toString() === '';
  }

  body.addEventListener('beforeinput', function (event) {
    if (/^format/.test(event.inputType)) return event.preventDefault(); // без жирного и курсива
    var line = caretLine();
    if (!line || !line.classList.contains('check')) return;
    var leave = (event.inputType === 'insertParagraph' && !line.textContent) ||
      (event.inputType === 'deleteContentBackward' && atLineStart(line));
    if (!leave) return;
    event.preventDefault(); // пустой пункт превращается в обычную строку
    line.classList.remove('check', 'done');
    tidy();
    touch();
  });

  body.addEventListener('input', function (event) {
    voice.discard();
    if (event.inputType === 'insertParagraph') {
      var line = caretLine();
      var previous = line && line.previousElementSibling;
      // новый пункт не наследует отметку «выполнено»
      if (line && line.textContent && previous && !previous.textContent) previous.classList.remove('done');
      else if (line) line.classList.remove('done');
    }
    tidy();
    touch();
  });

  body.addEventListener('paste', function (event) {
    event.preventDefault();
    var text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    if (text) document.execCommand('insertText', false, text);
  });
  body.addEventListener('drop', function (event) { event.preventDefault(); });

  function circleOf(event) {
    var line = lineOf(event.target);
    if (!line || !line.classList.contains('check')) return null;
    return event.clientX - line.getBoundingClientRect().left < 36 ? line : null;
  }

  body.addEventListener('mousedown', function (event) {
    if (circleOf(event)) event.preventDefault(); // отметка не должна открывать клавиатуру
  });
  body.addEventListener('click', function (event) {
    var remove = event.target.closest('.note-photo-remove');
    if (remove) {
      if (!confirm('Убрать фото из записи?')) return;
      remove.closest('figure').remove();
      tidy();
      touch();
      return;
    }
    var line = circleOf(event);
    if (!line) return;
    line.classList.toggle('done');
    touch();
  });

  // ---------- Нижние кнопки ----------

  document.querySelectorAll('.note-tools button').forEach(function (b) {
    b.addEventListener('mousedown', function (event) { event.preventDefault(); }); // курсор остаётся в тексте
  });

  $('noteCheck').addEventListener('click', function () {
    var s = getSelection();
    var lines = Array.from(body.children).filter(function (line) {
      return line.classList.contains('line') && s.rangeCount && body.contains(s.anchorNode) && s.containsNode(line, true);
    });
    if (!lines.length && caretLine()) lines = [caretLine()];
    if (!lines.length) {
      var last = body.lastElementChild;
      if (last.textContent) {
        last = makeLine({ kind: 'text', text: '' });
        body.appendChild(last);
      }
      caretAtEnd(last);
      lines = [last];
    }
    var on = !lines.every(function (line) { return line.classList.contains('check'); });
    lines.forEach(function (line) {
      line.classList.toggle('check', on);
      if (!on) line.classList.remove('done');
    });
    tidy();
    touch();
  });

  // ---------- Фон ----------

  function showPicker(on) {
    $('bgPicker').hidden = !on;
    $('noteBg').setAttribute('aria-expanded', String(on));
    document.querySelectorAll('#bgPicker .swatch').forEach(function (b) {
      b.setAttribute('aria-pressed', String(current && Number(b.dataset.bg) === current.bg));
    });
  }

  $('noteBg').addEventListener('click', function () { showPicker($('bgPicker').hidden); });
  $('bgPicker').addEventListener('mousedown', function (event) { event.preventDefault(); });
  $('bgPicker').addEventListener('click', function (event) {
    var bg = Number(event.target.dataset.bg);
    if (!current || !(bg >= 0 && bg < BACKGROUNDS)) return;
    current = Object.assign({}, current, { bg: bg });
    editor.className = 'note-editor bg' + bg;
    showPicker(true);
    touch();
  });

  var photoPlace = null;
  $('notePhoto').addEventListener('click', function () {
    photoPlace = caretLine();
    $('notePhotoFile').click();
  });
  $('notePhotoFile').addEventListener('change', function () {
    var files = Array.from(this.files);
    var fileInput = this;
    var note = current;
    var work = Promise.resolve();
    setStatus('Добавляю фото…');
    var failed = 0;
    files.forEach(function (file) {
      work = work.then(function () { return Photos.add(file); }).then(function (photo) {
        if (!current || current.id !== note.id) return Photos.remove([photo.id]);
        var figure = makePhoto(photo.id, photo);
        var place = photoPlace && photoPlace.parentNode === body ? photoPlace : body.lastElementChild;
        if (place && !place.textContent && !place.classList.contains('check')) body.insertBefore(figure, place);
        else if (place) place.after(figure);
        else body.appendChild(figure);
        photoPlace = figure.nextElementSibling;
        tidy();
        touch();
        save();
      }).catch(function () { failed++; });
    });
    work.then(function () {
      fileInput.value = '';
      setStatus(failed ? 'Не удалось добавить фото: ' + failed + '. Возможно, формат не подходит или мало места.' : '');
    });
  });

  var dictated = null; // строка, в которую идёт диктовка, и текст до неё
  var voice = Voice.create({
    button: $('noteMic'),
    label: $('noteMicLabel'),
    status: $('noteStatus'),
    cancel: $('noteVoiceCancel'),
    stopHint: 'нажмите на микрофон ещё раз',
    doneText: 'Проверьте текст.',
    getText: function () { // вызывается в начале записи
      var line = caretLine() || body.lastElementChild;
      dictated = { line: line, before: lineText(line) };
      return '';
    },
    setText: function (text) {
      if (!dictated || dictated.line.parentNode !== body) return;
      var before = dictated.before;
      var said = before ? text : text.charAt(0).toUpperCase() + text.slice(1);
      dictated.line.textContent = before + (before && said && !/\s$/.test(before) ? ' ' : '') + said;
      if (!dictated.line.textContent) dictated.line.appendChild(document.createElement('br'));
      tidy();
      touch();
      if (document.activeElement === body) caretAtEnd(dictated.line);
    },
    silence: function () { return 5000; }
  });

  function shareText() {
    var lines = readBlocks().filter(function (b) { return b.kind !== 'photo'; }).map(function (b) {
      return b.kind === 'check' ? (b.done ? '✓ ' : '○ ') + b.text : b.text;
    });
    if (title.value.trim()) lines.unshift(title.value.trim(), '');
    return lines.join('\n');
  }

  function copyText(text) {
    return Promise.resolve().then(function () { return navigator.clipboard.writeText(text); }).then(function () {
      setStatus('Текст записи скопирован. Вставьте его в сообщение.');
    }, function () { setStatus('Не получилось поделиться. Выделите текст и скопируйте его.'); });
  }

  function photoFile(data, i) {
    var bytes = Uint8Array.from(atob(data.split(',')[1]), function (c) { return c.charCodeAt(0); });
    return new File([bytes], 'foto-' + (i + 1) + '.jpg', { type: 'image/jpeg' });
  }

  $('noteShare').addEventListener('click', function () {
    voice.discard();
    var text = shareText();
    var files = Array.from(body.querySelectorAll('.note-photo img[src]')).map(function (img, i) { return photoFile(img.src, i); });
    if (!text.trim() && !files.length) return setStatus('Запись пустая, делиться нечем.');
    if (!navigator.share) return copyText(text);
    var data = { text: text };
    if (files.length && navigator.canShare && navigator.canShare({ text: text, files: files })) data.files = files;
    navigator.share(data).catch(function (e) { if (e.name !== 'AbortError') return copyText(text); });
  });

  // ---------- Переключатель «Дела | Блокнот» ----------

  function showTab(name) {
    Voice.stop();
    selected = null;
    $('paneTasks').hidden = name !== 'tasks';
    $('paneNotes').hidden = name !== 'notes';
    document.querySelectorAll('#planTabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.pane === name));
    });
    render();
    window.scrollTo(0, 0);
  }

  $('planTabs').addEventListener('click', function (event) {
    if (event.target.dataset.pane) showTab(event.target.dataset.pane);
  });
  $('notesSearch').addEventListener('input', function () {
    query = this.value;
    render();
  });

  window.addEventListener('storage', function (event) {
    if (event.key !== store.key || !store.canSave) return;
    store.load();
    render();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  document.addEventListener('data-restored', render);

  // Фото, которых нет ни в одной записи, удаляются через день после добавления.
  function cleanPhotos() {
    if (!store.canSave) return;
    Photos.ids().then(function (ids) {
      ids.forEach(function (id) {
        Photos.get(id).then(function (p) {
          store.load(); // свежий список: запись могли изменить в другой вкладке
          if (p && store.canSave && Date.now() - p.created > 86400000 && photoIds(store.items).indexOf(id) < 0) return Photos.remove([id]);
        }).catch(function () {});
      });
    }, function () {});
  }

  store.load();
  showTab('tasks');
  cleanPhotos();

  root.Notes = {
    render: render, isNote: isNote, photoIds: photoIds,
    open: function (id) {
      var note = store.items.filter(function (x) { return x.id === id; })[0];
      if (note) openEditor(note);
    }
  };
})(this);
