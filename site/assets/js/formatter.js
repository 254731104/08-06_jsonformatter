/* JSON parse / format / minify engine. Works in browser and Node (for unit tests). */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (root) { root.JsonFmt = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var REASON_MAP = [
    { re: /Unterminated string/i, zh: '字符串未闭合', en: 'Unterminated string literal' },
    { re: /Expected property name|Expected string literal|property name.*double quote/i, zh: '属性名必须用双引号包裹', en: 'Property names must be wrapped in double quotes' },
    { re: /Bad control character/i, zh: '字符串中存在未转义控制字符', en: 'Unescaped control character in a string' },
    { re: /Expected ',' or '}'|Expected ',' or '\]'/i, zh: '对象成员之间缺少逗号或右花括号', en: 'Missing comma or closing bracket between members' },
    { re: /Unexpected end|Unterminated/i, zh: 'JSON 意外结束，可能缺少右括号或引号', en: 'Unexpected end of JSON, possibly a missing brace or quote' },
    { re: /Unexpected non-whitespace|Unexpected token|Extra data/i, zh: '意外的符号或根值后有多余内容', en: 'Unexpected token or extra content after the root value' },
    { re: /number|digit|invalid/i, zh: '数字或字面量格式不正确', en: 'Invalid number or literal' }
  ];

  function describe(err, text) {
    var raw = err && err.message ? String(err.message) : 'Invalid JSON';
    var reason = null;
    // A trailing comma is reported differently across engines; normalise it.
    if (/,\s*[}\]]\s*$/.test(String(text || '')) &&
        /property name|Unexpected token|Unexpected non-whitespace|Expected ',' or/i.test(raw)) {
      reason = { zh: '意外的符号或根值后有多余内容', en: 'Unexpected token or extra content after the root value' };
    }
    if (!reason) {
      for (var i = 0; i < REASON_MAP.length; i++) {
        if (REASON_MAP[i].re.test(raw)) { reason = REASON_MAP[i]; break; }
      }
    }
    if (!reason) { reason = { zh: 'JSON 语法错误：' + raw, en: raw }; }
    var pos = -1;
    var mLc = raw.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    var mPos = raw.match(/position\s+(\d+)/i);
    var line = 1, column = 1;
    if (mLc) {
      line = parseInt(mLc[1], 10);
      column = parseInt(mLc[2], 10);
      pos = positionOf(text || '', line, column);
    } else if (mPos) {
      pos = parseInt(mPos[1], 10);
      if (!isNaN(pos) && pos >= 0) {
        var before = String(text || '').slice(0, pos);
        line = before.split('\n').length;
        column = pos - before.lastIndexOf('\n');
      } else { pos = -1; }
    } else {
      pos = String(text || '').length;
      var pre = String(text || '').slice(0, pos);
      line = pre.split('\n').length;
      column = pos - pre.lastIndexOf('\n');
    }
    var excerpt = '';
    if (pos >= 0) {
      var src = String(text || '');
      excerpt = src.slice(Math.max(0, pos - 20), pos + 20).replace(/\n/g, '\\n');
    }
    return {
      line: line,
      column: column,
      position: pos,
      reason: reason.zh,
      reasonEn: reason.en,
      rawMessage: raw,
      excerpt: excerpt
    };
  }

  function positionOf(text, line, column) {
    var parts = String(text).split('\n');
    var pos = 0;
    for (var i = 0; i < line - 1 && i < parts.length; i++) { pos += parts[i].length + 1; }
    return pos + Math.max(0, column - 1);
  }

  function parse(text) {
    var src = typeof text === 'string' ? text : String(text == null ? '' : text);
    if (!src.trim()) {
      return {
        ok: false,
        error: {
          line: 1, column: 1, position: 0,
          reason: '请输入 JSON 内容', reasonEn: 'Please enter JSON content',
          rawMessage: 'Empty input', excerpt: ''
        }
      };
    }
    try {
      return { ok: true, value: JSON.parse(src) };
    } catch (err) {
      return { ok: false, error: describe(err, src) };
    }
  }

  function indentUnit(preference) {
    if (preference === 'tab' || preference === '\t') { return '\t'; }
    if (preference === 4 || preference === '4') { return '    '; }
    if (preference === 3 || preference === '3') { return '   '; }
    return '  ';
  }

  function format(text, preference) {
    var result = parse(text);
    if (!result.ok) { return result; }
    try {
      return { ok: true, value: JSON.stringify(result.value, null, indentUnit(preference)) };
    } catch (err) {
      return { ok: false, error: describe(err, String(text)) };
    }
  }

  function minify(text) {
    var result = parse(text);
    if (!result.ok) { return result; }
    try {
      return { ok: true, value: JSON.stringify(result.value) };
    } catch (err) {
      return { ok: false, error: describe(err, String(text)) };
    }
  }

  function bytes(str) {
    var value = String(str == null ? '' : str);
    if (typeof Blob !== 'undefined') { return new Blob([value]).size; }
    if (typeof Buffer !== 'undefined') { return Buffer.byteLength(value, 'utf8'); }
    return unescape(encodeURIComponent(value)).length;
  }

  function sizeInfo(before, after) {
    var b = bytes(before), a = bytes(after);
    return {
      original: b,
      output: a,
      saved: Math.max(0, b - a),
      savingPercent: b > 0 ? Math.max(0, Math.round((1 - a / b) * 100)) : 0,
      label: bytesLabel(b) + ' → ' + bytesLabel(a)
    };
  }

  function bytesLabel(n) {
    if (n < 1024) { return n + ' B'; }
    if (n < 1024 * 1024) { return (n / 1024).toFixed(1) + ' KB'; }
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  var SAMPLES = [
    {
      name: 'Simple object',
      text: '{\n  "name": "JSON Formatter Tool",\n  "version": 1,\n  "free": true\n}'
    },
    {
      name: 'Nested object',
      text: '{\n  "user": {\n    "id": 1024,\n    "profile": {\n      "city": "Oslo",\n      "skills": ["parsing", "structured data"]\n    }\n  },\n  "active": true\n}'
    },
    {
      name: 'Array of objects',
      text: '[\n  {"id": 1, "name": "Ada", "role": "engineer"},\n  {"id": 2, "name": "Grace", "role": "researcher"},\n  {"id": 3, "name": "Linus", "role": "maintainer"}\n]'
    },
    {
      name: 'API response',
      text: '{\n  "meta": {"status": 200, "requestId": "req_8f21"},\n  "data": [{"sku": "A-1", "price": 12.5}, {"sku": "B-2", "price": 9}],\n  "pagination": {"page": 1, "perPage": 2, "total": 12}\n}'
    },
    {
      name: 'Unicode and emoji',
      text: '{\n  "greeting": "你好，世界",\n  "rocket": "🚀",\n  "note": "Quotes \\" and newlines \\n are preserved"\n}'
    }
  ];

  return {
    parse: parse,
    format: format,
    minify: minify,
    describe: describe,
    indentUnit: indentUnit,
    bytes: bytes,
    bytesLabel: bytesLabel,
    sizeInfo: sizeInfo,
    positionOf: positionOf,
    SAMPLES: SAMPLES
  };
});
