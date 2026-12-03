// Фото для блокнота. Лежат в отдельном хранилище браузера (IndexedDB): в обычном мало места.
(function (root) {
  'use strict';

  var MAX_SIDE = 1280, THUMB_SIDE = 240;
  var opening = null;

  function open() {
    if (!opening) {
      opening = new Promise(function (resolve, reject) {
        var request = indexedDB.open('uchet-finansov', 1);
        request.onupgradeneeded = function () { request.result.createObjectStore('photos', { keyPath: 'id' }); };
        request.onsuccess = function () { resolve(request.result); };
        request.onerror = function () { reject(request.error); };
      });
      opening.catch(function () { opening = null; });
    }
    return opening;
  }

  // work(хранилище) возвращает запрос; ответ отдаётся, когда всё записано
  function run(mode, work) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('photos', mode);
        var request = work(tx.objectStore('photos'));
        tx.oncomplete = function () { resolve(request && request.result); };
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      image.src = url;
    });
  }

  function shrink(image, side) {
    var scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    var paint = canvas.getContext('2d');
    paint.fillStyle = '#fff'; // прозрачный фон в JPEG стал бы чёрным
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  function isPicture(value) { return typeof value === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value); }

  root.Photos = {
    isPhoto: function (p) {
      return !!p && typeof p.id === 'string' && p.id !== '' && Number.isFinite(p.created) && isPicture(p.data) && isPicture(p.thumb);
    },
    add: function (file) {
      return loadImage(file).then(function (image) {
        var photo = { id: Common.newId(), created: Date.now(), data: shrink(image, MAX_SIDE), thumb: shrink(image, THUMB_SIDE) };
        return root.Photos.put([photo]).then(function () { return photo; });
      });
    },
    get: function (id) { return run('readonly', function (s) { return s.get(id); }); },
    ids: function () { return run('readonly', function (s) { return s.getAllKeys(); }); },
    put: function (photos) { return run('readwrite', function (s) { photos.forEach(function (p) { s.put(p); }); }); },
    remove: function (ids) { return run('readwrite', function (s) { ids.forEach(function (id) { s.delete(id); }); }); }
  };
})(this);
