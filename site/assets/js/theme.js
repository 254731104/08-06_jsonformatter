/* Theme switching. Storage key: jsonfmt-theme (values: auto / light / dark). */
(function () {
  'use strict';
  var KEY = 'jsonfmt-theme';
  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function resolved(t) {
    if (t === 'auto' || t !== 'dark' && t !== 'light') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return t;
  }
  function apply(t) {
    var mode = resolved(t);
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.setAttribute('data-theme-preference', t);
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas.length) {
      metas[0].setAttribute('content', mode === 'dark' ? '#0e0e12' : '#ffffff');
    }
  }
  apply(stored() || 'auto');
  window.toggleTheme = function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(next);
    try { localStorage.setItem(KEY, next); } catch (e) {}
    return next;
  };
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.addEventListener('click', window.toggleTheme);
    });
  });
})();
