/* Web Worker: parse / format / minify large JSON off the main thread. */
'use strict';
function indentUnit(pref) {
  if (pref === 'tab' || pref === '\t') { return '\t'; }
  if (pref === 4 || pref === '4') { return '    '; }
  return '  ';
}
function locate(text, pos) {
  var before = String(text).slice(0, pos);
  return { line: before.split('\n').length, column: pos - before.lastIndexOf('\n') };
}
function fail(err, text) {
  var raw = err && err.message ? err.message : 'Invalid JSON';
  var m = raw.match(/position (\d+)/i);
  var pos = m ? parseInt(m[1], 10) : String(text).length;
  var lc = locate(text, Math.max(0, pos));
  var reason = 'Unexpected token or extra content after the root value';
  if (/Unterminated string/i.test(raw)) { reason = 'Unterminated string literal'; }
  else if (/Unexpected end/i.test(raw)) { reason = 'Unexpected end of JSON'; }
  else if (/property name/i.test(raw)) { reason = 'Property names must be wrapped in double quotes'; }
  return { ok: false, error: { line: lc.line, column: lc.column, reason: reason, rawMessage: raw } };
}
self.onmessage = function (event) {
  var data = event.data || {};
  var text = typeof data.text === 'string' ? data.text : '';
  var mode = data.mode || 'format';
  var value;
  try {
    value = JSON.parse(text);
    if (mode === 'format') {
      self.postMessage({ ok: true, value: JSON.stringify(value, null, indentUnit(data.indent)) });
    } else if (mode === 'minify') {
      self.postMessage({ ok: true, value: JSON.stringify(value) });
    } else {
      self.postMessage({ ok: true, value: value });
    }
  } catch (err) {
    self.postMessage(fail(err, text));
  }
};
