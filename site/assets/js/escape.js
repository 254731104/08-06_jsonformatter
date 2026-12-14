/* Escape a raw string into a JSON string literal, and reverse it. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (root) { root.JsonEscape = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function escapeString(raw) {
    return { ok: true, value: JSON.stringify(String(raw == null ? '' : raw)) };
  }
  function unescapeString(literal) {
    var src = String(literal == null ? '' : literal);
    try {
      var parsed = JSON.parse(src);
      if (typeof parsed !== 'string') {
        return { ok: false, error: 'Input is not a valid JSON string literal. Enter a quoted string such as "hello".' };
      }
      return { ok: true, value: parsed };
    } catch (err) {
      return { ok: false, error: 'Input is not a valid JSON string literal. Enter a quoted string such as "hello".' };
    }
  }
  function roundTrip(raw) {
    var a = escapeString(raw);
    var b = unescapeString(a.value);
    return b.ok && b.value === String(raw == null ? '' : raw);
  }
  return { escapeString: escapeString, unescapeString: unescapeString, roundTrip: roundTrip };
});
