/* Ethos header tools: "View as of" (dated register snapshots) and the Export menu.
   The ?asof=YYYY-MM-DD param is applied before the page loads by the inline shim in <head>
   (it points register.json fetches at /history/register-DATE.json). Heavy export code is lazy-loaded. */
(function () {
  var ASOF = window.ETHOS_ASOF || null, MISSING = window.ETHOS_ASOF_MISSING || null;
  var FILE = (location.pathname.split('/').pop() || 'overview.html');
  var PAGES = ['overview.html', 'market-size.html', 'pipeline.html', 'energy.html', 'investment.html', 'sources.html'];
  if (PAGES.indexOf(FILE) < 0) return;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(iso || ''); }
  function time(asof) { var m = /(\d{2}:\d{2})\s*UTC/.exec(asof || ''); return m ? m[1] + ' UTC' : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var IC = {
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    pdf: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
    xls: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16M15 4v16"/>',
    csv: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 12h6M9 15h6M9 18h6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    ok: '<path d="M5 12l5 5 9-10"/>', back: '<path d="M15 6l-6 6 6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  function ic(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg>'; }

  /* ---------- links keep the chosen date ---------- */
  function withAsof(href) {
    try { var u = new URL(href, location.href); if (u.origin !== location.origin) return href; var f = u.pathname.split('/').pop();
      if (PAGES.indexOf(f) < 0) return href; if (ASOF) u.searchParams.set('asof', ASOF); return u.pathname + u.search + u.hash; } catch (e) { return href; }
  }
  if (ASOF) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || a.closest('#et-asof-bar')) return;
    var h = a.getAttribute('href'); if (!h || h.charAt(0) === '#') return; var n = withAsof(h); if (n !== h) a.setAttribute('href', n);
  }, true);

  /* ---------- popover / bottom sheet ---------- */
  var pop = null, popBtn = null;
  function closePop() { if (!pop) return; pop.remove(); pop = null; document.documentElement.classList.remove('et-sheet'); if (popBtn) { popBtn.setAttribute('aria-expanded', 'false'); try { popBtn.focus(); } catch (e) { } } popBtn = null; }
  function openPop(btn, html, cls) {
    closePop(); popBtn = btn;
    pop = document.createElement('div'); pop.className = 'et-pop ' + (cls || ''); pop.setAttribute('role', 'dialog'); pop.tabIndex = -1;
    pop.innerHTML = '<div class="et-grab" aria-hidden="true"></div>' + html;
    document.body.appendChild(pop);
    var sheet = window.matchMedia('(max-width:1099px)').matches || !btn || !btn.getBoundingClientRect().width;
    if (sheet) document.documentElement.classList.add('et-sheet');
    else { var r = btn.getBoundingClientRect(), w = pop.offsetWidth; pop.style.top = (r.bottom + 8) + 'px'; pop.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + 'px'; }
    if (btn) btn.setAttribute('aria-expanded', 'true');
    var f = pop.querySelector('[data-focus]') || pop.querySelector('button,a'); (f || pop).focus();
    return pop;
  }
  document.addEventListener('mousedown', function (e) { if (pop && !pop.contains(e.target) && !(popBtn && popBtn.contains(e.target))) closePop(); });
  document.addEventListener('keydown', function (e) {
    if (!pop) return;
    if (e.key === 'Escape') { e.preventDefault(); closePop(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { var it = [].slice.call(pop.querySelectorAll('.et-it:not([disabled])')); var i = it.indexOf(document.activeElement); if (!it.length) return; e.preventDefault(); it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length].focus(); }
  });
  document.addEventListener('click', function (e) { if (pop && e.target.closest('[data-et-close]')) closePop(); });
  window.addEventListener('resize', closePop);

  function toast(msg, kind) {
    var t = document.getElementById('et-toast'); if (!t) { t = document.createElement('div'); t.id = 'et-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.className = 'on ' + (kind || ''); t.innerHTML = msg; clearTimeout(t._h); t._h = setTimeout(function () { t.className = ''; }, kind === 'err' ? 7000 : 4200);
  }

  /* ---------- View as of ---------- */
  var IDX = null;
  function loadIndex() { if (!IDX) IDX = fetch('/history/index.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return { snapshots: [] }; }); return IDX; }
  function latestAsof() { return window.Ethos && Ethos.load ? (ASOF ? Promise.resolve(null) : Ethos.load().then(function (d) { return d.asof; }).catch(function () { return null; })) : Promise.resolve(null); }
  function urlFor(date) { var u = new URL(location.href); if (date) u.searchParams.set('asof', date); else u.searchParams.delete('asof'); return u.pathname + u.search + u.hash; }
  function openAsof(btn) {
    Promise.all([loadIndex(), latestAsof()]).then(function (r) {
      var snaps = (r[0].snapshots || []), la = r[1];
      var rows = '<button type="button" class="et-it et-snap' + (!ASOF ? ' on' : '') + '" data-date="">' +
        '<span class="et-d"><b>Latest</b><small>' + (la ? day(la.slice(0, 10)) + ', ' + time(la) : 'Live register, updated through the day') + '</small></span>' + (!ASOF ? '<span class="et-ck">' + ic('ok') + '</span>' : '<span class="et-ck"></span>') + '</button>';
      snaps.forEach(function (s) {
        var c = s.counts || {}, on = ASOF === s.date;
        rows += '<button type="button" class="et-it et-snap' + (on ? ' on' : '') + '" data-date="' + esc(s.date) + '">' +
          '<span class="et-d"><b>' + day(s.date) + '</b><small>End of day · ' + esc(time(s.asof) || s.asof) + (c.Figures != null ? ' · ' + c.Projects + ' projects · ' + c.Figures + ' figures · ' + c.Sources + ' sources' : '') + '</small></span><span class="et-ck">' + (on ? ic('ok') : '') + '</span></button>';
      });
      var foot = snaps.length ? 'One snapshot per day: the last register update of that day, kept automatically. Register figures, tables and sources change with the date; page text stays current.'
        : 'Only one snapshot so far: today’s live register. A dated snapshot is added automatically at the end of each day.';
      var p = openPop(btn, '<div class="et-h"><span class="et-hi">' + ic('cal') + '</span><div><b>View register as of</b><small>' + (snaps.length + 1) + (snaps.length ? ' snapshots' : ' snapshot') + ', newest first</small></div><button type="button" class="et-x" data-et-close aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="et-list" role="listbox" aria-label="Register snapshots">' + rows + '</div><div class="et-foot">' + foot + '</div>', 'et-asof');
      var cur = p.querySelector('.et-snap.on'); if (cur) cur.focus();
      [].forEach.call(p.querySelectorAll('.et-snap'), function (b) { b.addEventListener('click', function () { var d = b.getAttribute('data-date') || null; if (d === ASOF || (!d && !ASOF)) { closePop(); return; } location.href = urlFor(d); }); });
    });
  }
  function banner() {
    if (!ASOF) return;
    loadIndex().then(function (ix) {
      if (!(ix.snapshots || []).some(function (x) { return x.date === ASOF; })) { MISSING = ASOF; window.ETHOS_ASOF_MISSING = ASOF; }
      drawBanner();
    });
  }
  function drawBanner() {
    var b = document.createElement('div'); b.id = 'et-asof-bar'; b.setAttribute('role', 'status');
    if (MISSING) b.innerHTML = '<span>' + ic('cal') + 'No register snapshot exists for <b>' + day(ASOF) + '</b>, so this shows the latest register.</span><a href="' + esc(urlFor(null)) + '">Back to latest</a>';
    else b.innerHTML = '<span>' + ic('cal') + 'Viewing register as of <b>' + day(ASOF) + '</b><i class="et-sub"> · register figures, tables and sources from that day; page text is current</i></span><a href="' + esc(urlFor(null)) + '">Back to latest</a>';
    var root = document.getElementById('dc-root'); document.body.insertBefore(b, root || document.body.firstChild);
    var mo = new MutationObserver(function () { var mb = document.getElementById('m-bar'); if (mb && mb.nextSibling !== b) { mb.parentNode.insertBefore(b, mb.nextSibling); } });
    mo.observe(document.body, { childList: true }); setTimeout(function () { mo.disconnect(); }, 20000);
    document.documentElement.classList.add('et-past');
  }

  /* ---------- Export ---------- */
  var EX = null;
  function loadExport() {
    if (!EX) EX = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = '/assets/export.js?v=20261218pdf'; s.onload = function () { window.EthosExport ? res(window.EthosExport) : rej(new Error('export')); }; s.onerror = function () { EX = null; rej(new Error('Could not load the exporter')); }; document.head.appendChild(s); });
    return EX;
  }
  var isBrief = FILE === 'overview.html';
  function openExport(btn) {
    loadExport().catch(function () { });   // start loading while the menu is open
    var what = isBrief ? 'brief' : 'tab';
    var dateTxt = ASOF ? day(ASOF) : 'latest register';
    var p = openPop(btn, '<div class="et-h"><span class="et-hi">' + ic('pdf') + '</span><div><b>Export ' + what + '</b><small>Register as of ' + esc(dateTxt) + '</small></div><button type="button" class="et-x" data-et-close aria-label="Close">' + ic('x') + '</button></div>' +
      '<div class="et-list">' +
      '<button type="button" class="et-it et-ex" data-k="pdf" data-focus><span class="et-fi t-pdf">' + ic('pdf') + '</span><span class="et-d"><b>PDF ' + what + '</b><small>Ethos-branded, print-ready: key figures, charts, tables and sources</small></span><kbd>PDF</kbd></button>' +
      '<button type="button" class="et-it et-ex" data-k="xlsx"><span class="et-fi t-xls">' + ic('xls') + '</span><span class="et-d"><b>Excel workbook</b><small>One sheet per table, plus Sources and About</small></span><kbd>XLSX</kbd></button>' +
      '<button type="button" class="et-it et-ex" data-k="csv"><span class="et-fi t-csv">' + ic('csv') + '</span><span class="et-d"><b>CSV of the main table</b><small>Plain data for any spreadsheet or tool</small></span><kbd>CSV</kbd></button>' +
      '<button type="button" class="et-it et-ex" data-k="link"><span class="et-fi t-link">' + ic('link') + '</span><span class="et-d"><b>Copy link to this view</b><small>Keeps the date' + (FILE === 'pipeline.html' ? ' and search filter' : '') + '</small></span></button>' +
      '</div><div class="et-foot">Only real register data is exported; illustrative values from the page mock-up are left out.</div>', 'et-export');
    [].forEach.call(p.querySelectorAll('.et-ex'), function (b) { b.addEventListener('click', function () { run(b.getAttribute('data-k'), b); }); });
  }
  function viewLink() {
    var u = new URL(location.href); if (ASOF) u.searchParams.set('asof', ASOF); else u.searchParams.delete('asof');
    var q = document.querySelector('#dc-root main input[type="search"], #dc-root main input[placeholder*="Search"], #dc-root main input[placeholder*="Filter"]');
    if (q && q.value.trim() && !/^#/.test(u.hash.replace(/^#$/, ''))) u.hash = 'q=' + encodeURIComponent(q.value.trim());
    else if (q && q.value.trim()) u.hash = 'q=' + encodeURIComponent(q.value.trim());
    return u.href;
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } t.remove(); });
  }
  function run(kind, b) {
    if (kind === 'link') { var l = viewLink(); copy(l).then(function () { closePop(); toast(ic('ok') + 'Link copied<small>' + esc(l.replace(/^https?:\/\//, '')) + '</small>'); }, function () { closePop(); window.prompt('Copy this link', l); }); return; }
    if (b.classList.contains('busy')) return;
    b.classList.add('busy'); var k = b.querySelector('kbd'), old = k ? k.textContent : ''; if (k) k.innerHTML = '<i class="et-spin"></i>';
    var lbl = b.querySelector('small'), oldL = lbl.textContent; lbl.textContent = kind === 'pdf' ? 'Building the PDF…' : kind === 'xlsx' ? 'Building the workbook…' : 'Preparing…';
    loadExport().then(function (E) { return E[kind](); }).then(function (name) {
      closePop(); toast(ic('ok') + 'Downloaded<small>' + esc(name) + '</small>');
    }).catch(function (e) { console.error(e); b.classList.remove('busy'); if (k) k.textContent = old; lbl.textContent = oldL; toast('Export failed: ' + esc((e && e.message) || e) + '. Please try again.', 'err'); })
      .then(function () { if (b) { b.classList.remove('busy'); if (k) k.textContent = old; lbl.textContent = oldL; } });
  }

  /* ---------- wiring ---------- */
  function hook() {
    var tools = document.querySelector('.eh-tools'); if (!tools) return false;
    [].forEach.call(tools.querySelectorAll('button'), function (b) {
      if (b.__et) return; var t = b.textContent;
      if (b.querySelector('[data-eh-asof]')) { b.__et = 1; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.classList.add('et-asof-btn'); if (ASOF) b.classList.add('past'); b.addEventListener('click', function (e) { e.preventDefault(); pop && popBtn === b ? closePop() : openAsof(b); }); }
      else if (/^\s*Export/.test(t)) { b.__et = 1; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.addEventListener('click', function (e) { e.preventDefault(); pop && popBtn === b ? closePop() : openExport(b); }); b.addEventListener('pointerenter', function () { loadExport().catch(function () { }); }, { once: true }); }
    });
    if (ASOF) { var s = tools.querySelector('[data-eh-asof]'); if (s && !s.__etObs) { s.__etObs = 1; var fix = function () { if (window.ETHOS_ASOF_MISSING) return; if (s.textContent !== day(ASOF)) s.textContent = day(ASOF); }; fix(); new MutationObserver(fix).observe(s, { childList: true, characterData: true, subtree: true }); } }
    return true;
  }
  function mountMobile() {
    var mb = document.getElementById('m-menu'); if (!mb) return false;
    var side = document.getElementById(mb.getAttribute('aria-controls') || 'm-side'); if (!side) return false; if (side.querySelector('.et-mt')) return true;
    var w = document.createElement('div'); w.className = 'et-mt';
    w.innerHTML = '<button type="button" class="et-mb" data-a="asof">' + ic('cal') + '<span>View as of<b>' + (ASOF ? day(ASOF) : 'Latest') + '</b></span></button>' +
      '<button type="button" class="et-mb pri" data-a="export">' + ic('pdf') + '<span>' + (isBrief ? 'Export brief' : 'Export tab') + '<b>PDF · Excel · CSV · link</b></span></button>';
    side.insertBefore(w, side.firstChild);
    [].forEach.call(w.querySelectorAll('.et-mb'), function (b) { b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); document.documentElement.classList.remove('m-nav-open'); mb.setAttribute('aria-expanded', 'false'); var a = b.getAttribute('data-a'); setTimeout(function () { a === 'asof' ? openAsof(null) : openExport(null); }, 60); }); });
    return true;
  }
  function init() {
    var hk = hook(); banner();
    var mb = mountMobile();
    if (!hk || !mb) {
      var mo = new MutationObserver(function () {
        if (!hk) hk = hook();
        if (!mb) mb = mountMobile();
        if (hk && mb) mo.disconnect();
      });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 20000);
    }
  }
  window.Ethos = window.Ethos || {}; window.Ethos.tools = { asof: ASOF, openAsof: openAsof, openExport: openExport, viewLink: viewLink, loadExport: loadExport };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
