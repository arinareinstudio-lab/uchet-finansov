// Настройки за шестерёнкой: тема, резервная копия, помощь, документы, удаление данных.
(function (root) {
  'use strict';

  var $ = Common.$, element = Common.element;
  var THEME_KEY = 'uchet-finansov-theme';
  var BACKUP_DATE_KEY = 'uchet-finansov-backup-date';
  var screen = $('settings');

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* не критично */ } }

  // ---------- Тема ----------

  var system = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme() {
    var choice = read(THEME_KEY) || 'light';
    var dark = choice === 'dark' || (choice === 'system' && system && system.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0e1520' : '#16263f');
    document.querySelectorAll('#themeTabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.theme === choice));
    });
  }

  $('themeTabs').addEventListener('click', function (event) {
    var choice = event.target.dataset.theme;
    if (!choice) return;
    write(THEME_KEY, choice);
    applyTheme();
  });
  if (system && system.addEventListener) system.addEventListener('change', applyTheme);

  // ---------- Экран настроек ----------

  function open(scrollTo) {
    Voice.stop();
    screen.hidden = false;
    document.body.style.overflow = 'hidden';
    history.pushState({ settings: true }, ''); // «Назад» на телефоне закрывает настройки
    screen.scrollTop = 0;
    $('helpStatus').textContent = '';
    if (scrollTo) $(scrollTo).scrollIntoView();
  }

  function hide() {
    screen.hidden = true;
    document.body.style.overflow = '';
  }

  $('settingsOpen').addEventListener('click', function () { open(); });
  $('settingsBack').addEventListener('click', function () { history.back(); });
  window.addEventListener('popstate', function () {
    if (screen.hidden) return;
    if ($('docDialog').open) $('docDialog').close();
    hide();
  });

  // ---------- Напоминание о копии на Главной ----------

  function hasData() {
    return ['operations', 'debts', 'savings', 'tasks', 'notes'].some(function (name) {
      var s = Common.stores[name];
      return s && s.items.some(function (x) { return !x.guide; });
    });
  }

  function showReminder() {
    var saved = read(BACKUP_DATE_KEY); // «02.12.2026»
    var days = Infinity;
    var p = saved && saved.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (p) days = (Date.now() - new Date(+p[3], +p[2] - 1, +p[1]).getTime()) / 86400000;
    $('backupReminder').hidden = !hasData() || days <= 30;
  }

  $('backupReminderOpen').addEventListener('click', function () { open('backupPanel'); });
  $('backupSave').addEventListener('click', function () { setTimeout(showReminder, 0); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) showReminder(); });
  document.addEventListener('operations-changed', showReminder);
  document.addEventListener('data-restored', showReminder);

  // ---------- Документы ----------

  var DOCS = {
    privacy: ['Политика конфиденциальности', [
      ['Что хранится', 'Записи о доходах и расходах, платежи и долги, накопления, дела, заметки и фото хранятся только в памяти этого браузера на вашем устройстве. Регистрации и аккаунтов нет.'],
      ['Кто видит данные', 'Никто, кроме вас. Автор приложения ваши записи не получает и не видит. Приложение не показывает рекламу и не собирает статистику.'],
      ['Голосовой ввод', 'Когда вы нажимаете «Сказать», браузер отправляет звук своему сервису распознавания речи (в Chrome это Google) и получает обратно текст. Без нажатия микрофон не включается. Остальное работает без интернета.'],
      ['Резервная копия', 'Файл копии создаётся только по вашей команде и попадает в папку «Загрузки». В нём все ваши суммы, заметки и фото: не отправляйте его другим людям.'],
      ['Удаление', 'Все данные удаляются кнопкой «Удалить все данные» в настройках или при очистке данных браузера.']
    ]],
    terms: ['Условия использования', [
      ['Тестовая версия', 'Приложение находится в тестировании. Возможны ошибки, поэтому регулярно сохраняйте резервную копию.'],
      ['Не финансовый совет', 'Приложение считает и показывает ваши цифры, но не даёт финансовых, налоговых или инвестиционных рекомендаций. Решения вы принимаете сами.'],
      ['Ответственность за данные', 'Данные хранятся только у вас. Если очистить браузер или потерять телефон без резервной копии, восстановить записи будет нельзя.'],
      ['Голос', 'Распознавание речи может ошибаться. Проверяйте суммы и категории после записи голосом.']
    ]],
    support: ['Поддержка', [
      ['Скоро', 'Здесь появится чат поддержки. Пока вопросы и замечания можно передать человеку, который поделился с вами приложением.'],
      ['Ответы на частые вопросы', 'Смотрите «Инструкцию»: она лежит в Блокноте, раздел «Дела».']
    ]]
  };

  function showDoc(name) {
    var doc = DOCS[name];
    $('docTitle').textContent = doc[0];
    var box = $('docText');
    box.textContent = '';
    doc[1].forEach(function (part) {
      box.appendChild(element('h3', '', part[0]));
      box.appendChild(element('p', '', part[1]));
    });
    $('docDialog').showModal();
    box.scrollTop = 0;
  }

  $('privacyOpen').addEventListener('click', function () { showDoc('privacy'); });
  $('termsOpen').addEventListener('click', function () { showDoc('terms'); });
  $('supportOpen').addEventListener('click', function () { showDoc('support'); });
  $('docClose').addEventListener('click', function () { $('docDialog').close(); });

  // ---------- Помощь ----------

  // Закрыть настройки (с записью в истории браузера) и потом выполнить действие
  function leave(then) {
    hide();
    window.addEventListener('popstate', function once() {
      window.removeEventListener('popstate', once);
      then();
    });
    history.back();
  }

  // Открыть Блокнот на вкладке «Дела»
  function goToNotes() {
    document.querySelector('.nav [data-view="tasks"]').click();
    var tab = document.querySelector('#planTabs [data-pane="notes"]');
    if (tab) tab.click();
  }

  $('guideOpen').addEventListener('click', function () {
    var guide = root.Welcome && Welcome.ensureGuide();
    if (!guide) {
      $('helpStatus').textContent = 'Инструкцию не удалось добавить: браузер не дал сохранить данные.';
      return;
    }
    leave(function () {
      goToNotes();
      Notes.open(guide.id);
    });
  });

  $('welcomeAgain').addEventListener('click', function () {
    leave(function () { if (root.Welcome) Welcome.show(); });
  });

  // ---------- Удалить всё ----------

  $('wipeAll').addEventListener('click', function () {
    if (!confirm('Удалить ВСЕ данные приложения в этом браузере? Записи, платежи, накопления, дела, заметки и фото пропадут.\n\nЕсли копия не сохранена, сначала нажмите «Отмена» и сохраните её.')) return;
    if (!confirm('Точно удалить? Отменить это будет нельзя.')) return;
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key.indexOf('uchet-finansov') === 0 && key !== THEME_KEY) keys.push(key);
      }
      keys.forEach(function (key) { localStorage.removeItem(key); });
    } catch (e) { /* хранилище недоступно */ }
    var photos = root.Photos ? Photos.ids().then(Photos.remove) : Promise.resolve();
    photos.catch(function () {}).then(function () { location.reload(); });
  });

  applyTheme();
  showReminder();

  root.Settings = { open: open, showReminder: showReminder };
})(this);
