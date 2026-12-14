/* Download, copy, samples and recent-input helpers. */
(function (root) {
  'use strict';
  function download(text, filename, mime) {
    var blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'formatted.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function copy(text, label) {
    if (root.copyText) { root.copyText(text, label); return; }
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }
  function addRecent(text) {
    if (!root.JsonStore) { return; }
    var list = root.JsonStore.get('recent', []);
    if (!Array.isArray(list)) { list = []; }
    var clean = String(text).slice(0, 50000);
    list = list.filter(function (item) { return item && item.text !== clean; });
    list.unshift({ text: clean, createdAt: Date.now() });
    while (list.length > 5) { list.pop(); }
    var total = 0;
    list = list.filter(function (item) {
      total += String(item.text).length;
      return total <= 200000;
    });
    root.JsonStore.set('recent', list);
  }
  function renderRecent(container, onPick) {
    if (!container) { return; }
    var list = root.JsonStore ? root.JsonStore.get('recent', []) : [];
    if (!Array.isArray(list) || !list.length) { container.hidden = true; return; }
    container.hidden = false;
    container.textContent = '';
    var label = document.createElement('span');
    label.className = 'recent-label';
    label.textContent = 'Recent:';
    container.appendChild(label);
    list.slice(0, 5).forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'recent-chip';
      button.textContent = String(item.text).replace(/\s+/g, ' ').slice(0, 42) + '…';
      button.addEventListener('click', function () {
        if (onPick) { onPick(String(item.text)); }
      });
      container.appendChild(button);
    });
  }
  root.JsonExport = {
    download: download,
    copy: copy,
    addRecent: addRecent,
    renderRecent: renderRecent
  };
})(window);
