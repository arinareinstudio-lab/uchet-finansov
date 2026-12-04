// Голосовой ввод. Запись не обрывается на паузе: она идёт до кнопки «Готово»
// или до долгой тишины. Если Chrome сам закрыл сеанс, открывается следующий.
(function (root) {
  'use strict';

  var Recognition = root.SpeechRecognition || root.webkitSpeechRecognition;

  var FIRST_WAIT = 10000;   // сколько ждать первое слово
  var MAX_LENGTH = 60000;   // предел одной записи
  var STOP_TIMEOUT = 2500;  // сколько ждать последние слова после «Готово»

  var ERRORS = {
    'network': 'Нет связи с сервисом распознавания. Проверьте интернет или наберите текст руками.',
    'not-allowed': 'Нет доступа к микрофону. Разрешите его в значке слева от адресной строки.',
    'service-not-allowed': 'Браузер запретил распознавание речи. Наберите текст руками.',
    'audio-capture': 'Микрофон не найден. Подключите его или наберите текст руками.',
    'language-not-supported': 'Этот браузер не распознаёт русскую речь. Наберите текст руками.'
  };

  // На Android непрерывный режим может присылать одни и те же слова по нескольку раз:
  // это убирает sessionText. Короткие сеансы там не используем — каждый новый сеанс
  // телефон отмечает звуковым сигналом, и на паузах между фразами было бы много сигналов.
  var IS_ANDROID = /Android/i.test(root.navigator.userAgent);

  var current = null; // одновременно идёт только одна запись

  function join(a, b) { return (a + ' ' + b).replace(/\s+/g, ' ').trim(); }

  // Складывает куски одного сеанса. На Android новый кусок может повторять всё прежнее
  // и добавлять продолжение — тогда он заменяет прежнее, а не приписывается к нему.
  function sessionText(results) {
    var text = '';
    for (var i = 0; i < results.length; i++) {
      var part = join('', results[i][0].transcript);
      if (IS_ANDROID && text && part.toLowerCase().indexOf(text.toLowerCase()) === 0) text = part;
      else text = join(text, part);
    }
    return text;
  }

  // options: button, label, status, cancel, getText(), setText(text), silence(text), doneText, stopHint, onDone(text), onStart()
  function create(options) {
    var recording = null;
    var hint = options.status.textContent;

    function setStatus(text, isProblem) {
      options.status.textContent = text;
      options.status.classList.toggle('problem', !!isProblem);
    }

    function setButton(on) {
      options.button.setAttribute('aria-pressed', String(on));
      options.label.textContent = on ? 'Готово' : 'Сказать';
      options.cancel.hidden = !on;
    }

    function showTime() {
      var seconds = Math.floor((Date.now() - recording.startedAt) / 1000);
      setStatus('Говорите, я слушаю. ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') +
        '. Можно делать паузы. Закончили — ' + (options.stopHint || 'нажмите «Готово»') + '.');
    }

    function clearTimers(r) {
      clearInterval(r.clock);
      clearTimeout(r.silenceTimer);
      clearTimeout(r.maxTimer);
      clearTimeout(r.stopTimer);
    }

    function close() {
      var r = recording;
      recording = null;
      if (current === api) current = null;
      clearTimers(r);
      if (r.session) {
        try { r.session.abort(); } catch (e) { /* сеанс уже закрыт */ }
      }
      setButton(false);
      return r;
    }

    function finish() {
      var r = close();
      if (r.error) setStatus(r.error, true);
      else if (!r.text) setStatus('Речь не услышана. Нажмите «Сказать» и повторите.', true);
      else if (options.onDone) {
        var result = options.onDone(r.text); // { text, problem }
        setStatus(result.text, result.problem);
      } else setStatus(options.doneText);
    }

    // Мягкая остановка: ждём, пока придут последние слова.
    function done() {
      var r = recording;
      if (!r || r.stopping) return;
      r.stopping = true;
      clearInterval(r.clock);
      clearTimeout(r.silenceTimer);
      setStatus('Распознаю последние слова…');
      r.stopTimer = setTimeout(finish, STOP_TIMEOUT);
      if (r.session) r.session.stop();
      else finish();
    }

    function waitForSilence(delay) {
      clearTimeout(recording.silenceTimer);
      recording.silenceTimer = setTimeout(done, delay);
    }

    function openSession() {
      var r = recording;
      var session = new Recognition();
      var committed = r.text; // сказанное в прошлых сеансах
      var openedAt = Date.now();
      var heard = false;
      session.lang = 'ru-RU';
      session.interimResults = true;
      session.continuous = true;

      session.onresult = function (event) {
        if (recording !== r || r.session !== session) return;
        var text = sessionText(event.results);
        if (!text) return;
        heard = true;
        r.text = join(committed, text);
        options.setText(r.text);
        if (!r.stopping) waitForSilence(options.silence(r.text));
      };

      session.onerror = function (event) {
        if (recording !== r || r.session !== session) return;
        // тишина и остановка — не ошибки
        if (event.error === 'no-speech' || event.error === 'aborted') return;
        r.error = ERRORS[event.error] || 'Голосовой ввод не сработал (' + event.error + '). Наберите текст руками.';
      };

      session.onend = function () {
        if (recording !== r || r.session !== session) return;
        r.session = null;
        // защита от бесконечного перезапуска, если сеансы сразу закрываются
        r.emptyRuns = !heard && Date.now() - openedAt < 1000 ? r.emptyRuns + 1 : 0;
        if (r.stopping || r.error || r.emptyRuns >= 3) finish();
        else openSession();
      };

      r.session = session;
      try {
        session.start();
      } catch (e) {
        r.session = null;
        r.error = 'Не удалось включить микрофон. Наберите текст руками.';
        finish();
      }
    }

    function start() {
      if (current) current.discard();
      current = api;
      if (options.onStart) options.onStart();
      recording = { text: '', previous: options.getText(), startedAt: Date.now(), emptyRuns: 0, session: null };
      setButton(true);
      showTime();
      recording.clock = setInterval(showTime, 1000);
      recording.maxTimer = setTimeout(done, MAX_LENGTH);
      waitForSilence(FIRST_WAIT);
      openSession();
    }

    var api = {
      // остановить сразу и оставить текст как есть
      discard: function () {
        if (!recording) return;
        close();
        setStatus('Запись остановлена. Проверьте текст.');
      },
      reset: function () {
        if (!recording) setStatus(hint);
      }
    };

    if (Recognition) {
      options.button.addEventListener('click', function () {
        if (recording) done();
        else start();
      });
      options.cancel.addEventListener('click', function () {
        var r = close();
        if (r.text) options.setText(r.previous);
        setStatus(hint);
      });
    } else {
      options.button.disabled = true;
      setStatus('В этом браузере нет голосового ввода. Откройте файл в Google Chrome или наберите текст руками.', true);
    }

    return api;
  }

  root.Voice = {
    create: create,
    stop: function () { if (current) current.discard(); }
  };
})(this);
