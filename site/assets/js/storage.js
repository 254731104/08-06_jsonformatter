/* localStorage wrapper with in-memory fallback. Prefix: jsonfmt- */
(function () {
  'use strict';
  var PREFIX = 'jsonfmt-';
  var memory = {};
  function get(key, fallback) {
    try {
      var v = localStorage.getItem(PREFIX + key);
      if (v === null) {
        return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
      }
      return JSON.parse(v);
    } catch (e) {
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
    }
  }
  function set(key, value) {
    memory[key] = value;
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) {}
  }
  function remove(key) {
    delete memory[key];
    try { localStorage.removeItem(PREFIX + key); } catch (e) {}
  }
  window.JsonStore = { get: get, set: set, remove: remove, prefix: PREFIX };

  window.JsonToast = (function () {
    var el = null;
    return function (message) {
      if (!el) {
        el = document.querySelector('.toast');
        if (!el) {
          el = document.createElement('div');
          el.className = 'toast';
          document.body.appendChild(el);
        }
      }
      el.textContent = message;
      el.classList.add('show');
      clearTimeout(el._timer);
      el._timer = setTimeout(function () { el.classList.remove('show'); }, 1600);
    };
  })();

  window.copyText = function (text, label) {
    function done() { window.JsonToast((label || 'Copied') + ' to clipboard'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { window.JsonToast('Copy failed'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  };
})();
