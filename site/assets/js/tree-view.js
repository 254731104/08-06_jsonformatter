/* Recursive, collapsible JSON tree view with node-budget pagination. */
(function (root) {
  'use strict';
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function isContainer(v) { return v !== null && typeof v === 'object'; }
  function kind(v) {
    if (v === null) { return 'null'; }
    if (Array.isArray(v)) { return 'array'; }
    return typeof v;
  }
  function label(v) {
    var k = kind(v);
    if (k === 'array') { return '[' + v.length + ']'; }
    if (k === 'object') { return '{' + Object.keys(v).length + '}'; }
    return k;
  }
  function scalarHtml(v) {
    var k = kind(v);
    if (k === 'string') { return '<span class="jv-string">"' + esc(v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')) + '"</span>'; }
    if (k === 'number') { return '<span class="jv-number">' + esc(v) + '</span>'; }
    if (k === 'boolean') { return '<span class="jv-bool">' + esc(v) + '</span>'; }
    return '<span class="jv-null">null</span>';
  }
  function childPath(base, key) {
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) { return base + '.' + key; }
    return base + "['" + String(key).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "']";
  }

  function render(value, options) {
    var opts = options || {};
    var offset = Math.max(0, opts.offset || 0);
    var limit = opts.limit || 5000;
    var state = { count: 0, truncated: false, end: offset + limit };

    function keyHtml(key, path, isIndex) {
      var text = isIndex ? String(key) : '"' + String(key) + '"';
      return '<span class="tv-key" data-path="' + esc(path) + '" title="Copy JSON Path">' + esc(text) + '</span>';
    }

    function walk(v, path, depth, key, isIndex) {
      state.count++;
      var open = depth < 3 ? ' open' : '';
      var head = key === null ? '' : keyHtml(key, path, isIndex) + '<span class="tv-colon">:</span> ';
      if (!isContainer(v)) {
        if (state.count <= offset) { return ''; }
        if (state.count > state.end) { state.truncated = true; return ''; }
        return '<div class="tv-leaf" data-depth="' + depth + '" data-path="' + esc(path) + '">' + head + scalarHtml(v) + '</div>';
      }
      var isArray = Array.isArray(v);
      var entries = isArray
        ? v.map(function (item, i) { return { key: i, value: item, index: true }; })
        : Object.keys(v).map(function (k) { return { key: k, value: v[k], index: false }; });
      var body = '';
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var childPathValue = isArray ? path + '[' + e.key + ']' : childPath(path, e.key);
        var child = walk(e.value, childPathValue, depth + 1, e.key, e.index);
        if (child) { body += child; }
        if (state.truncated && state.count >= state.end) { break; }
      }
      if (state.count <= offset) { return body; }
      return '<details class="tv-node" data-depth="' + depth + '"' + (depth === 0 ? ' open' : open) + '>' +
        '<summary>' + head + '<span class="tv-badge">' + esc(label(v)) + '</span></summary>' +
        '<div class="tv-children">' + body + '</div></details>';
    }

    var html = walk(value, '$', 0, null, false);
    var more = '';
    if (state.truncated) {
      more = '<button type="button" class="btn btn-ghost btn-sm" id="tree-load-more" data-next="' + (offset + limit) + '">Load more nodes</button>';
    }
    return {
      html: html + more,
      totalRendered: Math.min(state.count, state.end) - offset,
      truncated: state.truncated,
      nextOffset: state.truncated ? offset + limit : null
    };
  }

  root.JsonTree = { render: render, escape: esc, kind: kind };
})(window);
