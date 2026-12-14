/* UI orchestration for formatter, validator, minify and JSON-to-YAML pages. */
(function () {
  'use strict';
  var mode = document.body.getAttribute('data-tool') || 'format';
  var isYaml = mode === 'yaml';
  var $ = function (id) { return document.getElementById(id); };
  var input = $('json-input');
  var output = $('json-output');
  var gutterIn = $('input-gutter');
  var gutterOut = $('output-gutter');
  var badge = $('status-badge');
  var banner = $('error-banner');
  var treeView = $('tree-view');
  var sizeInfo = $('size-info');
  var savingInfo = $('saving-info');
  if (!input || !output) { return; }

  var state = {
    indent: window.JsonStore ? JsonStore.get('indent', '2') : '2',
    view: isYaml || mode === 'validator' || mode === 'minify' ? 'text'
      : (window.JsonStore ? JsonStore.get('view', 'text') : 'text'),
    quotes: window.JsonStore ? JsonStore.get('yaml-quotes', 'auto') : 'auto',
    operation: mode === 'minify' ? 'minify' : 'format',
    direction: 'escape',
    obj: null,
    text: '',
    currentOutput: '',
    treeOffset: 0,
    debounce: null,
    worker: null
  };

  function lines(n) {
    var a = [];
    for (var i = 1; i <= n; i++) { a.push(String(i)); }
    return a.join('\n');
  }
  function setGutter(el, text) {
    if (el) { el.textContent = lines(String(text).split('\n').length); el.scrollTop = 0; }
  }
  function setBadge(text, kind) {
    if (!badge) { return; }
    badge.textContent = text;
    badge.className = 'badge ' + (kind === 'ok' ? 'badge-success' : kind === 'wait' ? 'badge-wait' : 'badge-danger');
  }
  function showError(error) {
    if (!banner) { return; }
    banner.textContent = '';
    banner.hidden = false;
    var head = document.createElement('strong');
    head.textContent = 'Invalid JSON — line ' + error.line + ', column ' + error.column;
    var msg = document.createElement('span');
    msg.textContent = ' ' + error.reasonEn + ' (' + error.reason + ')';
    var code = document.createElement('code');
    code.textContent = error.excerpt ? '…' + error.excerpt + '…' : '';
    banner.appendChild(head);
    banner.appendChild(msg);
    if (error.excerpt) { banner.appendChild(code); }
  }
  function clearError() { if (banner) { banner.hidden = true; banner.textContent = ''; } }
  function clearResults() {
    output.textContent = '';
    setGutter(gutterOut, '');
    if (treeView) { treeView.textContent = ''; }
    state.obj = null;
    state.currentOutput = '';
  }

  function syncIndentButtons() {
    document.querySelectorAll('[data-indent]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-indent') === state.indent);
    });
  }
  function syncViewButtons() {
    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === state.view);
    });
    if (output) { output.hidden = state.view !== 'text'; }
    if (gutterOut) { gutterOut.hidden = state.view !== 'text'; }
    if (treeView) { treeView.hidden = state.view !== 'tree'; }
    var escapeBar = $('escape-bar');
    if (escapeBar) { escapeBar.hidden = state.view !== 'escape'; }
    if (state.view === 'escape') {
      if (input) { input.placeholder = 'Enter a raw string to escape, or a quoted JSON string literal to unescape'; }
    } else {
      if (input) { input.placeholder = 'Paste or type your JSON here…'; }
    }
  }
  function syncOperationButtons() {
    document.querySelectorAll('[data-operation]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-operation') === state.operation);
    });
  }

  function renderTree() {
    if (!treeView || !state.obj || state.view !== 'tree') { return; }
    var result = JsonTree.render(state.obj, { offset: state.treeOffset, limit: 5000 });
    var more = treeView.querySelector('#tree-load-more');
    if (state.treeOffset === 0) {
      treeView.innerHTML = result.html;
    } else if (more) {
      more.outerHTML = result.html;
    } else {
      treeView.insertAdjacentHTML('beforeend', result.html);
    }
    var again = $('tree-load-more');
    if (again) {
      again.addEventListener('click', function () {
        state.treeOffset = parseInt(again.getAttribute('data-next'), 10) || 0;
        renderTree();
      });
    }
  }

  function setOutput(value, meta) {
    state.currentOutput = value;
    output.textContent = value;
    setGutter(gutterOut, value);
    if (sizeInfo) { sizeInfo.textContent = meta || ''; }
    if (state.view === 'tree') { renderTree(); }
  }

  function computeAsync(text, callback) {
    if (text.length > 200000 && typeof Worker !== 'undefined') {
      try {
        var worker = new Worker('assets/js/formatter-worker.js');
        state.worker = worker;
        setBadge('Processing…', 'wait');
        worker.onmessage = function (e) {
          callback(e.data);
          worker.terminate();
          state.worker = null;
        };
        worker.onerror = function () {
          worker.terminate();
          state.worker = null;
          callback(null);
        };
        worker.postMessage({ text: text, indent: state.indent, mode: state.operation });
        return;
      } catch (e) { state.worker = null; }
    }
    callback(null);
  }

  function process() {
    var text = input.value;
    state.text = text;
    setGutter(gutterIn, text);
    if (!text.trim()) {
      clearError();
      setBadge('Waiting for input', 'danger');
      clearResults();
      return;
    }
    if (state.view === 'escape') { return; }
    if (isYaml) {
      var parsed = JsonFmt.parse(text);
      if (!parsed.ok) {
        clearResults();
        setBadge('Invalid JSON', 'danger');
        showError(parsed.error);
        return;
      }
      clearError();
      state.obj = parsed.value;
      setBadge('Valid JSON', 'ok');
      var yaml = JsonYaml.toYaml(parsed.value, state.quotes);
      setOutput(yaml, JsonFmt.sizeInfo(text, yaml).label);
      JsonExport.addRecent(text);
      JsonExport.renderRecent($('recent-strip'), loadRecent);
      return;
    }
    computeAsync(text, function (workerResult) {
      var result = workerResult;
      if (!result) {
        result = state.operation === 'minify' ? JsonFmt.minify(text) : JsonFmt.format(text, state.indent);
      }
      if (!result.ok || !result.value) {
        var error = result.error || { line: 1, column: 1, reasonEn: 'Invalid JSON', reason: 'Invalid JSON', excerpt: '' };
        clearResults();
        setBadge('Invalid JSON', 'danger');
        showError(error);
        return;
      }
      clearError();
      setBadge('Valid JSON', 'ok');
      var parsed = JsonFmt.parse(text);
      state.obj = parsed.ok ? parsed.value : null;
      var info = JsonFmt.sizeInfo(text, result.value);
      var suffix = state.operation === 'minify' ? ' · reduced ' + info.savingPercent + '%' : '';
      setOutput(result.value, info.label + suffix);
      if (savingInfo) {
        savingInfo.textContent = info.original + ' B → ' + info.output + ' B · ' + info.savingPercent + '% smaller';
      }
      JsonExport.addRecent(text);
      JsonExport.renderRecent($('recent-strip'), loadRecent);
    });
  }

  function loadRecent(text) {
    if (input.value.trim() && !window.confirm('Replace the current input with this recent entry?')) { return; }
    input.value = text;
    process();
  }

  function doEscape() {
    var result = JsonEscape.escapeString(input.value);
    state.direction = 'unescape';
    setOutput(result.value, 'Escaped JSON string literal');
    setBadge('Escaped', 'ok');
    clearError();
  }
  function doUnescape() {
    var result = JsonEscape.unescapeString(input.value);
    if (!result.ok) {
      setBadge('Invalid string', 'danger');
      if (banner) {
        banner.hidden = false;
        banner.textContent = result.error;
      }
      return;
    }
    state.direction = 'escape';
    setOutput(result.value, 'Unescaped raw string');
    setBadge('Unescaped', 'ok');
    clearError();
  }
  function swap() {
    input.value = state.currentOutput;
    setGutter(gutterIn, input.value);
    var direction = state.direction;
    if (direction === 'escape') { doEscape(); } else { doUnescape(); }
    JsonToast(direction === 'escape' ? 'Output moved to input — Escape' : 'Output moved to input — Unescape');
  }

  function download() {
    if (!state.currentOutput) { JsonToast('Nothing to download yet'); return; }
    if (isYaml) {
      JsonExport.download(state.currentOutput, 'converted.yaml', 'text/yaml;charset=utf-8');
    } else {
      JsonExport.download(state.currentOutput, state.operation === 'minify' ? 'minified.json' : 'formatted.json');
    }
    JsonToast('File downloaded');
  }

  function wire() {
    var sample = $('sample-select');
    if (sample && JsonFmt.SAMPLES) {
      JsonFmt.SAMPLES.forEach(function (s, i) {
        var option = document.createElement('option');
        option.value = String(i);
        option.textContent = s.name;
        sample.appendChild(option);
      });
      sample.addEventListener('change', function () {
        if (sample.value === '') { return; }
        var text = JsonFmt.SAMPLES[parseInt(sample.value, 10)].text;
        if (input.value.trim() && !window.confirm('Replace the current input with this sample?')) {
          sample.value = '';
          return;
        }
        state.view = isYaml || mode === 'validator' || mode === 'minify' ? 'text' : state.view;
        input.value = text;
        syncViewButtons();
        process();
        sample.value = '';
      });
    }
    var clear = $('btn-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (!window.confirm('Clear the input, output and tree view?')) { return; }
        input.value = '';
        setGutter(gutterIn, '');
        clearError();
        clearResults();
        setBadge('Waiting for input', 'danger');
        state.treeOffset = 0;
      });
    }
    document.querySelectorAll('[data-indent]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.indent = b.getAttribute('data-indent');
        if (JsonStore) { JsonStore.set('indent', state.indent); }
        syncIndentButtons();
        if (state.operation === 'format') { process(); }
      });
    });
    document.querySelectorAll('[data-operation]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.operation = b.getAttribute('data-operation');
        syncOperationButtons();
        process();
      });
    });
    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.view = b.getAttribute('data-view');
        state.treeOffset = 0;
        if (!isYaml && JsonStore) { JsonStore.set('view', state.view); }
        syncViewButtons();
        if (state.view === 'tree') { renderTree(); }
        if (state.view === 'escape' && input.value.trim()) { doEscape(); }
      });
    });
    document.querySelectorAll('[data-quotes]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.quotes = b.getAttribute('data-quotes');
        if (JsonStore) { JsonStore.set('yaml-quotes', state.quotes); }
        document.querySelectorAll('[data-quotes]').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
        process();
      });
    });
    document.querySelectorAll('[data-mobile-pane]').forEach(function (b) {
      b.addEventListener('click', function () {
        var pane = b.getAttribute('data-mobile-pane');
        document.body.setAttribute('data-mobile-pane', pane);
        document.querySelectorAll('[data-mobile-pane]').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
        if (pane === 'tree' && !isYaml) {
          state.view = 'tree';
          state.treeOffset = 0;
          syncViewButtons();
          renderTree();
        }
      });
    });
    var f = $('btn-format');
    if (f) { f.addEventListener('click', function () { state.operation = 'format'; syncOperationButtons(); process(); }); }
    var m = $('btn-minify');
    if (m) { m.addEventListener('click', function () { state.operation = 'minify'; syncOperationButtons(); process(); }); }
    var c = $('btn-copy');
    if (c) { c.addEventListener('click', function () { JsonExport.copy(state.currentOutput, 'Copied'); }); }
    var d = $('btn-download');
    if (d) { d.addEventListener('click', download); }
    var e = $('btn-escape');
    if (e) { e.addEventListener('click', doEscape); }
    var u = $('btn-unescape');
    if (u) { u.addEventListener('click', doUnescape); }
    var s = $('btn-swap');
    if (s) { s.addEventListener('click', swap); }
    var broken = $('btn-broken-example');
    if (broken) {
      broken.addEventListener('click', function () {
        input.value = '{\n  "name": "Example",\n  "items": [1, 2,],\n}';
        process();
      });
    }
    input.addEventListener('input', function () {
      clearTimeout(state.debounce);
      state.debounce = setTimeout(process, 250);
    });
    if (output) {
      output.addEventListener('scroll', function () {
        if (gutterOut) { gutterOut.scrollTop = output.scrollTop; }
      });
    }
    input.addEventListener('scroll', function () {
      if (gutterIn) { gutterIn.scrollTop = input.scrollTop; }
    });
    if (treeView) {
      treeView.addEventListener('click', function (event) {
        var key = event.target.closest && event.target.closest('.tv-key');
        if (key) {
          JsonExport.copy(key.getAttribute('data-path'), 'JSON Path copied');
          return;
        }
        var leaf = event.target.closest && event.target.closest('.tv-leaf');
        if (leaf) {
          state.view = 'text';
          syncViewButtons();
          var needle = leaf.textContent.split(':').slice(1).join(':').trim().replace(/^"|"$/g, '');
          if (needle && output.textContent.indexOf(needle) >= 0) {
            var range = document.createRange();
            var node = output.firstChild;
            var at = output.textContent.indexOf(needle);
            var seen = 0, startNode = null, startOffset = 0, endNode = null, endOffset = 0;
            var walker = document.createTreeWalker(output, NodeFilter.SHOW_TEXT);
            while (node) {
              if (!startNode && seen + node.length >= at) {
                startNode = node; startOffset = at - seen;
              }
              if (startNode && seen + node.length >= at + needle.length) {
                endNode = node; endOffset = at + needle.length - seen; break;
              }
              seen += node.length;
              node = walker.nextNode();
            }
            if (startNode && endNode) {
              range.setStart(startNode, startOffset);
              range.setEnd(endNode, endOffset);
              var sel = window.getSelection();
              sel.removeAllRanges();
              sel.addRange(range);
            }
          }
          output.scrollIntoView({ block: 'nearest' });
        }
      });
    }
    document.addEventListener('keydown', function (event) {
      if (!(event.ctrlKey || event.metaKey)) { return; }
      if (event.key === 'Enter') {
        event.preventDefault();
        process();
      } else if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (document.activeElement === input) {
          if (state.view === 'text') { output.focus(); } else if (treeView) { treeView.focus(); }
        } else { input.focus(); }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    syncIndentButtons();
    syncViewButtons();
    syncOperationButtons();
    document.querySelectorAll('[data-quotes]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-quotes') === state.quotes);
    });
    wire();
    JsonExport.renderRecent($('recent-strip'), loadRecent);
    if (input.value.trim()) { process(); }
  });
})();
