/* Lightweight JSON to YAML converter (not a full YAML 1.2 implementation). */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (root) { root.JsonYaml = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function quote(s) {
    return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      .replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t') + '"';
  }
  function needsQuotes(s) {
    if (s === '') { return true; }
    if (/^[-\s]|\s$/.test(s)) { return true; }
    if (/:\s|#|\n|\r|\t/.test(s)) { return true; }
    if (/^(true|false|null|~)$/i.test(s)) { return true; }
    if (/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) { return true; }
    return false;
  }
  function scalar(v, forceQuotes) {
    if (v === null) { return 'null'; }
    if (typeof v === 'boolean') { return v ? 'true' : 'false'; }
    if (typeof v === 'number') { return String(v); }
    var s = String(v);
    return forceQuotes || needsQuotes(s) ? quote(s) : s;
  }
  function isContainer(v) { return v !== null && typeof v === 'object'; }
  function plainKey(k) {
    var s = String(k);
    return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(s) ? s : quote(s);
  }

  function emit(value, indent, lines, forceQuotes) {
    if (Array.isArray(value)) {
      if (!value.length) { lines.push(indent + '[]'); return; }
      value.forEach(function (item) {
        if (!isContainer(item)) {
          lines.push(indent + '- ' + scalar(item, forceQuotes));
        } else if (Array.isArray(item) && !item.length) {
          lines.push(indent + '- []');
        } else if (!Array.isArray(item) && !Object.keys(item).length) {
          lines.push(indent + '- {}');
        } else if (!Array.isArray(item)) {
          var keys = Object.keys(item);
          var first = keys[0];
          var fv = item[first];
          if (!isContainer(fv)) {
            lines.push(indent + '- ' + plainKey(first) + ': ' + scalar(fv, forceQuotes));
          } else {
            lines.push(indent + '- ' + plainKey(first) + ':');
            emit(fv, indent + '  ', lines, forceQuotes);
          }
          keys.slice(1).forEach(function (k) {
            var v = item[k];
            if (!isContainer(v)) {
              lines.push(indent + '  ' + plainKey(k) + ': ' + scalar(v, forceQuotes));
            } else if (Array.isArray(v) && !v.length) {
              lines.push(indent + '  ' + plainKey(k) + ': []');
            } else if (!Array.isArray(v) && !Object.keys(v).length) {
              lines.push(indent + '  ' + plainKey(k) + ': {}');
            } else {
              lines.push(indent + '  ' + plainKey(k) + ':');
              emit(v, indent + '    ', lines, forceQuotes);
            }
          });
        } else {
          lines.push(indent + '-');
          emit(item, indent + '  ', lines, forceQuotes);
        }
      });
      return;
    }
    if (value !== null && typeof value === 'object') {
      var objectKeys = Object.keys(value);
      if (!objectKeys.length) { lines.push(indent + '{}'); return; }
      objectKeys.forEach(function (k) {
        var v = value[k];
        if (!isContainer(v)) {
          lines.push(indent + plainKey(k) + ': ' + scalar(v, forceQuotes));
        } else if (Array.isArray(v) && !v.length) {
          lines.push(indent + plainKey(k) + ': []');
        } else if (!Array.isArray(v) && !Object.keys(v).length) {
          lines.push(indent + plainKey(k) + ': {}');
        } else {
          lines.push(indent + plainKey(k) + ':');
          emit(v, indent + '  ', lines, forceQuotes);
        }
      });
      return;
    }
    lines.push(scalar(value, forceQuotes));
  }

  function toYaml(value, preference) {
    var lines = [];
    emit(value, '', lines, preference === 'always');
    return lines.join('\n') + '\n';
  }
  return { toYaml: toYaml, scalar: scalar, needsQuotes: needsQuotes };
});
