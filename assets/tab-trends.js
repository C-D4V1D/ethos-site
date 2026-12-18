/* Tab 7 · Trends. Judgement rows from Trends, factual rows from TrendItems, figures calculated from Projects. Design v3 (18 Dec 2026). */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var CODES = { ES: 'Spain' };
  var CODE = String((document.body && document.body.getAttribute('data-country')) || 'ES').toUpperCase();
  var COUNTRY = CODES[CODE] || 'Spain';
  var AREAS = ['Cloud demand', 'AI and high density', 'Data sovereignty', 'Cooling shift', 'Sustainability', 'Connectivity', 'Location shift'];
  var DESC = {
    'Cloud demand': 'Cloud regions and hyperscale capacity: where the large providers are building.',
    'AI and high density': 'AI and high-performance computing facilities, and how much power per rack they plan for.',
    'Data sovereignty': 'Sovereign cloud programmes that keep data and operations under local control.',
    'Cooling shift': 'How projects say they will cool their halls, from air to liquid.',
    'Sustainability': 'Heat reuse, renewable supply and efficiency targets that projects disclose.',
    'Connectivity': 'Subsea cables and internet exchanges that link the market to the rest of the world.',
    'Location shift': 'Where capacity is, and where the pipeline is moving away from the main hub.'
  };
  var KIND_AREA = { 'cloud region': 'Cloud demand', 'sovereign cloud': 'Data sovereignty', 'ai programme': 'AI and high density', 'ai cluster': 'AI and high density', 'subsea cable': 'Connectivity', 'internet exchange': 'Connectivity' };
  var COOL = ['Liquid', 'Hybrid', 'Air', 'Stated, method unclear', 'Not stated'];
  var HIGH_KW = 30;
  var state = { area: 'all', newsArea: 'all', scope: 'country', newsN: 6 };
  var CTX = null, M = null, TR = [], TI = [];

  /* ---------- small helpers ---------- */
  var MISSING = /^(not (stated|published|disclosed|available|specified|confirmed|known)\b.*|unknown|tbd|tbc|to be confirmed|n\/a|na|none|[—–-])$/i;
  function has(v) { var s = String(v == null ? '' : v).trim(); return s !== '' && !MISSING.test(s); }
  function numIn(v) {
    if (!has(v)) return null;
    var m = /\d+(?:[.,]\d+)?/.exec(String(v).replace(/(\d),(\d{3})\b/g, '$1$2'));
    var x = m ? parseFloat(m[0].replace(',', '.')) : NaN;
    return isFinite(x) ? x : null;
  }
  function mwRaw(p) { return T.num(p['Headline MW']); }
  /* Early-signal and estimated MW are shown but not added to totals, as in Tab 3 */
  function isEarly(p) { return /early signal|estimate/i.test(String(p._mw_cert || '')); }
  function mwOf(p) { return isEarly(p) ? null : mwRaw(p); }
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
  function median(a) {
    if (!a.length) return null;
    var b = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(b.length / 2);
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }
  function fnum(x, d) { return x == null ? '—' : Number(x).toLocaleString('en-GB', { maximumFractionDigits: d == null ? 1 : d }); }
  function fpue(x) { return x == null ? '—' : x.toFixed(2); }
  function pct(x) { return x == null || !isFinite(x) ? '—' : Math.round(x) + '%'; }
  function slug(a) { return String(a).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function fold(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function inC(r) { return !r.Country || r.Country === COUNTRY || r.Country === 'All'; }
  function notIll(r) { return !/illustrat/i.test(r['Data status'] || ''); }
  function isOp(p) { return /^operational/i.test(p.Stage || ''); }
  function isOut(p) { return /rejected|withdrawn|stalled/i.test(p.Stage || ''); }
  function isRetrofit(p) { return /^retrofit$/i.test(String(p['Build type (new build / expansion / retrofit)'] || '').trim()); }
  function isPipe(p) { return !isOp(p) && !isOut(p) && !isRetrofit(p); }
  function dsBucket(ds) {
    var l = String(ds || '').toLowerCase();
    if (l.indexOf('illustrat') >= 0) return 'ill';
    if (l.indexOf('draft') >= 0 || l.indexOf('judgement') >= 0) return 'draft';
    if (l.indexOf('sourced') >= 0) return 'sourced';
    return '';
  }
  function dsBadge(r) {
    var b = dsBucket(r['Data status']);
    if (b === 'ill') return '<span class="chip warn">Pending review</span>';
    if (b === 'draft') return '<span class="chip info">Written judgement</span>';
    if (b === 'sourced') return '<span class="chip srcd">Sourced</span>';
    return '';
  }
  function txt(s) { return T.resolveTokens(String(s == null ? '' : s).replace(/\{calc:[^{}]*\}/g, '—'), CTX).replace(/\*\*/g, '').trim(); }
  function pt(id) {
    var r = CTX.byPageText && CTX.byPageText[id];
    if (!r || !/^(live|published)/i.test(String(r.Status || '').trim())) return '';
    var t = String(r['Current text'] || '').trim();
    return !t || /^Stored in/i.test(t) ? '' : txt(t);
  }
  function fmtDir(v) {
    var s = String(v || '').trim();
    if (!s) return null;
    if (/grow|rising|^↑/i.test(s)) return { t: '↑ growing', c: 'srcd' };
    if (/steady|stable|^→/i.test(s)) return { t: '→ steady', c: 'info' };
    if (/fad|declin|easing|^↓/i.test(s)) return { t: '↓ fading', c: 'warn' };
    return { t: s, c: '' };
  }
  function parseLinked(s) {
    return String(s || '').split(/[,;\s]+/).map(function (x) { return x.trim(); }).filter(function (x) { return /^([A-Z]{2}-\d|R\d|FIG-|S\d|INV-|SER-|TND-|OPP-|ACC-|RSK-|TRD-|TI-|N-[A-Z]{2}-|A\d)/i.test(x); });
  }
  function linkHref(id) {
    var q = '#find=' + encodeURIComponent(id);
    if (/^[A-Z]{2}-\d/i.test(id)) return 'pipeline.html?card=' + encodeURIComponent(id);
    if (/^R\d/i.test(id)) return 'policy.html' + q;
    if (/^FIG-/i.test(id)) {
      var f = CTX && CTX.byFig && CTX.byFig[id];
      var ps = String((f && f['Page section']) || ''), tp = String((f && f.Topic) || '');
      if (/Tab\s*4|^T4/i.test(ps) || /^(Energy|Grid|Water|Power)/i.test(tp)) return 'energy.html';
      if (/Tab\s*5|^T5/i.test(ps) || /^Investment/i.test(tp)) return 'investment.html';
      if (/Tab\s*6|^T6/i.test(ps) || /^Policy/i.test(tp)) return 'policy.html';
      return 'market-size.html';
    }
    if (/^N-/i.test(id)) return 'energy.html';
    if (/^INV-/i.test(id)) return 'investment.html?q=' + encodeURIComponent(id);
    if (/^SER-/i.test(id)) return 'market-size.html';
    if (/^(TND|OPP)-/i.test(id)) return 'opportunities.html' + q;
    if (/^ACC-/i.test(id)) return 'clients.html' + q;
    if (/^RSK-/i.test(id)) return 'risks.html' + q;
    if (/^(TRD|TI)-/i.test(id)) return 'trends.html' + q;
    return 'sources.html#id=' + encodeURIComponent(id);
  }
  function chips(ids) {
    return ids.map(function (id) { return '<a class="chip lnk" href="' + esc(linkHref(id)) + '">' + esc(id) + ' →</a>'; }).join('');
  }
  function projLink(p) {
    return '<a href="pipeline.html?card=' + encodeURIComponent(p.ID) + '"><b>' + esc(p.Project || p.ID) + '</b></a>' +
      '<div class="mono" style="font-size:11px;color:var(--mute)">' + esc(p.ID) + '</div>';
  }
  function stageChip(st) {
    var c = /^operational/i.test(st) ? 'srcd' : /^under construction/i.test(st) ? 'info' : /^committed/i.test(st) ? 'brand' : /rejected|withdrawn|stalled/i.test(st) ? 'err' : '';
    return st ? '<span class="chip ' + c + '">' + esc(st) + '</span>' : '—';
  }
  function mwTxt(p) { var x = mwOf(p); return x == null ? '—' : T.fmtMw(x); }
  function table(head, rows) {
    return '<div class="tbl-wrap"><table class="dt"><thead><tr>' + head.map(function (h) { return '<th style="cursor:default">' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function empty(s) { return '<div class="empty" style="padding:18px 16px;font-size:13.5px">' + esc(s) + '</div>'; }
  function line(s) { return '<p class="tr-line">' + esc(s) + '</p>'; }
  /* (i) infotip, same markup as Tabs 2 and 4 */
  function tip(s) { return '<details class="tw"><summary class="ti" aria-label="What does this mean?">i</summary><span class="tb" role="tooltip">' + esc(s) + '</span></details>'; }
  /* Section card: small label + infotip + Updated chip, then a plain-English title */
  function ccard(o) {
    return '<div class="card tr-card"' + (o.id ? ' id="' + o.id + '"' : '') + '><div class="tr-ch"><div class="lbl">' + esc(o.label) + (o.tip ? tip(o.tip) : '') +
      (o.upd === false ? '' : '<span class="upd"><span class="ud"></span>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span>') + '</div>' + (o.chips ? '<div class="tr-chips">' + o.chips + '</div>' : '') + '</div>' +
      '<h3 class="tr-h">' + esc(o.title) + '</h3><div class="tr-body">' + o.body + '</div>' + (o.foot ? '<div class="tr-foot">' + o.foot + '</div>' : '') + '</div>';
  }
  function jlink(area, label) { return '<button type="button" class="chip lnk" data-jump="' + esc(area) + '">' + esc(label) + '</button>'; }
  function knums(a) {
    return '<div class="tr-kn">' + a.map(function (x) { return '<div><b class="num">' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>';
  }
  function slab(s) { return '<div class="lbl tr-sl">' + esc(s) + '</div>'; }
  /* Collapsed detail behind a toggle (no re-render, so scroll position is kept) */
  function more(label, html) {
    return '<details class="tr-more"><summary class="sbtn"><span class="s">Show ' + esc(label) + '</span><span class="h">Hide ' + esc(label) + '</span></summary><div>' + html + '</div></details>';
  }
  var BLUE = '#1863DC', BLUE2 = '#7FA7EC', BLUE3 = '#C9D9F6', GREY = '#8A8A90', GREY2 = '#E2E2E2';
  var CCOL = { 'Liquid': BLUE, 'Hybrid': BLUE2, 'Air': BLUE3, 'Stated, method unclear': GREY, 'Not stated': GREY2 };
  var CLAB = { 'Stated, method unclear': 'Stated method unclear' };
  function stageCol(st) {
    var s = String(st || '');
    return /^operational/i.test(s) ? '#030303' : /^under construction/i.test(s) ? BLUE : /^committed/i.test(s) ? BLUE2 : /rejected|withdrawn|stalled/i.test(s) ? GREY : /planning|announced/i.test(s) ? BLUE3 : GREY2;
  }
  function stageKey(st) {
    var s = String(st || '');
    return /^operational/i.test(s) ? 'Operational' : /^under construction/i.test(s) ? 'Under construction' : /^committed/i.test(s) ? 'Committed' : /rejected|withdrawn|stalled/i.test(s) ? 'Stalled or withdrawn' : /planning|announced/i.test(s) ? 'Planning or announced' : 'Stage not stated';
  }
  function legend(items) {
    return '<div class="tr-leg">' + items.map(function (x) { return '<span><i style="background:' + x[1] + '"></i>' + esc(x[0]) + (x[2] != null ? ' <b>' + esc(x[2]) + '</b>' : '') + '</span>'; }).join('') + '</div>';
  }
  /* Horizontal bar rows: label, bar, value. mx defaults to the largest value. */
  function hbars(rows, aria, mx) {
    mx = mx || Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([0]));
    return '<div class="tr-bars" role="group" aria-label="' + esc(aria) + '">' + rows.map(function (r) {
      var w = mx > 0 ? Math.max(0, Math.min(100, r.v / mx * 100)) : 0; if (r.v > 0 && w < 1.5) w = 1.5;
      return '<div class="tr-row" tabindex="0" data-tip-title="' + esc(r.tt) + '" data-tip-meta="' + esc(r.tm || '') + '" data-tip="' + esc(r.tip || r.tm || r.tt) + '">' +
        '<span class="tr-l">' + r.label + '</span><div class="tr-trk"><div class="tr-fil" style="width:' + w + '%;background:' + (r.color || BLUE) + '"></div></div>' +
        '<span class="tr-v num">' + esc(r.show) + '</span></div>';
    }).join('') + '</div>';
  }
  /* 100% stacked bar of projects by cooling class */
  function coolStack(big) {
    var c = M.cool, N = M.N;
    var segs = COOL.filter(function (k) { return c.by[k].n; }).map(function (k) {
      var b = c.by[k], w = b.n / N * 100;
      return '<span class="tr-seg" tabindex="0" style="width:' + w + '%;background:' + CCOL[k] + ';color:' + (k === 'Liquid' || k === 'Stated, method unclear' ? '#fff' : '#0B2A5B') + '" data-tip-title="' + esc(CLAB[k] || k) + '" data-tip-meta="' +
        b.n + ' of ' + N + ' projects" data-tip="' + esc(pct(w) + ' of all projects. Headline MW in this group: ' + T.fmtMw(b.mw) + '.') + '">' + (w >= 9 ? b.n : '') + '</span>';
    }).join('');
    return '<div class="tr-stack' + (big ? ' big' : '') + '" role="group" aria-label="' + esc('Share of ' + N + ' projects by cooling class: ' + COOL.map(function (k) { return (CLAB[k] || k) + ' ' + c.by[k].n; }).join(', ')) + '">' + segs + '</div>' +
      legend(COOL.map(function (k) { return [CLAB[k] || k, CCOL[k], c.by[k].n]; }));
  }
  /* Strip plot of disclosed rack density with a dashed 30 kW marker */
  function dotPlot(big) {
    var d = M.dens, axis = Math.max(HIGH_KW, Math.ceil(d.max / 10) * 10), pitch = big ? 18 : 14, lanes = [];
    var dots = d.list.slice().sort(function (a, b) { return a.v - b.v; }).map(function (x) {
      var pos = x.v / axis * 100, lane = 0;
      while (lanes[lane] != null && pos - lanes[lane] < (big ? 2.4 : 4) && lane < 7) lane++;
      lanes[lane] = pos;
      return '<a class="tr-dot' + (x.v >= HIGH_KW ? ' hi' : '') + '" href="pipeline.html?card=' + encodeURIComponent(x.p.ID) + '" style="left:' + pos + '%;top:' + (9 + lane * pitch) + 'px" aria-label="' + esc((x.p.Project || x.p.ID) + ', ' + fnum(x.v) + ' kW per rack') + '" data-tip-title="' +
        esc(x.p.Project || x.p.ID) + '" data-tip-meta="' + esc(fnum(x.v) + ' kW per rack') + '" data-tip="' + esc([x.p.Stage || 'Stage not stated', x.p.Region || 'Region not stated', 'Cooling: ' + (has(x.p['Cooling type']) ? x.p['Cooling type'] : 'not stated')].join(' · ')) + '"></a>';
    }).join('');
    var rp = HIGH_KW / axis * 100;
    var ticks = [0, axis / 2, axis].map(function (t) { return '<span style="left:' + (t / axis * 100) + '%">' + t + (t === axis ? ' kW' : '') + '</span>'; }).join('');
    return '<div class="tr-dp" role="group" aria-label="' + esc('Strip plot: design rack density in kW per rack for ' + d.n + ' of ' + M.N + ' projects, median ' + fnum(d.median) + ' kW. A dashed line marks ' + HIGH_KW + ' kW.') + '">' +
      '<div class="tr-dots" style="height:' + (lanes.length * pitch + 14) + 'px"><span class="tr-ref" style="left:' + rp + '%"></span><span class="tr-refl' + (rp > 88 ? ' r' : '') + '" style="left:' + rp + '%">' + HIGH_KW + ' kW</span>' + dots + '</div>' +
      '<div class="tr-ax">' + ticks + '</div></div>';
  }
  function kfmt(v) { return v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(v)); }
  /* Vertical columns: [{label, v, color, tt, tip}] */
  function cols(list, aria) {
    var mx = Math.max.apply(null, list.map(function (x) { return x.v; }).concat([1]));
    return '<div class="tr-cols" role="group" aria-label="' + esc(aria) + '">' + list.map(function (x) {
      return '<div class="tr-col" tabindex="0" data-tip-title="' + esc(x.tt) + '" data-tip-meta="' + esc(T.fmtMw(x.v)) + '" data-tip="' + esc(x.tip) + '"><span class="v num">' + (x.v ? kfmt(x.v) : '') + '</span>' +
        '<i style="height:' + (x.v ? Math.max(2, Math.round(x.v / mx * 120)) : 0) + 'px;background:' + x.color + '"></i></div>';
    }).join('') + '</div><div class="tr-cl">' + list.map(function (x) { return '<span>' + esc(x.label) + '</span>'; }).join('') + '</div>';
  }
  /* Pipeline MW by region, main hub highlighted, the rest of the regions grouped */
  function regionBars(limit) {
    var L = M.loc, rs = L.regions.filter(function (r) { return r.pipe > 0; }), shown = rs.slice(0, limit), rest = rs.slice(limit);
    if (L.hub && shown.indexOf(L.hub) < 0) {
      if (L.hub.pipe > 0) { rest.splice(rest.indexOf(L.hub), 1); rest.unshift(shown.pop()); shown.push(L.hub); shown.sort(function (a, b) { return b.pipe - a.pipe; }); }
      else shown.push(L.hub);
    }
    if (rest.length === 1) { shown.push(rest[0]); rest = []; }
    var rows = shown.map(function (r) {
      var hub = L.hub === r, sh = L.pipeTotal ? r.pipe / L.pipeTotal * 100 : 0;
      return { label: esc(r.name) + (hub ? ' <span class="chip brand">main hub</span>' : ''), v: r.pipe, show: T.fmtMw(r.pipe), color: hub ? BLUE : BLUE2, tt: r.name + (hub ? ' (main hub)' : ''),
        tm: T.fmtMw(r.pipe) + ' pipeline', tip: pct(sh) + ' of pipeline MW; ' + r.n + (r.n === 1 ? ' project' : ' projects') + ' in this region.' };
    });
    if (rest.length) {
      var om = sum(rest.map(function (r) { return r.pipe; }));
      rows.push({ label: 'Other regions', v: om, show: T.fmtMw(om), color: GREY2, tt: 'Other regions', tm: T.fmtMw(om) + ' pipeline',
        tip: rest.length + ' further regions: ' + rest.map(function (r) { return r.name; }).join(', ') + '. ' + pct(L.pipeTotal ? om / L.pipeTotal * 100 : 0) + ' of pipeline MW.' });
    }
    return hbars(rows, 'Pipeline MW by region: ' + rows.map(function (r) { return r.tt + ' ' + r.show; }).join('; '));
  }
  function yearCols() {
    var L = M.loc; if (!L.years.length && !L.noYear) return '';
    var list = [];
    if (L.years.length) {
      var y0 = +L.years[0].y, y1 = +L.years[L.years.length - 1].y, by = {};
      L.years.forEach(function (y) { by[y.y] = y.mw; });
      for (var y = y0; y <= y1 && y - y0 < 15; y++) list.push({ label: String(y), v: by[y] || 0, color: BLUE, tt: 'Expected online ' + y, tip: 'Pipeline capacity whose expected online year is ' + y + '.' });
    }
    if (L.noYear) list.push({ label: 'Year not stated', v: L.noYear, color: GREY2, tt: 'Year not stated', tip: 'Pipeline capacity with no expected online year.' });
    return cols(list, 'Pipeline MW by expected online year: ' + list.map(function (x) { return x.label + ' ' + T.fmtMw(x.v); }).join('; '));
  }
  var CALC = '<span class="chip brand">Calculated from register</span>';
  var ITEMS = '<span class="chip srcd">Recorded items</span>';

  /* ---------- calculations from Projects ---------- */
  function coolClass(t) {
    var s = String(t || '').toLowerCase().replace(/[\u2010-\u2013]/g, '-');
    if (!has(s)) return 'Not stated';
    if (/hybrid|rear-?\s?door|(liquid|lc|dlc|d2c|immersion)[\s-]*(cooling[\s-]*)?(ready|readiness|capable|compatible)|ready (for|to) (liquid|immersion)|\bair\b.*(\band\b|\+|\bwith\b).*(liquid|dlc|direct-to-chip)|liquid.*(\band\b|\+).*\bair\b/.test(s)) return 'Hybrid';
    if (/direct-to-chip|\bd2c\b|\bdlc\b|immersion|liquid/.test(s)) return 'Liquid';
    if (/\bair\b|adiabatic|free-?\s?cooling|(^|[^a-z-])evaporative|chiller|dry-?\s?cooler/.test(s)) return 'Air';
    return 'Stated, method unclear';
  }
  function compute() {
    var P = CTX.projects.filter(inC), o = { P: P, N: P.length };
    var byMw = function (a, b) { return (mwOf(b) || 0) - (mwOf(a) || 0); };
    o.hyper = P.filter(function (p) { return /hyperscaler/i.test(p['Developer type'] || '') || /hyperscale/i.test(p['Facility type'] || ''); }).sort(byMw);
    o.ai = P.filter(function (p) { return /\bAI\b|\bHPC\b|high-performance/i.test(p['Facility type'] || ''); }).sort(byMw);
    var dl = P.map(function (p) { return { p: p, v: numIn(p['Design rack density (kW per rack)']) }; }).filter(function (x) { return x.v != null && x.v > 0; })
      .sort(function (a, b) { return b.v - a.v; });
    o.dens = { list: dl, n: dl.length, median: median(dl.map(function (x) { return x.v; })), max: dl.length ? dl[0].v : null,
      high: dl.filter(function (x) { return x.v >= HIGH_KW; }).length };
    o.cool = { rows: P.map(function (p) { return { p: p, text: has(p['Cooling type']) ? String(p['Cooling type']).trim() : '', cls: coolClass(p['Cooling type']) }; }), by: {} };
    COOL.forEach(function (c) {
      var rs = o.cool.rows.filter(function (r) { return r.cls === c; });
      o.cool.by[c] = { n: rs.length, mw: sum(rs.map(function (r) { return mwOf(r.p) || 0; })) };
    });
    o.cool.stated = o.cool.rows.filter(function (r) { return r.cls !== 'Not stated'; }).length;
    o.cool.lh = o.cool.by.Liquid.n + o.cool.by.Hybrid.n;
    o.heat = P.filter(function (p) { return has(p['Heat reuse plan']); });
    o.heatPlans = o.heat.filter(function (p) { return !/^(none|no)\b/i.test(String(p['Heat reuse plan']).trim()); }).length;
    o.ppa = P.filter(function (p) { return has(p['Renewable supply or PPA']); });
    var pl = P.map(function (p) { return { p: p, v: numIn(p['Target PUE']) }; }).filter(function (x) { return x.v != null && x.v >= 1 && x.v < 3; })
      .sort(function (a, b) { return a.v - b.v; });
    o.pue = { list: pl, n: pl.length, median: median(pl.map(function (x) { return x.v; })), min: pl.length ? pl[0].v : null, max: pl.length ? pl[pl.length - 1].v : null };
    /* location */
    var reg = {}, ord = [];
    P.forEach(function (p) {
      var r = String(p.Region || '').trim() || 'Region not stated';
      if (!reg[r]) { reg[r] = { name: r, op: 0, pipe: 0, n: 0, nLive: 0 }; ord.push(r); }
      var x = reg[r], mw = mwOf(p);
      x.n++;
      if (!isOut(p)) x.nLive++;
      if (isOp(p) && mw != null) x.op += mw;
      if (isPipe(p) && mw != null) x.pipe += mw;
    });
    var L = { regions: ord.map(function (k) { return reg[k]; }).filter(function (r) { return r.name !== 'Region not stated' || r.op || r.pipe; }) };
    L.opTotal = sum(L.regions.map(function (r) { return r.op; }));
    L.pipeTotal = sum(L.regions.map(function (r) { return r.pipe; }));
    L.opSites = P.filter(function (p) { return isOp(p) && mwOf(p) != null; }).length;
    var cand = L.regions.filter(function (r) { return r.name !== 'Region not stated'; });
    L.byMw = L.opSites >= 3;
    cand.sort(function (a, b) { return L.byMw ? (b.op - a.op || b.pipe - a.pipe) : (b.nLive - a.nLive || b.pipe - a.pipe); });
    L.hub = cand.length && (L.byMw ? cand[0].op > 0 : cand[0].nLive > 0) ? cand[0] : null;
    L.hubOpShare = L.hub && L.opTotal > 0 ? L.hub.op / L.opTotal * 100 : null;
    L.hubPipeShare = L.hub && L.pipeTotal > 0 ? L.hub.pipe / L.pipeTotal * 100 : null;
    L.outPipe = L.hubPipeShare == null ? null : 100 - L.hubPipeShare;
    L.outOp = L.hubOpShare == null ? null : 100 - L.hubOpShare;
    L.regions.sort(function (a, b) { return b.pipe - a.pipe || b.op - a.op; });
    var yr = {}, noYr = 0;
    P.filter(function (p) { return isPipe(p) && mwOf(p) != null; }).forEach(function (p) {
      var m = /(20\d\d)/.exec(p['Expected online (year)'] || '');
      if (m) yr[m[1]] = (yr[m[1]] || 0) + mwOf(p); else noYr += mwOf(p);
    });
    L.years = Object.keys(yr).sort().map(function (y) { return { y: y, mw: yr[y] }; });
    L.noYear = noYr;
    L.noMw = P.filter(function (p) { return !isOut(p) && mwOf(p) == null; }).length;
    o.loc = L;
    return o;
  }
  function itemArea(r) {
    var a = KIND_AREA[String(r.Kind || '').trim().toLowerCase()];
    if (a) return a;
    return AREAS.indexOf(r['Trend area']) >= 0 ? r['Trend area'] : '';
  }
  function itemsOf(area, kinds) {
    return TI.filter(function (r) { return itemArea(r) === area && (!kinds || kinds.indexOf(String(r.Kind || '').trim().toLowerCase()) >= 0); });
  }

  /* ---------- 7.2 panels ---------- */
  function itemTable(list) {
    return table(['Name', 'Company or operator', 'Location', 'Status', 'Announced', 'Live from', 'Size', 'Source'], list.map(function (r) {
      var url = /^https?:/.test(r['Source URL'] || '') ? r['Source URL'] : '';
      var src = url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">Source ↗</a>' :
        (r['Source ID'] ? '<button type="button" class="chip lnk" data-src="' + esc(r['Source ID']) + '">' + esc(r['Source ID']) + ' ↗</button>' : '—');
      var st = String(r.Status || '').trim(), sc = /^live/i.test(st) ? 'srcd' : /^under/i.test(st) ? 'info' : /^cancel/i.test(st) ? 'err' : 'brand';
      var size = has(r.Size) ? String(r.Size).trim() + (has(r.Unit) ? ' ' + String(r.Unit).trim() : '') : '—';
      return '<tr><td><b>' + esc(r.Name) + '</b><div><button type="button" class="chip lnk" data-open-item="' + esc(r['Item ID']) + '">Details →</button></div></td>' +
        '<td>' + esc(r['Company / operator'] || '—') + '</td><td>' + esc(r.Location || '—') + '</td>' +
        '<td>' + (st ? '<span class="chip ' + sc + '">' + esc(st) + '</span>' : '—') + '</td>' +
        '<td style="white-space:nowrap">' + esc(T.fmtDate(r['Announced date']) || '—') + '</td>' +
        '<td style="white-space:nowrap">' + esc(T.fmtDate(r['Live from'] || r['Live date']) || '—') + '</td>' +
        '<td style="white-space:nowrap">' + esc(size) + '</td><td>' + src + '</td></tr>';
    }));
  }
  /* Recorded items: a compact list of openers, the full table collapsed */
  function itemsBlock(list, noun) {
    if (!list.length) return line('No ' + noun + ' recorded yet for ' + COUNTRY + '. Research is scheduled; items appear here once verified.');
    return '<div class="tr-itl">' + list.slice(0, 8).map(function (r) {
      return '<button type="button" class="chip lnk" data-open-item="' + esc(r['Item ID']) + '">' + esc(r.Name) + (has(r.Status) ? ' · ' + esc(r.Status) : '') + '</button>';
    }).join('') + '</div>' + more('the ' + list.length + (list.length === 1 ? ' item' : ' items') + ' in a table', itemTable(list));
  }
  function projRows(list) {
    return list.map(function (p) {
      return '<tr><td>' + projLink(p) + '</td><td>' + esc(p.Developer || '—') + '</td><td>' + esc(p.Region || '—') + '</td><td>' + stageChip(p.Stage) +
        '</td><td class="num" style="white-space:nowrap">' + esc(mwTxt(p)) + '</td></tr>';
    });
  }
  var PROJ_HEAD = ['Project', 'Developer', 'Region', 'Stage', 'Headline MW'];
  var BASIS = function () { return 'Basis: ' + M.N + ' project records in the register as of ' + T.fmtDate(CTX.asof) + '. Headline MW is the capacity the register treats as the project headline; the basis differs by project and is shown on each project record.'; };
  function foot() { return '<span>Basis: ' + M.N + ' project records, register as of ' + esc(T.fmtDate(CTX.asof)) + '.</span>'; }
  function locRe() {
    var names = ((M.loc && M.loc.regions) || []).filter(function (r) { return r.name !== 'Region not stated' && !(M.loc.hub && M.loc.hub.name === r.name); })
      .map(function (r) { return fold(r.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    return new RegExp('secondary market|outside (the )?(main )?(hub|metro)|new (data[- ]cent(re|er) )?(region|hub|cluster|campus)|emerging (market|hub)|regional hub|campus outside' + (names.length ? '|' + names.join('|') : ''), 'i');
  }
  var KW = null;
  function kw() {
    if (!KW) KW = {
      'Cloud demand': [/cloud region|hyperscal|\baws\b|amazon web services|azure|google cloud|oracle cloud/i],
      'AI and high density': [/\bAI\b/, /\bgpus?\b|\bhpc\b|rack density|nvidia|high-density/i],
      'Data sovereignty': [/sovereign|data residency|gaia-x|eucs/i],
      'Cooling shift': [/liquid[- ]cool|immersion|direct-to-chip|cooling/i],
      'Sustainability': [/heat reuse|heat recovery|waste heat|district heating|\bppa\b|power purchase|renewable|\bpue\b|carbon|net[- ]zero/i],
      'Connectivity': [/subsea|submarine|undersea|cable landing|internet exchange|\bixp\b|data[- ]cent(re|er) interconnect/i],
      'Location shift': [locRe()]
    };
    return KW;
  }
  function tagsOf(n) {
    var s = fold([n.Headline, n['Why it matters']].join(' ')), orig = [n.Headline, n['Why it matters']].join(' '), K = kw();
    return AREAS.filter(function (a) { return K[a].some(function (re) { return re.test(re.ignoreCase ? s : orig); }); });
  }
  function newsList() {
    var all = CTX.news.filter(function (n) { return n.Headline; }).map(function (n) { return { n: n, tags: tagsOf(n) }; })
      .filter(function (x) { return x.tags.length; });
    var inScope = all.filter(function (x) {
      var c = String(x.n.Country || '');
      return state.scope === 'country' ? c === COUNTRY : !/middle east/i.test(c);
    }).sort(function (a, b) { return String(b.n.Date || '').localeCompare(String(a.n.Date || '')) || String(b.n['News ID'] || '').localeCompare(String(a.n['News ID'] || '')); });
    return inScope;
  }
  function newsHtml() {
    var list = newsList(), nAreas = AREAS.filter(function (a) { return list.some(function (x) { return x.tags.indexOf(a) >= 0; }); }).length;
    if (nAreas <= 1) state.newsArea = 'all';
    var rows = list.filter(function (x) { return state.newsArea === 'all' || x.tags.indexOf(state.newsArea) >= 0; });
    var h = '<div class="toolbar"><button type="button" class="fchip' + (state.scope === 'country' ? ' on' : '') + '" data-scope="country">' + esc(COUNTRY) + ' only</button>' +
      '<button type="button" class="fchip' + (state.scope === 'europe' ? ' on' : '') + '" data-scope="europe">Europe</button>' +
      (nAreas > 1 ? '<span style="width:1px;height:20px;background:var(--line)"></span>' +
      '<button type="button" class="fchip brand' + (state.newsArea === 'all' ? ' on' : '') + '" data-narea="all">All areas (' + list.length + ')</button>' +
      AREAS.map(function (a) {
        var c = list.filter(function (x) { return x.tags.indexOf(a) >= 0; }).length;
        return c ? '<button type="button" class="fchip brand' + (state.newsArea === a ? ' on' : '') + '" data-narea="' + esc(a) + '">' + esc(a) + ' (' + c + ')</button>' : '';
      }).join('') : '') + '<span class="tb-cnt">Showing ' + Math.min(rows.length, state.newsN) + ' of ' + rows.length + '</span></div>';
    if (!rows.length) return h + empty('No ' + (state.newsArea === 'all' ? 'trend' : state.newsArea.toLowerCase()) + ' signals in the latest news for ' + (state.scope === 'country' ? COUNTRY : 'Europe') + ' yet.');
    h += '<div class="tbl-wrap"><table class="dt"><thead><tr><th style="cursor:default">Date</th><th style="cursor:default">Headline</th><th style="cursor:default">Why it matters</th><th style="cursor:default">Area</th></tr></thead><tbody>' +
      rows.slice(0, state.newsN).map(function (x) {
        var n = x.n, url = /^https?:/.test(n['Source URL'] || '') ? n['Source URL'] : '';
        return '<tr><td style="white-space:nowrap" class="mono">' + esc(T.fmtDate(n.Date) || '—') + '</td>' +
          '<td style="min-width:240px">' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener"><b>' + esc(n.Headline) + '</b></a>' : '<b>' + esc(n.Headline) + '</b>') +
          '<div style="font-size:11.5px;color:var(--mute);margin-top:2px">' + esc([n['Source publisher'], state.scope === 'europe' ? n.Country : ''].filter(Boolean).join(' · ')) + '</div></td>' +
          '<td style="min-width:240px;font-size:12.5px;color:var(--ink2)">' + esc(n['Why it matters'] || '—') + '</td>' +
          '<td>' + x.tags.map(function (a) { return '<span class="chip brand" style="margin:0 4px 4px 0">' + esc(a) + '</span>'; }).join('') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    if (rows.length > state.newsN) h += '<div style="margin-top:8px"><button type="button" class="sbtn" data-newsmore="1">Show more</button></div>';
    return h;
  }

  /* ================= Tab 7 design v3 (Opus): finding-led, chart-first, platform features ================= */
  var SECS = [['sec-7-1', '7.1 Trend board'], ['sec-7-2', '7.2 Cloud and AI'], ['sec-7-3', '7.3 Density and cooling'], ['sec-7-4', '7.4 Sustainability'],
    ['sec-7-5', '7.5 Location'], ['sec-7-6', '7.6 Connectivity and sovereignty'], ['sec-7-7', '7.7 What it means'], ['sec-7-8', '7.8 Latest signals']];
  var AREA_SEC = { 'Cloud demand': 'sec-7-2', 'AI and high density': 'sec-7-2', 'Data sovereignty': 'sec-7-6', 'Cooling shift': 'sec-7-3', 'Sustainability': 'sec-7-4', 'Connectivity': 'sec-7-6', 'Location shift': 'sec-7-5' };
  var ACOL = { 'Cloud demand': '#1863DC', 'AI and high density': '#7A5AF8', 'Data sovereignty': '#0E9384', 'Cooling shift': '#2E90FA', 'Sustainability': '#12B76A', 'Connectivity': '#F79009', 'Location shift': '#9E77ED' };
  var CERTS = { 'Confirmed': ['#ECFDF3', '#067647', '#A6F4C5', 'solid'], 'Reported': ['#EFF8FF', '#175CD3', '#B2DDFF', 'solid'], 'Early signal': ['#FFFAEB', '#B54708', '#FEDF89', 'solid'], 'Estimate': ['#F4F3FF', '#5925DC', '#BDB4FE', 'dashed'] };
  var TREND_FIELDS = ['Design rack density (kW per rack)', 'Cooling type', 'Heat reuse plan', 'Renewable supply or PPA', 'Target PUE', 'Facility type'];
  var CHG = null;

  function certChip(c) {
    var s = CERTS[c]; if (!s) return '';
    return '<span class="chip" style="background:' + s[0] + ';color:' + s[1] + ';border-color:' + s[2] + ';border-style:' + s[3] + '">' + esc(c) + '</span>';
  }
  function tipR(s) { return '<details class="tw r"><summary class="ti" aria-label="What does this mean?">i</summary><span class="tb" role="tooltip">' + esc(s) + '</span></details>'; }
  function asofParts() { var m = /(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(String(CTX.asof || '')); return m ? { d: m[1], t: m[2] || '' } : { d: '', t: '' }; }
  function updTxt() { var a = asofParts(); return a.d ? T.fmtDate(a.d) + (a.t ? ' · ' + a.t + ' UTC' : '') : ''; }
  function upd() { return '<span class="upd"><span class="ud"></span>Updated ' + esc(updTxt()) + '</span>'; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function th(label, t, right) { return '<th style="cursor:default">' + esc(label) + (t ? (right ? tipR(t) : tip(t)) : '') + '</th>'; }
  function tbl(heads, rows) { return '<div class="tbl-wrap"><table class="dt"><thead><tr>' + heads.map(function (h) { return th(h[0], h[1], h[2]); }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; }
  function clk(html, key, title) {
    return '<button type="button" class="t7-clk" data-proof="' + key + '" data-tip-title="' + esc(title) + '" data-tip-action="Click for the records behind this number">' + html + '</button>';
  }
  function mo(label, html) {
    return '<details class="t7-more"><summary><span class="s">Show ' + esc(label) + '</span><span class="h">Hide ' + esc(label) + '</span></summary><div class="t7-mb">' + html + '</div></details>';
  }
  function sect(o) {
    return '<section class="card t7-sec" id="' + o.id + '"><div class="t7-sh"><div class="lbl">' + esc(o.label) + (o.tip ? tip(o.tip) : '') + '</div><div class="t7-shr">' + (o.chips || '') + upd() + '</div></div>' +
      '<h2 class="t7-h">' + o.title + '</h2>' + (o.lead ? '<p class="t7-lead">' + o.lead + '</p>' : '') + o.body +
      (o.src ? '<div class="t7-src">' + o.src + '</div>' : '') + '</section>';
  }
  function sub(label, t) { return '<div class="lbl t7-sub">' + esc(label) + (t ? tip(t) : '') + '</div>'; }
  function srcLine(n, extra) { return '<span>Sources: ' + n + ' project ' + (n === 1 ? 'record' : 'records') + ' with company and independent sources' + (extra || '') + '.</span><a href="pipeline.html">Open Tab 3 Pipeline →</a>'; }

  /* ---------- extra calculations ---------- */
  function compute2() {
    var P = M.P;
    M.early = P.filter(isEarly).map(function (p) { return { p: p, mw: mwRaw(p) }; }).filter(function (x) { return x.mw != null; });
    M.earlyMw = sum(M.early.map(function (x) { return x.mw; }));
    M.hyperPipe = sum(M.hyper.filter(isPipe).map(function (p) { return mwOf(p) || 0; }));
    M.aiMw = sum(M.ai.filter(function (p) { return !isOut(p); }).map(function (p) { return mwOf(p) || 0; }));
    var lim = null;
    (CTX.rules || []).forEach(function (r) {
      var t = [r.Rule, r.Value].join(' '), m = /PUE\s*(?:≤|<=|<|below|max(?:imum)?)\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(t);
      if (!m || /repeal|expired|withdrawn/i.test(r.Status || '')) return;
      var v = parseFloat(m[1].replace(',', '.'));
      var score = /efficien/i.test(r.Rule || '') ? 0 : 1;
      if (!lim || score < lim.score || (score === lim.score && v < lim.v)) lim = { v: v, id: r['Rule ID'], rule: r.Rule, score: score };
    });
    M.pueLim = lim;
    if (lim) M.pue.within = M.pue.list.filter(function (x) { return x.v <= lim.v; }).length;
    var L = M.loc, yr = {};
    P.filter(function (p) { return isPipe(p) && mwOf(p) != null; }).forEach(function (p) {
      var m = /(20\d\d)/.exec(p['Expected online (year)'] || ''), k = m ? m[1] : 'n/s';
      if (!yr[k]) yr[k] = { hub: 0, out: 0 };
      if (L.hub && String(p.Region || '').trim() === L.hub.name) yr[k].hub += mwOf(p); else yr[k].out += mwOf(p);
    });
    M.yrSplit = yr;
    M.sustN = P.filter(function (p) { return has(p['Heat reuse plan']) || has(p['Renewable supply or PPA']) || has(p['Target PUE']); }).length;
  }
  function calcFig(area) {
    var d = M.dens, c = M.cool, L = M.loc, p = M.pue;
    switch (area) {
      case 'Cloud demand': return M.hyper.length ? { v: T.fmtMw(M.hyperPipe), s: 'hyperscale pipeline', k: 'hyper' } : null;
      case 'AI and high density': return d.n ? { v: fnum(d.median) + ' kW', s: 'median disclosed rack density', k: 'dens' } : null;
      case 'Cooling shift': return c.stated ? { v: pct(c.lh / c.stated * 100), s: 'of stated designs liquid or hybrid', k: 'cool' } : null;
      case 'Sustainability': return p.n ? { v: fpue(p.median), s: 'median target PUE' + (M.pueLim ? ' (limit ' + fpue(M.pueLim.v) + ')' : ''), k: 'pue' } : null;
      case 'Location shift': return L.outPipe != null ? { v: pct(L.outPipe), s: 'of pipeline MW outside ' + L.hub.name, k: 'out' } : null;
      case 'Data sovereignty': var s = itemsOf('Data sovereignty').length; return s ? { v: String(s), s: s === 1 ? 'sovereign programme recorded' : 'sovereign programmes recorded', k: '' } : null;
      case 'Connectivity': var n = itemsOf('Connectivity').length; return n ? { v: String(n), s: n === 1 ? 'cable or exchange recorded' : 'cables and exchanges recorded', k: '' } : null;
    }
    return null;
  }
  function evCount(area) {
    switch (area) {
      case 'Cloud demand': return M.hyper.length + itemsOf('Cloud demand').length;
      case 'AI and high density': return M.ai.length + M.dens.n + itemsOf('AI and high density').length;
      case 'Cooling shift': return M.cool.stated;
      case 'Sustainability': return M.sustN;
      case 'Location shift': return M.P.filter(function (p) { return !isOut(p) && mwOf(p) != null; }).length;
      default: return itemsOf(area).length;
    }
  }
  function meter(n) {
    var lv = n >= 21 ? 5 : n >= 11 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
    return '<span class="t7-meter" aria-label="' + esc(n + (n === 1 ? ' evidence record' : ' evidence records')) + '">' + [1, 2, 3, 4, 5].map(function (i) { return '<i class="' + (i <= lv ? 'on' : '') + '" style="height:' + (4 + i * 2.4) + 'px"></i>'; }).join('') + '</span>';
  }

  /* ---------- charts ---------- */
  /* Rack density with design bands, each dot coloured by the project's cooling class */
  function densChart() {
    var d = M.dens; if (!d.n) return line('No project discloses design rack density yet for ' + COUNTRY + '.');
    var ax = Math.max(50, Math.ceil(d.max / 50) * 50), lanes = [], pitch = 22;
    var band = function (a, b, cls, lab) { return '<span class="t7-band ' + cls + '" style="left:' + (a / ax * 100) + '%;width:' + ((Math.min(b, ax) - a) / ax * 100) + '%"><em>' + lab + '</em></span>'; };
    var dots = d.list.slice().sort(function (a, b) { return a.v - b.v; }).map(function (x) {
      var pos = x.v / ax * 100, lane = 0;
      while (lanes[lane] != null && pos - lanes[lane] < 3.2 && lane < 6) lane++;
      lanes[lane] = pos;
      var cls = coolClass(x.p['Cooling type']);
      return '<a class="t7-dot" href="pipeline.html?card=' + encodeURIComponent(x.p.ID) + '" style="left:' + pos + '%;bottom:' + (12 + lane * pitch) + 'px;background:' + CCOL[cls] + (cls === 'Not stated' ? ';border-color:#8A8A90' : '') + '" aria-label="' + esc((x.p.Project || x.p.ID) + ', ' + fnum(x.v) + ' kW per rack, cooling ' + (CLAB[cls] || cls)) + '" data-tip-title="' + esc(x.p.Project || x.p.ID) + '" data-tip-meta="' +
        esc(fnum(x.v) + ' kW per rack · ' + (CLAB[cls] || cls)) + '" data-tip="' + esc((has(x.p['Cooling type']) ? 'Stated cooling: ' + x.p['Cooling type'] : 'Cooling not stated') + ' · ' + (x.p.Stage || 'Stage not stated') + '.') + '" data-tip-action="Click to open the project in Tab 3"></a>';
    }).join('');
    var h = Math.max(lanes.length * pitch + 34, 92);
    var ticks = [0, 15, 30].concat([ax / 2, ax].filter(function (t) { return t > 45; })).map(function (t) { return '<span style="left:' + (t / ax * 100) + '%">' + t + (t === ax ? ' kW' : '') + '</span>'; }).join('');
    return '<div class="t7-dens" role="group" aria-label="' + esc('Design rack density of ' + d.n + ' projects, median ' + fnum(d.median) + ' kW per rack, coloured by cooling class') + '"><div class="t7-dplot" style="height:' + h + 'px">' +
      band(0, 15, 'b1', 'Conventional') + band(15, 30, 'b2', 'High') + band(30, ax, 'b3', 'AI class (30 kW +)') +
      '<span class="t7-med" style="left:' + (d.median / ax * 100) + '%"><b>median ' + fnum(d.median) + '</b></span>' + dots + '</div><div class="t7-ax">' + ticks + '</div>' +
      legend(COOL.filter(function (k) { return M.dens.list.some(function (x) { return coolClass(x.p['Cooling type']) === k; }); }).map(function (k) { return [CLAB[k] || k, CCOL[k]]; })) + '</div>';
  }
  /* 41 squares: which projects disclose a field */
  function waffle(list, label, color, key) {
    var on = {}; list.forEach(function (p) { on[p.ID] = 1; });
    var cells = M.P.map(function (p) { return '<i class="' + (on[p.ID] ? 'on' : '') + '" style="' + (on[p.ID] ? 'background:' + color : '') + '" title="' + esc((p.Project || p.ID) + (on[p.ID] ? ' · discloses' : ' · not disclosed')) + '"></i>'; }).join('');
    return '<div class="t7-waf"><div class="t7-wh"><b>' + clk(list.length + ' <span>of ' + M.N + '</span>', key, label) + '</b><span>' + esc(label) + '</span></div><div class="t7-wg" role="img" aria-label="' + esc(list.length + ' of ' + M.N + ' projects: ' + label) + '">' + cells + '</div></div>';
  }
  /* Target PUE strip with the policy limit */
  function pueChart() {
    var p = M.pue, lim = M.pueLim; if (!p.n) return line('No project discloses a target PUE yet for ' + COUNTRY + '.');
    var lo = 1.0, hi = Math.max(1.5, Math.ceil(p.max * 10) / 10), lanes = [];
    var x = function (v) { return (v - lo) / (hi - lo) * 100; };
    var dots = p.list.map(function (o) {
      var pos = x(o.v), lane = 0; while (lanes[lane] != null && pos - lanes[lane] < 2.6 && lane < 6) lane++; lanes[lane] = pos;
      var ok = !lim || o.v <= lim.v;
      return '<a class="t7-dot sm" href="pipeline.html?card=' + encodeURIComponent(o.p.ID) + '" style="left:' + pos + '%;bottom:' + (10 + lane * 16) + 'px;background:' + (ok ? BLUE : '#F79009') + '" aria-label="' + esc((o.p.Project || o.p.ID) + ', target PUE ' + fpue(o.v)) + '" data-tip-title="' + esc(o.p.Project || o.p.ID) + '" data-tip-meta="' + esc('Target PUE ' + fpue(o.v)) + '" data-tip="' +
        esc((lim ? (ok ? 'Within' : 'Above') + ' the ' + fpue(lim.v) + ' limit. ' : '') + (o.p.Stage || '')) + '" data-tip-action="Click to open the project in Tab 3"></a>';
    }).join('');
    var h = Math.max(lanes.length * 16 + 30, 70), ticks = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5].filter(function (t) { return t <= hi + 0.001; }).map(function (t) { return '<span style="left:' + x(t) + '%">' + t.toFixed(1) + '</span>'; }).join('');
    return '<div class="t7-pue" role="group" aria-label="' + esc('Target PUE of ' + p.n + ' projects, median ' + fpue(p.median) + (lim ? ', limit ' + fpue(lim.v) : '')) + '"><div class="t7-dplot" style="height:' + h + 'px">' +
      (lim ? '<span class="t7-lim" style="left:' + x(lim.v) + '%"></span><a class="t7-liml" href="policy.html#find=' + encodeURIComponent(lim.id) + '" style="left:' + x(lim.v) + '%" data-tip-title="' + esc(lim.rule) + '" data-tip="' + esc('Rule ' + lim.id + ' sets a PUE limit of ' + fpue(lim.v) + '. Open it in Tab 6.') + '">limit ' + fpue(lim.v) + ' · ' + esc(lim.id) + ' →</a>' : '') +
      '<span class="t7-med" style="left:' + x(p.median) + '%"><b>median ' + fpue(p.median) + '</b></span>' + dots + '</div><div class="t7-ax">' + ticks + '</div>' +
      legend(lim ? [['Within ' + fpue(lim.v), BLUE, p.within], ['Above ' + fpue(lim.v), '#F79009', p.n - p.within]] : [['Target PUE', BLUE, p.n]]) + '</div>';
  }
  /* Pipeline MW by expected online year, split main hub vs elsewhere */
  function yearSplit() {
    var L = M.loc, Y = M.yrSplit, ks = Object.keys(Y).filter(function (k) { return k !== 'n/s'; }).sort();
    if (!ks.length) return '';
    var list = [], y0 = +ks[0], y1 = +ks[ks.length - 1];
    for (var y = y0; y <= y1 && y - y0 < 12; y++) list.push({ k: String(y), hub: (Y[y] || {}).hub || 0, out: (Y[y] || {}).out || 0 });
    if (Y['n/s']) list.push({ k: 'Not stated', hub: Y['n/s'].hub, out: Y['n/s'].out, ns: true });
    var mx = Math.max.apply(null, list.map(function (x) { return x.hub + x.out; }).concat([1]));
    var hn = L.hub ? L.hub.name : 'main hub';
    return '<div class="t7-ys" role="group" aria-label="' + esc('Pipeline MW by expected online year, split between ' + hn + ' and other regions') + '">' + list.map(function (x) {
      var t = x.hub + x.out, sh = t ? x.out / t * 100 : 0;
      return '<div class="t7-yc' + (x.ns ? ' ns' : '') + '" tabindex="0" data-tip-title="' + esc(x.ns ? 'Online year not stated' : 'Expected online ' + x.k) + '" data-tip-meta="' + esc(T.fmtMw(t)) + '" data-tip="' + esc(T.fmtMw(x.out) + ' outside ' + hn + ' (' + pct(sh) + '), ' + T.fmtMw(x.hub) + ' in ' + hn + '.') + '">' +
        '<span class="t7-ycp">' + (t ? pct(sh) : '') + '</span><div class="t7-ycb" style="height:' + Math.max(t ? 3 : 0, Math.round(t / mx * 130)) + 'px"><i style="height:' + (t ? x.hub / t * 100 : 0) + '%;background:' + BLUE + '"></i><i style="height:' + (t ? x.out / t * 100 : 0) + '%;background:' + BLUE2 + '"></i></div><span class="t7-ycl">' + esc(x.k) + '</span><span class="t7-ycv num">' + (t ? kfmt(t) : '—') + '</span></div>';
    }).join('') + '</div>' + legend([[hn, BLUE], ['Other regions', BLUE2]]) + '<p class="tr-fn">Percentage above each column: share of that year’s pipeline MW outside ' + esc(hn) + '.</p>';
  }
  /* Hyperscale and AI projects by MW, stage colours; early-signal MW drawn dashed */
  function demandBars() {
    var seen = {}, map = {};
    M.hyper.concat(M.ai).forEach(function (p) { if (!isOut(p)) map[p.ID] = p; });
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(function (p) { return (mwRaw(p) || 0) > 0; }).sort(function (a, b) { return mwRaw(b) - mwRaw(a); });
    if (!list.length) return { html: line('No hyperscale or AI project with a published MW yet.'), n: 0 };
    var top = list.slice(0, 10), mx = mwRaw(top[0]);
    var rows = top.map(function (p) {
      var v = mwRaw(p), early = isEarly(p), ai = M.ai.indexOf(p) >= 0, c = stageCol(p.Stage); seen[stageKey(p.Stage)] = c;
      return '<div class="tr-row" tabindex="0" data-tip-title="' + esc(p.Project || p.ID) + '" data-tip-meta="' + esc(T.fmtMw(v) + (early ? ' · early signal' : '')) + '" data-tip="' + esc([p.Stage, p.Developer, p.Region].filter(Boolean).join(' · ')) + '">' +
        '<span class="tr-l"><a href="pipeline.html?card=' + encodeURIComponent(p.ID) + '">' + esc(p.Project || p.ID) + '</a>' + (ai ? ' <span class="chip draft">AI</span>' : '') + '</span>' +
        '<div class="tr-trk"><div class="tr-fil' + (early ? ' t7-dash' : '') + '" style="width:' + Math.max(1.5, v / mx * 100) + '%;background:' + (early ? 'transparent' : c) + ';' + (early ? 'border-color:' + c : '') + '"></div></div>' +
        '<span class="tr-v num">' + esc(T.fmtMw(v)) + '</span></div>';
    }).join('');
    return { html: '<div class="tr-bars" role="group" aria-label="Hyperscale and AI projects by headline MW">' + rows + '</div>' + legend(Object.keys(seen).map(function (k) { return [k, seen[k]]; }).concat(M.early.length ? [['Early signal MW (dashed, not in totals)', '#FFFFFF']] : [])) +
      (list.length > 10 ? '<p class="tr-fn">Top 10 of ' + list.length + ' projects with a published MW.</p>' : ''), n: list.length, list: list };
  }

  /* ---------- page parts ---------- */
  function headline() {
    var t = pt('T7-HEADER') || pt('T10-HEADER'); if (t) return t;
    var d = M.dens, c = M.cool, L = M.loc, adj = [];
    if (d.n >= 3 && d.median >= HIGH_KW) adj.push('denser');
    if (c.stated >= 5 && c.lh / c.stated >= 0.4) adj.push('liquid-ready');
    if (L.hub && L.outPipe != null && L.outPipe >= 50) adj.push('moving beyond ' + L.hub.name);
    if (!adj.length) return 'What is changing in ' + COUNTRY + '’s data-centre market';
    var a = adj.length === 1 ? adj[0] : adj.slice(0, -1).join(', ') + ' and ' + adj[adj.length - 1];
    return cap(a) + ': ' + COUNTRY + '’s data-centre pipeline is changing shape';
  }
  function proofLine() {
    var d = M.dens, c = M.cool, L = M.loc, b = [];
    if (d.n) b.push('disclosed designs reach a median ' + clk('<b>' + fnum(d.median) + ' kW per rack</b>', 'dens', 'Median design rack density'));
    if (c.stated) b.push(clk('<b>' + pct(c.lh / c.stated * 100) + '</b>', 'cool', 'Liquid or hybrid share') + ' of projects that state a method use liquid or hybrid cooling');
    if (L.outPipe != null) b.push(clk('<b>' + pct(L.outPipe) + '</b>', 'out', 'Pipeline outside the main hub') + ' of pipeline MW is outside ' + esc(L.hub.name));
    return b.length ? cap(b.join('; ')) + '.' : '';
  }
  function kpi(o) {
    return '<div class="kpi ' + o.acc + ' t7-kpi"><div class="lbl">' + esc(o.label) + (o.right ? tipR(o.tip) : tip(o.tip)) + '</div><div class="kpi-val">' + clk(o.val, o.key, o.label) + (o.unit ? ' <span class="t7-u">' + esc(o.unit) + '</span>' : '') + '</div>' +
      '<div class="kpi-sub">' + o.sub + '</div><div class="kpi-foot">' + (o.chip || '<span></span>') + '<a href="#' + o.sec + '">' + esc(o.link) + ' →</a></div></div>';
  }
  function kpis() {
    var d = M.dens, c = M.cool, L = M.loc, h = '<div class="kpi-grid">';
    h += kpi({ acc: 'warn-accent', label: 'Median rack density', key: 'dens', val: d.n ? fnum(d.median) : '—', unit: d.n ? 'kW per rack' : '', sec: 'sec-7-3', link: '7.3',
      tip: 'Middle value of the design rack density each developer publishes, in kW per rack. Only projects that publish a figure count; it is often the most a hall can support rather than the typical load.',
      sub: d.n ? d.n + ' of ' + M.N + ' projects disclose · range ' + fnum(d.list[d.list.length - 1].v) + '–' + fnum(d.max) + ' kW' : 'No project discloses rack density yet', chip: '<span class="chip brand">Calculated</span>' });
    h += kpi({ acc: 'brand-accent', label: 'Liquid or hybrid cooling', key: 'cool', val: c.stated ? pct(c.lh / c.stated * 100) : '—', sec: 'sec-7-3', link: '7.3',
      tip: 'Share of projects that state a cooling method whose method is liquid (direct-to-chip, immersion) or hybrid (air with liquid, or liquid-ready). Classified from each project’s stated cooling type.',
      sub: c.stated ? c.lh + ' of ' + c.stated + ' projects that state a method' : 'No project states a cooling method yet', chip: '<span class="chip brand">Calculated</span>' });
    h += kpi({ acc: 'ok-accent', label: 'Pipeline outside ' + (L.hub ? L.hub.name : 'the main hub'), key: 'out', val: L.outPipe != null ? pct(L.outPipe) : '—', sec: 'sec-7-5', link: '7.5', right: true,
      tip: 'Share of pipeline MW (projects not yet operational, leaving out rejected, withdrawn and stalled) located outside the main hub. Confirmed and reported MW only; early-signal MW is left out, as in Tab 3.',
      sub: L.outPipe != null ? 'of ' + T.fmtMw(L.pipeTotal) + ' pipeline · ' + esc(L.hub.name) + ' ' + T.fmtMw(L.hub.pipe) : 'No pipeline MW recorded yet', chip: M.early.length ? certChip('Early signal').replace('>Early signal<', '>' + M.early.length + ' early signal excluded<') : '' });
    h += kpi({ acc: 'brand-accent', label: 'Hyperscale share of pipeline', key: 'hyper', val: L.pipeTotal ? pct(M.hyperPipe / L.pipeTotal * 100) : '—', sec: 'sec-7-2', link: '7.2', right: true,
      tip: 'Pipeline MW of projects whose developer is a hyperscaler or whose facility type is hyperscale self-build, as a share of all pipeline MW. Confirmed and reported MW only.',
      sub: L.pipeTotal ? T.fmtMw(M.hyperPipe) + ' of ' + T.fmtMw(L.pipeTotal) + ' · ' + M.hyper.length + ' hyperscale projects' : 'No pipeline MW recorded yet', chip: '<span class="chip brand">Calculated</span>' });
    return h + '</div>';
  }
  function nav() {
    return '<nav class="t7-nav" aria-label="Sections">' + SECS.map(function (s, i) { return '<a class="chip' + (i === 0 ? ' on' : '') + '" href="#' + s[0] + '">' + esc(s[1]) + '</a>'; }).join('') + '</nav>';
  }

  /* 7.1 */
  function board() {
    var rows = sortedTrends(), fnd = rows.filter(finding).length;
    if (!rows.length) return sect({ id: 'sec-7-1', label: '7.1 Trend board', title: 'No trends recorded yet for ' + esc(COUNTRY), body: empty('Research is scheduled; trends appear here once reviewed.') });
    var head = '<div class="t7-bh"><span>Trend' + tip('The seven trend areas tracked for every country, in the order they matter for this market.') + '</span><span>Direction' + tip('Growing, steady or fading, as set by the latest reviewed finding. Shown as awaiting review until a finding is approved.') + '</span>' +
      '<span>Evidence' + tip('How many register records support this trend: projects that disclose the relevant fields plus recorded items such as cloud regions or cables. More bars means more evidence.') + '</span>' +
      '<span>Key figure' + tipR('The reviewed key figure for the trend. Until a finding is approved, the strongest figure calculated from the register is shown and labelled Calculated.') + '</span><span></span></div>';
    var body = rows.map(function (r) {
      var ok = finding(r), dir = fmtDir(r.Direction), area = r['Trend area'], cf = calcFig(area), n = evCount(area);
      var kf = ok && has(r['Key figure']) ? '<b>' + esc(txt(r['Key figure'])) + '</b>' : cf ? (cf.k ? clk('<b>' + esc(cf.v) + '</b>', cf.k, cf.s) : '<b>' + esc(cf.v) + '</b>') + ' <span>' + esc(cf.s) + '</span> <span class="chip brand t7-cx">Calculated</span>' : '<span class="t7-mute">No evidence recorded yet</span>';
      return '<div class="t7-br" id="' + esc(r['Trend ID']) + '"><div class="t7-bt" role="button" tabindex="0" data-open-trend="' + esc(r['Trend ID']) + '"><i class="t7-ad" style="background:' + (ACOL[area] || GREY) + '"></i><div><div class="t7-ba">' + esc(area || 'Trend') + '</div><b>' + esc(r.Title) + '</b>' +
        (ok ? '<p class="tr-clamp">' + esc(txt(r['What is happening'])) + '</p>' : '') + '</div></div>' +
        '<div class="t7-bd">' + (dir ? '<span class="chip ' + dir.c + '">' + esc(dir.t) + '</span>' + (has(r.Since) ? '<span class="t7-mute">' + esc(r.Since) + '</span>' : '') : '<span class="chip">Pending</span>') + '</div>' +
        '<div class="t7-be">' + meter(n) + '<span class="t7-mute">' + (n ? n + (n === 1 ? ' record' : ' records') : 'none yet') + '</span></div>' +
        '<div class="t7-bk">' + kf + '</div>' +
        '<div class="t7-bg">' + (AREA_SEC[area] ? '<a class="sbtn" href="#' + AREA_SEC[area] + '" aria-label="' + esc('Evidence for ' + area) + '">Evidence →</a>' : '') + '</div></div>';
    }).join('');
    return sect({ id: 'sec-7-1', label: '7.1 Trend board', tip: 'One row per trend. Open a row for every field of the trend record; Evidence jumps to the section with its charts.',
      chips: '<span class="chip ' + (fnd ? 'srcd' : 'info') + '">' + (fnd ? (fnd + ' of ' + rows.length + ' reviewed') : ('Live data · ' + rows.filter(function (x) { return !!fmtDir(x.Direction); }).length + ' of ' + rows.length + ' rated')) + '</span>',
      title: fnd ? fnd + ' of ' + rows.length + ' trends have a reviewed finding' : rows.length + ' trends tracked with live register metrics',
      lead: fnd ? '' : 'Until each finding is approved, every row shows the strongest figure calculated from the register, so the board is useful from day one.',
      body: '<div class="t7-board" role="table">' + head + body + '</div>',
      src: '<span>Trend records: ' + rows.length + ' · findings are written from the register and checked before they appear.</span><button type="button" class="chip lnk" id="btn-csv-tr">Trend rows (CSV) ↓</button>' });
  }
  /* 7.2 */
  function secCloud() {
    var db = demandBars(), cr = itemsOf('Cloud demand'), ap = itemsOf('AI and high density');
    var t = M.hyper.length ? clk('<b>' + M.hyper.length + ' hyperscale projects</b>', 'hyper', 'Hyperscale projects') + ' bring ' + esc(T.fmtMw(M.hyperPipe)) + ' of pipeline' + (M.ai.length ? '; ' + clk('<b>' + M.ai.length + ' AI and high-performance campuses</b>', 'ai', 'AI and HPC projects') + ' add ' + esc(T.fmtMw(M.aiMw)) : '') : 'No hyperscale or AI projects recorded yet';
    return sect({ id: 'sec-7-2', label: '7.2 Cloud and AI demand', tip: 'Hyperscale projects are those whose developer is a hyperscaler or whose facility type is hyperscale self-build. AI campuses are projects whose facility type is AI or high-performance computing. Bars use headline MW and Tab 3 stage colours.',
      chips: CALC + (cr.length + ap.length ? ITEMS : ''), title: t,
      body: '<div class="t7-g2"><div>' + sub('Largest hyperscale and AI projects by headline MW', 'Top projects by headline MW. AI campuses carry an AI tag. Dashed bars are early-signal MW, which is shown but not added to totals, as in Tab 3.') + db.html +
        mo('all ' + db.n + ' projects in a table', tbl([['Project'], ['Developer'], ['Region'], ['Stage'], ['Headline MW', 'Headline MW and its certainty. Early-signal MW is not added to totals.', true]], (db.list || []).map(function (p) {
          return '<tr><td>' + projLink(p) + '</td><td>' + esc(p.Developer || '—') + '</td><td>' + esc(p.Region || '—') + '</td><td>' + stageChip(p.Stage) + '</td><td class="num" style="white-space:nowrap">' + esc(T.fmtMw(mwRaw(p))) + (isEarly(p) ? ' ' + certChip('Early signal') : '') + '</td></tr>';
        }))) + '</div><div>' + sub('Cloud regions', 'Public cloud regions live or announced in the country, recorded with their source.') + itemsBlock(cr, 'cloud regions') +
        sub('AI programmes and clusters', 'National AI programmes, AI factories and GPU clusters, recorded with their source.') + itemsBlock(ap, 'AI programmes or clusters') + '</div></div>',
      src: srcLine(db.n, M.early.length ? '; ' + M.early.length + (M.early.length === 1 ? ' early-signal MW figure (' : ' early-signal MW figures (') + T.fmtMw(M.earlyMw) + ') shown dashed and not in totals' : '') });
  }
  /* 7.3 */
  function secCooling() {
    var d = M.dens, c = M.cool, t;
    if (d.n && c.stated) t = 'Disclosed designs run at a median ' + clk('<b>' + fnum(d.median) + ' kW per rack</b>', 'dens', 'Median rack density') + '; ' + clk('<b>' + c.lh + ' of ' + c.stated + '</b>', 'cool', 'Liquid or hybrid') + ' projects that state a method cool with liquid or hybrid systems';
    else t = 'Density and cooling disclosures are still sparse';
    var mwRows = COOL.filter(function (k) { return c.by[k].n; }).map(function (k) { return { label: esc(CLAB[k] || k), v: c.by[k].mw, show: T.fmtMw(c.by[k].mw) + ' · ' + c.by[k].n, color: CCOL[k], tt: CLAB[k] || k, tm: c.by[k].n + ' projects', tip: 'Headline MW of projects in this cooling class.' }; });
    var hi = d.list.filter(function (x) { return x.v >= HIGH_KW; }), hiLiq = hi.filter(function (x) { var k = coolClass(x.p['Cooling type']); return k === 'Liquid' || k === 'Hybrid'; }).length;
    return sect({ id: 'sec-7-3', label: '7.3 Density and cooling', tip: 'Rack density is the design kW per rack each developer publishes. Cooling class comes from the stated cooling type: Liquid (direct-to-chip, immersion, liquid), Hybrid (air with liquid, liquid-ready, rear-door), Air (air, adiabatic, free cooling, chillers), stated but unclear, or not stated.',
      chips: CALC, title: t,
      lead: hi.length ? hiLiq + ' of the ' + hi.length + ' projects designed for ' + HIGH_KW + ' kW per rack or more pair that density with liquid or hybrid cooling.' : '',
      body: '<div class="t7-g2"><div>' + sub('Rack density by project, coloured by cooling class', 'Each dot is a project that publishes a design rack density. Shaded bands: conventional (under 15 kW), high (15 to 30 kW) and AI class (30 kW and above). Click a dot to open the project.') + densChart() + '</div>' +
        '<div>' + sub('Cooling method across all ' + M.N + ' projects', 'Share of all project records by cooling class, then the headline MW in each class.') + (c.stated ? coolStack(true) + '<div style="margin-top:14px"></div>' + hbars(mwRows, 'Headline MW by cooling class') : line('No project states a cooling method yet.')) + '</div></div>' +
        mo('the ' + d.n + ' density disclosures and ' + c.stated + ' stated cooling types', tbl([['Project'], ['kW per rack', 'Design rack density as published.', false], ['Stated cooling type', 'As published by the developer.'], ['Class', 'How this page classes the stated cooling type.', true]],
          c.rows.filter(function (r) { return r.cls !== 'Not stated' || numIn(r.p['Design rack density (kW per rack)']) != null; }).sort(function (a, b) { return (numIn(b.p['Design rack density (kW per rack)']) || 0) - (numIn(a.p['Design rack density (kW per rack)']) || 0); }).map(function (r) {
            var v = numIn(r.p['Design rack density (kW per rack)']);
            return '<tr><td>' + projLink(r.p) + '</td><td class="num">' + (v != null ? fnum(v) : '—') + '</td><td style="min-width:220px">' + esc(r.text || '—') + '</td><td><span class="chip" style="border-color:' + CCOL[r.cls] + '">' + esc(CLAB[r.cls] || r.cls) + '</span></td></tr>';
          }))),
      src: srcLine(Math.max(d.n, c.stated), '; ' + (M.N - c.stated) + ((M.N - c.stated) === 1 ? ' project states no cooling method' : ' projects state no cooling method')) });
  }
  /* 7.4 */
  function secSust() {
    var p = M.pue, lim = M.pueLim, t;
    t = clk('<b>' + M.ppa.length + ' of ' + M.N + '</b>', 'ppa', 'Renewable supply disclosed') + ' projects disclose renewable supply' + (p.n ? '; median target PUE ' + clk('<b>' + fpue(p.median) + '</b>', 'pue', 'Median target PUE') + (lim ? ' against a ' + fpue(lim.v) + ' limit' : '') : '');
    var stmt = function (list, col) { return tbl([['Project'], ['Statement as published', 'Text exactly as the project record holds it. Several describe an option under study rather than a committed scheme.']], list.map(function (q) { return '<tr><td>' + projLink(q) + '</td><td style="min-width:260px">' + esc(q[col]) + '</td></tr>'; })); };
    return sect({ id: 'sec-7-4', label: '7.4 Sustainability', tip: 'Disclosure counts show how many of the project records publish each item. Target PUE is the power usage effectiveness each developer targets; lower is more efficient. The limit line comes from the policy register in Tab 6.',
      chips: CALC, title: t,
      lead: lim && p.n ? clk(p.within + ' of ' + p.n, 'pue', 'Within the limit') + ' disclosed targets are within the ' + fpue(lim.v) + ' limit set by ' + '<a href="policy.html#find=' + encodeURIComponent(lim.id) + '">' + esc(lim.id) + ' (Tab 6)</a>.' : '',
      body: '<div class="t7-g2"><div>' + sub('What projects disclose', 'Each square is one project record. Coloured squares disclose the item.') +
        waffle(M.heat, 'publish a heat-reuse statement', '#12B76A', 'heat') + waffle(M.ppa, 'disclose renewable supply or a PPA', '#1863DC', 'ppa') + waffle(p.list.map(function (x) { return x.p; }), 'publish a target PUE', '#7A5AF8', 'pue') + '</div>' +
        '<div>' + sub('Target PUE by project', 'Each dot is a project’s published target PUE. The dashed line is the limit in the policy register; orange dots are above it.') + pueChart() + '</div></div>' +
        mo('the published statements', '<div class="lbl t7-sub">Heat reuse</div>' + stmt(M.heat, 'Heat reuse plan') + '<div class="lbl t7-sub">Renewable supply or PPA</div>' + stmt(M.ppa, 'Renewable supply or PPA')),
      src: srcLine(M.sustN, lim ? '; limit from policy rule ' + lim.id : '') });
  }
  /* 7.5 */
  function secLoc() {
    var L = M.loc, top = L.regions.filter(function (r) { return r.pipe > 0; })[0], t;
    t = L.outPipe != null ? clk('<b>' + pct(L.outPipe) + '</b>', 'out', 'Pipeline outside the main hub') + ' of pipeline MW is outside ' + esc(L.hub.name) + (top && top !== L.hub ? '; ' + esc(top.name) + ' leads with ' + esc(T.fmtMw(top.pipe)) : '') : 'No pipeline MW recorded yet';
    var notes = [];
    if (!L.byMw) notes.push(esc(L.hub ? L.hub.name : 'The hub') + ' is treated as the main hub because it has the most projects; only ' + L.opSites + ' operational ' + (L.opSites === 1 ? 'site is' : 'sites are') + ' recorded, too few to rank regions by live MW.');
    if (L.noMw) notes.push(L.noMw + (L.noMw === 1 ? ' live project has no published MW and is not in these totals.' : ' live projects have no published MW and are not in these totals.'));
    if (M.early.length) notes.push(M.early.length + (M.early.length === 1 ? ' early-signal MW figure (' + T.fmtMw(M.earlyMw) + ') is left out, as in Tab 3.' : ' early-signal MW figures (' + T.fmtMw(M.earlyMw) + ') are left out, as in Tab 3.'));
    return sect({ id: 'sec-7-5', label: '7.5 Location shift', tip: 'Pipeline MW is the headline MW of projects that are not yet operational, leaving out rejected, withdrawn and stalled projects. Confirmed and reported MW only.',
      chips: CALC, title: t,
      body: '<div class="t7-g2"><div>' + sub('Pipeline MW by region', 'Headline MW of pipeline projects, summed by region. The main hub is highlighted.') + (L.pipeTotal > 0 ? regionBars(7) : line('No pipeline MW recorded yet.')) + '</div>' +
        '<div>' + sub('Where each year’s new capacity lands', 'Pipeline MW by expected online year, split between the main hub and all other regions.') + yearSplit() + '</div></div>' +
        (notes.length ? '<p class="tr-fn">' + notes.join(' ') + '</p>' : '') +
        mo('MW by region in a table', tbl([['Region'], ['Projects'], ['Pipeline MW', 'Confirmed and reported MW of projects not yet operational.', true], ['Share of pipeline', '', true]], L.regions.filter(function (r) { return r.pipe > 0 || r.op > 0; }).map(function (r) {
          return '<tr><td><b>' + esc(r.name) + '</b>' + (L.hub === r ? ' <span class="chip brand">main hub</span>' : '') + '</td><td class="num">' + r.n + '</td><td class="num">' + esc(T.fmtMw(r.pipe)) + '</td><td class="num">' + pct(L.pipeTotal ? r.pipe / L.pipeTotal * 100 : 0) + '</td></tr>';
        }))),
      src: srcLine(M.P.filter(function (p) { return !isOut(p) && mwOf(p) != null; }).length) });
  }
  /* 7.6 */
  function secConn() {
    var cab = itemsOf('Connectivity', ['subsea cable']), ixp = itemsOf('Connectivity', ['internet exchange']), sov = itemsOf('Data sovereignty'), tot = cab.length + ixp.length + sov.length;
    var blk = function (label, list, noun, t) { return '<div class="t7-cb"><div class="t7-cbh"><b class="num">' + list.length + '</b><span>' + esc(label) + tip(t) + '</span></div>' + itemsBlock(list, noun) + '</div>'; };
    return sect({ id: 'sec-7-6', label: '7.6 Connectivity and sovereignty', tip: 'Recorded items that are not data-centre projects: subsea cables and internet exchanges that land in the country, and sovereign cloud programmes. Each item carries its source.',
      chips: tot ? ITEMS : '', title: tot ? tot + ' connectivity and sovereignty ' + (tot === 1 ? 'item' : 'items') + ' recorded' : 'Subsea cables, exchanges and sovereign cloud are being researched',
      body: '<div class="t7-g3">' + blk('Subsea cables', cab, 'subsea cables', 'Cables that land in the country, with landing point, owner and status.') +
        blk('Internet exchanges', ixp, 'internet exchanges', 'Internet exchange points in the country, with operator and location.') +
        blk('Sovereign cloud', sov, 'sovereign cloud programmes', 'Programmes or projects that keep data and operations under national or EU control.') + '</div>' });
  }
  /* 7.7 */
  function secMeans() {
    var me = pt('T7-ME-DESIGN') || pt('T10-ME-DESIGN'), et = pt('T7-ETHOS') || pt('T10-ETHOS'), rows = sortedTrends();
    var col = function (title, text, fld, t) {
      var items = rows.filter(function (r) { return implText(r, fld); });
      var h = '<div class="t7-mc"><div class="lbl">' + esc(title) + tip(t) + '</div>' + (text ? '<p class="t7-mt">' + esc(text) + '</p>' : '');
      if (items.length) h += '<ul class="t7-ml">' + items.map(function (r) { return '<li><i class="t7-ad" style="background:' + (ACOL[r['Trend area']] || GREY) + '"></i><div><b>' + esc(r.Title) + '</b><span>' + esc(implText(r, fld)) + '</span></div></li>'; }).join('') + '</ul>';
      else if (!text) h += '<p class="t7-mute" style="margin:8px 0 0">Written once each trend’s finding is reviewed.</p>';
      return h + '</div>';
    };
    var d = M.dens, c = M.cool, p = M.pue, lim = M.pueLim, facts = [];
    if (d.n) facts.push(['Design for density', fnum(d.median) + ' kW', 'median disclosed rack density; highest ' + fnum(d.max) + ' kW', 'dens']);
    if (c.stated) facts.push(['Plan for liquid', pct(c.lh / c.stated * 100), 'of stated designs are liquid or hybrid', 'cool']);
    if (p.n) facts.push(['Efficiency target', fpue(p.median), 'median target PUE' + (lim ? '; ' + (p.n - p.within) + ' above the ' + fpue(lim.v) + ' limit' : ''), 'pue']);
    if (M.loc.outPipe != null) facts.push(['Follow the pipeline', pct(M.loc.outPipe), 'of pipeline MW outside ' + M.loc.hub.name, 'out']);
    return sect({ id: 'sec-7-7', label: '7.7 What it means', tip: 'Design and business implications are written judgement, drafted from the evidence on this page and reviewed before they appear. The brief facts are calculated from the register.',
      title: 'What the evidence means for M&amp;E design and for Ethos',
      body: '<div class="t7-brief">' + facts.map(function (f) { return '<div class="t7-bf"><div class="lbl">' + esc(f[0]) + '</div><b>' + clk(esc(f[1]), f[3], f[0]) + '</b><span>' + esc(f[2]) + '</span></div>'; }).join('') + '</div>' +
        '<div class="t7-g2" style="margin-top:16px">' + col('For M&E design', me, 'M&E design implication', 'How each trend changes the mechanical and electrical design brief.') + col('For Ethos', et, 'Ethos implication', 'Where each trend opens work for Ethos.') + '</div>' +
        '<div class="t7-acts"><a class="sbtn" href="opportunities.html">Tab 13 Opportunities and tenders →</a><a class="sbtn" href="clients.html">Tab 10 Clients and prospects →</a>' + (lim ? '<a class="sbtn" href="policy.html#find=' + encodeURIComponent(lim.id) + '">Tab 6 rule ' + esc(lim.id) + ' →</a>' : '') + '</div>' });
  }
  /* 7.8 */
  function secNews() {
    return sect({ id: 'sec-7-8', label: '7.8 Latest signals', tip: 'Daily news is matched to a trend area by keywords in the headline and the “why it matters” line. Switch between this country and Europe.',
      title: 'Latest news that moves these trends', body: '<div id="news-wrap">' + newsHtml() + '</div>' });
  }
  function readCard() {
    var ns = sourcesCount();
    return '<details class="card t7-read" id="sec-read"><summary><span class="lbl">How to read this page</span><span class="t7-mute">Open</span></summary><div class="t7-rb">' +
      '<p>Start with the trend board: one row per trend with its direction, how much evidence supports it and its key figure. Each section below shows the evidence behind one or two trends as a chart first, with the full detail folded underneath.</p>' +
      '<div class="t7-rl"><span class="chip brand">Calculated</span> worked out from the project records on this site · <span class="chip info">Written judgement</span> drafted from the evidence and reviewed · <span class="chip srcd">Sourced</span> backed by a published source · ' +
      certChip('Confirmed') + ' ' + certChip('Reported') + ' ' + certChip('Early signal') + ' ' + certChip('Estimate') + ' certainty of each record, as across the site; early-signal and estimated MW are shown but not added to totals.</div>' +
      '<p>Click any underlined number to see the records behind it, a dot or a project name to open it in Tab 3, and an evidence ID to open its source.</p>' +
      '<p class="t7-mute">Sources: ' + ns + ' distinct source ' + (ns === 1 ? 'reference' : 'references') + ' behind the records shown. <a href="sources.html">Open Tab 16 Sources →</a></p></div></details>';
  }
  /* New since last update: approved changes to trend fields in the last 14 days */
  function bannerHtml() {
    if (!CHG || !CHG.length) return '';
    var list = CHG.slice(0, 14), proj = {};
    CHG.forEach(function (x) { if (x.Tab === 'Projects') proj[x['Item ID']] = 1; });
    var nP = Object.keys(proj).length, nI = CHG.filter(function (x) { return x.Tab === 'TrendItems' || x.Tab === 'Trends'; }).length;
    var since = CHG[CHG.length - 1].Date;
    var parts = [];
    if (nP) parts.push(nP + (nP === 1 ? ' project record gained' : ' project records gained') + ' density, cooling, heat-reuse, renewable or PUE details');
    if (nI) parts.push(nI + ' trend ' + (nI === 1 ? 'update' : 'updates'));
    return '<details class="t7-new"><summary><b>New since ' + esc(T.fmtDate(String(since).slice(0, 10))) + ':</b> ' + esc(parts.join('; ')) + '. <span class="t7-nl">See what changed</span></summary><div class="tbl-wrap" style="margin-top:8px"><table class="dt"><thead><tr>' + th('Date') + th('Record') + th('Field') + th('New value') + th('Source') + '</tr></thead><tbody>' +
      list.map(function (x) {
        var p = CTX.byProj[x['Item ID']], name = p ? p.Project : x['Item ID'], url = /^https?:/.test(x['Source URL'] || '') ? x['Source URL'] : '';
        return '<tr><td class="mono" style="white-space:nowrap">' + esc(T.fmtDate(String(x.Date).slice(0, 10))) + '</td><td>' + (p ? '<a href="pipeline.html?card=' + encodeURIComponent(x['Item ID']) + '">' + esc(name) + '</a>' : esc(name)) + '</td><td>' + esc(x.Field) + '</td><td style="min-width:200px">' + esc(String(x['New value'] || '').slice(0, 160)) + '</td><td>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">Source ↗</a>' : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (CHG.length > list.length ? '<p class="tr-fn">Latest ' + list.length + ' of ' + CHG.length + ' changes. The full change log is in <a href="sources.html">Tab 16</a>.</p>' : '') + '</details>';
  }
  function loadChanges() {
    var a = asofParts(); if (!a.d) return;
    fetch('/data/changes-core.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      var rows = T.rowsOf ? T.rowsOf(d.chunks || {}, 'changes') : [].concat.apply([], Object.keys(d.chunks || {}).sort().map(function (k) { return d.chunks[k]; }));
      var end = new Date(a.d + 'T23:59:59Z'), start = new Date(end.getTime() - 14 * 864e5);
      CHG = rows.filter(function (x) {
        var dt = new Date(String(x.Date || '').slice(0, 10) + 'T12:00:00Z');
        return dt >= start && dt <= end && (x.Country === COUNTRY || !x.Country) && ((x.Tab === 'Projects' && TREND_FIELDS.indexOf(x.Field) >= 0) || x.Tab === 'Trends' || x.Tab === 'TrendItems');
      }).sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); });
      var slot = document.getElementById('t7-banner'); if (slot) slot.innerHTML = bannerHtml();
    }).catch(function () {});
  }

  /* ---------- page ---------- */
  function sortedTrends() {
    return TR.slice().sort(function (a, b) {
      return (parseInt(a['Rank on page'], 10) || 99) - (parseInt(b['Rank on page'], 10) || 99) || AREAS.indexOf(a['Trend area']) - AREAS.indexOf(b['Trend area']);
    });
  }
  function finding(r) { return dsBucket(r['Data status']) !== 'ill' && has(r['What is happening']); }
  function implText(r, col) { return dsBucket(r['Data status']) !== 'ill' && has(r[col]) ? txt(r[col]) : ''; }
  function sourcesCount() {
    var s = {};
    M.P.forEach(function (p) {
      if (has(p['Company source'])) s[String(p['Company source']).trim().toLowerCase()] = 1;
      if (has(p['Independent source'])) s[String(p['Independent source']).trim().toLowerCase()] = 1;
    });
    TI.forEach(function (r) { var k = r['Source ID'] || r['Source URL']; if (has(k)) s[String(k).trim().toLowerCase()] = 1; });
    TR.filter(finding).forEach(function (r) { parseLinked(r['Linked IDs']).forEach(function (id) { if (/^S\d/i.test(id)) s[id.toLowerCase()] = 1; }); });
    return Object.keys(s).length;
  }

  function render() {
    var root = document.getElementById('tab-app'), fnd = TR.filter(finding).length, rated = TR.filter(function (x) { return !!fmtDir(x.Direction); }).length;
    var h = '<div class="pg-hd t7-hd"><div><div class="pg-kicker"><span class="lbl">Tab 7 · Trends · ' + esc(COUNTRY) + '</span>' +
      '<span class="chip ' + (fnd ? 'srcd' : 'info') + '">' + (fnd ? (fnd + ' of ' + (TR.length || AREAS.length) + ' findings reviewed') : ('Live data · ' + rated + ' of ' + (TR.length || AREAS.length) + ' rated')) + '</span>' + upd() + '</div>' +
      '<h1 class="t7-h1">' + esc(headline()) + '</h1><p class="pg-sub t7-sub1">' + proofLine() + '</p></div><div class="pg-acts-col"><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn" id="btn-csv" data-tip-title="Download CSV" data-tip="One row per project with every trend field this page uses: density, cooling and its class, heat reuse, renewable supply, target PUE, region, stage, MW and its certainty.">Download CSV</button>' +
      '<button type="button" class="sbtn pri" id="btn-suggest">+ Suggest signal</button></div><button type="button" class="pg-help" id="btn-help">How to read this page</button></div></div>';
    h += '<div id="t7-banner">' + bannerHtml() + '</div>';
    h += kpis() + nav();
    h += board() + secCloud() + secCooling() + secSust() + secLoc() + secConn() + secMeans() + secNews();
    root.innerHTML = h;
    spy();
  }
  /* Highlight the section chip that is on screen */
  function spy() {
    if (!('IntersectionObserver' in window)) return;
    var chips = {}; [].forEach.call(document.querySelectorAll('.t7-nav a'), function (a) { chips[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        Object.keys(chips).forEach(function (k) { chips[k].classList.toggle('on', k === e.target.id); });
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(chips).forEach(function (k) { var el = document.getElementById(k); if (el) io.observe(el); });
  }

  /* ---------- proof drawers (records behind each number) ---------- */
  function srcCell(p) {
    var out = [];
    ['Company source', 'Independent source'].forEach(function (k) {
      var v = String(p[k] || '').trim(); if (!has(v)) return;
      out.push(/^https?:/.test(v) ? '<a href="' + esc(v) + '" target="_blank" rel="noopener">' + (k === 'Company source' ? 'Company' : 'Independent') + ' ↗</a>' : '<span class="t7-mute">' + esc(v.slice(0, 40)) + '</span>');
    });
    return out.join(' · ') || '—';
  }
  function openProof(key) {
    var L = M.loc, rows = [], title = '', method = '', head = ['Project', 'Value', 'Sources'];
    var r = function (p, val) { rows.push('<tr><td>' + projLink(p) + '</td><td style="min-width:120px">' + val + '</td><td style="white-space:nowrap">' + srcCell(p) + '</td></tr>'); };
    if (key === 'dens') { title = 'Median rack density: ' + fnum(M.dens.median) + ' kW per rack'; method = 'Middle value of the ' + M.dens.n + ' published design rack densities. Projects that publish no figure are left out.'; M.dens.list.forEach(function (x) { r(x.p, fnum(x.v) + ' kW per rack'); }); }
    else if (key === 'cool') { title = 'Liquid or hybrid cooling: ' + M.cool.lh + ' of ' + M.cool.stated; method = 'Projects whose stated cooling type is classed Liquid or Hybrid, out of all projects that state a cooling type.'; M.cool.rows.filter(function (x) { return x.cls !== 'Not stated'; }).forEach(function (x) { r(x.p, '<span class="chip" style="border-color:' + CCOL[x.cls] + '">' + esc(CLAB[x.cls] || x.cls) + '</span> ' + esc(x.text)); }); }
    else if (key === 'out') { title = pct(L.outPipe) + ' of pipeline MW outside ' + L.hub.name; method = 'Headline MW of pipeline projects (not operational; not rejected, withdrawn or stalled), confirmed and reported only. ' + T.fmtMw(L.pipeTotal - L.hub.pipe) + ' outside ' + L.hub.name + ' of ' + T.fmtMw(L.pipeTotal) + ' in total.'; M.P.filter(function (p) { return isPipe(p) && mwOf(p) != null; }).sort(function (a, b) { return mwOf(b) - mwOf(a); }).forEach(function (p) { r(p, esc(T.fmtMw(mwOf(p))) + ' · ' + esc(p.Region || '—') + (String(p.Region || '').trim() === L.hub.name ? ' <span class="chip brand">hub</span>' : '')); }); }
    else if (key === 'hyper') { title = M.hyper.length + ' hyperscale projects · ' + T.fmtMw(M.hyperPipe) + ' of pipeline'; method = 'Projects whose developer type is hyperscaler or whose facility type is hyperscale self-build. Pipeline MW counts confirmed and reported MW of projects not yet operational.'; M.hyper.forEach(function (p) { r(p, esc(T.fmtMw(mwRaw(p))) + ' · ' + esc(p.Stage || '') + (isEarly(p) ? ' ' + certChip('Early signal') : '')); }); }
    else if (key === 'ai') { title = M.ai.length + ' AI and high-performance projects'; method = 'Projects whose facility type is AI or high-performance computing.'; M.ai.forEach(function (p) { r(p, esc(T.fmtMw(mwRaw(p))) + ' · ' + esc(p.Stage || '')); }); }
    else if (key === 'pue') { title = 'Target PUE: median ' + fpue(M.pue.median); method = M.pue.n + ' projects publish a target PUE.' + (M.pueLim ? ' Limit ' + fpue(M.pueLim.v) + ' from policy rule ' + M.pueLim.id + '.' : ''); M.pue.list.forEach(function (x) { r(x.p, fpue(x.v) + (M.pueLim ? (x.v <= M.pueLim.v ? ' · within limit' : ' · <b style="color:#B54708">above limit</b>') : '')); }); }
    else if (key === 'heat') { title = M.heat.length + ' heat-reuse statements'; method = 'Projects whose record holds a heat-reuse statement. Several describe an option under study.'; M.heat.forEach(function (p) { r(p, esc(p['Heat reuse plan'])); }); }
    else if (key === 'ppa') { title = M.ppa.length + ' renewable supply statements'; method = 'Projects whose record states renewable supply or a power purchase agreement.'; M.ppa.forEach(function (p) { r(p, esc(p['Renewable supply or PPA'])); }); }
    else return;
    T.openModal({ kicker: 'Records behind this number · Calculated from register', title: title,
      bodyHtml: '<p style="font-size:13px;color:var(--ink2);line-height:1.5;margin:0 0 10px">' + esc(method) + ' Register as of ' + esc(updTxt()) + '.</p>' + tbl(head.map(function (x) { return [x]; }), rows),
      actions: [{ label: 'Open Tab 3 Pipeline →', href: 'pipeline.html' }] });
  }

  /* ---------- modals ---------- */
  function goSec(id) { var el = document.getElementById(id); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function openTrend(id) {
    var r = TR.filter(function (x) { return x['Trend ID'] === id; })[0];
    if (!r) return;
    var ok = finding(r), dir = fmtDir(r.Direction), linked = parseLinked(r['Linked IDs']), cf = calcFig(r['Trend area']), acts = [];
    if (AREA_SEC[r['Trend area']]) acts.push({ label: 'Open the evidence →', pri: true, onClick: function () { T.closeModal(); goSec(AREA_SEC[r['Trend area']]); } });
    if (ok) acts.push({ label: 'Copy summary', onClick: function (ev, b) { T.copyText(r['Trend ID'] + ' — ' + r.Title + ': ' + txt(r['What is happening']) + (has(r['Key figure']) ? '\nKey figure: ' + txt(r['Key figure']) : ''), b, '✓ Copied'); } });
    T.openModal({
      kicker: 'Trend · ' + r['Trend ID'] + (r['Trend area'] ? ' · ' + r['Trend area'] : ''), title: r.Title,
      badgesHtml: (ok ? dsBadge(r) : '<span class="chip info">Live register metrics</span>') + (dir ? ' <span class="chip ' + dir.c + '">' + esc(dir.t) + '</span>' : ''),
      kv: [['Trend area', r['Trend area']],
        ['What is happening', ok ? txt(r['What is happening']) : 'Written narrative in progress — live register metrics shown below.'],
        ['Key figure', ok && has(r['Key figure']) ? txt(r['Key figure']) : ''],
        ['Calculated figure', cf ? cf.v + ' ' + cf.s + ' (calculated from the register)' : ''],
        ['Direction', dir ? dir.t + (has(r.Since) ? ' (' + r.Since + ')' : '') : ''],
        ['Design implication', implText(r, 'M&E design implication')], ['Ethos implication', implText(r, 'Ethos implication')],
        ['Evidence', linked.length ? chips(linked) : '', true], ['Confidence', has(r.Confidence) ? r.Confidence : ''],
        ['Notes', has(r.Notes) ? r.Notes : ''], ['Last reviewed', has(r['Last reviewed']) ? T.fmtDate(r['Last reviewed']) : '']],
      actions: acts });
  }
  function showItem(r) {
    var sid = r['Source ID'], url = /^https?:/.test(r['Source URL'] || '') ? r['Source URL'] : '', acts = [];
    if (url) acts.push({ label: 'Open source ↗', href: url, ext: true, pri: true });
    else if (sid) acts.push({ label: 'Inspect source ' + sid, pri: true, onClick: function () { T.openSourceModal(sid, CTX); } });
    T.openModal({
      kicker: 'Trend item · ' + r['Item ID'] + (r.Kind ? ' · ' + r.Kind : ''), title: r.Name,
      badgesHtml: (r.Status ? '<span class="chip">' + esc(r.Status) + '</span> ' : '') + (has(r.Confidence) ? '<span class="chip">' + esc(r.Confidence) + ' confidence</span>' : ''),
      kv: [['Company or operator', r['Company / operator']], ['Location', r.Location], ['Announced', has(r['Announced date']) ? T.fmtDate(r['Announced date']) : ''],
        ['Live from', has(r['Live from']) ? (/^\d{4}$/.test(String(r['Live from']).trim()) ? String(r['Live from']).trim() : T.fmtDate(r['Live from'])) : ''], ['Size', has(r.Size) ? r.Size + (has(r.Unit) ? ' ' + r.Unit : '') : ''],
        ['As of', has(r['As of']) ? T.fmtDate(r['As of']) : ''], ['Last checked', has(r['Last checked']) ? T.fmtDate(r['Last checked']) : ''],
        ['Evidence', parseLinked(r['Linked IDs']).length ? chips(parseLinked(r['Linked IDs'])) : '', true], ['Notes', has(r.Notes) ? r.Notes : '']],
      actions: acts });
  }
  function openItem(id) { var r = TI.filter(function (x) { return x['Item ID'] === id; })[0]; if (r) showItem(r); }

  function csvEvidence() {
    T.downloadCsv('ethos-' + COUNTRY.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-trends-evidence.csv',
      ['Project ID', 'Project', 'Region', 'Stage', 'Headline MW', 'MW certainty', 'Facility type', 'Developer type', 'Design rack density (kW per rack)', 'Cooling type (stated)', 'Cooling class', 'Heat reuse plan', 'Renewable supply or PPA', 'Target PUE', 'Expected online (year)'],
      M.P.map(function (p) {
        return [p.ID, p.Project, p.Region, p.Stage, mwRaw(p) == null ? '' : mwRaw(p), isEarly(p) ? p._mw_cert : (p._cert || ''), p['Facility type'], p['Developer type'], p['Design rack density (kW per rack)'],
          has(p['Cooling type']) ? p['Cooling type'] : '', coolClass(p['Cooling type']), p['Heat reuse plan'], p['Renewable supply or PPA'], p['Target PUE'], p['Expected online (year)']];
      }));
  }
  function csvTrends() {
    T.downloadCsv('ethos-' + COUNTRY.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-trends.csv',
      ['Trend ID', 'Trend area', 'Title', 'What is happening', 'Key figure', 'Calculated figure', 'Direction', 'Since', 'Linked IDs', 'M&E design implication', 'Ethos implication', 'Data status', 'Confidence', 'Last reviewed'],
      sortedTrends().map(function (r) {
        var ok = finding(r), cf = calcFig(r['Trend area']);
        return [r['Trend ID'], r['Trend area'], r.Title, ok ? txt(r['What is happening']) : '', ok ? txt(r['Key figure']) : '', cf ? cf.v + ' ' + cf.s : '', ok ? r.Direction : '', ok ? r.Since : '', ok ? r['Linked IDs'] : '',
          implText(r, 'M&E design implication'), implText(r, 'Ethos implication'), r['Data status'], r.Confidence, r['Last reviewed']];
      }));
  }

  function bind() {
    var root = document.getElementById('tab-app');
    root.addEventListener('keydown', function (e) {
      var t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t && t.getAttribute && t.getAttribute('data-open-trend')) { e.preventDefault(); openTrend(t.getAttribute('data-open-trend')); }
    });
    root.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b;
      if ((b = t.closest('[data-proof]'))) { e.preventDefault(); openProof(b.getAttribute('data-proof')); return; }
      if ((b = t.closest('[data-open-trend]'))) { openTrend(b.getAttribute('data-open-trend')); return; }
      if ((b = t.closest('[data-open-item]'))) { openItem(b.getAttribute('data-open-item')); return; }
      if ((b = t.closest('[data-src]'))) { T.openSourceModal(b.getAttribute('data-src'), CTX); return; }
      if ((b = t.closest('[data-scope]'))) { state.scope = b.getAttribute('data-scope'); state.newsN = 6; state.newsArea = 'all'; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if ((b = t.closest('[data-narea]'))) { state.newsArea = b.getAttribute('data-narea'); state.newsN = 6; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if (t.closest('[data-newsmore]')) { state.newsN += 12; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if (t.closest('#btn-csv')) { csvEvidence(); return; }
      if (t.closest('#btn-csv-tr')) { csvTrends(); return; }
      if (t.closest('#btn-help') && T.openHelpDrawer) {
        var ns = sourcesCount();
        T.openHelpDrawer({
          label: 'Help',
          title: 'How to read this page',
          sub: '60-second guide · Tab 7 Trends',
          items: [
            {
              head: 'Start with 7.1 Trend board, then explore charts',
              accent: '#1863DC',
              badges: [
                { t: '↑ growing', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' },
                { t: '→ steady', bg: '#EFF8FF', fg: '#175CD3', bd: '#B2DDFF', bs: 'solid' },
                { t: '↓ fading', bg: '#FFFAEB', fg: '#B54708', bd: '#FEDF89', bs: 'solid' }
              ],
              body: 'One row per trend showing direction, evidence volume, and key figure. Sections 7.2–7.6 put the charts up front with full project tables folded neatly underneath.'
            },
            {
              head: 'Calculated metrics vs. Written findings',
              accent: '#9244E6',
              badges: [
                { t: 'Calculated', bg: '#F4F3FF', fg: '#5925DC', bd: '#D6BBFB', bs: 'solid' },
                { t: 'Written judgement', bg: '#EFF8FF', fg: '#175CD3', bd: '#B2DDFF', bs: 'solid' },
                { t: 'Sourced', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' }
              ],
              body: 'Calculated figures update live from Tab 3 projects and Tab 6 rules. Written narratives and M&E implications are drafted from live evidence and reviewed before publishing.'
            },
            {
              head: 'Every number & dot is interactive',
              accent: '#12B76A',
              body: 'Click any underlined figure for the exact project rows behind it, any dot or campus name to open it in Tab 3, and any policy badge to jump straight to that rule in Tab 6.'
            },
            {
              head: 'MW certainty follows Tab 3',
              accent: '#F79009',
              badges: [
                { t: 'Confirmed', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' },
                { t: 'Reported', bg: '#EFF8FF', fg: '#175CD3', bd: '#B2DDFF', bs: 'solid' },
                { t: 'Early signal', bg: '#FFFAEB', fg: '#B54708', bd: '#FEDF89', bs: 'solid' },
                { t: 'Estimate', bg: '#F4F3FF', fg: '#5925DC', bd: '#BDB4FE', bs: 'dashed' }
              ],
              body: 'Headline totals count Confirmed and Reported MW only (excluding retrofits). Early-signal MW is shown dashed for visibility. Backed by ' + ns + ' distinct source ' + (ns === 1 ? 'reference' : 'references') + '.'
            }
          ],
          actions: [{ label: 'Open Tab 16 Sources & change log →', href: 'sources.html' }],
          stamp: CTX && CTX.asof ? ('Register as of ' + CTX.asof) : ''
        });
        return;
      }
      if (t.closest('#btn-suggest') && T.openFeedbackModal) { T.openFeedbackModal({ title: 'Suggest a market trend or digital-infrastructure signal', sub: 'Share a new cloud region, AI cluster, subsea cable, IXP, or technical trend for verification.', placeholder: 'Trend area, company/programme name, location, date, and source context...' }); return; }
      if ((b = t.closest('a[href^="#sec-"]'))) {
        e.preventDefault();
        var id = b.getAttribute('href').slice(1), el = document.getElementById(id);
        if (id === 'sec-read' && el) el.open = true;
        goSec(id);
      }
    });
  }

  T.loadReg().then(function (ctx) {
    CTX = ctx;
    if (ctx.countries && ctx.countries[0] && ctx.countries[0].Country) COUNTRY = ctx.countries[0].Country;
    TR = (ctx.trends || []).filter(inC).filter(function (r) { return r['Trend ID'] && r.Title; });
    TI = (ctx.trenditems || []).filter(inC).filter(notIll).filter(function (r) { return r['Item ID'] && r.Name; });
    M = compute(); compute2();
    var deep = T.getDeepFind();
    render();
    bind();
    loadChanges();
    if (/^TRD-/i.test(deep)) openTrend(deep);
    else if (/^TI-/i.test(deep)) openItem(deep);
    else if (AREA_SEC[deep]) goSec(AREA_SEC[deep]);
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
