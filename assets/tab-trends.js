/* Tab 7 · Trends (Spain). Judgement rows from Trends, factual rows from TrendItems, figures calculated from Projects. */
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
  function mwOf(p) { return T.num(p['Headline MW']); }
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
  function isPipe(p) { return !isOp(p) && !isOut(p); }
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
    return String(s || '').split(/[;,\s]+/).map(function (x) { return x.trim(); }).filter(function (x) { return /^(ES-\d|R\d|FIG-|S\d|INV-|SER-|TND-|OPP-|ACC-|RSK-|TRD-|TI-|N-[A-Z]{2}-|A\d)/i.test(x); });
  }
  function linkHref(id) {
    var q = '#find=' + encodeURIComponent(id);
    if (/^ES-\d/i.test(id)) return 'pipeline.html' + q;
    if (/^R\d/i.test(id)) return 'policy.html' + q;
    if (/^FIG-|^N-/i.test(id)) return 'energy.html';
    if (/^INV-/i.test(id)) return 'investment.html';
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
    return '<a href="pipeline.html#find=' + encodeURIComponent(p.ID) + '"><b>' + esc(p.Project || p.ID) + '</b></a>' +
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
      return '<a class="tr-dot' + (x.v >= HIGH_KW ? ' hi' : '') + '" href="pipeline.html#find=' + encodeURIComponent(x.p.ID) + '" style="left:' + pos + '%;top:' + (9 + lane * pitch) + 'px" aria-label="' + esc((x.p.Project || x.p.ID) + ', ' + fnum(x.v) + ' kW per rack') + '" data-tip-title="' +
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
  /* Project bars by headline MW, coloured by stage (same colours as Tabs 2 and 3) */
  function projBars(list, aria) {
    var withMw = list.filter(function (p) { return mwOf(p) != null && mwOf(p) > 0; }).sort(function (a, b) { return mwOf(b) - mwOf(a); }), top = withMw.slice(0, 8), seen = {};
    if (!top.length) return line('No project in this group has a published MW yet.');
    var rows = top.map(function (p) {
      seen[stageKey(p.Stage)] = stageCol(p.Stage);
      return { label: '<a href="pipeline.html#find=' + encodeURIComponent(p.ID) + '">' + esc(p.Project || p.ID) + '</a>', v: mwOf(p), show: T.fmtMw(mwOf(p)), color: stageCol(p.Stage),
        tt: p.Project || p.ID, tm: T.fmtMw(mwOf(p)), tip: [p.Stage || 'Stage not stated', p.Developer || '', p.Region || ''].filter(Boolean).join(' · ') };
    });
    return hbars(rows, aria) + legend(Object.keys(seen).map(function (k) { return [k, seen[k]]; })) +
      (withMw.length > 8 ? '<p class="tr-fn">Top 8 of ' + withMw.length + ' projects with a published MW. The rest are in the table.</p>' : '') +
      (list.length > withMw.length ? '<p class="tr-fn">' + (list.length - withMw.length) + ' without a published MW are not drawn.</p>' : '');
  }

  function panelCloud() {
    var cl = itemsOf('Cloud demand', ['cloud region']), hy = M.hyper, tot = sum(hy.map(function (p) { return mwOf(p) || 0; })), h;
    if (!hy.length && !cl.length) return { n: 0, compact: true, line: 'No hyperscale projects or cloud regions recorded yet for ' + COUNTRY + '. Research is scheduled; items appear here once verified.' };
    h = knums([[String(hy.length), 'hyperscale projects'], [T.fmtMw(tot), 'headline capacity'], [String(cl.length), 'cloud regions recorded']]);
    h += hy.length ? slab('Largest hyperscale projects by headline MW') + projBars(hy, 'Headline MW of the largest hyperscale projects, coloured by stage') +
      more('all ' + hy.length + ' hyperscale projects', table(PROJ_HEAD, projRows(hy))) : line('No hyperscale projects recorded yet for ' + COUNTRY + '.');
    h += slab('Recorded cloud regions') + itemsBlock(cl, 'cloud regions');
    return { n: cl.length + hy.length, basis: ITEMS + CALC, foot: foot(), tip: DESC['Cloud demand'] + ' Hyperscale projects are those whose developer type is hyperscaler or whose facility type is hyperscale self-build. ' + BASIS(),
      title: hy.length ? hy.length + ' hyperscale projects add up to ' + T.fmtMw(tot) : cl.length + ' cloud ' + (cl.length === 1 ? 'region' : 'regions') + ' recorded', html: h };
  }
  function panelAI() {
    var ai = M.ai, d = M.dens, it = itemsOf('AI and high density', ['ai programme', 'ai cluster']), h = '';
    if (!ai.length && !d.n && !it.length) return { n: 0, compact: true, line: 'No AI projects or disclosed rack densities recorded yet for ' + COUNTRY + '. Research is scheduled; items appear here once verified.' };
    var kn = [[String(ai.length), 'AI and HPC projects'], [T.fmtMw(sum(ai.map(function (p) { return mwOf(p) || 0; }))), 'headline capacity']];
    if (d.n) kn.push([d.n + ' of ' + M.N, 'disclose rack density'], [fnum(d.median) + ' kW', 'median per rack'], [String(d.high), 'at or above ' + HIGH_KW + ' kW']);
    h += knums(kn);
    h += slab('Design rack density, kW per rack') + (d.n ? dotPlot(true) + '<p class="tr-fn">' + d.n + ' of ' + M.N + ' projects disclose; median ' + fnum(d.median) + ' kW; highest ' + fnum(d.max) + ' kW. Dots at or above ' + HIGH_KW + ' kW are dark.</p>' +
      more('the ' + d.n + ' projects that disclose', table(['Project', 'kW per rack', 'Cooling type as stated'], d.list.map(function (x) {
        return '<tr><td>' + projLink(x.p) + '</td><td class="num"><b>' + esc(fnum(x.v)) + '</b></td><td>' + esc(has(x.p['Cooling type']) ? x.p['Cooling type'] : 'Not stated') + '</td></tr>';
      }))) : line('No project discloses design rack density yet for ' + COUNTRY + '.'));
    h += slab('AI and high-performance computing projects by headline MW') + (ai.length ? projBars(ai, 'Headline MW of AI and HPC projects, coloured by stage') +
      more('all ' + ai.length + ' AI and HPC projects', table(PROJ_HEAD, projRows(ai))) : line('No AI or high-performance computing projects recorded yet for ' + COUNTRY + '.'));
    h += slab('AI programmes and clusters') + itemsBlock(it, 'AI programmes or clusters');
    return { n: ai.length + it.length, basis: ITEMS + CALC, foot: foot(), tip: DESC['AI and high density'] + ' Design density is as published by each developer; not every developer says whether the figure is typical or the maximum a hall can support. ' + BASIS(),
      title: d.n ? 'Median design density is ' + fnum(d.median) + ' kW per rack; ' + d.high + ' of ' + d.n + ' disclosing projects plan for ' + HIGH_KW + ' kW or more' : ai.length + ' AI or HPC projects; none discloses rack density yet', html: h };
  }
  function panelItems(area, kind, noun, title) {
    var it = itemsOf(area, kind);
    if (!it.length) return { n: 0, compact: true, line: 'No ' + noun + ' recorded yet for ' + COUNTRY + '. Research is scheduled; items appear here once verified.' };
    return { n: it.length, basis: ITEMS, tip: DESC[area], title: it.length + ' ' + noun + ' recorded', html: itemsBlock(it, noun) };
  }
  function panelSov() { return panelItems('Data sovereignty', ['sovereign cloud'], 'sovereign cloud programmes'); }
  function panelConn() { return panelItems('Connectivity', ['subsea cable', 'internet exchange'], 'subsea cables or internet exchanges'); }
  function panelCooling() {
    var c = M.cool, h;
    if (!c.stated) return { n: 0, compact: true, line: 'No project states a cooling type yet for ' + COUNTRY + '.' };
    h = knums([[c.stated + ' of ' + M.N, 'state a cooling type'], [c.lh + ' of ' + c.stated, 'liquid or hybrid'], [T.fmtMw(c.by.Liquid.mw + c.by.Hybrid.mw), 'headline MW, liquid or hybrid']]);
    h += slab('Share of all ' + M.N + ' projects') + coolStack(true);
    h += slab('Headline MW by cooling class') + hbars(COOL.filter(function (k) { return c.by[k].n; }).map(function (k) {
      var b = c.by[k]; return { label: esc(CLAB[k] || k), v: b.mw, show: T.fmtMw(b.mw), color: CCOL[k], tt: CLAB[k] || k, tm: T.fmtMw(b.mw), tip: b.n + (b.n === 1 ? ' project' : ' projects') + ' in this class.' };
    }), 'Headline MW by cooling class');
    var rows = c.rows.filter(function (r) { return r.cls !== 'Not stated'; });
    h += more('the ' + rows.length + ' stated cooling types', table(['Project', 'Stated cooling type', 'Class'], rows.map(function (r) {
      return '<tr><td>' + projLink(r.p) + '</td><td>' + esc(r.text) + '</td><td><span class="chip">' + esc(r.cls) + '</span></td></tr>';
    })));
    return { n: c.stated, basis: CALC, foot: foot(), title: c.lh + ' of ' + c.stated + ' projects that state a cooling type use liquid or hybrid (' + pct(c.lh / c.stated * 100) + ')',
      tip: DESC['Cooling shift'] + ' Classified from each project\'s stated cooling type. Liquid: direct-to-chip, immersion or liquid. Hybrid: liquid-ready, hybrid or rear-door. Air: air, adiabatic, free cooling, evaporative or chillers. ' +
        (c.by['Not stated'].n ? c.by['Not stated'].n + ' projects state no cooling type. ' : '') + 'Bars show the share of all ' + M.N + ' projects; MW is the sum of headline MW in each group. ' + BASIS(), html: h };
  }
  function panelSust() {
    var pu = M.pue, N = M.N, h;
    if (!M.heat.length && !M.ppa.length && !pu.n) return { n: 0, compact: true, line: 'No project discloses a heat-reuse plan, renewable supply or target PUE yet for ' + COUNTRY + '.' };
    var disc = function (label, n, what) { return { label: esc(label), v: n, show: n + ' of ' + N, color: BLUE, tt: label, tm: n + ' of ' + N + ' projects', tip: pct(N ? n / N * 100 : 0) + ' of project records ' + what + '.' }; };
    h = slab('How many projects disclose') + hbars([disc('Heat-reuse statement', M.heat.length, 'carry a heat-reuse statement'), disc('Renewable supply', M.ppa.length, 'state a renewable supply or PPA'), disc('Target PUE', pu.n, 'state a target PUE')], 'Projects disclosing heat reuse, renewable supply and target PUE, out of ' + N, N);
    var bk = [['1.15 or lower', function (v) { return v <= 1.15; }], ['1.16 to 1.25', function (v) { return v > 1.15 && v <= 1.25; }], ['Above 1.25', function (v) { return v > 1.25; }]];
    if (pu.n) {
      h += slab('Target PUE bands, median ' + fpue(pu.median)) + hbars(bk.map(function (b) {
        var n = pu.list.filter(function (x) { return b[1](x.v); }).length;
        return { label: esc(b[0]), v: n, show: n + (n === 1 ? ' project' : ' projects'), color: '#12B76A', tt: 'Target PUE ' + b[0], tm: n + (n === 1 ? ' project' : ' projects'), tip: 'Of ' + pu.n + ' projects that state a target PUE. Lower is more efficient.' };
      }), 'Projects by target PUE band, median ' + fpue(pu.median), pu.n) + '<p class="tr-fn">Median ' + fpue(pu.median) + '; lowest ' + fpue(pu.min) + (pu.list[0] ? ' (' + esc(pu.list[0].p.Project) + ')' : '') + '; highest ' + fpue(pu.max) + '.</p>';
    } else h += line('No project discloses a target PUE yet for ' + COUNTRY + '.');
    if (M.heat.length) h += more('the ' + M.heat.length + ' heat-reuse statements', table(['Project', 'Statement as published'], M.heat.map(function (p) { return '<tr><td>' + projLink(p) + '</td><td>' + esc(p['Heat reuse plan']) + '</td></tr>'; })));
    if (M.ppa.length) h += more('the ' + M.ppa.length + ' renewable-supply statements', table(['Project', 'Statement as published'], M.ppa.map(function (p) { return '<tr><td>' + projLink(p) + '</td><td>' + esc(p['Renewable supply or PPA']) + '</td></tr>'; })));
    return { n: M.heat.length + M.ppa.length + pu.n, basis: CALC, foot: foot(), tip: DESC['Sustainability'] + ' Statements are shown as published; several describe an option under study rather than a committed scheme (' + M.heatPlans + ' of ' + M.heat.length + ' heat-reuse statements describe a plan or option). Target PUE is power usage effectiveness as published by each developer; lower is more efficient. ' + BASIS(),
      title: 'Heat reuse ' + M.heat.length + ' of ' + N + ', renewable supply ' + M.ppa.length + ' of ' + N + ', target PUE ' + pu.n + ' of ' + N + ' projects', html: h };
  }
  function panelLoc() {
    var L = M.loc, h;
    if (!L.regions.length || (!L.opTotal && !L.pipeTotal)) return { n: 0, compact: true, line: 'No project capacity recorded yet for ' + COUNTRY + '.' };
    var kn = [];
    if (L.hub) kn.push([L.hub.name, 'main hub'], [pct(L.hubPipeShare), 'of pipeline MW is in the hub'], [pct(L.outPipe), 'of pipeline MW is outside it']);
    else kn.push([T.fmtMw(L.pipeTotal), 'pipeline MW']);
    h = knums(kn);
    if (L.pipeTotal) h += slab('Pipeline MW by region') + regionBars(8);
    else h += line('No pipeline MW recorded yet for ' + COUNTRY + '.');
    var yc = yearCols();
    if (yc) h += slab('Pipeline MW by expected online year') + yc;
    h += more('the ' + L.regions.length + ' regions in a table', table((L.opSites < 3 ? ['Region', 'Projects', 'Pipeline MW', 'Share of pipeline'] : ['Region', 'Projects', 'Operational MW', 'Pipeline MW', 'Share of operational', 'Share of pipeline']), L.regions.map(function (r) {
      var so = L.opTotal ? r.op / L.opTotal * 100 : 0, sp = L.pipeTotal ? r.pipe / L.pipeTotal * 100 : 0;
      var isHub = L.hub && L.hub.name === r.name;
      var bar = function (v, c) { return '<div style="display:flex;align-items:center;gap:8px;min-width:120px"><div class="bar-track" style="flex:1"><div class="bar-fill' + (c ? ' ' + c : '') + '" style="width:' + Math.max(0, Math.min(100, v)) + '%"></div></div><span class="num" style="font-size:12px">' + pct(v) + '</span></div>'; };
      return '<tr><td><b>' + esc(r.name) + '</b>' + (isHub ? ' <span class="chip brand">Main hub</span>' : '') + '</td><td class="num">' + r.n + '</td>' +
        (L.opSites < 3 ? '' : '<td class="num">' + (r.op ? esc(T.fmtMw(r.op)) : '—') + '</td>') +
        '<td class="num">' + (r.pipe ? esc(T.fmtMw(r.pipe)) : '—') + '</td>' + (L.opSites < 3 ? '' : '<td>' + bar(so, 'ok') + '</td>') + '<td>' + bar(sp, '') + '</td></tr>';
    })));
    return { n: L.regions.length, basis: CALC, foot: foot(), title: L.hub ? L.hub.name + ' is the main hub' + (L.hubPipeShare != null ? ' with ' + pct(L.hubPipeShare) + ' of pipeline MW' : '') : 'Where the pipeline is',
      tip: DESC['Location shift'] + (L.hub ? ' The main hub is the region with ' + (L.byMw ? 'the most operational MW' : 'the most projects, as too few operational sites are recorded to rank by MW') + (L.byMw && L.hubOpShare != null ? '; it holds ' + pct(L.hubOpShare) + ' of operational MW now' : '') + '.' : '') +
        ' Pipeline is every stage other than operational, leaving out rejected, withdrawn and stalled projects. ' + (L.opSites < 3 ? 'Only ' + L.opSites + (L.opSites === 1 ? ' operational site is' : ' operational sites are') + ' recorded, so the operational split is thin. ' : '') +
        (L.noMw ? L.noMw + ' live projects have no published MW and are not in these totals. ' : '') + BASIS(), html: h };
  }
  var PANELS = {
    'Cloud demand': panelCloud, 'AI and high density': panelAI, 'Data sovereignty': panelSov, 'Cooling shift': panelCooling,
    'Sustainability': panelSust, 'Connectivity': panelConn, 'Location shift': panelLoc
  };
  var PCACHE = null;
  function panels() { if (!PCACHE) { PCACHE = {}; AREAS.forEach(function (a) { PCACHE[a] = PANELS[a](); }); } return PCACHE; }
  function firstArea() {
    var P = panels();
    for (var i = 0; i < AREAS.length; i++) if (P[AREAS[i]].n > 0) return AREAS[i];
    return AREAS[0];
  }
  function evidenceHtml() {
    var P = panels();
    var h = '<div class="toolbar tr-sel" role="group" aria-label="Choose a trend area">' + AREAS.map(function (a) {
      return '<button type="button" class="fchip' + (state.area === a ? ' on' : '') + '" aria-pressed="' + (state.area === a) + '" data-area="' + esc(a) + '">' + esc(a) + ' (' + P[a].n + ')</button>';
    }).join('') + '<button type="button" class="fchip' + (state.area === 'all' ? ' on' : '') + '" aria-pressed="' + (state.area === 'all') + '" data-area="all">All areas</button></div>';
    AREAS.forEach(function (a) {
      if (state.area !== 'all' && state.area !== a) return;
      var p = P[a], id = ' id="ev-' + slug(a) + '" style="scroll-margin-top:84px"';
      if (p.compact) { h += '<div class="tr-mini"' + id + '><b>' + esc(a) + '</b><span>' + esc(p.line) + '</span></div>'; return; }
      h += '<div' + id + '>' + ccard({ label: '7.2 ' + a, tip: p.tip, title: p.title, body: p.html, chips: p.basis, foot: p.foot }) + '</div>';
    });
    return h;
  }
  /* ---------- 7.5 news ---------- */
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

  /* ---------- page ---------- */
  function sortedTrends() {
    return TR.slice().sort(function (a, b) {
      return (parseInt(a['Rank on page'], 10) || 99) - (parseInt(b['Rank on page'], 10) || 99) || AREAS.indexOf(a['Trend area']) - AREAS.indexOf(b['Trend area']);
    });
  }
  function finding(r) { return dsBucket(r['Data status']) !== 'ill' && has(r['What is happening']); }
  function implText(r, col) { return dsBucket(r['Data status']) !== 'ill' && has(r[col]) ? txt(r[col]) : ''; }

  function trendTile(r) {
    var ok = finding(r), ill = dsBucket(r['Data status']) === 'ill', dir = ok ? fmtDir(r.Direction) : null, area = AREAS.indexOf(r['Trend area']) >= 0 ? r['Trend area'] : '';
    var kf = ok && has(r['Key figure']) ? txt(r['Key figure']) : '', n = area ? panels()[area].n : null;
    return '<div class="tr-tile" id="' + esc(r['Trend ID']) + '" role="button" tabindex="0" data-open-trend="' + esc(r['Trend ID']) + '" aria-label="' + esc('Open detail: ' + r.Title) + '">' +
      '<div class="tr-tt">' + (r['Trend area'] ? '<span class="chip brand">' + esc(r['Trend area']) + '</span>' : '<span></span>') + (ok ? dsBadge(r) : '') + '</div>' +
      '<h3>' + esc(r.Title) + '</h3>' +
      '<div class="tr-tm">' + (dir ? '<span class="chip ' + dir.c + '">' + esc(dir.t) + '</span>' : '<span class="chip ill">Awaiting review</span>') + '</div>' +
      (ok ? '<p class="tr-clamp">' + esc(txt(r['What is happening'])) + '</p>' : '') +
      (kf ? '<div class="tr-kf"><b>Key figure:</b> ' + esc(kf) + '</div>' : '') +
      '<div class="tr-tf">' + (n != null ? '<span class="tr-ev">' + (n ? n + (n === 1 ? ' evidence item' : ' evidence items') : 'No evidence yet') + '</span>' : '<span></span>') +
      (area ? '<button type="button" class="sbtn" data-jump="' + esc(area) + '" aria-label="' + esc('Evidence for ' + area) + '">Evidence →</button>' : '') + '</div></div>';
  }

  function implRows(col, label, emptyMsg, noneMsg) {
    var rows = sortedTrends();
    if (!rows.length) return empty('No trends recorded yet for ' + COUNTRY + '. Research is scheduled; trends appear here once reviewed.');
    var withVal = rows.filter(function (r) { return implText(r, col); }), blank = rows.length - withVal.length;
    var muted = function (m) { return '<p style="margin:8px 0 0;font-size:13px;color:var(--mute);line-height:1.45">' + esc(m) + '</p>'; };
    if (!withVal.length) return muted(noneMsg);
    return '<div class="tbl-wrap"><table class="dt"><thead><tr><th style="cursor:default">Trend</th><th style="cursor:default">' + esc(label) + '</th></tr></thead><tbody>' + withVal.map(function (r) {
      var t = implText(r, col);
      return '<tr><td style="min-width:200px"><span class="chip brand">' + esc(r['Trend area'] || 'Trend') + '</span><div style="font-weight:600;margin-top:4px">' + esc(r.Title) + '</div></td>' +
        '<td style="min-width:260px">' + esc(t) + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (blank ? muted(blank + (blank === 1 ? ' more trend pending review.' : ' more trends pending review.')) : '');
  }

  function designFacts() {
    var d = M.dens, c = M.cool, p = M.pue, f = [];
    if (d.n) f.push(['Median design rack density', fnum(d.median) + ' kW per rack', 'Highest ' + fnum(d.max) + ' kW; ' + d.n + ' of ' + M.N + ' projects disclose.', 'AI and high density']);
    if (c.stated) f.push(['Liquid or hybrid cooling', c.lh + ' of ' + c.stated + ' projects', pct(c.lh / c.stated * 100) + ' of projects that state a cooling type.', 'Cooling shift']);
    if (p.n) f.push(['Median target PUE', fpue(p.median), 'Lowest ' + fpue(p.min) + '; ' + p.n + ' of ' + M.N + ' projects disclose.', 'Sustainability']);
    return f;
  }

  function kpis() {
    var rows = TR, fnd = rows.filter(finding), srcd = fnd.filter(function (r) { return dsBucket(r['Data status']) === 'sourced'; }).length;
    var drafts = fnd.filter(function (r) { return dsBucket(r['Data status']) === 'draft'; }).length;
    var dirs = fnd.map(function (r) { return fmtDir(r.Direction); }).filter(Boolean);
    var grow = dirs.filter(function (x) { return x.t === '↑ growing'; }).length, steady = dirs.filter(function (x) { return x.t === '→ steady'; }).length, fade = dirs.filter(function (x) { return x.t === '↓ fading'; }).length;
    var d = M.dens, L = M.loc, h = '<div class="kpi-grid">';
    h += '<div class="kpi ok-accent" data-tip-title="Trends with sourced findings" data-tip="Trends whose finding is backed by a published source, out of the seven areas tracked. Written judgements and trends not yet reviewed are counted separately.">' +
      '<div class="lbl">Sourced findings</div><div class="kpi-val">' + srcd + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + AREAS.length + '</span></div>' +
      '<div class="kpi-sub">' + drafts + ' written ' + (drafts === 1 ? 'judgement' : 'judgements') + ' · ' + Math.max(0, AREAS.length - fnd.length) + ' awaiting review</div>' +
      '<div class="kpi-foot"><a href="#sec-7-1">7.1 Trend board →</a></div></div>';
    h += '<div class="kpi brand-accent" data-tip-title="Growing trends" data-tip="Trends whose latest review marks the direction as growing. Steady and fading trends are shown on the cards but not counted here.">' +
      '<div class="lbl">Growing trends</div><div class="kpi-val">' + (dirs.length ? grow + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + dirs.length + '</span>' : '—') + '</div>' +
      '<div class="kpi-sub">' + (dirs.length ? steady + ' steady · ' + fade + ' fading' : 'Awaiting first review') + '</div>' +
      '<div class="kpi-foot"><a href="#sec-7-1">7.1 Trend board →</a></div></div>';
    h += '<div class="kpi warn-accent" data-tip-title="High-density projects" data-tip="Projects that disclose a design rack density of ' + HIGH_KW + ' kW per rack or more, out of the projects that disclose a density at all. Projects that do not disclose are not counted.">' +
      '<div class="lbl">High-density projects</div><div class="kpi-val">' + (d.n ? d.high + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + d.n + ' disclosing</span>' : '—') + '</div>' +
      '<div class="kpi-sub">' + (d.n ? HIGH_KW + ' kW per rack or more · ' + d.n + ' of ' + M.N + ' projects disclose' : 'No project discloses rack density yet') + '</div>' +
      '<div class="kpi-foot"><button type="button" class="chip lnk" data-jump="AI and high density">7.2 AI and high density →</button></div></div>';
    h += '<div class="kpi brand-accent" data-tip-title="Pipeline outside the main hub" data-tip="Share of pipeline capacity (headline MW of projects that are not operational and not rejected, withdrawn or stalled) located outside the main hub. The hub is the region with the most operational MW; where fewer than three operational sites are recorded it is the region with the most projects. Compared with the same share of operational MW.">' +
      '<div class="lbl">Pipeline outside the main hub</div><div class="kpi-val">' + (L.outPipe != null ? pct(L.outPipe) : '—') + '</div>' +
      '<div class="kpi-sub">' + (L.outPipe != null ? 'of pipeline MW sits outside ' + esc(L.hub.name) : 'No pipeline MW recorded yet') + '</div>' +
      '<div class="kpi-foot"><span>' + (L.outPipe != null ? (L.byMw && L.outOp != null ? pct(L.outOp) + ' of operational MW' : 'Operational split too thin to compare (' + L.opSites + ' ' + (L.opSites === 1 ? 'site' : 'sites') + ')') : '') + '</span>' +
      '<button type="button" class="chip lnk" data-jump="Location shift">7.2 Location →</button></div></div>';
    return h + '</div>';
  }

  /* AT A GLANCE: three compact charts */
  function glance() {
    var c = M.cool, d = M.dens, L = M.loc, cards = [];
    cards.push(ccard({ label: 'Cooling', upd: false, tip: 'Each project\'s stated cooling type is classed as Liquid, Hybrid, Air, stated but unclear, or not stated. The bar shows the share of all ' + M.N + ' project records, register as of ' + T.fmtDate(CTX.asof) + '.',
      title: 'How new halls will be cooled',
      body: c.stated ? coolStack(false) + '<p class="tr-fn">' + c.stated + ' of ' + M.N + ' state a cooling type; ' + c.lh + ' are liquid or hybrid.</p>' : line('No project states a cooling type yet for ' + COUNTRY + '.'),
      foot: '<span></span>' + jlink('Cooling shift', '7.2 Cooling shift →') }));
    cards.push(ccard({ label: 'Rack density', upd: false, tip: 'Design rack density in kW per rack, as published by each developer. Projects that do not disclose are not plotted. The dashed line marks ' + HIGH_KW + ' kW.',
      title: 'Disclosed rack density',
      body: d.n ? dotPlot(false) + '<p class="tr-fn">' + d.n + ' of ' + M.N + ' projects disclose; median ' + fnum(d.median) + ' kW.</p>' : line('No project discloses design rack density yet for ' + COUNTRY + '.'),
      foot: '<span></span>' + jlink('AI and high density', '7.2 AI and high density →') }));
    cards.push(ccard({ label: 'Pipeline', upd: false, tip: 'Pipeline MW is the headline MW of projects that are not operational and not rejected, withdrawn or stalled, summed by region. The main hub is the region with the most operational MW (or the most projects where fewer than three operational sites are recorded).',
      title: 'Where the pipeline is going',
      body: L.pipeTotal > 0 ? regionBars(6) : line('No pipeline MW recorded yet for ' + COUNTRY + '.'),
      foot: '<span></span>' + jlink('Location shift', '7.2 Location →') }));
    return '<div class="sec" id="sec-glance" style="scroll-margin-top:84px"><div class="sec-hd tr-gh"><div><div class="lbl">At a glance<span class="upd"><span class="ud"></span>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h2>What is changing in ' + esc(COUNTRY) + '\'s data-centre design</h2></div></div><div class="tr-grid3">' + cards.join('') + '</div></div>';
  }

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
    var root = document.getElementById('tab-app'), rows = sortedTrends(), fnd = TR.filter(finding).length;
    var calc = [M.hyper.length, M.ai.length || M.dens.n, M.cool.stated, M.heat.length + M.ppa.length + M.pue.n, M.loc.opTotal + M.loc.pipeTotal].filter(Boolean).length;
    var lead = pt('T10-HEADER') || 'How cloud, AI, sovereignty, cooling, sustainability, connectivity and location shifts are reshaping ' + COUNTRY + '\'s data-centre market — with the evidence and what each means for M&E design and Ethos.';
    var h = '<div class="pg-hd"><div><div class="pg-kicker"><span class="lbl">Tab 7 · ' + esc(COUNTRY) + '</span>' +
      '<span class="chip ' + (fnd ? 'srcd' : 'info') + '">' + fnd + (fnd === 1 ? ' finding' : ' findings') + ' · ' + calc + ' calculated</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Trends</h1><p class="pg-sub">' + esc(lead) + '</p></div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button></div></div>';
    h += kpis();

    h += glance();

    h += '<div class="sec" id="sec-7-1" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.1 Trend board</h2><p>One tile per trend, in the order they matter for ' + esc(COUNTRY) + '. Open a tile for every field.</p></div>' +
      (rows.length ? (fnd ? '' : '<p class="tr-line">Written findings for these trends are being prepared and reviewed; the evidence below is live.</p>') + '<div class="tr-tiles">' + rows.map(trendTile).join('') + '</div>' :
        empty('No trends recorded yet for ' + COUNTRY + '. Research is scheduled; trends appear here once reviewed.')) + '</div>';

    h += '<div class="sec" id="sec-7-2" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.2 Evidence by trend</h2><p>One area at a time: a chart first, the detail behind a toggle</p></div><div id="ev-wrap">' + evidenceHtml() + '</div></div>';

    var meTxt = pt('T10-ME-DESIGN'), facts = designFacts();
    h += '<div class="sec" id="sec-7-3" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.3 What it means for M&amp;E design</h2><p>How each trend changes the mechanical and electrical design brief</p></div>' +
      (meTxt ? '<div class="spot"><p>' + esc(meTxt) + '</p></div>' : '') + implRows('M&E design implication', 'Design implication', 'Implication pending review', 'Design implications for each trend appear here once reviewed. The calculated design facts below are live.') +
      (facts.length ? '<div style="margin-top:14px"><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><span class="lbl">Design facts</span>' + CALC + '</div>' +
        '<div class="kpi-grid tr-k3">' + facts.map(function (f) {
          return '<div class="kpi brand-accent"><div class="lbl">' + esc(f[0]) + '</div><div class="kpi-val" style="font-size:24px">' + esc(f[1]) + '</div><div class="kpi-sub">' + esc(f[2]) + '</div>' +
            '<div class="kpi-foot"><span></span>' + jlink(f[3], '7.2 ' + f[3] + ' →') + '</div></div>';
        }).join('') + '</div></div>' : '') + '</div>';

    var etTxt = pt('T10-ETHOS');
    h += '<div class="sec" id="sec-7-4" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.4 What it means for Ethos</h2><p>Where each trend opens work for Ethos</p></div>' +
      (etTxt ? '<div class="spot"><p>' + esc(etTxt) + '</p></div>' : '') + implRows('Ethos implication', 'Implication for Ethos', 'Implication pending review', 'Business implications for each trend appear here once reviewed.') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><a class="sbtn" href="opportunities.html">Tab 13 Opportunities and tenders →</a><a class="sbtn" href="clients.html">Tab 10 Clients and prospects →</a></div></div>';

    h += '<div class="sec" id="sec-7-5" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.5 Latest signals</h2><p>News tagged to a trend area by keyword, newest first</p></div><div id="news-wrap">' + newsHtml() + '</div></div>';

    var ns = sourcesCount();
    h += '<div class="card" style="margin-top:8px"><div class="lbl" style="margin-bottom:6px">How to read this page</div>' +
      '<p style="margin:0 0 8px;font-size:13px;line-height:1.55;color:var(--ink2)">Charts and figures marked <b>Calculated from register</b> are worked out from the project records on this site, and written judgement is labelled as such; a trend with no finding shows as awaiting review. Click a project, a source or an evidence ID to see where it comes from.</p>' +
      '<p style="margin:0;font-size:12px;color:var(--mute)">Sources: ' + ns + ' distinct source ' + (ns === 1 ? 'reference' : 'references') + ' behind the records shown (project filings, independent reports and recorded items). <a href="sources.html">Open Tab 16 Sources →</a></p></div>';

    root.innerHTML = h;
  }

  /* ---------- modals ---------- */
  function jump(area) {
    state.area = area;
    var w = document.getElementById('ev-wrap'); if (w) w.innerHTML = evidenceHtml();
    var el = document.getElementById('ev-' + slug(area)) || document.getElementById('sec-7-2');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function openTrend(id) {
    var r = TR.filter(function (x) { return x['Trend ID'] === id; })[0];
    if (!r) return;
    var ok = finding(r), dir = fmtDir(r.Direction), linked = parseLinked(r['Linked IDs']);
    var acts = [];
    if (AREAS.indexOf(r['Trend area']) >= 0) acts.push({ label: 'Open the evidence in 7.2 →', pri: true, onClick: function () { T.closeModal(); jump(r['Trend area']); } });
    if (ok) acts.push({ label: 'Copy summary', onClick: function (ev, b) { T.copyText(r['Trend ID'] + ' — ' + r.Title + ': ' + txt(r['What is happening']) + (has(r['Key figure']) ? '\nKey figure: ' + txt(r['Key figure']) : ''), b, '✓ Copied'); } });
    T.openModal({
      kicker: 'Trend · ' + r['Trend ID'] + (r['Trend area'] ? ' · ' + r['Trend area'] : ''),
      title: r.Title,
      badgesHtml: (ok || dsBucket(r['Data status']) === 'ill' ? dsBadge(r) : '<span class="chip warn">Pending review</span>') + (dir ? ' <span class="chip ' + dir.c + '">' + esc(dir.t) + '</span>' : ''),
      kv: [
        ['Trend area', r['Trend area']],
        ['What is happening', ok ? txt(r['What is happening']) : 'Finding pending review. Live evidence for this trend is in 7.2.'],
        ['Key figure', ok && has(r['Key figure']) ? txt(r['Key figure']) : ''],
        ['Direction', dir ? dir.t + (has(r.Since) ? ' (' + r.Since + ')' : '') : ''],
        ['Design implication', implText(r, 'M&E design implication')],
        ['Ethos implication', implText(r, 'Ethos implication')],
        ['Evidence', linked.length ? chips(linked) : '', true],
        ['Confidence', has(r.Confidence) ? r.Confidence : ''],
        ['Notes', has(r.Notes) ? r.Notes : ''],
        ['Last reviewed', has(r['Last reviewed']) ? T.fmtDate(r['Last reviewed']) : '']
      ],
      actions: acts
    });
  }
  function showItem(r) {
    var sid = r['Source ID'], url = /^https?:/.test(r['Source URL'] || '') ? r['Source URL'] : '', acts = [];
    if (url) acts.push({ label: 'Open source ↗', href: url, ext: true, pri: true });
    else if (sid) acts.push({ label: 'Inspect source ' + sid, pri: true, onClick: function () { T.openSourceModal(sid, CTX); } });
    T.openModal({
      kicker: 'Trend item · ' + r['Item ID'] + (r.Kind ? ' · ' + r.Kind : ''), title: r.Name,
      badgesHtml: (r.Status ? '<span class="chip">' + esc(r.Status) + '</span> ' : '') + (has(r.Confidence) ? '<span class="chip">' + esc(r.Confidence) + ' confidence</span>' : ''),
      kv: [['Company or operator', r['Company / operator']], ['Location', r.Location], ['Announced', has(r['Announced date']) ? T.fmtDate(r['Announced date']) : ''],
        ['Live from', has(r['Live from'] || r['Live date']) ? T.fmtDate(r['Live from'] || r['Live date']) : ''], ['Size', has(r.Size) ? r.Size + (has(r.Unit) ? ' ' + r.Unit : '') : ''],
        ['As of', has(r['As of']) ? T.fmtDate(r['As of']) : ''], ['Last checked', has(r['Last checked']) ? T.fmtDate(r['Last checked']) : ''],
        ['Evidence', parseLinked(r['Linked IDs']).length ? chips(parseLinked(r['Linked IDs'])) : '', true], ['Notes', has(r.Notes) ? r.Notes : '']],
      actions: acts
    });
  }
  function openItem(id) {
    var r = TI.filter(function (x) { return x['Item ID'] === id; })[0];
    if (r) showItem(r);
  }

  function csv() {
    var rows = sortedTrends();
    T.downloadCsv('ethos-' + COUNTRY.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-trends.csv',
      ['Trend ID', 'Trend area', 'Title', 'What is happening', 'Key figure', 'Direction', 'Since', 'Linked IDs', 'M&E design implication', 'Ethos implication', 'Data status', 'Confidence', 'Last reviewed'],
      rows.map(function (r) {
        var ok = finding(r);
        return [r['Trend ID'], r['Trend area'], r.Title, ok ? txt(r['What is happening']) : '', ok ? txt(r['Key figure']) : '', ok ? r.Direction : '', ok ? r.Since : '', ok ? r['Linked IDs'] : '',
          implText(r, 'M&E design implication'), implText(r, 'Ethos implication'), r['Data status'], r.Confidence, r['Last reviewed']];
      }));
  }

  function bind() {
    var root = document.getElementById('tab-app');
    root.addEventListener('keydown', function (e) {
      var t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t && t.classList && t.classList.contains('tr-tile')) { e.preventDefault(); openTrend(t.getAttribute('data-open-trend')); }
    });
    root.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b;
      if ((b = t.closest('[data-area]'))) { state.area = b.getAttribute('data-area'); document.getElementById('ev-wrap').innerHTML = evidenceHtml(); return; }
      if ((b = t.closest('[data-jump]'))) { jump(b.getAttribute('data-jump')); return; }
      if ((b = t.closest('[data-open-trend]'))) { openTrend(b.getAttribute('data-open-trend')); return; }
      if ((b = t.closest('[data-open-item]'))) { openItem(b.getAttribute('data-open-item')); return; }
      if ((b = t.closest('[data-src]'))) { T.openSourceModal(b.getAttribute('data-src'), CTX); return; }
      if ((b = t.closest('[data-scope]'))) { state.scope = b.getAttribute('data-scope'); state.newsN = 6; state.newsArea = 'all'; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if ((b = t.closest('[data-narea]'))) { state.newsArea = b.getAttribute('data-narea'); state.newsN = 6; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if (t.closest('[data-newsmore]')) { state.newsN += 12; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if (t.closest('#btn-csv')) { csv(); return; }
      if ((b = t.closest('a[href^="#sec-"]'))) {
        e.preventDefault();
        var el = document.getElementById(b.getAttribute('href').slice(1)); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  T.loadReg().then(function (ctx) {
    CTX = ctx;
    TR = (ctx.trends || []).filter(inC).filter(function (r) { return r['Trend ID'] && r.Title; });
    TI = (ctx.trenditems || []).filter(inC).filter(notIll).filter(function (r) { return r['Item ID'] && r.Name; });
    M = compute();
    var deep = T.getDeepFind();
    state.area = AREAS.indexOf(deep) >= 0 ? deep : firstArea();
    render();
    bind();
    if (/^TRD-/i.test(deep)) openTrend(deep);
    else if (/^TI-/i.test(deep)) openItem(deep);
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
