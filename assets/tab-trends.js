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
  var CAP = 8;
  var state = { area: 'all', newsArea: 'all', scope: 'country', newsN: 12, open: {} };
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
  /* A table that shows the first CAP rows and keeps the rest behind a toggle */
  function capTable(key, head, rows) {
    if (rows.length <= CAP) return table(head, rows);
    var open = !!state.open[key];
    return '<div class="tbl-wrap"><table class="dt"><thead><tr>' + head.map(function (h) { return '<th style="cursor:default">' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.slice(0, CAP).join('') + '</tbody>' + (open ? '<tbody>' + rows.slice(CAP).join('') + '</tbody>' : '') + '</table></div>' +
      '<div style="margin-top:8px"><button type="button" class="sbtn" data-more="' + esc(key) + '">' + (open ? 'Show fewer' : 'Show all ' + rows.length) + '</button></div>';
  }
  function bars(list) {
    return list.map(function (b) {
      var w = Math.max(0, Math.min(100, b.pct || 0)); if (b.pct > 0 && w < 1) w = 1;
      return '<div style="display:grid;grid-template-columns:minmax(96px,170px) minmax(60px,1fr) minmax(90px,auto);gap:10px;align-items:center;font-size:13px;margin:6px 0">' +
        '<span>' + b.label + '</span><div class="bar-track"><div class="bar-fill' + (b.cls ? ' ' + b.cls : '') + '" style="width:' + w + '%"></div></div>' +
        '<span class="num" style="text-align:right;color:var(--ink2)">' + esc(b.right) + '</span></div>';
    }).join('');
  }
  function tiles(list) {
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">' + list.map(function (t) {
      return '<div style="padding:8px 10px;background:#FAF7FF;border-radius:5px;border:1px solid #EAE0FA"><div class="lbl" style="font-size:10.5px">' + esc(t[0]) + '</div>' +
        '<div style="font-size:19px;font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">' + esc(t[1]) + '</div>' +
        (t[2] ? '<div style="font-size:11.5px;color:var(--mute)">' + esc(t[2]) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function sub(title, html) { return '<div style="margin-top:14px"><div class="lbl" style="margin-bottom:6px">' + esc(title) + '</div>' + html + '</div>'; }
  function note(s) { return '<p style="margin:8px 0 0;font-size:12px;color:var(--mute);line-height:1.45">' + s + '</p>'; }
  function empty(s) { return '<div class="empty" style="padding:18px 16px;font-size:13.5px">' + esc(s) + '</div>'; }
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
  function itemTable(key, list, kindLabel) {
    if (!list.length) return empty('No ' + kindLabel + ' recorded yet for ' + COUNTRY + '. Research is scheduled; items appear here once verified.');
    return capTable(key, ['Name', 'Company or operator', 'Location', 'Status', 'Announced', 'Live from', 'Size', 'Source'], list.map(function (r) {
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
  function projRows(list) {
    return list.map(function (p) {
      return '<tr><td>' + projLink(p) + '</td><td>' + esc(p.Developer || '—') + '</td><td>' + esc(p.Region || '—') + '</td><td>' + stageChip(p.Stage) +
        '</td><td class="num" style="white-space:nowrap">' + esc(mwTxt(p)) + '</td></tr>';
    });
  }
  var PROJ_HEAD = ['Project', 'Developer', 'Region', 'Stage', 'Headline MW'];
  function basisLine() { return note('Basis: ' + M.N + ' project records in the register as of ' + esc(T.fmtDate(CTX.asof)) + '. Headline MW is the capacity the register treats as the project headline; the basis differs by project and is shown on each project record.'); }

  function panelCloud() {
    var h = '', cl = itemsOf('Cloud demand', ['cloud region']);
    h += sub('Cloud regions', itemTable('cloud-items', cl, 'cloud regions'));
    var hy = M.hyper, tot = sum(hy.map(function (p) { return mwOf(p) || 0; }));
    h += sub('Hyperscale projects in the register', hy.length ?
      tiles([['Hyperscale projects', String(hy.length), 'of ' + M.N + ' in the register'], ['Headline capacity', T.fmtMw(tot), 'sum of headline MW']]) +
      '<div style="margin-top:10px">' + capTable('cloud-hyper', PROJ_HEAD, projRows(hy)) + '</div>' + note('Projects whose developer type is hyperscaler or whose facility type is hyperscale self-build.') + basisLine()
      : empty('No hyperscale projects recorded yet for ' + COUNTRY + '.'));
    return { n: cl.length + hy.length, basis: ITEMS + CALC, html: h };
  }
  function panelAI() {
    var h = '', ai = M.ai, d = M.dens;
    h += sub('AI and high-performance computing projects', ai.length ?
      tiles([['AI and HPC projects', String(ai.length), 'of ' + M.N + ' in the register'], ['Headline capacity', T.fmtMw(sum(ai.map(function (p) { return mwOf(p) || 0; }))), 'sum of headline MW']]) +
      '<div style="margin-top:10px">' + table(PROJ_HEAD, projRows(ai)) + '</div>'
      : empty('No AI or high-performance computing projects recorded yet for ' + COUNTRY + '.'));
    h += sub('Disclosed design rack density', d.n ?
      tiles([['Projects disclosing', d.n + ' of ' + M.N, 'design rack density'], ['Median', fnum(d.median) + ' kW', 'per rack'], ['Highest', fnum(d.max) + ' kW', 'per rack'], ['At or above ' + HIGH_KW + ' kW', String(d.high), 'of ' + d.n + ' disclosing']]) +
      '<div style="margin-top:10px">' + capTable('ai-dens', ['Project', 'kW per rack', 'Cooling type as stated'], d.list.map(function (x) {
        return '<tr><td>' + projLink(x.p) + '</td><td class="num"><b>' + esc(fnum(x.v)) + '</b></td><td>' + esc(has(x.p['Cooling type']) ? x.p['Cooling type'] : 'Not stated') + '</td></tr>';
      })) + '</div>' + note('Design density as published by each developer. Not every developer says whether the figure is typical or the maximum a hall can support.') + basisLine()
      : empty('No project discloses design rack density yet for ' + COUNTRY + '.'));
    var it = itemsOf('AI and high density', ['ai programme', 'ai cluster']);
    h += sub('AI programmes and clusters', itemTable('ai-items', it, 'AI programmes or clusters'));
    return { n: ai.length + it.length, basis: ITEMS + CALC, html: h };
  }
  function panelSov() {
    var it = itemsOf('Data sovereignty', ['sovereign cloud']);
    return { n: it.length, basis: ITEMS, html: sub('Sovereign cloud programmes', itemTable('sov-items', it, 'sovereign cloud programmes')) };
  }
  function panelCooling() {
    var c = M.cool, h = '';
    if (!c.stated) return { n: 0, basis: CALC, html: empty('No project states a cooling type yet for ' + COUNTRY + '.') };
    h += sub('Projects by cooling approach', tiles([['State a cooling type', c.stated + ' of ' + M.N, 'projects'], ['Liquid or hybrid', c.lh + ' of ' + c.stated, 'of those that state one']]) +
      '<div style="margin-top:10px">' + bars(COOL.map(function (k) {
        var b = c.by[k], cls = k === 'Liquid' ? '' : k === 'Hybrid' ? 'blue' : k === 'Air' ? 'warn' : '';
        return { label: esc(k), pct: M.N ? b.n / M.N * 100 : 0, right: b.n + (b.n === 1 ? ' project' : ' projects') + ' · ' + T.fmtMw(b.mw), cls: cls };
      })) + '</div>' + note('Bars show the share of all ' + M.N + ' projects. MW is the sum of headline MW in each group.'));
    var rows = c.rows.filter(function (r) { return r.cls !== 'Not stated'; });
    h += sub('Stated cooling type by project', capTable('cool-rows', ['Project', 'Stated cooling type', 'Class'], rows.map(function (r) {
      return '<tr><td>' + projLink(r.p) + '</td><td>' + esc(r.text) + '</td><td><span class="chip">' + esc(r.cls) + '</span></td></tr>';
    })) + note('Classified from each project\'s stated cooling type. Liquid: direct-to-chip, immersion or liquid. Hybrid: liquid-ready, hybrid or rear-door. Air: air, adiabatic, free cooling, evaporative or chillers. ' +
      (c.by['Not stated'].n ? c.by['Not stated'].n + ' projects state no cooling type. ' : '') + 'Basis: ' + M.N + ' project records, register as of ' + esc(T.fmtDate(CTX.asof)) + '.'));
    return { n: c.stated, basis: CALC, html: h };
  }
  function panelSust() {
    var h = '', pu = M.pue;
    h += sub('Heat reuse plans disclosed', M.heat.length ?
      tiles([['Disclose a heat-reuse statement', M.heat.length + ' of ' + M.N, M.heatPlans + ' describe a plan or option']]) + '<div style="margin-top:10px">' +
      table(['Project', 'Statement as published'], M.heat.map(function (p) { return '<tr><td>' + projLink(p) + '</td><td>' + esc(p['Heat reuse plan']) + '</td></tr>'; })) + '</div>' +
      note('Statements are shown as published. Several describe an option under study rather than a committed scheme.')
      : empty('No project discloses a heat-reuse plan yet for ' + COUNTRY + '.'));
    h += sub('Renewable supply or PPA disclosed', M.ppa.length ?
      tiles([['Disclose renewable supply', M.ppa.length + ' of ' + M.N, 'projects']]) + '<div style="margin-top:10px">' +
      capTable('sust-ppa', ['Project', 'Statement as published'], M.ppa.map(function (p) { return '<tr><td>' + projLink(p) + '</td><td>' + esc(p['Renewable supply or PPA']) + '</td></tr>'; })) + '</div>'
      : empty('No project discloses a renewable supply or PPA yet for ' + COUNTRY + '.'));
    var bk = [['1.15 or lower', function (v) { return v <= 1.15; }], ['1.16 to 1.25', function (v) { return v > 1.15 && v <= 1.25; }], ['Above 1.25', function (v) { return v > 1.25; }]];
    h += sub('Target PUE', pu.n ?
      tiles([['Projects disclosing', pu.n + ' of ' + M.N, 'target PUE'], ['Median', fpue(pu.median), 'target PUE'], ['Lowest', fpue(pu.min), pu.list[0] ? pu.list[0].p.Project : ''], ['Highest', fpue(pu.max), 'target PUE']]) +
      '<div style="margin-top:10px">' + bars(bk.map(function (b) {
        var n = pu.list.filter(function (x) { return b[1](x.v); }).length;
        return { label: esc(b[0]), pct: n / pu.n * 100, right: n + (n === 1 ? ' project' : ' projects'), cls: 'ok' };
      })) + '</div>' + note('Target power usage effectiveness (PUE) as published by each developer. Lower is more efficient. Basis: ' + M.N + ' project records, register as of ' + esc(T.fmtDate(CTX.asof)) + '.')
      : empty('No project discloses a target PUE yet for ' + COUNTRY + '.'));
    return { n: M.heat.length + M.ppa.length + pu.n, basis: CALC, html: h };
  }
  function panelConn() {
    var it = itemsOf('Connectivity', ['subsea cable', 'internet exchange']);
    return { n: it.length, basis: ITEMS, html: sub('Subsea cables and internet exchanges', itemTable('conn-items', it, 'subsea cables or internet exchanges')) };
  }
  function panelLoc() {
    var L = M.loc, h = '';
    if (!L.regions.length || (!L.opTotal && !L.pipeTotal)) return { n: 0, basis: CALC, html: empty('No project capacity recorded yet for ' + COUNTRY + '.') };
    var hubTxt = '';
    if (L.hub) {
      hubTxt = '<p style="margin:0 0 10px;font-size:13.5px;line-height:1.5;color:var(--ink2)"><b>' + esc(L.hub.name) + '</b> is the main hub (' + (L.byMw ? 'most operational MW' : 'most projects, as too few operational sites are recorded to rank by MW') + '). ' +
        (L.hubPipeShare != null ? 'It holds ' + pct(L.hubPipeShare) + ' of pipeline MW' : 'It has no pipeline MW recorded') +
        (L.byMw && L.hubOpShare != null ? ', against ' + pct(L.hubOpShare) + ' of operational MW now' : '') + '. ' +
        (L.outPipe != null ? pct(L.outPipe) + ' of pipeline MW is outside it.' : '') + '</p>';
    }
    var maxPipe = Math.max.apply(null, L.regions.map(function (r) { return r.pipe; }).concat([1]));
    h += sub('MW by region: operational and pipeline', hubTxt + capTable('loc-reg', (L.opSites < 3 ? ['Region', 'Projects', 'Pipeline MW', 'Share of pipeline'] : ['Region', 'Projects', 'Operational MW', 'Pipeline MW', 'Share of operational', 'Share of pipeline']), L.regions.map(function (r) {
      var so = L.opTotal ? r.op / L.opTotal * 100 : 0, sp = L.pipeTotal ? r.pipe / L.pipeTotal * 100 : 0;
      var isHub = L.hub && L.hub.name === r.name;
      var bar = function (v, c) { return '<div style="display:flex;align-items:center;gap:8px;min-width:120px"><div class="bar-track" style="flex:1"><div class="bar-fill' + (c ? ' ' + c : '') + '" style="width:' + Math.max(0, Math.min(100, v)) + '%"></div></div><span class="num" style="font-size:12px">' + pct(v) + '</span></div>'; };
      return '<tr><td><b>' + esc(r.name) + '</b>' + (isHub ? ' <span class="chip brand">Main hub</span>' : '') + '</td><td class="num">' + r.n + '</td>' +
        (L.opSites < 3 ? '' : '<td class="num">' + (r.op ? esc(T.fmtMw(r.op)) : '—') + '</td>') +
        '<td class="num">' + (r.pipe ? esc(T.fmtMw(r.pipe)) : '—') + '</td>' + (L.opSites < 3 ? '' : '<td>' + bar(so, 'ok') + '</td>') + '<td>' + bar(sp, '') + '</td></tr>';
    })) + note('Pipeline is every stage other than operational, leaving out rejected, withdrawn and stalled projects. ' + (L.opSites < 3 ? 'Only ' + L.opSites + (L.opSites === 1 ? ' operational site is' : ' operational sites are') + ' recorded, so the operational split is thin. ' : '') +
      (L.noMw ? L.noMw + ' live projects have no published MW and are not in these totals. ' : '') + 'Basis: ' + M.N + ' project records, register as of ' + esc(T.fmtDate(CTX.asof)) + '.'));
    if (L.years.length) {
      var mx = Math.max.apply(null, L.years.map(function (y) { return y.mw; }).concat([L.noYear, 1]));
      h += sub('Pipeline MW by expected online year', bars(L.years.map(function (y) { return { label: esc(y.y), pct: y.mw / mx * 100, right: T.fmtMw(y.mw) }; })
        .concat(L.noYear ? [{ label: 'Year not stated', pct: L.noYear / mx * 100, right: T.fmtMw(L.noYear) }] : [])));
    }
    return { n: L.regions.length, basis: CALC, html: h };
  }
  var PANELS = {
    'Cloud demand': panelCloud, 'AI and high density': panelAI, 'Data sovereignty': panelSov, 'Cooling shift': panelCooling,
    'Sustainability': panelSust, 'Connectivity': panelConn, 'Location shift': panelLoc
  };
  var PCACHE = null;
  function panels() { if (!PCACHE) { PCACHE = {}; AREAS.forEach(function (a) { PCACHE[a] = PANELS[a](); }); } return PCACHE; }
  function evidenceHtml() {
    var P = panels();
    var h = '<div class="toolbar"><button type="button" class="fchip' + (state.area === 'all' ? ' on' : '') + '" data-area="all">All areas</button>' +
      AREAS.map(function (a) {
        return '<button type="button" class="fchip' + (state.area === a ? ' on' : '') + '" data-area="' + esc(a) + '">' + esc(a) + ' (' + P[a].n + ')</button>';
      }).join('') + '</div>';
    AREAS.forEach(function (a) {
      if (state.area !== 'all' && state.area !== a) return;
      h += '<div class="card" id="ev-' + slug(a) + '" style="margin-bottom:14px;scroll-margin-top:84px">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap"><div><h3 style="margin:0;font-size:16px">' + esc(a) + '</h3>' +
        '<div style="font-size:12.5px;color:var(--mute);margin-top:2px">' + esc(DESC[a]) + '</div></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' + P[a].basis + '</div></div>' + P[a].html + '</div>';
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
    var list = newsList(), rows = list.filter(function (x) { return state.newsArea === 'all' || x.tags.indexOf(state.newsArea) >= 0; });
    var h = '<div class="toolbar"><button type="button" class="fchip' + (state.scope === 'country' ? ' on' : '') + '" data-scope="country">' + esc(COUNTRY) + ' only</button>' +
      '<button type="button" class="fchip' + (state.scope === 'europe' ? ' on' : '') + '" data-scope="europe">Europe</button>' +
      '<span style="width:1px;height:20px;background:var(--line)"></span>' +
      '<button type="button" class="fchip brand' + (state.newsArea === 'all' ? ' on' : '') + '" data-narea="all">All areas (' + list.length + ')</button>' +
      AREAS.map(function (a) {
        var c = list.filter(function (x) { return x.tags.indexOf(a) >= 0; }).length;
        return c ? '<button type="button" class="fchip brand' + (state.newsArea === a ? ' on' : '') + '" data-narea="' + esc(a) + '">' + esc(a) + ' (' + c + ')</button>' : '';
      }).join('') + '<span class="tb-cnt">Showing ' + Math.min(rows.length, state.newsN) + ' of ' + rows.length + '</span></div>';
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

  function trendCard(r) {
    var ok = finding(r), ill = dsBucket(r['Data status']) === 'ill', dir = ok ? fmtDir(r.Direction) : null, linked = ok ? parseLinked(r['Linked IDs']) : [];
    var kf = ok && has(r['Key figure']) ? txt(r['Key figure']) : '';
    return '<div class="tcard" id="' + esc(r['Trend ID']) + '">' +
      '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
      '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(r['Trend ID']) + '</span>' +
      (r['Trend area'] ? '<span class="chip brand">' + esc(r['Trend area']) + '</span>' : '') + '</div>' + (ok || ill ? dsBadge(r) : '<span class="chip warn">Pending review</span>') + '</div>' +
      '<h3>' + esc(r.Title) + '</h3>' +
      (ok ? '<p>' + esc(txt(r['What is happening'])) + '</p>' :
        '<div style="background:#FAFAFC;border:1px dashed #CBCBD2;border-radius:5px;padding:10px 12px;font-size:13px;color:var(--ink2)">Finding pending review — live evidence for this trend is in 7.2.' +
        (AREAS.indexOf(r['Trend area']) >= 0 ? ' <button type="button" class="chip lnk" data-jump="' + esc(r['Trend area']) + '">See the evidence →</button>' : '') + '</div>') +
      (kf ? '<div style="background:#F8F5FF;border-left:3px solid var(--brand);padding:8px 10px;border-radius:0 5px 5px 0;font-size:12.5px;color:#231438"><b>Key figure:</b> ' + esc(kf) + '</div>' : '') +
      (dir || (ok && has(r.Confidence)) ? '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
        (dir ? '<span class="chip ' + dir.c + '">' + esc(dir.t) + '</span>' + (has(r.Since) ? '<span style="font-size:12px;color:var(--mute)">' + esc(/^since/i.test(r.Since) ? r.Since : 'Since ' + r.Since) + '</span>' : '') : '') +
        (ok && has(r.Confidence) ? '<span class="chip">' + esc(r.Confidence) + ' confidence</span>' : '') + '</div>' : '') +
      (linked.length ? '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center"><span style="font-size:11.5px;color:var(--mute)">Evidence:</span>' + chips(linked) + '</div>' : '') +
      '<div class="tcard-foot"><span>' + (has(r['Last reviewed']) ? 'Reviewed ' + esc(T.fmtDate(r['Last reviewed'])) : 'Not yet reviewed') + '</span>' +
      '<button type="button" class="sbtn" data-open-trend="' + esc(r['Trend ID']) + '">Full detail →</button></div></div>';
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

    h += '<div class="sec" id="sec-7-1" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.1 Trend board</h2><p>One card per trend, in the order they matter for ' + esc(COUNTRY) + '. Open a card for every field.</p></div>' +
      (rows.length ? '<div class="cards-2">' + rows.map(trendCard).join('') + '</div>' : empty('No trends recorded yet for ' + COUNTRY + '. Research is scheduled; trends appear here once reviewed.')) + '</div>';

    h += '<div class="sec" id="sec-7-2" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.2 Evidence by trend</h2><p>Recorded items plus figures calculated from the project register</p></div><div id="ev-wrap">' + evidenceHtml() + '</div></div>';

    var meTxt = pt('T10-ME-DESIGN'), facts = designFacts();
    h += '<div class="sec" id="sec-7-3" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.3 What it means for M&amp;E design</h2><p>How each trend changes the mechanical and electrical design brief</p></div>' +
      (meTxt ? '<div class="spot"><p>' + esc(meTxt) + '</p></div>' : '') + implRows('M&E design implication', 'Design implication', 'Implication pending review', 'Design implications for each trend appear here once reviewed. The calculated design facts below are live.') +
      (facts.length ? '<div style="margin-top:14px"><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><span class="lbl">Design facts</span>' + CALC + '</div>' +
        '<div class="cards-3">' + facts.map(function (f) {
          return '<div class="tcard"><div class="lbl">' + esc(f[0]) + '</div><h3>' + esc(f[1]) + '</h3><p>' + esc(f[2]) + '</p>' +
            '<div class="tcard-foot"><span>' + CALC + '</span><button type="button" class="chip lnk" data-jump="' + esc(f[3]) + '">7.2 ' + esc(f[3]) + ' →</button></div></div>';
        }).join('') + '</div></div>' : '') + '</div>';

    var etTxt = pt('T10-ETHOS');
    h += '<div class="sec" id="sec-7-4" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.4 What it means for Ethos</h2><p>Where each trend opens work for Ethos</p></div>' +
      (etTxt ? '<div class="spot"><p>' + esc(etTxt) + '</p></div>' : '') + implRows('Ethos implication', 'Implication for Ethos', 'Implication pending review', 'Business implications for each trend appear here once reviewed.') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><a class="sbtn" href="opportunities.html">Tab 13 Opportunities and tenders →</a><a class="sbtn" href="clients.html">Tab 10 Clients and prospects →</a></div></div>';

    h += '<div class="sec" id="sec-7-5" style="scroll-margin-top:84px"><div class="sec-hd"><h2>7.5 Latest signals</h2><p>News tagged to a trend area by keyword, newest first</p></div><div id="news-wrap">' + newsHtml() + '</div></div>';

    var ns = sourcesCount();
    h += '<div class="card" style="margin-top:8px"><div class="lbl" style="margin-bottom:6px">How to read this page</div>' +
      '<p style="margin:0 0 8px;font-size:13px;line-height:1.55;color:var(--ink2)">Read top to bottom: the trend board first, then the evidence behind each trend, then what it means for M&amp;E design and for Ethos, then the latest news. Figures marked <b>Calculated from register</b> are worked out from the project records on this site, not taken from a single publication. Written judgement is labelled as such. A trend without a finding is shown as pending review rather than filled in. Click a project, a source or an evidence ID to see where it comes from.</p>' +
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
    root.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var b;
      if ((b = t.closest('[data-area]'))) { state.area = b.getAttribute('data-area'); document.getElementById('ev-wrap').innerHTML = evidenceHtml(); return; }
      if ((b = t.closest('[data-jump]'))) { jump(b.getAttribute('data-jump')); return; }
      if ((b = t.closest('[data-more]'))) { var k = b.getAttribute('data-more'); state.open[k] = !state.open[k]; document.getElementById('ev-wrap').innerHTML = evidenceHtml(); return; }
      if ((b = t.closest('[data-open-trend]'))) { openTrend(b.getAttribute('data-open-trend')); return; }
      if ((b = t.closest('[data-open-item]'))) { openItem(b.getAttribute('data-open-item')); return; }
      if ((b = t.closest('[data-src]'))) { T.openSourceModal(b.getAttribute('data-src'), CTX); return; }
      if ((b = t.closest('[data-scope]'))) { state.scope = b.getAttribute('data-scope'); state.newsN = 12; state.newsArea = 'all'; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
      if ((b = t.closest('[data-narea]'))) { state.newsArea = b.getAttribute('data-narea'); state.newsN = 12; document.getElementById('news-wrap').innerHTML = newsHtml(); return; }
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
    if (AREAS.indexOf(deep) >= 0) state.area = deep;
    render();
    bind();
    if (/^TRD-/i.test(deep)) openTrend(deep);
    else if (/^TI-/i.test(deep)) openItem(deep);
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
