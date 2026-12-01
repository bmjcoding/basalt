/* Basalt HTML script, diagram module (DECISIONS 281, revised by 282): `<figure class="diagram">` holding `<script type="application/json"
   data-diagram>` is drawn from that JSON (the React props, key for key), or `Basalt.diagram(figure, spec)` draws one from script. The engine
   is React's own (packages/react/src/diagram-core.ts): build.mjs bundles it into this module, so the skill and React lay out, route, seat
   and draw the same pixels. compose.mjs runs `Basalt._.diagramMarkup` at build time and writes each figure's words into the page, so it
   reads before any script runs; this script then measures it, draws its lines and labels, and wires the keys, the trace and the list.
   Source: tools/html-skill/src/modules/diagram.js (do not edit the copy in the skill folder). */
import { applyTrace, autoType, buildModel, entranceDrawn, escapeHtml, figureKey, figureList, figureTree, hovers, hintEntries, idBase, keysSentence, keyTarget, measureFigure, moveStop, placeLabels, pressHold, pressTarget, settleEntrance, syncAttributes, toHtml, traces } from "../../../../packages/react/src/diagram-core.ts";

(function (B) {
  'use strict';
  var _ = B._;
  var P = 'diagram';
  var serial = 0;
  // The types a module of their own draws (DECISIONS 359): each registers its maker here (diagram-gantt, diagram-matrix, diagram-timeline, diagram-schedule,
  // diagram-state, diagram-deployment), so a page pays for the types it draws. A spec takes its type's module on `ext`, never a value from the page's JSON.
  var types = _.diagramTypes = _.diagramTypes || {};
  function typed(spec) {
    var make = Object.prototype.hasOwnProperty.call(types, spec.type) ? types[spec.type] : null;
    var ext = typeof make === 'function' ? make() : undefined;
    return spec.ext === ext ? spec : Object.assign({}, spec, { ext: ext });
  }

  function options(base, spec, viewer) {
    return { prefix: P, base: base, hasSource: spec.source !== undefined && spec.source !== null && spec.source !== '', hiddenClass: 'visually-hidden', viewer: viewer ? viewer.keys : undefined };
  }
  function slots(model, spec, base, open) {
    var kbd = function (k) { return '<kbd class="kbd">' + escapeHtml(k) + '</kbd>'; };
    return {
      source: escapeHtml(String(spec.source || '')),
      summary: escapeHtml(String(spec.summary || '')),
      hint: hintEntries(model, {}).map(function (e) { return '<span>' + e.keys.map(kbd).join(' ') + ' ' + escapeHtml(e.words) + '</span>'; }).join(''),
      // Named for its figure (G17 of the console's log): the words shown, then the title, as React's; the words lead the name (WCAG 2.5.3).
      toggle: '<button type="button" class="btn diagram-toggle" data-variant="secondary" data-size="sm" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="' + escapeHtml(base) + '-list" aria-labelledby="' + escapeHtml(base) + '-toggle-words ' + escapeHtml(base) + '-title"><span id="' + escapeHtml(base) + '-toggle-words">' + (open ? 'Hide the list' : 'View as list') + '</span></button>',
    };
  }

  /** The figure's markup before script runs: its attributes and its inside, as compose.mjs writes it (and as this script writes it for a figure that has none). */
  function markup(spec, base, viewer) {
    spec = typed(spec);
    // An automatic figure's words are written on the placement compose.mjs made, in the type's own direction, so before script its cards are in their
    // cells and not piled into one (Neon's B8 of the code review).
    var auto = spec.layout === 'auto' && autoType(spec.type);
    var list = auto ? (Array.isArray(spec.placement) ? spec.placement : spec.placement ? [spec.placement] : []) : [];
    var first = spec.direction || (spec.type === 'flowchart' ? 'down' : 'right');
    var placed = null;
    for (var i = 0; i < list.length; i++) if (list[i].direction === first) placed = list[i];
    var model = buildModel(spec, { placement: placed || list[0] });
    var tree = figureTree(model, {}, options(base, spec, viewer));
    var html = toHtml(tree, slots(model, spec, base, false));
    var open = html.indexOf('>');
    return { open: html.slice(0, open + 1), inner: html.slice(open + 1, html.length - '</figure>'.length), warnings: model.errors.map(function (e) { return 'error: ' + e; }).concat(model.warnings) };
  }

  // The attributes the figure's markup sets on the figure itself; a redraw clears them before it writes the new ones.
  var OWN = ['aria-labelledby', 'data-type', 'data-cols', 'data-reach', 'data-gutter', 'data-marks', 'data-layout', 'data-measured', 'data-bare', 'data-form', 'data-contour'];
  var OWN_STYLE = ['--_cols', '--_gpad', '--_track', '--_name', '--_lab', '--_tw', '--_th', '--_tdw'];

  /**
   * Draws a figure. `attach` is the page's own wiring: a figure compose.mjs already wrote is measured as it is. Otherwise (a figure with no
   * markup, or `Basalt.diagram(figure, spec)` drawing new data into one that has some) the markup is written from the spec first, so the
   * words, the list and the sentences are the new data's.
   */
  function draw(figure, spec, attach, viewer) {
    if (figure.__diagram) figure.__diagram.stop();
    spec = typed(spec);
    var base = (figure.getAttribute('aria-labelledby') || '').replace(/-title$/, '').replace(/[^A-Za-z0-9_-]/g, '');
    // Right to left (DECISIONS 306, 1.7): the figure follows its computed direction, and the model is mirrored.
    var rtl = getComputedStyle(figure).direction === 'rtl';
    // Automatic layout (DECISIONS 306, 1.8): a page places at build time (compose.mjs writes `placement` for both directions); a page never holds elkjs.
    var auto = spec.layout === 'auto' && autoType(spec.type);
    var placements = auto ? (Array.isArray(spec.placement) ? spec.placement : spec.placement ? [spec.placement] : []) : [];
    if (auto && !placements.length) console.warn('Basalt diagram: "layout": "auto" needs a placement, which compose.mjs writes at build time; drawn from script, place it with placeDiagram (@srasyndicate/basalt/diagram-layout) and pass "placement". The figure is stacked');
    var order = spec.direction ? [spec.direction] : spec.type === 'flowchart' ? ['down', 'right'] : ['right', 'down'];
    var placeOf = function (d) { for (var i = 0; i < placements.length; i++) if (placements[i].direction === d) return placements[i]; return undefined; };
    var model = buildModel(spec, { rtl: rtl, placement: auto ? placeOf(order[0]) : undefined });
    // The ids inside are built on a base (G146), all in Basalt's namespace: the viewer's (built on its page figure's), the figure's own id's (bd-…_dg, the
    // same on every load wherever the figure is, as compose.mjs writes it), or the next free number (bd-n and the number, a form no id gives). A base is
    // kept while it is the one the figure would take now, so a figure given a new id, or none, is written again on its new base. An id another figure in
    // the figure's document or shadow root has is numbered, and said.
    var root = figure.getRootNode();
    if (!root.getElementById) root = document;
    var want = viewer ? viewer.base || '' : figure.id ? idBase(figure.id) : '';
    var other = function (b) { var el = b && root.getElementById(b + '-title'); return Boolean(el) && !figure.contains(el); };
    var keep = Boolean(base && figure.querySelector('#' + CSS.escape(base + '-title'))) && (want ? base === want || (/^bd-n\d+$/.test(base) && other(want)) : /^bd-n\d+$/.test(base));
    if (!attach || !keep || !figure.querySelector(':scope > .diagram-drawing')) {
      if (!keep) {
        if (!viewer && /^bd-/.test(figure.id)) console.warn('Basalt diagram: the id "' + figure.id + '" begins "bd-", which is kept for the ids Basalt writes inside a figure: give the figure an id that does not');
        if (want && other(want)) {
          if (!viewer) console.warn('Basalt diagram: two figures on this page have the id "' + figure.id + '", so this one\'s ids inside are numbered: give each figure its own id');
          want = '';
        }
        if (want) base = want;
        else {
          while (root.getElementById('bd-n' + (++serial) + '-title')) { /* the next free base */ }
          base = 'bd-n' + serial;
        }
      }
      var made = markup(spec, base, viewer);
      var holder = document.createElement('div');
      holder.innerHTML = made.open + '</figure>';
      var fresh = holder.firstChild;
      OWN.forEach(function (n) { figure.removeAttribute(n); });
      OWN_STYLE.forEach(function (n) { figure.style.removeProperty(n); });
      for (var a = 0; a < fresh.attributes.length; a++) {
        var at = fresh.attributes[a];
        if (at.name === 'class') figure.classList.add.apply(figure.classList, at.value.split(' '));
        else if (at.name === 'style') figure.style.cssText = at.value + ';' + figure.style.cssText;
        else figure.setAttribute(at.name, at.value);
      }
      figure.querySelectorAll(':scope > :not(script[data-diagram])').forEach(function (el) { el.remove(); });
      figure.insertAdjacentHTML('beforeend', made.inner);
    }
    model.warnings.forEach(function (w) { console.warn('Basalt diagram: ' + w); });
    // 5.1's first list is an error (the decider's ruling 1 on the re-check): console.error, and the figure is drawn as it would be anyway.
    model.errors.forEach(function (e) { console.error('Basalt diagram: ' + e); });
    if (model.motion.animated && model.motion.firstVisit && !figure.id) console.error('Basalt diagram: "entrance": "first-visit" needs an id on the figure: without one the entrance plays on every visit');
    var opts = options(base, spec, viewer);
    var state = {};
    var measured = null;
    var focusTrace = null, hoverTrace = null;
    // The card a Space press went down on: the hold acts on its keyup on the same card; blur, or focus moving, cancels it (DECISIONS 392, 4).
    var spaceOn = null;
    var warned = Object.create(null);
    var warn = function (m, level) { if (!warned[m]) { warned[m] = 1; (level === 'error' ? console.error : console.warn)('Basalt diagram: ' + m); } };
    var apply = function (d) { syncAttributes(figure, figureTree(model, d, opts)); };
    var ink = figure.querySelector('.diagram-ink');
    var toggle = figure.querySelector(':scope > .diagram-foot > .diagram-toggle');
    var foot = toggle ? toggle.parentElement : null;
    function ensureFoot() {
      if (!foot) {
        foot = document.createElement('div');
        foot.className = 'diagram-foot';
      }
      if (!foot.parentElement) figure.insertBefore(foot, figure.querySelector(':scope > .diagram-list'));
      return foot;
    }
    function syncFoot() {
      if (!foot) return;
      if (foot.querySelector(':scope > button:not(.diagram-clear):not([hidden])')) ensureFoot();
      else foot.remove();
      syncClear();
    }
    // Motion (DECISIONS 292) is the diagram-motion module's: compose.mjs adds it to a page whose diagram says "motion": "animated". Without it the
    // figure is as still. `drawn` is the ink last written, so a measure that draws the same lines writes nothing.
    var animated = !viewer && model.motion.animated && typeof _.diagramMotion === 'function';
    var motion = null, drawn = null;
    var settle = function () { if (animated) settleEntrance(figure); };

    // Focus, then hover, then the held card (DECISIONS 392, 1): a peek shows over the hold, and the hold returns after. The hold is the state's (`held`), so
    // its aria-pressed and data-held are the tree's, as React's are.
    function heldNow() { return traces(model, state) && state.held || null; }
    function retrace() { applyTrace(figure, P, measured && measured.geo, measured && measured.tokens, base, focusTrace || hoverTrace || heldNow()); syncClear(); }
    // The hold's one function: keys call it directly and never dispatch a click.
    function press(id) { settle(); setState(pressHold(state, id)); retrace(); }
    // "Clear highlight" (DECISIONS 306, 1.5, and 392, 5): last in the foot, on touch alone, mounted while the layout traces, aria-disabled until a card is
    // held. "On touch" is the media's, or a figure that has taken a click from a touch or a pen. With focus on it as the layout stops tracing it stays,
    // disabled, until focus leaves it.
    var clearBtn = null, touched = !viewer && matchMedia('(hover: none), (pointer: coarse)').matches;
    function syncClear() {
      var want = touched && !viewer && foot && foot.parentElement && traces(model, state);
      figure.toggleAttribute('data-touch', Boolean(touched && !viewer));
      if (want && !clearBtn) {
        clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'btn diagram-clear';
        clearBtn.setAttribute('data-variant', 'secondary');
        clearBtn.setAttribute('data-size', 'sm');
        clearBtn.innerHTML = '<span>Clear highlight</span>';
        // Named for its figure (G17 of cimip-gaps-3): its words, then the title, as React's.
        clearBtn.firstChild.id = base + '-clear-words';
        clearBtn.setAttribute('aria-labelledby', base + '-clear-words ' + base + '-title');
        clearBtn.addEventListener('click', function () { if (heldNow()) press(null); });
        clearBtn.addEventListener('blur', function () { if (!traces(model, state)) syncClear(); });
        // Last of the controls; a download's note (the diagram-export module's) stays under them, the last thing in the foot.
        foot.insertBefore(clearBtn, foot.querySelector(':scope > .diagram-export-note'));
      } else if (!want && clearBtn && document.activeElement !== clearBtn) { clearBtn.remove(); clearBtn = null; }
      // Keep the note after the controls, and never move a focused clear button.
      if (clearBtn && clearBtn.nextElementSibling && !clearBtn.nextElementSibling.classList.contains('diagram-export-note') && document.activeElement !== clearBtn) foot.insertBefore(clearBtn, foot.querySelector(':scope > .diagram-export-note'));
      if (clearBtn) { if (heldNow()) clearBtn.removeAttribute('aria-disabled'); else clearBtn.setAttribute('aria-disabled', 'true'); }
    }
    // A press holds and the ground releases (DECISIONS 392, 4): a click from any pointer or an assistive technology; only a touch or a pen marks the figure
    // "on touch".
    function onClick(event) {
      var next = pressTarget(figure, P, model, state, event);
      if (next === undefined) return;
      if (event.pointerType === 'touch' || event.pointerType === 'pen') touched = true;
      press(next);
    }
    // The toggle's words and state follow the list's (a stack drawn with no lines opens it).
    function syncToggle() {
      if (!toggle) return;
      toggle.setAttribute('aria-expanded', String(Boolean(state.open)));
      toggle.firstElementChild.textContent = state.open ? 'Hide the list' : 'View as list';
    }
    function layout() {
      // An automatic figure: the first direction, in order, whose drawn layout fits at this width; none fits, the first, stacked.
      if (auto && placements.length > 1 && !viewer) {
        var chosen = null, why = [], fitsByWidth = false;
        for (var k = 0; k < order.length && !chosen; k++) {
          var place = placeOf(order[k]);
          if (!place) continue;
          var trial = buildModel(spec, { rtl: rtl, placement: place });
          var said = [];
          var t = measureFigure(figure, trial, P, base, {}, function (d) { syncAttributes(figure, figureTree(trial, d, opts)); }, function (w) { said.push(w); });
          if (t.dyn.layout === 'drawn') { chosen = trial; break; }
          var reasons = said.filter(function (w) { return w.indexOf('the drawn layout does not fit') === 0; }).map(function (w) { return w.replace(/^the drawn layout does not fit at \d+px: /, ''); });
          if (reasons.length) fitsByWidth = true;
          why.push('laid ' + order[k] + ' ' + (reasons.length ? reasons.join('; ') : 'it needs ' + Math.ceil(t.least || 0) + 'px'));
        }
        // When no direction draws and one had the width, one warning for the figure and its reasons (DECISIONS 322, rule 5), as React's.
        if (!chosen && fitsByWidth) {
          var key = why.join('; ').replace(/\d+px/g, '');
          if (figure.__autoWarned !== key) { figure.__autoWarned = key; console.warn('Basalt diagram: layout="auto" draws in neither direction at ' + Math.round(figure.clientWidth) + 'px, so the figure is stacked: ' + why.join('; ') + '. Name a side on a line named here (fromSide, toSide), shorten a label named here, or write the figure authored: placeDiagram returns every cell to start from'); }
        }
        model = chosen || buildModel(spec, { rtl: rtl, placement: placeOf(order[0]) });
      }
      // In the viewer, the direction with the larger Fit in the stage; a tie keeps the type's own (DECISIONS 310, 9.3).
      if (auto && placements.length > 1 && viewer && !spec.direction && viewer.room) {
        var room = viewer.room(), best = -1, pickM = null;
        for (var j = 0; j < order.length; j++) {
          var pl = placeOf(order[j]);
          if (!pl) continue;
          var tm = buildModel(spec, { rtl: rtl, placement: pl });
          var tr = viewer.measure(figure, tm, P, base, {}, function (d) { syncAttributes(figure, figureTree(tm, d, opts)); });
          if (tr.dyn.layout !== 'drawn') continue;
          // Fit as the viewer takes it (whole per cents, 200% at most), so a tie at 200% keeps the type's own direction.
          var fit = Math.min(2, Math.floor(Math.min(room.w / figure.offsetWidth, room.h / figure.offsetHeight) * 100 + 1e-6) / 100);
          if (fit > best + 1e-6) { best = fit; pickM = tm; }
        }
        if (pickM) model = pickM;
      }
      // The viewer's figure (DECISIONS 310, the diagram-zoom module) is laid out at the stage's width and measured only at 100%.
      measured = (viewer ? viewer.measure : measureFigure)(figure, model, P, base, state, apply, warn);
      state = measured.dyn;
      apply(state);
      syncToggle();
      // The key hint follows the layout: four arrows where the drawn figure has rows and columns (DECISIONS 306, 1.5), none where it does not trace (392).
      var hintEl = figure.querySelector(':scope > .diagram-hint');
      // The keys sentence follows it too, from the measured layout (it was written before measuring, as the stack's): what the tab stop is described by.
      var keysEl = figure.querySelector(':scope > [id="' + base + '-keys"]');
      if (keysEl) { var keysWords = viewer ? keysSentence(model, state.layout === 'drawn', true) + ' ' + viewer.keys : keysSentence(model, state.layout === 'drawn'); if (keysEl.textContent !== keysWords) keysEl.textContent = keysWords; }
      if (hintEl) { var hintHtml = hintEntries(model, state).map(function (e) { return '<span>' + e.keys.map(function (k) { return '<kbd class="kbd">' + escapeHtml(k) + '</kbd>'; }).join(' ') + ' ' + escapeHtml(e.words) + '</span>'; }).join(''); if (hintEl.innerHTML !== hintHtml) hintEl.innerHTML = hintHtml; }
      // A layout whose cards do not answer traces nothing: a pointer resting on a node as the figure narrows into one leaves no trace behind.
      if (!hovers(model, state)) hoverTrace = null;
      var fresh = ink && measured.ink !== drawn;
      if (fresh) { ink.innerHTML = measured.ink; drawn = measured.ink; }
      // The labels' places are not in the ink's string (a content policy refuses a style attribute in it): set through the CSSOM after every measure, since
      // a label can move while the string stays the same.
      placeLabels(figure, P, measured.geo);
      retrace();
      // In the frame an animated figure's lines are first drawn it is pending; after that the motion module follows a drawing that changed.
      // The text variant (DECISIONS 306, 1.2): the art where its widest line fits the block (the diagram-text module's), the transcript otherwise; in the
      // viewer, the art at its own width (9.3). Written before the entrance reads it (its art is its lines) and before the viewer reads the figure's size.
      var hadArt = model.text ? figure.querySelector('.diagram-text[data-art]') : null;
      if (model.text && typeof _.diagramText === 'function') _.diagramText(figure, model, spec, viewer);
      var art = model.text ? figure.querySelector('.diagram-text[data-art]') : null;
      if (animated && measured.tokens) { entranceDrawn(figure, Boolean(measured.geo && measured.geo.lines.length) || Boolean(art)); if ((fresh || art !== hadArt) && motion) motion.redrawn(); }
      if (viewer && viewer.onMeasured && measured.tokens) viewer.onMeasured(measured, figure);
    }
    function setState(next) { state = next; apply(state); }
    // A move of the roving stop touches the two nodes it moves between, not the whole figure.
    // An arrow's move (`roved`) leaves the keys sentence off the card it reaches (G17 of cimip-gaps-3): it is said as the reader tabs in, not on every arrow.
    function setStop(id, roved) { var from = state.stop; state = Object.assign({}, state, { stop: id, roved: roved || state.roved || undefined }); moveStop(figure, P, from, id, state.roved ? undefined : base + '-keys'); }
    var nodeOf = function (t) { var el = t && t.closest ? t.closest('.diagram-node') : null; return el && figure.contains(el) ? el : null; };

    function onKey(event) {
      if (event.defaultPrevented) return;
      var node = nodeOf(event.target);
      // Esc with a hold up and focus on the foot or in the list (DECISIONS 392, 4): it releases the hold and goes no further; with none it bubbles.
      if (!node) { if (event.key === 'Escape' && !viewer && heldNow()) { event.preventDefault(); event.stopPropagation(); press(null); } return; }
      settle();
      // In the viewer Esc always closes the dialog, held or not (DECISIONS 310, 9.8). Elsewhere an Esc that clears a trace or a hold is the figure's alone: it
      // goes no further (and cancels the browser's close), so a dialog or sheet round the figure stays open, and the next Esc, with nothing up, closes it.
      if (event.key === 'Escape') {
        if (!viewer && (focusTrace || hoverTrace || heldNow())) { event.preventDefault(); event.stopPropagation(); focusTrace = hoverTrace = null; if (heldNow()) press(null); else retrace(); }
        return;
      }
      if (!traces(model, state)) return;
      // A toggle card: Enter acts on keydown, once, with no modifier; Space is held off the page's scroll and acts on its keyup.
      var toggle = !node.hasAttribute('href');
      if (toggle && event.key === 'Enter') { if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); press(node.getAttribute('data-node')); } return; }
      // Space with Ctrl, Meta or Alt is not a press and is left alone; Shift+Space presses, held off the page's scroll.
      if (toggle && event.key === ' ') { if (event.ctrlKey || event.metaKey || event.altKey) { spaceOn = null; return; } event.preventDefault(); if (!event.repeat) spaceOn = node.getAttribute('data-node'); return; }
      var to = keyTarget(model, node.getAttribute('data-node'), event.key, state.layout === 'drawn');
      if (!to) return;
      event.preventDefault();
      setStop(to, true);
      var el = figure.querySelector('.diagram-node[data-node="' + CSS.escape(to) + '"]');
      if (el) el.focus();
    }
    function onKeyUp(event) {
      if (event.key !== ' ' || spaceOn === null) return;
      var id = spaceOn;
      spaceOn = null;
      var node = nodeOf(event.target);
      // A keyup with Ctrl, Meta or Alt down cancels the armed press.
      if (event.ctrlKey || event.metaKey || event.altKey || !node || node.getAttribute('data-node') !== id || !traces(model, state)) return;
      event.preventDefault();
      press(id);
    }
    function onFocusIn(event) {
      var node = nodeOf(event.target);
      if (!node) return;
      settle();
      var id = node.getAttribute('data-node');
      // Tracing follows the keyboard's focus (:focus-visible), so a press that focuses a node traces nothing.
      focusTrace = node.matches(':focus-visible') ? id : null;
      if (traces(model, state) && state.stop !== id) setStop(id);
      retrace();
    }
    function onFocusOut(event) {
      var left = nodeOf(event.target);
      if (!left) return;
      // Focus moving cancels a Space press.
      spaceOn = null;
      if (!nodeOf(event.relatedTarget)) {
        focusTrace = null;
        // Focus has left the cards: the stop is described by the keys sentence again, for the next tab in.
        if (state.roved) setState(Object.assign({}, state, { roved: undefined }));
      }
      if (state.keep === left.getAttribute('data-node')) setState(Object.assign({}, state, { keep: undefined }));
      retrace();
    }
    function onOver(event) {
      if (event.pointerType !== 'mouse' || !matchMedia('(hover: hover)').matches) return;
      var node = nodeOf(event.target);
      if (node) settle();
      var next = node && hovers(model, state) ? node.getAttribute('data-node') : null;
      if (next !== hoverTrace) { hoverTrace = next; retrace(); }
    }
    function onLeave() { if (hoverTrace) { hoverTrace = null; retrace(); } }
    function onToggle() {
      settle();
      setState(Object.assign({}, state, { open: !state.open, autoOpen: undefined }));
      syncToggle();
    }

    figure.addEventListener('keydown', onKey);
    figure.addEventListener('keyup', onKeyUp);
    figure.addEventListener('focusin', onFocusIn);
    figure.addEventListener('focusout', onFocusOut);
    figure.addEventListener('pointerover', onOver);
    figure.addEventListener('pointerleave', onLeave);
    figure.addEventListener('click', onClick);
    if (toggle) toggle.addEventListener('click', onToggle);
    layout();
    var width = figure.clientWidth, frame = 0, live = true;
    var observer = new ResizeObserver(function () {
      if (Math.abs(figure.clientWidth - width) < 0.5) return;
      width = figure.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    });
    observer.observe(figure);
    if (document.fonts) document.fonts.ready.then(function () { if (live) layout(); });
    // A card's mark keeps its seat's padding out of forced colours, where none is drawn: the mode changing is a new measure (DECISIONS 292, 2.7).
    var forced = matchMedia('(forced-colors: active)');
    var marks = model.nodes.some(function (n) { return n.mark; });
    if (marks) forced.addEventListener('change', layout);
    // A replay clears the reader's trace (DECISIONS 405, G149), as React's does: a focus, a hover, and a held card (G18), released as Esc releases it, so
    // its aria-pressed and underline go with it (not through press, which settles the entrance: the replay settles its own first).
    // Only an explicit zoom opt-in adds the viewer. Export options also opt into the download controls.
    var zoom = !viewer && spec.zoom === true && typeof _.diagramZoom === 'function' ? _.diagramZoom(figure, spec, { model: model, settle: settle, animated: animated, base: base, foot: ensureFoot() }) : null;
    var exportOptions = spec.export === true ? {} : spec.export;
    if (animated) motion = _.diagramMotion(figure, { fig: figure, P: P, base: base, foot: ensureFoot(), syncFoot: syncFoot, model: function () { return model; }, geo: function () { return measured && measured.geo; }, tokens: function () { return measured && measured.tokens; }, clearTrace: function () { focusTrace = hoverTrace = null; if (state.held) setState(pressHold(state, null)); retrace(); } }, spec);
    var exports = !viewer && exportOptions && typeof exportOptions === 'object' && typeof _.diagramExport === 'function' ? _.diagramExport(ensureFoot(), figure, exportOptions) : [];
    syncFoot();
    figure.__diagram = {
      stop: function () {
        if (zoom) zoom.destroy();
        exports.forEach(function (b) { b.remove(); });
        live = false; observer.disconnect(); cancelAnimationFrame(frame);
        if (marks) forced.removeEventListener('change', layout);
        if (motion) motion.destroy();
        figure.removeEventListener('keydown', onKey); figure.removeEventListener('keyup', onKeyUp); figure.removeEventListener('focusin', onFocusIn); figure.removeEventListener('focusout', onFocusOut);
        figure.removeEventListener('pointerover', onOver); figure.removeEventListener('pointerleave', onLeave); figure.removeEventListener('click', onClick);
        if (clearBtn) clearBtn.remove();
        if (toggle) toggle.removeEventListener('click', onToggle);
      },
      layout: layout,
      key: sendless(spec),
      // The id its base was built from: a figure given another id since is drawn again, never sent to as it is (G146).
      id: figure.id,
      // The same figure with only a new packet.send: the message goes on the figure as it is, so a dot in flight is not cut short (1.8, 1.9).
      send: motion && motion.sendValue ? motion.sendValue : null,
    };
  }

  /** A spec as text without its packet's send, so two calls that differ only in what they send are seen as the same figure. */
  function sendless(spec) {
    try {
      return JSON.stringify(spec, function (k, v) { return k === 'packet' && v && typeof v === 'object' ? Object.assign({}, v, { send: undefined }) : v; });
    } catch (e) { return null; }
  }

  function wireDiagrams() {
    document.querySelectorAll('figure.diagram').forEach(function (figure) {
      if (figure.__diagram) return;
      var source = figure.querySelector(':scope > script[data-diagram]');
      if (!source) return;
      try { draw(figure, JSON.parse(source.textContent), true); } catch (e) { console.error('Basalt diagram: this figure could not be drawn', e); }
    });
  }

  _.diagramMarkup = markup;
  // compose.mjs names a figure that has an id with the same base this script would (G146).
  _.diagramIdBase = idBase;
  // What the viewer (the diagram-zoom module) draws with: this module's engine, so that module holds no second copy of it.
  _.diagramKit = { draw: draw, buildModel: buildModel, figureKey: figureKey, figureList: figureList, hintEntries: hintEntries, toHtml: toHtml, escapeHtml: escapeHtml, settleEntrance: settleEntrance, measureFigure: measureFigure };
  B.diagram = function (figure, spec) {
    var d = figure.__diagram;
    var key = d && d.send ? sendless(spec) : null;
    if (key !== null && key === d.key && figure.id === d.id) { d.send(spec.packet ? spec.packet.send : undefined); return; }
    draw(figure, spec);
  };
  _.step(62, 'wireDiagrams', wireDiagrams);
})(window.Basalt);
