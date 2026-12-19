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
    _p = (window.EthosReg ? window.EthosReg.shell() : fetch('/data/shell.json', { cache: 'no-cache' }).then(function (r) { return r.json(); })).then(function (d) {
      var c = d.chunks || {}, rows = c['rec-countries-1'] || [], scores = c['rec-scores-1'] || [], cu = d.countryUpdated || null;
      var dated = cu ? null : Object.keys(c).filter(function (k) { return /^(rec-projects|rec-figures|rec-investments)-/.test(k); }).reduce(function (a, k) { return a.concat(c[k] || []); }, []);
      var list = rows.map(function (r, i) {
        var code = normCode(r.Code), name = r.Country;
        var ov = scores.filter(function (s) { return s.Country === name && s.Part === 'Overall' && s.Score; })
          .sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); }).pop();
        var last = cu ? cu[name] : dated.filter(function (x) { return x.Country === name && x['Last checked']; })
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
  function mountDesktop(d, c) {
    var host = document.getElementById('eh-ctry');
    if (!host || host.querySelector('.eh-csb')) return !!host;
    var b = document.createElement('button'); b.className = 'eh-csb'; b.innerHTML = btnInner(c); wire(b, c); host.appendChild(b);
    fillAsof(d.asof);
    return true;
  }
  load().then(function (d) {
    data = d;
    fillAsof(d.asof);
    var c = d.countries.filter(function (x) { return x.code === cur; })[0]; if (!c) return;
    var deskOk = mountDesktop(d, c);
    var mobOk = mountMobile(c);
    if (!deskOk || !mobOk) {
      var mo = new MutationObserver(function () {
        if (!deskOk) deskOk = mountDesktop(d, c);
        if (!mobOk) mobOk = mountMobile(c);
        if (deskOk && mobOk) mo.disconnect();
      });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 20000);
    }
  }).catch(function (e) { console.warn('Ethos: country data unavailable', e); });
})();
/* === UX/UI Upgrade: Modal safety guard, Escape/outside-close, cursor layman tooltip, Glossary & sidebar polish === */
(function () {
  var TOP_MIN = 76;
  var MODAL_SEL = 'aside[aria-label="Evidence"],aside[aria-label="Project card"],.scard,.ncard,.icard';

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 1. Modal viewport & header-clearance guard */
  function clampOne(el) {
    if (!el || window.innerWidth < 1100) return;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var top = r.top, left = r.left, changed = false;
    if (top < TOP_MIN) { top = TOP_MIN; changed = true; }
    if (top + r.height > vh - 12) {
      top = Math.max(TOP_MIN, vh - 12 - r.height);
      changed = true;
    }
    if (left < 12) { left = 12; changed = true; }
    if (left + r.width > vw - 12) {
      left = Math.max(12, vw - 12 - r.width);
      changed = true;
    }
    if (changed) {
      el.style.top = Math.round(top) + 'px';
      el.style.left = Math.round(left) + 'px';
      el.style.right = 'auto';
    }
  }
  function clampAll() {
    var list = document.querySelectorAll(MODAL_SEL);
    for (var i = 0; i < list.length; i++) clampOne(list[i]);
  }
  window.ethosClampModals = clampAll;

  var clampRaf = 0;
  function scheduleClamp() {
    if (clampRaf) return;
    clampRaf = requestAnimationFrame(function () {
      clampRaf = 0;
      clampAll();
      setTimeout(clampAll, 50);
    });
  }

  /* 2. Global Escape & outside-click close for floating modals */
  function closeTopModal() {
    var gl = document.getElementById('eh-gloss');
    if (gl && gl.classList.contains('open')) { closeGlossary(); return true; }
    var order = ['.scard', 'aside[aria-label="Evidence"]', 'aside[aria-label="Project card"]', '.ncard', '.icard', '.ip'];
    for (var i = 0; i < order.length; i++) {
      var el = document.querySelector(order[i]);
      if (!el) continue;
      var btn = el.querySelector('button[aria-label^="Close"]');
      if (btn) { btn.click(); return true; }
    }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeTopModal();
  });

  document.addEventListener('mousedown', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest(MODAL_SEL) || t.closest('.ip') || t.closest('#eh-gloss') || t.closest('#eh-panel') || t.closest('.et-pop') || t.closest('#sx-root')) return;
    /* Ignore clicks on triggers that are about to open a modal */
    if (t.closest('button, a, .clk, .srcl, .rowb, .ov-reg-row, .ov-reg-b, circle, rect, summary')) return;
    var list = document.querySelectorAll(MODAL_SEL);
    for (var i = 0; i < list.length; i++) {
      var btn = list[i].querySelector('button[aria-label^="Close"]');
      if (btn) btn.click();
    }
  });

  window.addEventListener('resize', scheduleClamp);

  /* 3. Cursor-following layman tooltip engine (#eh-htip) */
  var tipEl = null, activeTarget = null, lastX = 0, lastY = 0;
  function ensureTip() {
    if (tipEl) return tipEl;
    tipEl = document.createElement('div');
    tipEl.id = 'eh-htip';
    tipEl.setAttribute('role', 'tooltip');
    tipEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tipEl);
    return tipEl;
  }
  function positionTip(x, y) {
    if (!tipEl || !tipEl.classList.contains('on')) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var r = tipEl.getBoundingClientRect();
    var w = r.width || 260, h = r.height || 64;
    var px = x + 16, py = y + 16;
    if (px + w > vw - 12) px = Math.max(12, x - w - 14);
    if (py + h > vh - 12) py = Math.max(TOP_MIN, y - h - 14);
    if (py < TOP_MIN) py = TOP_MIN;
    tipEl.style.left = Math.round(px) + 'px';
    tipEl.style.top = Math.round(py) + 'px';
  }
  function showTip(el, x, y) {
    var text = el.getAttribute('data-tip');
    if (!text) return hideTip();
    var title = el.getAttribute('data-tip-title') || '';
    var meta = el.getAttribute('data-tip-meta') || '';
    var act = el.getAttribute('data-tip-action') || '';
    var t = ensureTip();
    var html = '';
    if (title || meta) {
      html += '<div class="ht-h">' +
        (title ? '<span class="ht-t">' + escHtml(title) + '</span>' : '<span></span>') +
        (meta ? '<span class="ht-m">' + escHtml(meta) + '</span>' : '') +
        '</div>';
    }
    html += '<div class="ht-b">' + escHtml(text) + '</div>';
    if (act) html += '<div class="ht-a">' + escHtml(act) + '</div>';
    t.innerHTML = html;
    t.classList.add('on');
    t.setAttribute('aria-hidden', 'false');
    activeTarget = el;
    positionTip(x, y);
  }
  function hideTip() {
    activeTarget = null;
    if (tipEl) {
      tipEl.classList.remove('on');
      tipEl.setAttribute('aria-hidden', 'true');
    }
  }

  document.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    var el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!el) return;
    lastX = e.clientX; lastY = e.clientY;
    showTip(el, lastX, lastY);
  });
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    lastX = e.clientX; lastY = e.clientY;
    var el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (el) {
      if (el !== activeTarget) showTip(el, lastX, lastY);
      else positionTip(lastX, lastY);
    } else if (activeTarget) {
      hideTip();
    }
  });
  document.addEventListener('pointerout', function (e) {
    if (!activeTarget) return;
    var rel = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tip]') : null;
    if (rel !== activeTarget) hideTip();
  });
  document.addEventListener('focusin', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!el) return;
    var r = el.getBoundingClientRect();
    showTip(el, r.left + r.width / 2, r.bottom);
  });
  document.addEventListener('focusout', function () { hideTip(); });
  window.addEventListener('scroll', hideTip, true);

  /* 4. Plain-English Glossary Modal + Sidebar unbuilt-link polish */
  var GLOSSARY = [
    { t: 'IT load (MW IT)', d: 'The electricity that actually powers the servers and racks inside the data centre. This is the cleanest like-for-like way to compare project sizes.' },
    { t: 'Grid connection (MW grid)', d: 'The total power reserved from the electricity grid for the whole site — servers plus cooling, lighting and power losses. Usually ~30% larger than IT load.' },
    { t: 'Facility power (MW fac)', d: 'Total electrical capacity of the building including cooling and backup overheads, before dividing by PUE to get server power.' },
    { t: 'Headline MW', d: 'The main power figure we display for a project: IT load when published, otherwise grid connection or total facility power (always tagged so you can tell which).' },
    { t: 'PUE (Power Usage Effectiveness)', d: 'Total site electricity divided by server electricity. A PUE of 1.3 means 30% extra power goes to cooling and building systems. Lower is more efficient.' },
    { t: 'Stage: Under construction', d: 'Groundworks or building work have started on site. Design teams are usually already appointed.' },
    { t: 'Stage: Committed', d: 'Firm land, permit or major government approval is in place, or a firm developer commitment has been announced — often the prime window for M&E design bids.' },
    { t: 'Stage: Early stage (In planning / Announced)', d: 'Early permit filings or public announcements without full approval yet. Good for early relationship building, but higher drop-out risk.' },
    { t: 'Stage: Stalled', d: 'Projects paused, abandoned or facing funding/permit roadblocks. Kept separate from active pipeline totals so numbers are not inflated.' },
    { t: 'Hyperscale vs Wholesale vs Retail colocation', d: 'Hyperscale = huge campuses built for one cloud/AI giant (AWS, Microsoft, Meta). Wholesale = multi-MW halls leased to big tenants. Retail = smaller racks/cages for many companies.' },
    { t: 'M&E design (Mechanical & Electrical)', d: 'The specialist engineering design for cooling, power distribution, generators, switchgear and efficiency — Ethos Engineering’s core service.' },
    { t: 'Grid access granted vs In service', d: 'Permission from the grid operator to connect future power is not the same as live electricity on site. Substations and cables often take years to build.' },
    { t: 'Transmission vs Distribution grid', d: 'Transmission is the high-voltage national backbone (220–400 kV, run by REE in Spain) needed for large campuses; distribution is lower-voltage local lines.' },
    { t: 'Source tiers (T1 / T2 / T3)', d: 'T1 = official government, grid operator or company announcement. T2 = market reports and reputable trade press. T3 = third-party trackers and directories.' },
    { t: 'Certainty badges', d: 'Confirmed = official or company document verified. Reported = credible single report or press. Early signal = rumour, listing or early filing. Estimate = derived by model.' },
    { t: 'Capex per MW', d: 'Estimated construction cost for each megawatt of server capacity (typically €6.7m–€12.2m per MW IT across EMEA, depending on cooling and AI density).' },
    { t: 'PPA (Power Purchase Agreement)', d: 'A long-term contract (often 10–15 years) where a data centre buys clean solar or wind power directly from a generator at an agreed price.' },
    { t: 'Addressable fee pool', d: 'Estimated total M&E engineering fees available on projects not yet designed — a planning model controlled by the sliders on Tab 2.9, not a hard market fact.' }
  ];

  var glScrim = null, glBox = null;
  function buildGlossary() {
    if (glBox) return;
    glScrim = document.createElement('div');
    glScrim.id = 'eh-gloss-scrim';
    glScrim.addEventListener('click', closeGlossary);
    glBox = document.createElement('div');
    glBox.id = 'eh-gloss';
    glBox.setAttribute('role', 'dialog');
    glBox.setAttribute('aria-modal', 'true');
    glBox.setAttribute('aria-label', 'Plain-English glossary');
    glBox.innerHTML =
      '<div class="gl-hd"><div><div style="font:11px \'Space Mono\',monospace;text-transform:uppercase;letter-spacing:.06em;color:#626266">Reference · Plain English</div><h2 style="margin:2px 0 0;font-size:20px;font-weight:700">Data centre &amp; market glossary</h2></div>' +
      '<button type="button" aria-label="Close glossary" style="border:1px solid #D0D0D4;background:#FFFFFF;border-radius:4px;width:32px;height:32px;font-size:15px;cursor:pointer">✕</button></div>' +
      '<input type="search" class="gl-q" placeholder="Filter terms (e.g. PUE, MW, grid, T1, hyperscale)..." aria-label="Filter glossary terms">' +
      '<div class="gl-bd"></div>';
    glBox.querySelector('button[aria-label="Close glossary"]').addEventListener('click', closeGlossary);
    var inp = glBox.querySelector('.gl-q');
    var bd = glBox.querySelector('.gl-bd');
    function render(q) {
      q = String(q || '').trim().toLowerCase();
      var items = GLOSSARY.filter(function (g) {
        return !q || g.t.toLowerCase().indexOf(q) >= 0 || g.d.toLowerCase().indexOf(q) >= 0;
      });
      bd.innerHTML = items.length ? items.map(function (g) {
        return '<div class="gl-it"><b>' + escHtml(g.t) + '</b><p>' + escHtml(g.d) + '</p></div>';
      }).join('') : '<div style="grid-column:1/-1;color:#626266;font-size:13px;padding:12px 0">No matching terms found.</div>';
    }
    inp.addEventListener('input', function () { render(inp.value); });
    render('');
    document.body.appendChild(glScrim);
    document.body.appendChild(glBox);
  }
  window.ETHOS_GLOSSARY = GLOSSARY;
  function openGlossary(e) {
    var initQ = '';
    if (typeof e === 'string') initQ = e;
    else if (e && e.preventDefault) e.preventDefault();
    buildGlossary();
    glScrim.classList.add('open');
    glBox.classList.add('open');
    var inp = glBox.querySelector('.gl-q');
    if (inp) { inp.value = initQ; inp.dispatchEvent(new Event('input')); setTimeout(function () { inp.focus(); }, 30); }
  }
  function closeGlossary() {
    if (glScrim) glScrim.classList.remove('open');
    if (glBox) glBox.classList.remove('open');
  }
  window.ethosOpenGlossary = openGlossary;

  /* 7. Top-bar global search shortcut hint + URL sync + Copy View Link helpers */
  function polishSearchHint() {
    var isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
    var hint = isMac ? '⌘ K' : 'Ctrl K';
    var inps = document.querySelectorAll('.eh-tools input[aria-label^="Search projects"]');
    for (var i = 0; i < inps.length; i++) {
      var lbl = inps[i].parentElement;
      if (!lbl || lbl.querySelector('.eh-kbd')) continue;
      var existing = Array.from(lbl.querySelectorAll('span')).find(function (s) {
        return /^(Ctrl|⌘)\s*K$/i.test((s.textContent || '').trim());
      });
      if (existing) {
        existing.classList.add('eh-kbd');
        existing.setAttribute('aria-hidden', 'true');
        existing.textContent = hint;
        continue;
      }
      var kbd = document.createElement('span');
      kbd.className = 'eh-kbd mono';
      kbd.setAttribute('aria-hidden', 'true');
      kbd.textContent = hint;
      lbl.appendChild(kbd);
    }
  }
  window.ethosSyncUrl = function (params) {
    try {
      var sp = new URLSearchParams(window.location.search || '');
      var asof = sp.get('asof');
      var next = new URLSearchParams();
      if (asof) next.set('asof', asof);
      Object.keys(params || {}).forEach(function (k) {
        var v = params[k];
        if (v !== null && v !== undefined && String(v).trim() !== '') next.set(k, String(v));
      });
      var qs = next.toString();
      var target = window.location.pathname + (qs ? '?' + qs : '') + (window.location.hash || '');
      var cur = window.location.pathname + (window.location.search || '') + (window.location.hash || '');
      if (target !== cur) window.history.replaceState(null, '', target);
    } catch (err) {}
  };
  window.ethosCopyViewLink = function (e) {
    var btn = e && e.currentTarget ? e.currentTarget : (e && e.target ? e.target.closest('button') : null);
    var url = window.location.href;
    function flashOk() {
      if (!btn) return;
      var orig = btn.getAttribute('data-orig-label') || btn.textContent;
      btn.setAttribute('data-orig-label', orig);
      btn.classList.add('ok');
      btn.textContent = '✓ Link copied';
      clearTimeout(btn.__cpT);
      btn.__cpT = setTimeout(function () {
        btn.classList.remove('ok');
        btn.textContent = orig;
      }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(flashOk).catch(function () {
        var ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} document.body.removeChild(ta);
        flashOk();
      });
    } else {
      var ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} document.body.removeChild(ta);
      flashOk();
    }
  };

  /* 5. Polish unbuilt sidebar links & wire Glossary everywhere */
  function polishSidebar() {
    var navs = document.querySelectorAll('#dc-root aside a.nav[href="#"]');
    for (var i = 0; i < navs.length; i++) {
      var a = navs[i];
      if (a.getAttribute('data-eh-wired')) continue;
      var txt = (a.textContent || '').trim();
      a.setAttribute('data-eh-wired', '1');
      if (/^glossary$/i.test(txt)) {
        a.setAttribute('data-tip-title', 'Plain-English Glossary');
        a.setAttribute('data-tip', 'Quick guide to every data-centre, power, and confidence term used across Ethos.');
        a.addEventListener('click', openGlossary);
      } else if (a.classList.contains('on')) {
        a.addEventListener('click', function (e) { e.preventDefault(); });
      } else {
        a.classList.add('nav-soon');
        a.setAttribute('aria-disabled', 'true');
        a.setAttribute('data-tip-title', txt);
        a.setAttribute('data-tip', 'Planned intelligence module — not published yet. Currently live: Tabs 1–7, 12–13, 15 and Tab 16 (Sources).');
        if (!a.querySelector('.nav-tag')) {
          var sp = document.createElement('span');
          sp.className = 'nav-tag';
          sp.textContent = 'later';
          a.appendChild(sp);
        }
        a.addEventListener('click', function (e) { e.preventDefault(); });
      }
    }
  }

  /* 6. Helper for instant CSV export from any page button */
  window.ethosDownloadCsv = function () {
    if (window.EthosExport && typeof window.EthosExport.csv === 'function') {
      return window.EthosExport.csv();
    }
    var s = document.createElement('script');
    s.src = '/assets/export.js?v=20261218x';
    s.onload = function () { if (window.EthosExport) window.EthosExport.csv(); };
    document.head.appendChild(s);
  };


  /* 7. Universal sticky sub-section scroll-spy & smooth-scroll engine across all country tabs */
  var _spyNavs = [];
  var _spyRaf = 0;
  var _spyLockUntil = 0;

  function _navHeaderHeight() {
    var eh = document.getElementById('eh') || document.querySelector('header.eh');
    if (!eh) return 64;
    var r = eh.getBoundingClientRect();
    return (r.height > 0 && r.bottom > 0) ? Math.round(r.height) : 64;
  }

  function _updateSpy() {
    _spyRaf = 0;
    if (Date.now() < _spyLockUntil) return;
    var hh = _navHeaderHeight();
    var atBottom = (window.scrollY + window.innerHeight) >= (document.documentElement.scrollHeight - 28);
    for (var i = 0; i < _spyNavs.length; i++) {
      var nav = _spyNavs[i];
      if (!nav || !nav.isConnected) continue;
      var links = nav.querySelectorAll('a[href^="#"]');
      if (!links.length) continue;
      var nr = nav.getBoundingClientRect();
      var navH = (nr.height > 0 && nr.height < 140) ? nr.height : 50;
      var triggerY = hh + navH + 34;

      var pairs = [];
      for (var j = 0; j < links.length; j++) {
        var href = links[j].getAttribute('href') || '';
        if (href.length < 2) continue;
        var el = document.getElementById(href.slice(1));
        if (!el) continue;
        var er = el.getBoundingClientRect();
        if (er.height <= 0 && er.width <= 0) continue;
        pairs.push({ a: links[j], top: er.top });
      }
      if (!pairs.length) continue;

      var active = pairs[0].a;
      if (atBottom && window.scrollY > 40) {
        active = pairs[pairs.length - 1].a;
      } else {
        for (var k = 0; k < pairs.length; k++) {
          if (pairs[k].top <= triggerY) active = pairs[k].a;
        }
      }

      for (var m = 0; m < links.length; m++) {
        var isOn = (links[m] === active);
        if (links[m].classList.contains('on') !== isOn) {
          links[m].classList.toggle('on', isOn);
          if (isOn) links[m].setAttribute('aria-current', 'location');
          else links[m].removeAttribute('aria-current');
        }
      }
      // Keep active chip visible inside horizontally scrollable mobile nav without moving page scroll
      if (active && nav.scrollWidth > nav.clientWidth + 4) {
        var targetLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
        if (Math.abs(nav.scrollLeft - targetLeft) > 8) {
          nav.scrollLeft = Math.max(0, targetLeft);
        }
      }
    }
  }

  function _schedSpy() {
    if (!_spyRaf) _spyRaf = requestAnimationFrame(_updateSpy);
  }

  function initSectionNavs() {
    var nodes = document.querySelectorAll('main nav.sec-nav, main nav.t7-nav, main nav.t8-nav, main nav.i5-nav, main nav[aria-label="Sections"]');
    var fresh = [];
    for (var i = 0; i < nodes.length; i++) {
      var nav = nodes[i];
      fresh.push(nav);
      if (nav.getAttribute('data-eh-spy') === '1') continue;
      nav.setAttribute('data-eh-spy', '1');
      var links = nav.querySelectorAll('a[href^="#"]');
      for (var j = 0; j < links.length; j++) {
        (function (a, navEl) {
          var id = (a.getAttribute('href') || '').slice(1);
          var tgt = id ? document.getElementById(id) : null;
          if (tgt && !tgt.style.scrollMarginTop) tgt.style.scrollMarginTop = '136px';
          a.addEventListener('click', function (e) {
            var curId = (a.getAttribute('href') || '').slice(1);
            var el = curId ? document.getElementById(curId) : null;
            if (!el) return;
            e.preventDefault();
            var hh = _navHeaderHeight();
            var nr = navEl.getBoundingClientRect();
            var navH = (nr.height > 0 && nr.height < 140) ? nr.height : 50;
            var y = window.scrollY + el.getBoundingClientRect().top - hh - navH - 14;
            var all = navEl.querySelectorAll('a[href^="#"]');
            for (var q = 0; q < all.length; q++) {
              var on = (all[q] === a);
              all[q].classList.toggle('on', on);
              if (on) all[q].setAttribute('aria-current', 'location');
              else all[q].removeAttribute('aria-current');
            }
            var dist = Math.abs(Math.max(0, y) - window.scrollY);
            var lockMs = Math.min(1100, Math.max(450, Math.round(dist * 0.38)));
            _spyLockUntil = Date.now() + lockMs;
            window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
            setTimeout(function () { _spyLockUntil = 0; _schedSpy(); }, lockMs + 60);
          });
        })(links[j], nav);
      }
    }
    _spyNavs = fresh;
    if (fresh.length) _schedSpy();
  }

  window.addEventListener('scroll', _schedSpy, { passive: true });
  window.addEventListener('resize', _schedSpy, { passive: true });

  function boot() {
    polishSidebar();
    polishSearchHint();
    clampAll();
    initSectionNavs();
    var root = document.getElementById('dc-root') || document.body;
    var mo = new MutationObserver(function () {
      polishSidebar();
      polishSearchHint();
      scheduleClamp();
      initSectionNavs();
    });
    mo.observe(root, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
