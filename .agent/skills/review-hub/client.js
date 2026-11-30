/* The review hub's page script: picture switches, the before-and-after slider, frames that follow the theme, and the answers
   (kept in localStorage, sent to the hub's server on load and on every change, and copied as plain text). hub.mjs inlines it. */
Basalt.init();
(function () {
  var main = document.getElementById('main');
  var KEY = 'review-hub:' + main.getAttribute('data-hub-key');
  var TITLE = main.getAttribute('data-hub-title');
  var root = document.documentElement;
  var theme = function () { return root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); };

  /* ------------------------------------------------------------ pictures */
  function vars(block) { try { return JSON.parse(block.getAttribute('data-vars') || '{}'); } catch (e) { return {}; } }
  function fill(t, v) { return t.replace(/\{([a-z0-9_]+)\}/gi, function (m, k) { return Object.prototype.hasOwnProperty.call(v, k) ? v[k] : m; }); }
  function paint(block) {
    var v = vars(block);
    block.querySelectorAll('img[data-template]').forEach(function (img) {
      var src = fill(img.getAttribute('data-template'), v), sizes = {};
      try { sizes = JSON.parse(img.getAttribute('data-sizes') || '{}'); } catch (e) {}
      if (sizes[src]) { img.width = sizes[src][0]; img.height = sizes[src][1]; }
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      var alt = img.getAttribute('data-alt-template'); if (alt) img.alt = fill(alt, v);
    });
    block.querySelectorAll('a[data-href-template]').forEach(function (a) { a.setAttribute('href', fill(a.getAttribute('data-href-template'), v)); });
  }
  function press(seg, value) {
    var hit = false;
    seg.querySelectorAll('button').forEach(function (b) { var on = b.getAttribute('data-value') === value; hit = hit || on; b.setAttribute('aria-pressed', String(on)); });
    return hit;
  }
  function choose(seg, value) {
    if (!press(seg, value)) return;
    var block = document.getElementById(seg.getAttribute('data-hub-switch'));
    var v = vars(block); v[seg.getAttribute('data-key')] = value;
    block.setAttribute('data-vars', JSON.stringify(v)); paint(block);
  }
  document.querySelectorAll('[data-hub-switch]').forEach(function (seg) {
    seg.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && seg.contains(b)) choose(seg, b.getAttribute('data-value')); });
  });
  // On a phone a width switch starts at its narrowest width under 720.
  if (matchMedia('(max-width: 719px)').matches) {
    document.querySelectorAll('[data-hub-switch][data-key="width"]').forEach(function (seg) {
      var best = null;
      seg.querySelectorAll('button').forEach(function (b) { var n = Number(b.getAttribute('data-value')); if (n && n < 720 && (best === null || n < best)) best = n; });
      if (best !== null) choose(seg, String(best));
    });
  }
  // A theme switch shows the page's theme, and follows it when it changes.
  function picturesFollow() { document.querySelectorAll('[data-hub-switch][data-key="theme"]').forEach(function (seg) { choose(seg, theme()); }); }

  // Slider or side by side; the range shows that much of the first picture.
  document.querySelectorAll('[data-hub-mode]').forEach(function (seg) {
    var fig = document.getElementById(seg.getAttribute('data-hub-mode')).querySelector('.hub-compare');
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !seg.contains(b)) return;
      press(seg, b.getAttribute('data-value')); fig.setAttribute('data-mode', b.getAttribute('data-value'));
    });
  });
  document.querySelectorAll('.hub-compare input[type=range]').forEach(function (r) {
    var fig = r.closest('.hub-compare');
    function set() { fig.style.setProperty('--hub-split', r.value + '%'); r.setAttribute('aria-valuetext', r.value + '%'); }
    r.addEventListener('input', set); set();
  });

  /* -------------------------------------------------------------- frames */
  function syncFrame(f) { try { var d = f.contentDocument; if (d && d.documentElement) d.documentElement.setAttribute('data-theme', theme()); } catch (e) {} }
  function sizeFrame(f) {
    try {
      var d = f.contentDocument, el = d.getElementById('root') || d.body;
      var h = Math.ceil(el.scrollHeight); if (h > 0) f.style.height = (h + 2) + 'px';
    } catch (e) {}
  }
  // A frame that finished loading before this script ran gets the same set-up as one that loads after.
  document.querySelectorAll('iframe[data-sync]').forEach(function (f) {
    var watched = null;
    function ready() {
      syncFrame(f);
      if (f.getAttribute('data-height') !== 'auto') return;
      sizeFrame(f);
      try {
        var d = f.contentDocument, el = d.getElementById('root') || d.body;
        if (watched) watched.disconnect();
        watched = new ResizeObserver(function () { sizeFrame(f); }); watched.observe(el);
      } catch (e) {}
    }
    f.addEventListener('load', ready);
    try {
      var d = f.contentDocument;
      if (d && d.readyState === 'complete' && d.location.href !== 'about:blank') ready();
    } catch (e) {}
  });
  picturesFollow();
  new MutationObserver(function () { document.querySelectorAll('iframe[data-sync]').forEach(syncFrame); picturesFollow(); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ------------------------------------------------------------- answers */
  var area = document.getElementById('hub-out');
  function fields() { return main.querySelectorAll('input[data-answer], textarea[data-note]'); }
  function collect() {
    var sections = [];
    main.querySelectorAll('section[data-kind]').forEach(function (sec) {
      var s = { id: sec.id, n: sec.hasAttribute('data-n') ? Number(sec.getAttribute('data-n')) : null, title: sec.getAttribute('data-title'), kind: sec.getAttribute('data-kind'), asks: [], note: '' };
      sec.querySelectorAll('[data-ask]').forEach(function (g) {
        var type = g.getAttribute('data-ask'), label = g.getAttribute('data-ask-label') || '';
        if (type === 'checkbox') {
          var yes = [], no = [];
          g.querySelectorAll('input[data-answer]').forEach(function (b) { (b.checked ? yes : no).push(b.value); });
          s.asks.push({ type: type, label: label, yes: yes, no: no });
        } else {
          var c = g.querySelector('input[data-answer]:checked');
          s.asks.push({ type: type, label: label, value: c ? c.value : null });
        }
      });
      var note = sec.querySelector('textarea[data-note]'); s.note = note ? note.value.trim() : '';
      if (s.kind === 'question') {
        var one = s.asks.filter(function (a) { return a.type !== 'checkbox'; });
        s.answered = one.length ? one.every(function (a) { return a.value !== null; }) : (s.asks.some(function (a) { return a.yes.length; }) || !!s.note);
      }
      sections.push(s);
    });
    var asked = sections.filter(function (s) { return s.kind === 'question'; });
    return { title: TITLE, key: KEY, answered: asked.filter(function (s) { return s.answered; }).length, asked: asked.length, sections: sections };
  }
  function text(d) {
    var out = ['My answers (' + d.title + ')', ''];
    d.sections.forEach(function (s) {
      var lines = [];
      s.asks.forEach(function (a) {
        var head = '   ' + (a.label ? a.label + ': ' : '');
        if (a.type !== 'checkbox') { lines.push(head + (a.value === null ? '(no answer)' : a.value)); return; }
        var n = a.yes.length + a.no.length;
        if (n === 1) { lines.push(head + (a.yes[0] || a.no[0]) + ': ' + (a.yes.length ? 'yes' : 'no')); return; }
        if (a.label) lines.push('   ' + a.label);
        lines.push('   Yes:' + (a.yes.length ? '' : ' (none)')); a.yes.forEach(function (v) { lines.push('     - ' + v); });
        lines.push('   No:' + (a.no.length ? '' : ' (none)')); a.no.forEach(function (v) { lines.push('     - ' + v); });
      });
      if (s.note) lines.push('   Note: ' + s.note.replace(/\n/g, '\n         '));
      if (s.kind === 'question' || lines.length) { out.push((s.n ? s.n + '. ' : '') + s.title); out.push.apply(out, lines); out.push(''); }
    });
    return out.join('\n').trim();
  }

  var sync = document.getElementById('hub-sync');
  function said(ok) {
    if (sync) sync.textContent = ok ? 'Saved as you go.'
      : 'Kept in this browser only: the page can’t reach its server, so press Copy my answers and paste them into the chat.';
  }
  var timer = null;
  function send(now) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var d = collect();
      try {
        fetch('/answers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text(d), data: d }) })
          .then(function (r) { said(r.ok); }, function () { said(false); });
      } catch (e) { said(false); }
    }, now ? 0 : 400);
  }
  function count() {
    var d = collect(), badge = document.getElementById('hub-count');
    if (badge) badge.textContent = d.answered + ' of ' + d.asked + ' answered';
    // The index's state column: Open or Answered, one status in one column.
    d.sections.forEach(function (s) {
      var m = document.querySelector('[data-hub-state="' + s.id + '"]');
      if (m) { m.setAttribute('data-status', s.answered ? 'success' : 'pending'); m.textContent = s.answered ? 'Answered' : 'Open'; }
    });
    if (area) area.value = text(d);
  }
  // A note is behind "Add note", and open once it holds text.
  function notes() {
    main.querySelectorAll('[data-note-open]').forEach(function (b) {
      var f = document.getElementById(b.getAttribute('aria-controls')), t = f && f.querySelector('textarea');
      if (!t) return;
      var on = t.value.trim() !== '';
      f.hidden = !on; b.hidden = on; b.setAttribute('aria-expanded', String(on));
    });
  }
  main.addEventListener('click', function (e) {
    var b = e.target.closest('[data-note-open]'); if (!b) return;
    var f = document.getElementById(b.getAttribute('aria-controls'));
    f.hidden = false; b.hidden = true; b.setAttribute('aria-expanded', 'true');
    var t = f.querySelector('textarea'); if (t) t.focus();
  });
  function save(now) {
    var s = {};
    fields().forEach(function (el) {
      if (el.tagName === 'TEXTAREA') { if (el.value) s[el.id] = el.value; }
      else if (el.checked) s[el.name + '|' + el.value] = true;
    });
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    count(); send(now);
  }
  function load() {
    var s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    fields().forEach(function (el) {
      if (el.tagName === 'TEXTAREA') el.value = s[el.id] || '';
      else el.checked = !!s[el.name + '|' + el.value];
    });
    notes(); count();
  }
  main.addEventListener('change', function (e) { if (e.target.matches('input[data-answer], textarea[data-note]')) save(true); });
  main.addEventListener('input', function (e) { if (e.target.matches('textarea[data-note]')) save(false); });

  document.querySelectorAll('[data-copy-answers]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var t = text(collect()); if (area) area.value = t;
      Promise.resolve(Basalt.copyText(t)).then(function (ok) {
        if (ok === false) { var band = area && area.closest('details'); if (band) band.open = true; }
        Basalt.announce(ok === false ? 'Could not copy: the text is under Your answers as text' : 'Answers copied');
      });
    });
  });
  var clear = document.getElementById('hub-clear');
  if (clear) clear.addEventListener('click', function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    load(); send(true);
    Basalt.announce('Answers cleared');
  });
  load();
  send(true);
})();
