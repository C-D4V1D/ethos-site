// Ethos site shell: register-driven country data + the country switcher (header button, Target countries panel, mobile bottom sheet).
(function () {
  var PAGES = { ES: '/overview.html' };             // countries that have a country page
  var LABEL = { GB: 'UK' };
  var ORDER = { Focus: 0, Watch: 1, Later: 2 };
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtDate(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; }
  function normCode(c) { c = String(c || '').trim().toUpperCase(); return c === 'UK' ? 'GB' : c; }
  function normStatus(s) { s = String(s || '').trim(); if (/^depri/i.test(s)) return 'Later'; return ORDER.hasOwnProperty(s) ? s : 'Later'; }
  function flag(code, cls) { code = normCode(code); return '<img class="eh-flag' + (cls ? ' ' + cls : '') + '" src="/assets/flags/' + code.toLowerCase() + '.svg" alt="" width="24" height="18" loading="lazy">'; }
  function pill(st) { return '<span class="eh-pill ' + st.toLowerCase() + '">' + st + '</span>'; }

  var _p = null;
  function load() {
    if (_p) return _p;
    _p = fetch('/register.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
      var c = d.chunks || {}, rows = c['rec-countries-1'] || [], scores = c['rec-scores-1'] || [];
      var dated = [].concat(c['rec-projects-1'] || [], c['rec-figures-1'] || [], c['rec-investments-1'] || []);
      var list = rows.map(function (r, i) {
        var code = normCode(r.Code), name = r.Country;
        var ov = scores.filter(function (s) { return s.Country === name && s.Part === 'Overall' && s.Score; })
          .sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); }).pop();
        var last = dated.filter(function (x) { return x.Country === name && x['Last checked']; })
          .map(function (x) { return String(x['Last checked']).slice(0, 10); }).sort().pop();
        var researched = !!ov;
        return { code: code, label: LABEL[code] || code, name: name, status: normStatus(r.Status), i: i,
          score: researched ? (+ov.Score).toFixed(1) : null, scoreDate: ov ? ov.Date : null,
          updated: researched ? fmtDate(last || ov.Date) : null, researched: researched, href: researched ? (PAGES[code] || null) : null };
      });
      list.sort(function (a, b) { return (ORDER[a.status] - ORDER[b.status]) || ((b.researched ? 1 : 0) - (a.researched ? 1 : 0)) || (a.i - b.i); });
      return { asof: (d.meta || {}).asof, countries: list };
    });
    return _p;
  }
  var _map = null;
  function mapSvg() { if (!_map) _map = fetch('/assets/europe-map.svg').then(function (r) { return r.text(); }); return _map; }
  function colourMap(root, data, cur) {
    var by = {}; data.countries.forEach(function (c) { by[c.code] = c; });
    [].forEach.call(root.querySelectorAll('[data-c]'), function (e) {
      var c = by[e.getAttribute('data-c')]; if (!c) return;
      e.classList.remove('focus', 'watch', 'later'); e.classList.add(c.status.toLowerCase());
      if (cur && c.code === cur && e.tagName.toLowerCase() === 'path') e.classList.add('cur');
    });
    return by;
  }
  
  function fillAsof(asof) {
    var el = document.querySelector('[data-eh-asof]');
    if (!el) return;
    el.textContent = fmtDate(String(asof || '').slice(0, 10)) || String(asof || '');
  }
  function intelStyle(cert) {
    var m = {
      'Confirmed':    { cls: 'c-conf', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid',  dot: '#12B76A' },
      'Reported':     { cls: 'c-rep',  bg: '#EFF8FF', fg: '#175CD3', bd: '#B2DDFF', bs: 'solid',  dot: '#1863DC' },
      'Early signal': { cls: 'c-sig',  bg: '#FFFAEB', fg: '#B54708', bd: '#FEDF89', bs: 'solid',  dot: '#F79009' },
      'Estimate':     { cls: 'c-est',  bg: '#F4F3FF', fg: '#5925DC', bd: '#BDB4FE', bs: 'dashed', dot: '#7A5AF8' },
      'Illustrative': { cls: 'c-ill',  bg: '#F4F4F5', fg: '#52525B', bd: '#D4D4D8', bs: 'dashed', dot: '#8A8A90' }
    };
    return m[cert] || { cls: 'c-rep', bg: '#F4F4F5', fg: '#3A3A3F', bd: '#D0D0D4', bs: 'solid', dot: '#8A8A90' };
  }
  function intelBadgeHtml(cert, orig) {
    if (!cert && !orig) return '';
    var st = intelStyle(cert);
    var h = '<span class="ib-wrap">';
    if (cert) h += '<span class="ib-cert ' + st.cls + '"><i></i>' + esc(cert) + '</span>';
    if (orig) {
      var oc = orig === 'Social / Exec' ? ' o-soc' : (orig === 'Derived' ? ' o-der' : '');
      h += '<span class="ib-orig' + oc + '">' + esc(orig) + '</span>';
    }
    return h + '</span>';
  }
  window.Ethos = { load: load, flag: flag, pill: pill, fmtDate: fmtDate, mapSvg: mapSvg, colourMap: colourMap, esc: esc, PAGES: PAGES, fillAsof: fillAsof, intelStyle: intelStyle, intelBadgeHtml: intelBadgeHtml };

  // ---------- country switcher ----------
  var cur = normCode(document.body && document.body.getAttribute('data-country'));
  if (!cur) return;
  var panel, scrim, lastBtn = null, data = null;
  function isSheet() { return window.matchMedia('(max-width:1099px)').matches; }

  function rowHtml(c) {
    var nm = '<div class="nm">' + flag(c.code) + '<div>' + esc(c.name) + '<small>' + pill(c.status) + '</small></div></div>';
    var sc = '<div class="scr">' + (c.researched ? c.score + '<small> /5</small>' : '&mdash;') + '</div>';
    var dt = '<div class="dt">' + (c.researched ? esc(c.updated) : 'not yet researched') + '</div>';
    if (c.href) return '<a class="cr' + (c.code === cur ? ' sel' : '') + '" role="option" aria-selected="' + (c.code === cur) + '" href="' + c.href + '">' + nm + sc + dt + '</a>';
    return '<div class="cr na' + (c.code === cur ? ' sel' : '') + '" role="option" aria-disabled="true" title="Not yet researched">' + nm + sc + dt + '</div>';
  }
  function build() {
    scrim = document.createElement('div'); scrim.id = 'eh-scrim'; scrim.addEventListener('click', close);
    panel = document.createElement('div'); panel.className = 'eh-p'; panel.id = 'eh-panel';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Target countries'); panel.tabIndex = -1;
    var groups = '', g = null;
    data.countries.forEach(function (c) {
      if (c.status !== g) { g = c.status; groups += '<div class="grp">' + g + '<i>' + data.countries.filter(function (x) { return x.status === g; }).length + '</i></div>'; }
      groups += rowHtml(c);
    });
    panel.innerHTML =
      '<div class="mh"><b>Target countries</b><div class="seg" role="tablist" aria-label="View">' +
      '<button type="button" role="tab" aria-selected="true" data-v="list">List</button><button type="button" role="tab" aria-selected="false" data-v="map">Map</button></div></div>' +
      '<div class="hint">Each country shows its priority score and when it was last updated.</div>' +
      '<div class="listv" role="listbox" aria-label="Target countries"><div class="rh"><span>Country</span><span>Score</span><span>Last updated</span></div>' + groups + '</div>' +
      '<div class="mapv"><div class="eh-map"></div><div class="ro" aria-live="polite"><span style="color:#626266">Tap a country to see its score and last update.</span></div>' +
      '<div class="leg"><span><i style="background:#9244E6"></i>Focus</span><span><i style="background:#C9A7F5"></i>Watch</span><span><i style="background:#B7B7BF"></i>Later</span><span><i style="background:#E4E3EA"></i>Not a target country</span></div></div>' +
      '<div class="mf"><a href="/countries/#compare">Compare two countries &rarr;</a><a href="/countries/">All countries &rarr;</a></div>';
    document.body.appendChild(scrim); document.body.appendChild(panel);
    [].forEach.call(panel.querySelectorAll('.seg button'), function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-v')); }); });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  }
  function setView(v) {
    panel.classList.toggle('map', v === 'map');
    [].forEach.call(panel.querySelectorAll('.seg button'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-v') === v)); });
    if (v === 'map') {
      var host = panel.querySelector('.eh-map');
      if (!host.firstChild) mapSvg().then(function (svg) {
        host.innerHTML = svg; var by = colourMap(host, data, cur), ro = panel.querySelector('.ro');
        [].forEach.call(host.querySelectorAll('path.tc'), function (p) {
          var c = by[p.getAttribute('data-c')]; if (!c) return;
          function show() { ro.innerHTML = '<span style="display:flex;align-items:center;gap:8px">' + flag(c.code) + '<b>' + esc(c.name) + '</b> ' + pill(c.status) + '</span><span class="mono">' + (c.researched ? 'Score ' + c.score + ' / 5 · ' + esc(c.updated) : 'Not yet researched') + '</span>'; }
          p.addEventListener('mouseenter', show);
          p.addEventListener('click', function () { if (c.href && c.code !== cur) location.href = c.href; else show(); });
        });
      });
    }
  }
  function place(btn) {
    if (isSheet()) { panel.style.left = panel.style.top = panel.style.right = ''; return; }
    var r = btn.getBoundingClientRect(), w = Math.min(480, window.innerWidth - 24);
    panel.style.top = (r.bottom + 8) + 'px'; panel.style.left = Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12)) + 'px';
  }
  function open(btn) {
    if (!data) return;
    if (!panel) build();
    lastBtn = btn; place(btn);
    panel.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    if (isSheet()) document.documentElement.classList.add('eh-sheet-open');
    var first = panel.querySelector('.seg button[aria-selected="true"]'); (first || panel).focus();
  }
  function close() {
    if (!panel || !panel.classList.contains('open')) return;
    panel.classList.remove('open'); document.documentElement.classList.remove('eh-sheet-open');
    [].forEach.call(document.querySelectorAll('[aria-controls="eh-panel"]'), function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (lastBtn) lastBtn.focus();
  }
  function toggle(btn) { if (panel && panel.classList.contains('open')) close(); else open(btn); }
  document.addEventListener('mousedown', function (e) {
    if (!panel || !panel.classList.contains('open')) return;
    if (panel.contains(e.target) || e.target.closest('[aria-controls="eh-panel"]')) return;
    close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', function () { if (panel && panel.classList.contains('open') && lastBtn) place(lastBtn); });

  function btnInner(c) { return flag(c.code) + '<span>' + esc(c.name) + '</span>' + (c.researched ? '<span class="sc">' + c.score + '</span>' : '') + '<span class="car" aria-hidden="true">&#9662;</span>'; }
  function wire(btn, c) {
    btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'eh-panel');
    btn.setAttribute('aria-label', 'Country: ' + c.name + (c.researched ? ', score ' + c.score + ' out of 5' : '') + '. Choose a country');
    btn.addEventListener('click', function (e) { e.preventDefault(); toggle(btn); });
  }
  function mountMobile(c) {
    var bar = document.getElementById('m-bar'); if (!bar || bar.querySelector('.mb-ctry')) return !!bar;
    var b = document.createElement('button'); b.className = 'mb-ctry'; b.innerHTML = btnInner(c); wire(b, c);
    var menu = document.getElementById('m-menu'); bar.insertBefore(b, menu || null);
    return true;
  }
  load().then(function (d) {
    data = d;
    fillAsof(d.asof);
    var c = d.countries.filter(function (x) { return x.code === cur; })[0]; if (!c) return;
    var host = document.getElementById('eh-ctry');
    if (host) { var b = document.createElement('button'); b.className = 'eh-csb'; b.innerHTML = btnInner(c); wire(b, c); host.appendChild(b); }
    if (!mountMobile(c)) {
      var mo = new MutationObserver(function () { if (mountMobile(c)) mo.disconnect(); });
      mo.observe(document.body, { childList: true });
    }
  }).catch(function (e) { console.warn('Ethos: country data unavailable', e); });
})();
