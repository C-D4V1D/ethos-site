/* Tab 8 Delivery environment (internal code T11). Built 18 Dec 2026.
   Facts: Projects (cost per MW, contractors), MarketSeries (lead times, salaries, cost index, Europe capex range),
   Figures Topic "Delivery", PolicyRules (codes, professional practice), Assumptions A02, Firms.
   Judgement: DeliveryFactors (one row per area, NotebookLM through Review). Never shows placeholder numbers. */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var CODES = { ES: 'Spain' };
  var CODE = String((document.body && document.body.getAttribute('data-country')) || 'ES').toUpperCase();
  var COUNTRY = CODES[CODE] || 'Spain';
  var AREAS = ['Build cost', 'Cost inflation', 'Equipment lead times', 'Skilled labour', 'Contractors', 'Codes and standards', 'Language and documents', 'Salaries'];
  var AREA_SEC = { 'Build cost': 'sec-8-1', 'Cost inflation': 'sec-8-1', 'Equipment lead times': 'sec-8-2', 'Skilled labour': 'sec-8-3', 'Salaries': 'sec-8-3',
    'Contractors': 'sec-8-4', 'Codes and standards': 'sec-8-5', 'Language and documents': 'sec-8-6' };
  var SECS = [['sec-8-0', 'Areas'], ['sec-8-1', '8.1 Cost to build'], ['sec-8-2', '8.2 Lead times'], ['sec-8-3', '8.3 Labour & salaries'], ['sec-8-4', '8.4 Contractors'],
    ['sec-8-5', '8.5 Design rules'], ['sec-8-6', '8.6 Documents'], ['sec-8-7', '8.7 Implications']];
  var RATING = {
    'Easier than European average': { s: 'Easier', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' },
    'Similar to European average': { s: 'Similar', bg: '#F4F4F5', fg: '#3A3A3F', bd: '#D0D0D4', bs: 'solid' },
    'Harder than European average': { s: 'Harder', bg: '#FFFAEB', fg: '#B54708', bd: '#FEC84B', bs: 'solid' },
    'Not yet assessed': { s: 'Not yet assessed', bg: '#FFFFFF', fg: '#626266', bd: '#B8B8BC', bs: 'dashed' } };
  var CONTRACTOR_TYPES = ['Main contractor', 'M&E contractor', 'Electrical contractor'];
  var ROLE_FIELDS = ['Main contractor', 'M&E designer', 'Architect', 'Structural engineer', 'Project manager'];
  var CODE_CATS = ['Design codes & standards', 'Fire & building code', 'Data centre standard'], DOC_CATS = ['Professional practice & documents', 'Professional sign-off'];
  var CTX = null, M = null, CHG = null;

  /* ---------- helpers ---------- */
  var MISSING = /^(not (stated|published|disclosed|available|specified|confirmed|known)\b.*|unknown|tbd|tbc|to be confirmed|n\/a|na|none|[—–-])$/i;
  function has(v) { var s = String(v == null ? '' : v).trim(); return s !== '' && !MISSING.test(s); }
  function numIn(v) {
    if (!has(v)) return null;
    var m = /-?\d+(?:[.,]\d+)?/.exec(String(v).replace(/(\d),(\d{3})\b/g, '$1$2'));
    var x = m ? parseFloat(m[0].replace(',', '.')) : NaN;
    return isFinite(x) ? x : null;
  }
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
  function median(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(b.length / 2); return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function fnum(x, d) { return x == null || !isFinite(x) ? '—' : Number(x).toLocaleString('en-GB', { maximumFractionDigits: d == null ? 1 : d }); }
  function feur(x) { return x == null ? '—' : '€' + Math.round(x).toLocaleString('en-GB'); }
  function fold(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function inC(r) { return !r.Country || r.Country === COUNTRY || r.Country === 'All' || r.Country === CODE; }
  function notIll(r) { return !/illustrat/i.test(r['Data status'] || ''); }
  function isEarly(p) { return /early signal|estimate/i.test(String(p._mw_cert || '')); }
  function mwOf(p) { return isEarly(p) ? null : T.num(p['Headline MW']); }
  function isOp(p) { return /^operational/i.test(p.Stage || ''); }
  function isOut(p) { return /rejected|withdrawn|stalled/i.test(p.Stage || ''); }
  function isBuilding(p) { return /construction/i.test(p.Stage || ''); }
  function tip(s) { return '<details class="tw"><summary class="ti" aria-label="What does this mean?">i</summary><span class="tb" role="tooltip">' + esc(s) + '</span></details>'; }
  function tipR(s) { return '<details class="tw r"><summary class="ti" aria-label="What does this mean?">i</summary><span class="tb" role="tooltip">' + esc(s) + '</span></details>'; }
  function asofParts() { var m = /(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(String(CTX.asof || '')); return m ? { d: m[1], t: m[2] || '' } : { d: '', t: '' }; }
  function updTxt() { var a = asofParts(); return a.d ? T.fmtDate(a.d) + (a.t ? ' · ' + a.t + ' UTC' : '') : ''; }
  function upd() { return '<span class="upd"><span class="ud"></span>Updated ' + esc(updTxt()) + '</span>'; }
  function th(label, t, right) { return '<th>' + esc(label) + (t ? (right ? tipR(t) : tip(t)) : '') + '</th>'; }
  function tbl(heads, rows) { return '<div class="tbl-wrap"><table class="dt"><thead><tr>' + heads.map(function (h) { return th(h[0], h[1], h[2]); }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; }
  function clk(html, key, title) { return '<button type="button" class="t7-clk" data-proof="' + key + '" data-tip-title="' + esc(title) + '" data-tip-action="Click for the records behind this number">' + html + '</button>'; }
  function mo(label, html) { return '<details class="t7-more"><summary><span class="s">Show ' + esc(label) + '</span><span class="h">Hide ' + esc(label) + '</span></summary><div class="t7-mb">' + html + '</div></details>'; }
  function sect(o) {
    return '<section class="card t7-sec t8-sec" id="' + o.id + '"><div class="t7-sh"><div class="lbl">' + esc(o.label) + (o.tip ? tip(o.tip) : '') + '</div><div class="t7-shr">' + (o.chips || '') + upd() + '</div></div>' +
      '<h2 class="t7-h">' + o.title + '</h2>' + (o.lead ? '<p class="t7-lead">' + o.lead + '</p>' : '') + o.body + (o.src ? '<div class="t7-src">' + o.src + '</div>' : '') + '</section>';
  }
  function sub(label, t) { return '<div class="lbl t7-sub">' + esc(label) + (t ? tip(t) : '') + '</div>'; }
  function pending(what, when) { return '<div class="t8-pend"><span class="t8-pi" aria-hidden="true"></span><div><b>Being researched.</b> ' + esc(what) + (when ? ' <span class="t7-mute">' + esc(when) + '</span>' : '') + '</div></div>'; }
  function txt(s) { return T.resolveTokens(String(s == null ? '' : s).replace(/\{calc:[^{}]*\}/g, '—'), CTX); }
  function pt(id) { var t = T.getPageText(id, CTX, ''); return t && !/\{|—/.test(t) ? t : ''; }
  var CALC = '<span class="chip brand">Calculated from register</span>';
  var PUB_SHORT = { 'Boletín Oficial del Estado': 'BOE', 'Boletín Oficial del Estado (SEPE)': 'BOE (SEPE)', 'Boletín Oficial de la Comunidad de Madrid': 'BOCM', 'Red Eléctrica (REE)': 'REE', 'Red Eléctrica': 'REE', 'Instituto Nacional de Estadística': 'INE' };
  var DOM_NAMES = [[/(^|\.)boe\.es$/, 'BOE'], [/(^|\.)bocm\.es$/, 'BOCM'], [/(^|\.)bde\.es$/, 'Banco de España'], [/(^|\.)ine\.es$/, 'INE'], [/mineco\.gob\.es$/, 'Ministerio de Economía'], [/transportes\.gob\.es$|fomento\.gob\.es$/, 'Ministerio de Transportes'], [/^ec\.europa\.eu$/, 'Eurostat'], [/europa\.eu$/, 'European Commission'], [/(^|\.)ree\.es$/, 'REE'], [/linesight\.com$|infogram\.com$/, 'Linesight']];
  function srcRec(sid) { return sid && CTX && CTX.bySrc ? CTX.bySrc[String(sid).split(/[,; ]+/)[0]] : null; }
  function pubLabel(sid) {
    var x = srcRec(sid); if (!x) return '';
    var p = String(x.Publisher || '').trim(); if (PUB_SHORT[p]) return PUB_SHORT[p];
    if (/^BOE\b/.test(p)) return 'BOE'; if (/^BOCM\b/.test(p)) return 'BOCM';
    var dom = p && /\.[a-z]{2,}$/i.test(p) ? p : (function () { try { return new URL(x.URL).hostname; } catch (e) { return ''; } })();
    if (!p || dom === p) { dom = String(dom).replace(/^www\./, ''); for (var i = 0; i < DOM_NAMES.length; i++) if (DOM_NAMES[i][0].test(dom)) return DOM_NAMES[i][1]; return dom || String(x.Title || '').slice(0, 30); }
    return p.length > 28 ? p.slice(0, 26) + '…' : p;
  }
  /* source link: publisher name, dotted underline, opens the source in the Proof panel (same look as Tab 4) */
  function srcChip(sid) {
    var x = srcRec(sid); if (!x) return '';
    var id = String(sid).split(/[,; ]+/)[0];
    return '<button type="button" class="t8-srcl" data-src="' + esc(id) + '" data-tip-title="' + esc(x.Title || id) + '" data-tip="' + esc([x.Publisher, x.Tier, x['Date published'] ? 'published ' + x['Date published'] : ''].filter(Boolean).join(' · ')) + '" data-tip-action="Click for the source and the values it backs">' + esc(pubLabel(id)) + '</button>' + (x.Tier ? '<span class="t7-mute"> · ' + esc(x.Tier) + '</span>' : '');
  }
  /* source of one value: the checked evidence first, then the record's own Source ID */
  function sidOf(tab, id, rec, field) {
    var e = CTX && CTX.byEv && CTX.byEv[tab + '|' + id], f = e && e[field || 'Value'];
    return (Array.isArray(f) && f[2]) || (e && e._src) || (rec && rec['Source ID']) || '';
  }
  function srcOf(tab, id, rec, field) { return srcChip(sidOf(tab, id, rec, field)); }
  function srcList(items) {
    var seen = {}, out = [];
    var by = {}, order = [];
    items.forEach(function (it) { var sid = sidOf(it[0], it[1], it[2], it[3]); sid = String(sid || '').split(/[,; ]+/)[0]; if (sid && !seen[sid] && srcRec(sid)) { seen[sid] = 1; var l = pubLabel(sid); if (!by[l]) { by[l] = []; order.push(l); } by[l].push(sid); } });
    order.forEach(function (l) {
      var ids = by[l];
      if (ids.length === 1) out.push(srcChip(ids[0]).replace(/<span class="t7-mute"> · T\d<\/span>$/, ''));
      else out.push('<button type="button" class="t8-srcl" data-srcs="' + esc(ids.join(',')) + '" data-tip-title="' + esc(l) + '" data-tip="' + esc(ids.map(function (i) { return (srcRec(i) || {}).Title || i; }).join(' · ')) + '" data-tip-action="Click for the ' + ids.length + ' sources">' + esc(l) + ' (' + ids.length + ')</button>');
    });
    return out.join(' · ');
  }
  /* clickable value: dotted underline, opens its proof (quote, source, review) */
  function valBtn(html, tab, id, field) { return '<button type="button" class="t8-clk" data-val="' + esc(tab + '|' + id + '|' + (field || 'Value')) + '" data-tip-title="Proof" data-tip-action="Click for the source and the exact words checked">' + html + '</button>'; }
  function projA(p) { return '<a href="pipeline.html?card=' + encodeURIComponent(p.ID) + '">' + esc(p.Project || p.ID) + '</a> <span class="mono t7-mute" style="font-size:11px">' + esc(p.ID) + '</span>'; }
  function ratingChip(r) { var c = RATING[r] || RATING['Not yet assessed']; return '<span class="t8-rate" style="background:' + c.bg + ';color:' + c.fg + ';border:1px ' + c.bs + ' ' + c.bd + '">' + esc(c.s) + '</span>'; }
  function nextRunTxt() { return 'Each value appears here once it has been sourced and checked against its source.'; }

  /* ---------- calculations ---------- */
  function msBy(series) { return (CTX.marketseries || []).filter(inC).filter(function (r) { return r.Series === series; }); }
  function msVal(r) { return numIn(r.Value); }
  /* a series row as {k, v, lo, hi, top, r}: a published range (Range low / Range high) is kept as a range;
     v is the single value, or the midpoint of the range (used only to sort and to place bars) */
  function msItem(r) {
    // a published range wins over a single value (an older single value may be a midpoint someone worked out)
    var v = msVal(r), lo = numIn(r['Range low']), hi = numIn(r['Range high']), rg = lo != null && hi != null;
    if (rg) v = null;
    // one end of a range on its own is not shown as a value: it waits for the other end
    return { k: r.Key, v: rg ? (lo + hi) / 2 : v, lo: rg ? lo : null, hi: rg ? hi : null, rg: rg, top: rg ? hi : v, r: r,
      fld: rg ? 'Range low' : (msVal(r) == null && lo != null ? 'Range low' : msVal(r) == null && hi != null ? 'Range high' : 'Value') };
  }
  function msShow(x, f) { return x.rg ? f(x.lo) + '–' + f(x.hi) : f(x.v); }
  function geoTag(r) {
    var g = String(r.Geography || '').trim();
    return g && g !== 'Country' ? ' <span class="t8-geo" data-tip-title="' + esc(g === 'Europe' ? 'European benchmark' : g + ' benchmark') + '" data-tip="No figure for this country alone is published; this is the ' + esc(g === 'Europe' ? 'European' : g.toLowerCase()) + ' figure for the same equipment size.">' + esc(g === 'Europe' ? 'Europe' : g) + '</span>' : '';
  }
  function figsDelivery() { return (CTX.figures || []).filter(inC).filter(function (f) { return f.Topic === 'Delivery'; }); }
  function compute() {
    var o = {}, P = (CTX.projects || []).filter(inC);
    o.P = P; o.N = P.length;
    // 8.1 build cost per MW (confirmed/reported MW only; published vs estimated capex kept apart)
    // per MW of IT load: active projects only (stalled/withdrawn and non-IT-MW projects excluded to match European range and A02)
    o.costStalled = P.filter(function (p) { return isOut(p) && numIn(p['Capex (€ m)']) != null && numIn(p['IT MW']) != null; }).length;
    o.cost = P.filter(function (p) { return !isOut(p); }).map(function (p) {
      var c = numIn(p['Capex (€ m)']), mw = isEarly(p) ? null : numIn(p['IT MW']), st = String(p['Capex status (published / estimated)'] || '');
      return { p: p, capex: c, mw: mw, v: c != null && mw ? c / mw : null, pub: /^publish/i.test(st), st: st };
    }).filter(function (x) { return x.v != null && x.v > 0; }).sort(function (a, b) { return a.v - b.v; });
    o.costNoIt = P.filter(function (p) { return !isOut(p) && numIn(p['Capex (€ m)']) != null && numIn(p['IT MW']) == null; }).length;
    o.costPub = o.cost.filter(function (x) { return x.pub; });
    o.costBasis = o.costPub.length >= 3 ? o.costPub : o.cost;
    o.costMed = median(o.costBasis.map(function (x) { return x.v; }));
    var lo = msBy('Capex per MW IT, European range').filter(function (r) { return /low/i.test(r.Key); })[0], hi = msBy('Capex per MW IT, European range').filter(function (r) { return /high/i.test(r.Key); })[0];
    o.eu = lo && hi && msVal(lo) != null && msVal(hi) != null ? { lo: msVal(lo), hi: msVal(hi), sid: lo['Source ID'] || hi['Source ID'], rows: [lo, hi] } : null;
    var a02 = (CTX.assumptions || []).filter(function (a) { return a['Assumption ID'] === 'A02'; })[0];
    o.a02 = a02 && numIn(a02['Value used']) != null ? { v: numIn(a02['Value used']), r: a02 } : null;
    // cost index and inflation
    o.cci = msBy('Construction cost index').map(function (r) { return { k: r.Key, v: msVal(r), r: r }; }).sort(function (a, b) { return String(a.k).localeCompare(String(b.k)); });
    o.cciN = o.cci.filter(function (x) { return x.v != null; }).length;
    var F = figsDelivery();
    o.figs = F;
    o.infl = F.filter(function (f) { return /^construction cost change/i.test(f.Figure || ''); });
    o.inflTotal = o.infl.filter(function (f) { return /total/i.test(f.Scope || ''); })[0] || null;
    o.labour = F.filter(function (f) { return !/^construction cost change/i.test(f.Figure || ''); });
    // 8.2 lead times
    o.lead = msBy('Equipment lead time').map(msItem);
    o.leadN = o.lead.filter(function (x) { return x.v != null; }).length;
    o.leadMax = o.lead.filter(function (x) { return x.v != null; }).sort(function (a, b) { return b.top - a.top; })[0] || null;
    var trafo = o.lead.filter(function (x) { return /transformer/i.test(x.k) && x.v != null; })[0];
    o.trafo = trafo || null;
    o.orderEarly = [];
    if (trafo) {
      var now = new Date(), horizon = new Date(now.getTime() + trafo.top * 7 * 864e5);   // the longer end of a range: ordering early is the safe side
      o.orderEarly = P.filter(function (p) {
        if (isOp(p) || isOut(p) || isBuilding(p)) return false;
        var d = /^(\d{4}-\d{2}(?:-\d{2})?)/.exec(String(p['Construction start date'] || ''));
        if (d) { var dt = new Date(d[1].length === 7 ? d[1] + '-01' : d[1]); return dt <= horizon; }
        var y = numIn(p['Expected online (year)']); return y != null && y <= now.getFullYear() + 2;
      }).sort(function (a, b) { return (mwOf(b) || 0) - (mwOf(a) || 0); });
    }
    // 8.3 salaries
    o.sal = msBy('Engineer salary, gross per year').map(msItem);
    o.salN = o.sal.filter(function (x) { return x.v != null; }).length;
    // 8.4 firms matched to project role text
    var FR = (CTX.firms || []).filter(inC).filter(notIll).filter(function (f) { return f['Firm ID'] && f.Name; });
    FR.forEach(function (f) {
      var names = [f.Name].concat(String(f.Aliases || '').split(';')).map(function (s) { return fold(s).trim(); }).filter(function (s) { return s.length >= 3; });
      f._hits = [];
      P.forEach(function (p) {
        ROLE_FIELDS.forEach(function (rf) {
          var t = fold(p[rf]); if (!t) return;
          var hit = names.some(function (n) { var i = t.indexOf(n); if (i < 0) return false; var a = t.charAt(i - 1), b = t.charAt(i + n.length); return !/[a-z0-9]/.test(a) && !/[a-z0-9]/.test(b); });
          if (hit) f._hits.push({ p: p, role: rf });
        });
      });
      var seen = {}; f._projects = f._hits.filter(function (h) { if (seen[h.p.ID]) return false; seen[h.p.ID] = 1; return true; }).map(function (h) { return h.p; });
      f._mw = sum(f._projects.map(function (p) { return mwOf(p) || 0; }));
      f._roles = Array.from(new Set(f._hits.map(function (h) { return h.role; })));
    });
    o.firms = FR;
    o.contractors = FR.filter(function (f) { return CONTRACTOR_TYPES.indexOf(f['Firm type']) >= 0; }).sort(function (a, b) { return b._projects.length - a._projects.length || b._mw - a._mw || String(a.Name || '').localeCompare(String(b.Name || '')); });
    o.activeContractors = o.contractors.filter(function (f) { return f._projects.length > 0; });
    o.marketContractors = o.contractors.filter(function (f) { return f._projects.length === 0; });
    o.designers = FR.filter(function (f) { return CONTRACTOR_TYPES.indexOf(f['Firm type']) < 0; }).sort(function (a, b) { return b._projects.length - a._projects.length || b._mw - a._mw || String(a.Name || '').localeCompare(String(b.Name || '')); });
    o.withContractor = P.filter(function (p) { return has(p['Main contractor']); }).length;
    // 8.5 / 8.6 rules and language
    var R = (CTX.rules || []).filter(inC);
    o.codes = R.filter(function (r) { return CODE_CATS.indexOf(r.Category) >= 0; });
    o.docs = R.filter(function (r) { return DOC_CATS.indexOf(r.Category) >= 0; });
    var c0 = (CTX.countries || []).filter(function (c) { return c.Country === COUNTRY; })[0] || (CTX.countries || [])[0] || {};
    o.languages = has(c0.Languages) ? String(c0.Languages) : '';
    // judgement rows
    o.areas = AREAS.map(function (a) {
      var r = (CTX.deliveryfactors || []).filter(inC).filter(function (x) { return x.Area === a; })[0] || null;
      return { area: a, r: r };
    });
    o.assessed = o.areas.filter(function (x) { return x.r && RATING[x.r.Rating] && x.r.Rating !== 'Not yet assessed'; }).length;
    return o;
  }
  function areaEvidence(a) {
    switch (a) {
      case 'Build cost': return M.costBasis.length ? { v: '€' + fnum(M.costMed) + ' m', s: 'median per MW · ' + M.costBasis.length + ' projects', k: 'cost', n: M.cost.length } : null;
      case 'Cost inflation': return M.inflTotal && has(M.inflTotal.Value) ? { v: fnum(numIn(M.inflTotal.Value)) + '%', s: 'over 12 months', k: 'infl', n: M.infl.filter(function (f) { return has(f.Value); }).length } : null;
      case 'Equipment lead times': return M.leadMax ? { v: fnum(M.leadMax.top, 0) + ' weeks', s: 'longest: ' + M.leadMax.k, k: 'lead', n: M.leadN } : null;
      case 'Skilled labour': var n = M.labour.filter(function (f) { return has(f.Value); }).length; return n ? { v: n + ' facts', s: 'labour evidence recorded', k: 'labour', n: n } : null;
      case 'Contractors': return M.contractors.length ? { v: String(M.activeContractors.length || M.contractors.length), s: M.activeContractors.length ? ('on tracked projects' + (M.marketContractors.length ? ' · +' + M.marketContractors.length + ' in market' : '')) : 'contractors tracked in market', k: 'contr', n: M.activeContractors.length || M.contractors.length } : null;
      case 'Codes and standards': return M.codes.length ? { v: String(M.codes.length), s: M.codes.length === 1 ? 'rule recorded' : 'rules recorded', k: 'codes', n: M.codes.length } : null;
      case 'Language and documents': return (M.docs.length || M.languages) ? { v: M.docs.length ? String(M.docs.length) : M.languages.split(/[(,;]/)[0].trim(), s: M.docs.length ? 'rules recorded' : 'official language; sign-off rules being researched', k: 'docs', n: M.docs.length + (M.languages ? 1 : 0) } : null;
      case 'Salaries': return M.salN ? { v: M.salN + ' of ' + M.sal.length, s: 'roles with a salary', k: 'sal', n: M.salN } : null;
    }
    return null;
  }

  /* ---------- header ---------- */
  function headline() {
    var t = pt('T11-HEADER'); if (t) return t;
    if (M.costBasis.length >= 3 && M.eu) {
      var pos = M.costMed < M.eu.lo ? 'below' : M.costMed > M.eu.hi ? 'above' : 'within';
      return 'Building here costs a median €' + fnum(M.costMed) + ' m per MW of IT load, ' + pos + ' the European range';
    }
    if (M.costBasis.length >= 3) return 'Building here costs a median €' + fnum(M.costMed) + ' m per MW of IT load on published budgets';
    return 'What it takes to build and design data centres in ' + COUNTRY;
  }
  function proofLine() {
    var b = [];
    if (M.costBasis.length) b.push(clk('<b>' + M.costBasis.length + ' projects</b>', 'cost', 'Projects with a budget and MW') + ' with a ' + (M.costBasis === M.costPub ? 'published' : 'published or estimated') + ' budget and stated IT MW give the cost per MW');
    if (M.eu) b.push('the European range is ' + clk('<b>€' + fnum(M.eu.lo) + '–' + fnum(M.eu.hi) + ' m</b>', 'eu', 'European range') + ' per MW of IT load');
    if (M.activeContractors.length) b.push(clk('<b>' + M.activeContractors.length + ' contractors</b>', 'contr', 'Contractors named on projects') + ' are named on ' + M.withContractor + ' of ' + M.N + ' projects' + (M.marketContractors.length ? ' (plus ' + M.marketContractors.length + ' active in market)' : ''));
    return b.length ? cap(b.join('; ')) + '.' : '';
  }
  function kpi(o) {
    return '<div class="kpi ' + o.acc + ' t7-kpi"><div class="lbl">' + esc(o.label) + (o.right ? tipR(o.tip) : tip(o.tip)) + '</div><div class="kpi-val">' + (o.key ? clk(o.val, o.key, o.label) : o.val) + (o.unit ? ' <span class="t7-u">' + esc(o.unit) + '</span>' : '') + '</div>' +
      '<div class="kpi-sub">' + o.sub + '</div><div class="kpi-foot">' + (o.chip || '<span></span>') + '<a href="#' + o.sec + '">' + esc(o.link) + ' →</a></div></div>';
  }
  function kpis() {
    var h = '<div class="kpi-grid">';
    h += kpi({ acc: 'brand-accent', label: 'Build cost per MW', key: M.costBasis.length ? 'cost' : '', val: M.costBasis.length ? '€' + fnum(M.costMed) + ' m' : '—', unit: M.costBasis.length ? 'per MW' : '', sec: 'sec-8-1', link: '8.1',
      tip: 'Median of each project’s budget divided by its MW of IT load, the same basis as the European range and the register’s A02 assumption. Published budgets are used when at least three projects publish one; projects that state only grid or facility MW, and early-signal MW, are left out.',
      sub: M.costBasis.length ? M.costBasis.length + ' of ' + M.N + ' projects' + (M.eu ? ' · Europe €' + fnum(M.eu.lo) + '–' + fnum(M.eu.hi) + ' m' : '') : 'No project has both a budget and IT MW yet', chip: CALC });
    var it = M.inflTotal && has(M.inflTotal.Value) ? numIn(M.inflTotal.Value) : null;
    h += kpi({ acc: 'warn-accent', label: 'Construction cost inflation', key: it != null ? 'infl' : '', val: it != null ? (it > 0 ? '+' : '') + fnum(it) + '%' : '—', sec: 'sec-8-1', link: '8.1',
      tip: 'Change in the national construction cost index over the last 12 months, from the official statistics office. Materials and labour are shown separately in 8.1.',
      sub: it != null ? 'last 12 months' + (M.inflTotal['As of'] ? ' · to ' + esc(M.inflTotal['As of']) : '') : 'Being researched', chip: it != null ? '<span class="t8-kpisrc">' + srcOf('Figures', M.inflTotal['Figure ID'], M.inflTotal) + '</span>' : '' });
    h += kpi({ acc: 'warn-accent', label: 'Longest equipment lead time', key: M.leadMax ? 'lead' : '', val: M.leadMax ? fnum(M.leadMax.top, 0) : '—', unit: M.leadMax ? 'weeks' : '', sec: 'sec-8-2', link: '8.2', right: true,
      tip: 'Longest order-to-delivery time among the long-lead M&E items tracked (transformers, generators, switchgear, switchboards, UPS, chillers). Equipment ordered late is the most common cause of programme delay.',
      sub: M.leadMax ? esc(M.leadMax.k) + ' · ' + M.leadN + ' of ' + M.lead.length + ' items recorded' : 'Being researched for ' + M.lead.length + ' items' });
    h += kpi({ acc: 'ok-accent', label: 'Contractors on tracked projects', key: M.contractors.length ? 'contr' : '', val: M.activeContractors.length ? String(M.activeContractors.length) : (M.contractors.length ? String(M.contractors.length) : '—'), sec: 'sec-8-4', link: '8.4', right: true,
      tip: 'Main, M&E and electrical contractors named on at least one tracked data-centre project. Names are matched to the Firms list, so one firm counts once whatever spelling the project source used.',
      sub: M.activeContractors.length ? 'named on ' + M.withContractor + ' of ' + M.N + ' projects' + (M.marketContractors.length ? ' · +' + M.marketContractors.length + ' market contractors' : '') : (M.contractors.length ? M.contractors.length + ' market contractors tracked' : 'No contractor recorded yet'), chip: CALC });
    return h + '</div>';
  }
  function nav() {
    return '<nav class="t7-nav t8-nav" aria-label="Sections">' + SECS.map(function (s, i) { return '<a class="chip' + (i === 0 ? ' on' : '') + '" href="#' + s[0] + '">' + esc(s[1]) + '</a>'; }).join('') + '</nav>';
  }

  /* ---------- area board ---------- */
  function board() {
    var rows = M.areas.map(function (x) {
      var r = x.r || {}, ev = areaEvidence(x.area), what = has(r['What it means']) ? txt(r['What it means']) : '';
      var key = ev ? '<span class="t8-kv">' + clk('<b>' + esc(ev.v) + '</b>', ev.k, x.area) + '</span><span class="t8-ks">' + esc(ev.s) + '</span>' : '<span class="t7-mute">Being researched</span>';
      return '<div class="t8-ar" role="button" tabindex="0" data-open-area="' + esc(x.area) + '"><div class="t8-an"><b>' + esc(x.area) + '</b></div>' +
        '<div class="t8-ac">' + ratingChip(r.Rating) + '</div>' +
        '<div class="t8-aw">' + (what ? esc(what) : '<span class="t7-mute">' + (ev ? 'Key figure in; the written finding is being prepared.' : 'Evidence is being researched.') + '</span>') + '</div>' +
        '<div class="t8-ak">' + key + '</div><div class="t8-ag"><a href="#' + AREA_SEC[x.area] + '" class="chip lnk" data-stop="1">' + esc(AREA_SEC[x.area].replace('sec-8-', '8.')) + ' →</a></div></div>';
    }).join('');
    var lead = M.assessed ? M.assessed + ' of 8 areas are rated against the European average; the rest are still being assessed.' : 'Each area is rated against the European average once its evidence has been reviewed. Until then the key figure comes straight from the register.';
    return sect({ id: 'sec-8-0', label: 'Tab 8 · Delivery areas', tip: 'One row per delivery area. The rating compares this country with the European average and is written from the evidence in the sections below. Click a row for the full record.', title: 'Eight things that decide how hard it is to deliver here', lead: esc(lead),
      body: '<div class="t8-board" role="list"><div class="t8-ah"><span>Area</span><span>Rating ' + tip('Easier, similar or harder than the European average, or not yet assessed. Written by the research team from the linked evidence and reviewed before it shows.') + '</span><span>Finding</span><span>Key figure</span><span></span></div>' + rows + '</div>',
      src: '<span>Ratings and findings: a reviewed assessment of the evidence on this tab. Key figures: calculated from the register.</span>' });
  }

  /* ---------- 8.1 cost ---------- */
  function costChart() {
    var L = M.cost; if (!L.length) return '';
    // axis: wide enough for the Europe band, A02 and the bulk of projects; extreme values are pinned at the right edge and labelled
    var ref = [M.eu ? M.eu.hi : 0, M.a02 ? M.a02.v : 0, M.costMed * 3];
    var mx = Math.ceil(Math.min(Math.max.apply(null, L.map(function (x) { return x.v; })), Math.max.apply(null, ref)) * 1.1), mn = 0, X = function (v) { return ((v - mn) / (mx - mn) * 100).toFixed(2) + '%'; };
    var over = 0, lanes = [], dots = L.map(function (x) {
      var out = x.v > mx; if (out) over++;
      var pos = out ? 100 : (x.v - mn) / (mx - mn) * 100, ln = 0; while (lanes[ln] != null && Math.abs(pos - lanes[ln]) < 2.6 && ln < 6) ln++; lanes[ln] = pos;
      return '<a class="t8-dot' + (x.pub ? '' : ' est') + (out ? ' over' : '') + '" href="pipeline.html?card=' + encodeURIComponent(x.p.ID) + '" style="left:' + pos.toFixed(2) + '%;top:' + (16 + ln * 15) + 'px" aria-label="' + esc((x.p.Project || x.p.ID) + ', €' + fnum(x.v) + ' m per MW') + '" data-tip-title="' + esc(x.p.Project || x.p.ID) +
        '" data-tip-meta="€' + esc(fnum(x.v)) + ' m per MW IT' + (out ? ' (off the scale)' : '') + '" data-tip="' + esc('Budget €' + fnum(x.capex, 0) + ' m over ' + fnum(x.mw, 0) + ' MW of IT load · ' + (x.pub ? 'published budget' : 'estimated budget') + ' · ' + (x.p.Stage || 'stage not stated')) + '"></a>';
    }).join('');
    var h = (16 + Math.max(1, lanes.length) * 15 + 8);
    var band = M.eu ? '<span class="t8-band" style="left:' + X(M.eu.lo) + ';width:' + (((M.eu.hi - M.eu.lo) / (mx - mn)) * 100).toFixed(2) + '%"><em>Europe €' + fnum(M.eu.lo) + '–' + fnum(M.eu.hi) + 'm</em></span>' : '';
    var a02 = M.a02 ? '<span class="t8-ref" style="left:' + X(M.a02.v) + '"><em>A02 €' + fnum(M.a02.v) + 'm</em></span>' : '';
    var med = '<span class="t8-medl" style="left:' + X(M.costMed) + '"><em>median €' + fnum(M.costMed) + 'm</em></span>';
    var ticks = [0, mx / 2, mx].map(function (t) { return '<span style="left:' + X(t) + '">€' + fnum(t, 0) + (t === mx ? ' m per MW IT' : '') + '</span>'; }).join('');
    return '<div class="t8-strip" style="height:' + h + 'px" role="group" aria-label="' + esc('Cost per MW for ' + L.length + ' projects, median €' + fnum(M.costMed) + ' m' + (M.eu ? ', European range €' + fnum(M.eu.lo) + '–' + fnum(M.eu.hi) + ' m' : '')) + '">' + band + a02 + med + dots + '</div><div class="t8-tk">' + ticks + '</div>' +
      '<div class="t8-legend"><span><i class="t8-lg"></i>Published budget</span><span><i class="t8-lg est"></i>Estimated budget</span>' + (over ? '<span><i class="t8-lg over"></i>' + over + ' above €' + fnum(mx, 0) + ' m (pinned right)</span>' : '') + (M.eu ? '<span><i class="t8-lb"></i>European range' + (M.eu.rows[0] ? ' · ' + srcOf('MarketSeries', M.eu.rows[0]['Series ID'], M.eu.rows[0]) : '') + '</span>' : '') + (M.a02 ? '<span><i class="t8-lr"></i>Register assumption A02</span>' : '') + '</div>';
  }
  function costTable() {
    return tbl([['Project'], ['Developer'], ['Budget (€ m)', 'Total capital cost the project states or the register estimates, in € million.'], ['IT MW', 'MW of IT load the project states; early-signal MW is left out.'], ['€ m per MW IT'], ['Budget basis', 'Published = the company or an authority states the figure. Estimated = calculated by the register from other facts.', true]],
      M.cost.slice().sort(function (a, b) { return b.v - a.v; }).map(function (x) {
        return '<tr><td>' + projA(x.p) + '</td><td>' + esc(x.p.Developer || '—') + '</td><td class="num" data-sv="' + x.capex + '">' + valBtn(fnum(x.capex, 0), 'Projects', x.p.ID, 'Capex (€ m)') + '</td><td class="num" data-sv="' + x.mw + '">' + valBtn(fnum(x.mw, 0), 'Projects', x.p.ID, 'IT MW') + '</td><td class="num"><b>' + fnum(x.v) + '</b></td><td>' + (x.pub ? '<span class="chip srcd">Published</span>' : '<span class="chip" style="border-style:dashed">Estimated</span>') + '</td></tr>';
      }));
  }
  function cciBlock() {
    var vals = M.cci.filter(function (x) { return x.v != null; });
    var infl = M.infl.filter(function (f) { return has(f.Value); });
    var h = sub('Construction cost index', 'National construction cost index by quarter, from the official statistics office. The 12-month change shows how fast building costs are rising.');
    if (vals.length >= 2) {
      var mx = Math.max.apply(null, vals.map(function (x) { return x.v; })), mn = Math.min.apply(null, vals.map(function (x) { return x.v; }));
      var lo = mn - (mx - mn || 1) * 0.6;
      h += '<div class="t8-cols" role="group" aria-label="' + esc('Construction cost index by quarter: ' + vals.map(function (x) { return x.k + ' ' + fnum(x.v); }).join('; ')) + '">' + M.cci.map(function (x) {
        var hh = x.v == null ? 0 : Math.max(4, Math.round((x.v - lo) / (mx - lo) * 110));
        return '<div class="t8-col" data-tip-title="' + esc(x.k) + '" data-tip-meta="' + (x.v == null ? 'not recorded yet' : 'index ' + fnum(x.v)) + '" data-tip="' + esc(x.r.Notes || '') + '"><span>' + (x.v == null ? '' : valBtn(fnum(x.v), 'MarketSeries', x.r['Series ID'])) + '</span><i style="height:' + hh + 'px"></i><b>' + esc(String(x.k).replace(/^20(\d\d) /, '’$1 ')) + '</b></div>';
      }).join('') + '</div>';
    } else h += pending('Quarterly index values for the last two years.', nextRunTxt());
    if (infl.length) h += '<div class="t8-chips">' + infl.map(function (f) { var v = numIn(f.Value); return '<span class="t8-fc">' + esc(f.Scope || f.Figure) + ' <b>' + valBtn((v > 0 ? '+' : '') + fnum(v) + '%', 'Figures', f['Figure ID']) + '</b>' + (f['As of'] ? ' <span class="t7-mute">to ' + esc(f['As of']) + '</span>' : '') + '</span>'; }).join('') + '</div>';
    var cs = srcList(M.cci.filter(function (x) { return x.v != null; }).map(function (x) { return ['MarketSeries', x.r['Series ID'], x.r]; }).concat(infl.map(function (f) { return ['Figures', f['Figure ID'], f]; })));
    var qm = /Q([1-4])/i.exec(String((M.inflTotal && M.inflTotal['As of']) || ''));
    if (cs) h += '<div class="t8-srcline">Source: ' + cs + '. The 12-month changes compare ' + (qm ? 'Q' + qm[1] + ' with Q' + qm[1] + ' a year earlier' : 'the latest quarter with a year earlier') + ' and are calculated from the index.</div>';
    return h;
  }
  function secCost() {
    var body = M.cost.length ? costChart() + mo('the ' + M.cost.length + ' projects behind this', costTable()) : pending('No project has both a budget and IT MW yet.', '');
    var pos = M.eu && M.costBasis.length >= 3 ? (M.costMed < M.eu.lo ? 'below' : M.costMed > M.eu.hi ? 'above' : 'within') : '';
    return sect({ id: 'sec-8-1', label: '8.1 Cost to build', tip: 'What it costs to build a data centre here, per MW of capacity, against the European range, and how fast building costs are rising.',
      title: M.costBasis.length ? 'A median €' + fnum(M.costMed) + ' m per MW' + (pos ? ', ' + pos + ' the European range' : '') : 'Cost to build', chips: CALC,
      lead: esc('Each dot is one active project: its budget divided by its MW of IT load. Filled dots use a published budget, hollow dots an estimate. The shaded band is the European range' + (M.a02 ? ' and the dashed line the register’s planning assumption (A02), used for fee estimates on Tabs 1, 2 and 5' : '') + '.' + (M.costNoIt ? ' ' + M.costNoIt + ' projects state only grid or facility MW and are left out.' : '') + (M.costStalled ? ' ' + M.costStalled + ' stalled or withdrawn project is excluded.' : '')),
      body: body + '<div class="t8-gap"></div>' + cciBlock(),
      src: '<span>Sources: budgets and IT MW of ' + M.cost.length + ' projects in <a href="pipeline.html">Tab 3</a>, each with its own source' + (M.eu && M.eu.rows[0] ? ' · European range: ' + srcOf('MarketSeries', M.eu.rows[0]['Series ID'], M.eu.rows[0]) : '') + (srcList(M.cci.map(function (x) { return ['MarketSeries', x.r['Series ID'], x.r]; })) ? ' · Cost index: ' + srcList(M.cci.map(function (x) { return ['MarketSeries', x.r['Series ID'], x.r]; })) : '') + '</span>' });
  }

  /* ---------- 8.2 lead times ---------- */
  function secLead() {
    var have = M.lead.filter(function (x) { return x.v != null; }), mx = Math.max.apply(null, have.map(function (x) { return x.top; }).concat([1]));
    var wk = function (n) { return fnum(n, 0); };
    var body;
    if (have.length) {
      body = '<div class="t8-bars">' + M.lead.slice().sort(function (a, b) { return (b.v || -1) - (a.v || -1); }).map(function (x) {
        var w = x.v == null ? 0 : Math.max(2, (x.rg ? x.lo : x.v) / mx * 100), w2 = x.rg ? Math.max(0, (x.hi - x.lo) / mx * 100) : 0;
        return '<div class="t8-br" data-tip-title="' + esc(x.k) + '" data-tip-meta="' + (x.v == null ? 'being researched' : msShow(x, wk) + ' weeks' + (x.rg ? ' (published range)' : '')) + '" data-tip="' + esc((x.r['As of'] ? 'As of ' + x.r['As of'] + '. ' : '') + (x.r.Notes || '')) + '"><span class="t8-bl">' + esc(x.k) + geoTag(x.r) + '</span><span class="t8-bt">' + (x.v == null ? '<em>being researched</em>' : '<i style="width:' + w.toFixed(1) + '%"></i>' + (w2 ? '<i class="t8-rg" style="width:' + w2.toFixed(1) + '%"></i>' : '')) + '</span><span class="t8-bv">' + (x.v == null ? '—' : valBtn(msShow(x, wk) + ' wk', 'MarketSeries', x.r['Series ID'], x.fld)) + '</span><span class="t8-bs">' + (x.v == null ? '' : srcOf('MarketSeries', x.r['Series ID'], x.r)) + '</span></div>';
      }).join('') + '</div>';
    } else body = pending('Order-to-delivery times for ' + M.lead.map(function (x) { return x.k.replace(/^[A-Z][a-z]/, function (c) { return c.toLowerCase(); }); }).join(', ') + '.', nextRunTxt());
    var oe;
    if (!M.trafo) oe = '<p class="t7-mute" style="font-size:13px;margin:6px 0 0">The order-early list appears once a transformer lead time is recorded.</p>';
    else if (!M.orderEarly.length) oe = '<p style="font-size:13px;margin:6px 0 0">No pipeline project is due to start within the ' + fnum(M.trafo.top, 0) + '-week transformer lead time.</p>';
    else oe = '<p style="font-size:13px;margin:6px 0 8px">' + clk('<b>' + M.orderEarly.length + ' pipeline projects</b>', 'early', 'Projects that should already have transformers on order') + ' start within the ' + fnum(M.trafo.top, 0) + '-week transformer lead time, or have no start date but expect to be online by ' + (new Date().getFullYear() + 2) + '. Their long-lead equipment should already be ordered, which fixes much of the electrical design early.</p>' +
      mo('these projects', tbl([['Project'], ['Developer'], ['Stage'], ['Construction start'], ['Online'], ['MW']], M.orderEarly.map(function (p) { return '<tr><td>' + projA(p) + '</td><td>' + esc(p.Developer || '—') + '</td><td>' + esc(p.Stage || '—') + '</td><td>' + esc(T.fmtDate(p['Construction start date']) || '—') + '</td><td>' + esc(p['Expected online (year)'] || '—') + '</td><td class="num">' + (mwOf(p) == null ? '—' : T.fmtMw(mwOf(p))) + '</td></tr>'; })));
    return sect({ id: 'sec-8-2', label: '8.2 Equipment lead times', tip: 'How long the long-lead mechanical and electrical items take from order to delivery. Long lead times push design freeze and procurement earlier.',
      title: M.leadMax ? esc(M.leadMax.k) + ' take' + (/s$/i.test(M.leadMax.k) ? '' : 's') + ' up to ' + fnum(M.leadMax.top, 0) + ' weeks' : 'Long-lead equipment', lead: esc('Weeks from order to delivery for the items that most often set the programme.'),
      body: body + '<div class="t8-gap"></div>' + sub('Order early', 'Pipeline projects that have not started building and whose construction start falls inside the transformer lead time, or which have no start date but expect to be online within two years. Calculated from Tab 3.') + oe,
      src: '<span>Sources: ' + (srcList(M.lead.filter(function (x) { return x.v != null; }).map(function (x) { return ['MarketSeries', x.r['Series ID'], x.r]; })) || 'lead times are being researched') + ' · project dates from <a href="pipeline.html">Tab 3</a></span>' });
  }

  /* ---------- 8.3 labour and salaries ---------- */
  function secLabour() {
    var lab = M.labour.filter(function (f) { return has(f.Value); });
    var cards = M.labour.map(function (f) {
      var v = has(f.Value) ? String(f.Value).trim() : '', u = f.Unit && !/yes\/no/i.test(f.Unit) ? ' ' + f.Unit : '';
      return '<div class="t8-fact"><div class="lbl">' + esc(f.Figure) + (f.Scope && f.Scope !== 'Country' ? ' · ' + esc(f.Scope) : '') + '</div><div class="t8-fv">' + (v ? valBtn(esc(v + u), 'Figures', f['Figure ID']) : '<span class="t7-mute" style="font-size:13px;font-weight:400">Being researched</span>') + '</div>' +
        '<div class="t8-fs">' + (f['As of'] ? esc(f['As of']) : '') + (v && sidOf('Figures', f['Figure ID'], f) ? (f['As of'] ? ' · ' : '') + srcOf('Figures', f['Figure ID'], f) : '') + '</div></div>';
    }).join('');
    var sal = M.sal.length ? tbl([['Role'], ['Gross salary per year', 'Typical gross annual pay in the country, before employer social charges.', true], ['As of'], ['Source']], M.sal.map(function (x) {
      return '<tr><td>' + esc(x.k) + '</td><td class="num" data-sv="' + (x.v == null ? '' : x.v) + '"><b>' + (x.v == null ? '<span class="t7-mute" style="font-weight:400">being researched</span>' : valBtn(msShow(x, feur), 'MarketSeries', x.r['Series ID'], x.fld)) + '</b>' + (x.rg ? '<div class="t7-mute" style="font-size:11px;font-weight:400">published range</div>' : '') + '</td><td>' + esc(x.r['As of'] || '—') + '</td><td>' + (x.v == null ? '—' : (srcOf('MarketSeries', x.r['Series ID'], x.r) || '—')) + '</td></tr>';
    })) : '';
    return sect({ id: 'sec-8-3', label: '8.3 Skilled labour and salaries', tip: 'Whether electricians and engineers are easy to find, what labour costs against the EU, and what local engineers earn, for staffing a local team.',
      title: lab.length ? 'Labour market evidence' : 'Skilled labour and salaries', lead: esc('Labour cost and vacancy figures come from official statistics; salaries are typical gross annual pay by role.'),
      body: (cards ? '<div class="t8-facts">' + cards + '</div>' : '') + '<div class="t8-gap"></div>' + sub('Engineer salaries', 'Typical gross annual salary by role. Used to price a local team; employer social charges come on top.') + (M.salN ? sal : pending('Typical gross salaries for ' + M.sal.length + ' roles.', nextRunTxt()) + mo('the roles being researched', sal)),
      src: '<span>Sources: ' + (srcList(M.labour.filter(function (f) { return has(f.Value); }).map(function (f) { return ['Figures', f['Figure ID'], f]; }).concat(M.sal.filter(function (x) { return x.v != null; }).map(function (x) { return ['MarketSeries', x.r['Series ID'], x.r]; }))) || 'being researched') + '</span>' });
  }

  /* ---------- 8.4 firms ---------- */
  function firmRows(list) {
    return list.map(function (f) {
      var pj = f._projects.slice(0, 4).map(function (p) { return '<a class="chip lnk" href="pipeline.html?card=' + encodeURIComponent(p.ID) + '" data-tip-title="' + esc(p.Project || p.ID) + '" data-tip="' + esc((p.Stage || '') + (mwOf(p) ? ' · ' + T.fmtMw(mwOf(p)) : '')) + '">' + esc(p.ID) + '</a>'; }).join(' ') + (f._projects.length > 4 ? ' <span class="t7-mute">+' + (f._projects.length - 4) + '</span>' : '');
      return '<tr><td><button type="button" class="t8-fb" data-open-firm="' + esc(f['Firm ID']) + '">' + esc(f.Name) + '</button></td><td>' + esc(f['Firm type'] || '—') + '</td><td>' + (pj || '<span class="t7-mute">—</span>') + '</td><td class="num">' + (f._mw ? T.fmtMw(f._mw) : '—') + '</td><td>' + esc(f['Offices in country'] || f['HQ country'] || '—') + '</td></tr>';
    });
  }
  function secFirms() {
    var heads = [['Firm'], ['Type', 'Main role on data-centre projects.'], ['Projects (Tab 3)', 'Projects whose contractor or design-team fields name this firm or one of its other names.'], ['MW', 'Confirmed and reported MW of those projects.', true], ['Offices / HQ', '', true]];
    var body = M.activeContractors.length ? tbl(heads, firmRows(M.activeContractors)) : (M.contractors.length ? tbl(heads, firmRows(M.contractors)) : pending('Contractors named on data-centre projects.', ''));
    if (M.activeContractors.length && M.marketContractors.length) body += '<div class="t8-gap"></div>' + sub('Additional contractors active in the market', 'Data-centre main, M&E and electrical contractors active in the country that are not yet linked to a specific project row in Tab 3.') + mo('the ' + M.marketContractors.length + ' additional market contractors', tbl(heads, firmRows(M.marketContractors)));
    if (M.designers.length) body += '<div class="t8-gap"></div>' + sub('Design and project-management firms', 'M&E designers, architects, multidisciplinary engineers and project managers named on projects or active in the country. They are the firms Ethos competes with or teams with; Tab 12 will profile them.') + mo('the ' + M.designers.length + ' design and PM firms', tbl(heads, firmRows(M.designers)));
    return sect({ id: 'sec-8-4', label: '8.4 Who builds here', tip: 'Contractors with data-centre experience in the country, taken from the contractor and design-team fields of the projects in Tab 3 and matched to one clean list of firms.',
      title: M.activeContractors.length ? M.activeContractors.length + ' contractors are named on tracked projects' : (M.contractors.length ? M.contractors.length + ' contractors tracked in the market' : 'Who builds here'), chips: CALC,
      lead: esc('A main contractor is named on ' + M.withContractor + ' of ' + M.N + ' projects' + (M.marketContractors.length ? ', with ' + M.marketContractors.length + ' more data-centre contractors tracked in the market' : '') + '. Firms are matched by name and their other names, so one firm counts once.'),
      body: body + '<div class="pg-acts" style="margin-top:10px"><button type="button" class="sbtn" id="btn-csv-firms">Download firms CSV</button></div>',
      src: '<span>Sources: contractor and design-team fields of the projects in <a href="pipeline.html">Tab 3</a>, each with its own source; firm names checked against the firms’ own websites.</span>' });
  }

  /* ---------- 8.5 / 8.6 rules ---------- */
  function ruleTable(list) {
    return tbl([['Rule'], ['Reference', 'Law, decree or standard number.'], ['Applies to'], ['What it changes in the design', '', true], ['Source', '', true]], list.map(function (r) {
      return '<tr><td><a href="policy.html#find=' + encodeURIComponent(r['Rule ID']) + '"><b>' + esc(r.Rule) + '</b></a></td><td>' + valBtn(esc(r.Article || '—'), 'PolicyRules', r['Rule ID'], 'Article') + '</td><td>' + esc(r['Applies to'] || '—') + '</td><td style="min-width:220px">' + esc(txt(r['Design impact']) || '—') + '</td><td>' + (srcOf('PolicyRules', r['Rule ID'], r, 'Rule') || '—') + '</td></tr>';
    }));
  }
  function secCodes() {
    return sect({ id: 'sec-8-5', label: '8.5 Rules that change the design', tip: 'National codes and standards that change mechanical, electrical, fire or building design. The same rules appear in Tab 6 with their status and dates.',
      title: M.codes.length ? M.codes.length + (M.codes.length === 1 ? ' rule changes' : ' rules change') + ' the design' : 'Design codes and standards',
      lead: esc('Electrical, mechanical, building and fire codes a design here must meet.'),
      body: M.codes.length ? ruleTable(M.codes) + (M.codes.length < 3 ? pending('More national codes (electrical, thermal installations, building) are being added.', '') : '') : pending('National electrical, mechanical, building and fire codes.', nextRunTxt()),
      src: '<span>Sources: ' + (srcList(M.codes.map(function (r) { return ['PolicyRules', r['Rule ID'], r, 'Rule']; })) || 'being researched') + ' · full status and dates in <a href="policy.html">Tab 6</a></span>' });
  }
  function secDocs() {
    var lang = M.languages ? '<div class="t8-facts"><div class="t8-fact"><div class="lbl">Official languages</div><div class="t8-fv" style="font-size:18px">' + esc(M.languages) + '</div><div class="t8-fs">From the country record. Permit applications and drawings are submitted in an official language.</div></div></div>' : '';
    return sect({ id: 'sec-8-6', label: '8.6 Language and documents', tip: 'The language permits and drawings must be in, regional languages, and whether designs need a locally registered engineer to sign or stamp them.',
      title: 'Language and sign-off for permits and drawings', lead: esc('What a foreign design team needs before its drawings can be submitted.'),
      body: lang + (M.docs.length ? ruleTable(M.docs) : pending('Rules on permit language, regional languages and local engineer sign-off of drawings.', nextRunTxt())),
      src: '<span>Sources: ' + (srcList(M.docs.map(function (r) { return ['PolicyRules', r['Rule ID'], r, 'Rule']; })) || 'being researched') + ' · official languages from the country profile</span>' });
  }

  /* ---------- 8.7 implications ---------- */
  function secMeans() {
    var me = pt('T11-ME-DESIGN'), et = pt('T11-ETHOS');
    var list = M.areas.filter(function (x) { return x.r && (has(x.r['M&E design implication']) || has(x.r['Ethos implication'])); });
    var cards = list.map(function (x) {
      return '<div class="t8-mc"><div class="t8-mh"><b>' + esc(x.area) + '</b>' + ratingChip(x.r.Rating) + '</div>' + (has(x.r['M&E design implication']) ? '<p><span class="lbl">M&amp;E design</span>' + esc(txt(x.r['M&E design implication'])) + '</p>' : '') + (has(x.r['Ethos implication']) ? '<p><span class="lbl">For Ethos</span>' + esc(txt(x.r['Ethos implication'])) + '</p>' : '') + '</div>';
    }).join('');
    var top = (me || et) ? '<div class="t8-sum">' + (me ? '<p><span class="lbl">For M&amp;E design</span>' + esc(me) + '</p>' : '') + (et ? '<p><span class="lbl">For Ethos</span>' + esc(et) + '</p>' : '') + '</div>' : '';
    return sect({ id: 'sec-8-7', label: '8.7 What it means', tip: 'What the delivery environment changes for mechanical and electrical design, and for how Ethos bids, staffs and partners here. Written from the evidence above and reviewed before it shows.',
      title: 'What it means for M&E design and for Ethos', lead: '',
      body: top + (cards ? '<div class="t8-mg">' + cards + '</div>' : (top ? '' : pending('Implications are written from the evidence once each area has findings.', ''))),
      src: '<span>Written from the evidence on this tab; reviewed before publishing.</span>' });
  }

  /* ---------- banner (approved changes, last 14 days) ---------- */
  function tab8Ids() {
    var ids = {};
    (CTX.deliveryfactors || []).forEach(function (r) { ids['DeliveryFactors|' + r['Factor ID']] = 1; });
    (CTX.firms || []).forEach(function (r) { ids['Firms|' + r['Firm ID']] = 1; });
    M.figs.forEach(function (r) { ids['Figures|' + r['Figure ID']] = 1; });
    (CTX.marketseries || []).filter(function (r) { return /^T8 /.test(r['Page section'] || ''); }).forEach(function (r) { ids['MarketSeries|' + r['Series ID']] = 1; });
    M.codes.concat(M.docs).forEach(function (r) { ids['PolicyRules|' + r['Rule ID']] = 1; });
    return ids;
  }
  function loadChanges() {
    var a = asofParts(); if (!a.d) return;
    fetch('/data/changes-core.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.chunks) return;
      var rows = [].concat.apply([], Object.keys(d.chunks).sort().map(function (k) { return Array.isArray(d.chunks[k]) ? d.chunks[k] : []; }));
      var ids = tab8Ids(), end = new Date(a.d + 'T23:59:59Z'), start = new Date(end.getTime() - 14 * 864e5);
      CHG = rows.filter(function (x) { var dt = new Date(String(x.Date || '').slice(0, 10) + 'T12:00:00Z'); return dt >= start && dt <= end && ids[x.Tab + '|' + x['Item ID']] && !/^\(new record\)$/.test(String(x.Field || '')); })
        .sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); });
      CTX._changes = rows; var slot = document.getElementById('t8-banner'); if (slot) { slot.innerHTML = bannerHtml(); enableSort(slot); }
    }).catch(function () {});
  }
  function recName(tab, id) {
    var L = { DeliveryFactors: [CTX.deliveryfactors, 'Factor ID', 'Area'], Firms: [CTX.firms, 'Firm ID', 'Name'], Figures: [CTX.figures, 'Figure ID', 'Figure'], MarketSeries: [CTX.marketseries, 'Series ID', 'Key'], PolicyRules: [CTX.rules, 'Rule ID', 'Rule'] }[tab];
    if (!L) return id; var r = (L[0] || []).filter(function (x) { return x[L[1]] === id; })[0]; return r ? (r[L[2]] || id) : id;
  }
  function bannerHtml() {
    if (!CHG || !CHG.length) return '';
    var list = CHG.slice(0, 20), recs = {}; CHG.forEach(function (x) { recs[x.Tab + '|' + x['Item ID']] = 1; });
    var since = T.fmtDate(String(CHG[CHG.length - 1].Date).slice(0, 10));
    return '<details class="t7-new"><summary><b>New since ' + esc(since) + ':</b> ' + CHG.length + ' approved ' + (CHG.length === 1 ? 'change' : 'changes') + ' to ' + Object.keys(recs).length + ' Tab 8 ' + (Object.keys(recs).length === 1 ? 'record' : 'records') + '. <span class="t7-nl">See what changed</span></summary><div class="tbl-wrap" style="margin-top:8px"><table class="dt"><thead><tr>' + th('Date') + th('Record') + th('Field') + th('New value') + th('Source') + '</tr></thead><tbody>' +
      list.map(function (x) { var url = /^https?:/.test(x['Source URL'] || '') ? x['Source URL'] : '';
        return '<tr><td class="mono" style="white-space:nowrap">' + esc(T.fmtDate(String(x.Date).slice(0, 10))) + '</td><td>' + esc(recName(x.Tab, x['Item ID'])) + '</td><td>' + esc(x.Field) + '</td><td style="min-width:200px">' + esc(String(x['New value'] || '').slice(0, 160)) + '</td><td>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">Source ↗</a>' : '—') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (CHG.length > list.length ? '<p class="t7-mute" style="font-size:12px">Latest ' + list.length + ' of ' + CHG.length + ' changes. The full change log is in <a href="sources.html">Tab 16</a>.</p>' : '') + '</details>';
  }

  /* ---------- drawers ---------- */
  function P(t) { if (t.kind === 'calc' && !t.sub) t.sub = t.label === 'Calculation' ? 'Calculated from the register' : 'From the register · click a line for its proof'; T.openProof(t, CTX); }
  function vRow(label, value, tab, id, field) { return { label: label, value: value, go: { kind: 'value', tab: tab, id: id, field: field } }; }
  function openProof(k) {
    var pg3 = { label: 'Open Tab 3 Project pipeline', href: 'pipeline.html' };
    if (k === 'cost') return P({ kind: 'calc', label: 'Calculation', title: 'Build cost per MW of IT load', value: '€' + fnum(M.costMed) + ' m per MW (median)', valueLabel: 'Median of ' + M.costBasis.length + ' projects',
      formula: 'For each project: budget (€ m) ÷ MW of IT load, then the median. ' + (M.costBasis === M.costPub ? 'Only projects with a published budget are used.' : 'Fewer than three projects publish a budget, so estimated budgets are included and shown as estimates.') + ' Click a project for the proof of its budget.',
      rowsLabel: 'Projects in the calculation (' + M.costBasis.length + ')', rows: M.costBasis.slice().sort(function (a, b) { return b.v - a.v; }).map(function (x) { return { label: x.p.ID + ' · ' + (x.p.Project || ''), value: '€' + fnum(x.v) + ' m/MW (€' + fnum(x.capex, 0) + ' m ÷ ' + fnum(x.mw, 0) + ' MW)', go: { kind: 'value', tab: 'Projects', id: x.p.ID, field: 'Capex (€ m)' } }; }),
      excluded: (M.costNoIt ? M.costNoIt + ' active projects with a budget but only grid or facility MW are left out, as the European range is per MW of IT load. ' : '') + (M.costStalled ? M.costStalled + ' stalled or withdrawn project is excluded. ' : '') + 'Early-signal MW is never used.', actions: [pg3] });
    if (k === 'eu' && M.eu) return P({ kind: 'calc', label: 'Proof', title: 'European range, € m per MW of IT load', value: '€' + fnum(M.eu.lo) + '–' + fnum(M.eu.hi) + ' m', valueLabel: 'Low – high',
      rows: M.eu.rows.map(function (r) { return vRow(r.Key, fnum(msVal(r)) + ' ' + (r.Unit || ''), 'MarketSeries', r['Series ID'], 'Value'); }).concat(M.a02 ? [vRow('Planning assumption A02', fnum(M.a02.v) + ' € m per MW', 'Assumptions', 'A02', 'Value used')] : []), rowsLabel: 'Register values' });
    if (k === 'infl') return P({ kind: 'calc', label: 'Proof', title: 'Construction cost change, 12 months', value: M.inflTotal && has(M.inflTotal.Value) ? '+' + M.inflTotal.Value + '% to ' + (M.inflTotal['As of'] || '') : '', valueLabel: 'Total',
      formula: 'Change in the national construction cost index over four quarters. Click a line for its source and the exact words checked.',
      rows: M.infl.map(function (f) { return vRow(f.Scope, has(f.Value) ? f.Value + '%' : 'Being researched', 'Figures', f['Figure ID'], 'Value'); })
        .concat(M.cci.filter(function (x) { return x.v != null; }).map(function (x) { return vRow('Cost index ' + x.k, fnum(x.v), 'MarketSeries', x.r['Series ID'], 'Value'); })), rowsLabel: 'Register values' });
    if (k === 'lead') return P({ kind: 'calc', label: 'Proof', title: 'Equipment lead times', formula: 'Weeks from order to delivery for the long-lead items of a data centre. Click a line for its source.',
      rows: M.lead.map(function (x) { return vRow(x.k, x.v == null ? 'Being researched' : msShow(x, function (n) { return fnum(n, 0); }) + ' weeks', 'MarketSeries', x.r['Series ID'], x.fld); }), rowsLabel: 'Register values' });
    if (k === 'labour') return P({ kind: 'calc', label: 'Proof', title: 'Skilled labour evidence', rows: M.labour.map(function (f) { return vRow(f.Figure + (f.Scope && f.Scope !== 'Country' ? ' · ' + f.Scope : ''), has(f.Value) ? f.Value + (f.Unit === 'Yes/No' ? '' : ' ' + (f.Unit || '')) : 'Being researched', 'Figures', f['Figure ID'], 'Value'); }), rowsLabel: 'Register values' });
    if (k === 'sal') return P({ kind: 'calc', label: 'Proof', title: 'Engineer salaries, gross per year', rows: M.sal.map(function (x) { return vRow(x.k, x.v == null ? 'Being researched' : msShow(x, feur), 'MarketSeries', x.r['Series ID'], x.fld); }), rowsLabel: 'Register values' });
    if (k === 'contr') return P({ kind: 'calc', label: 'Calculation', title: M.activeContractors.length + ' contractors named on tracked projects', value: String(M.activeContractors.length), valueLabel: 'Contractors on tracked projects',
      formula: 'Main, M&E and electrical contractors named in the contractor fields of Tab 3 projects, matched by name and aliases so each firm counts once.',
      rows: M.activeContractors.map(function (f) { return { label: f.Name, value: f._projects.length + (f._projects.length === 1 ? ' project' : ' projects') + (f._mw ? ' · ' + T.fmtMw(f._mw) : ''), go: firmTarget(f['Firm ID']) }; }), rowsLabel: 'Firms on tracked projects',
      excluded: M.marketContractors.length ? M.marketContractors.length + ' additional data-centre contractors active in the market are listed under 8.4 once expanded.' : '', actions: [pg3] });
    if (k === 'codes') return P({ kind: 'calc', label: 'Proof', title: 'Codes and standards', rows: M.codes.map(function (r) { return { label: r['Rule ID'] + ' · ' + r.Rule, value: r.Article || '', go: { kind: 'record', tab: 'PolicyRules', id: r['Rule ID'] } }; }), rowsLabel: 'Rules', actions: [{ label: 'Open Tab 6 Policy and planning', href: 'policy.html' }] });
    if (k === 'docs') return P({ kind: 'calc', label: 'Proof', title: 'Language and documents', value: M.languages || '', valueLabel: 'Official languages', rows: M.docs.map(function (r) { return { label: r['Rule ID'] + ' · ' + r.Rule, value: r.Article || '', go: { kind: 'record', tab: 'PolicyRules', id: r['Rule ID'] } }; }), rowsLabel: 'Rules' });
    if (k === 'early') return P({ kind: 'calc', label: 'Calculation', title: M.orderEarly.length + ' projects should already have long-lead equipment on order', value: String(M.orderEarly.length), valueLabel: 'Projects',
      formula: 'Projects whose expected online date falls inside the transformer lead time plus build time, so long-lead equipment should already be on order.',
      rows: M.orderEarly.map(function (p) { return { label: p.ID + ' · ' + (p.Project || ''), value: (p.Stage || '—') + ' · online ' + (p['Expected online (year)'] || '—'), go: { kind: 'record', tab: 'Projects', id: p.ID } }; }), rowsLabel: 'Projects', actions: [pg3] });
  }
  function firmTarget(id) {
    var f = M.firms.filter(function (x) { return x['Firm ID'] === id; })[0];
    var rows = f ? f._projects.map(function (p) { return { label: p.ID + ' · ' + (p.Project || ''), value: (p.Stage || '') + (mwOf(p) ? ' · ' + T.fmtMw(mwOf(p)) : ''), go: { kind: 'record', tab: 'Projects', id: p.ID } }; }) : [];
    if (f && f._roles.length) rows.unshift({ label: 'Roles seen', value: f._roles.join(', ') });
    return { kind: 'record', tab: 'Firms', id: id, extra: { label: 'Projects that name this firm (' + (f ? f._projects.length : 0) + ')', rows: rows }, actions: [{ label: 'Open Tab 3 Project pipeline', href: 'pipeline.html' }] };
  }
  function openArea(a) {
    var x = M.areas.filter(function (y) { return y.area === a; })[0]; if (!x) return;
    var r = x.r || {}, ev = areaEvidence(a), rows = [];
    if (ev) rows.push({ label: 'Key figure (calculated): ' + ev.v, value: ev.s });
    String(r['Linked IDs'] || '').split(/[,;\s]+/).filter(Boolean).forEach(function (id) {
      var tab = /^FRM-/.test(id) ? 'Firms' : /^R\d/.test(id) ? 'PolicyRules' : /^FIG-/.test(id) ? 'Figures' : /^SER-/.test(id) ? 'MarketSeries' : /^[A-Z]{2}-\d/.test(id) ? 'Projects' : /^RSK-/.test(id) ? 'Risks' : '';
      if (tab) rows.push({ label: recName(tab, id), value: tab, go: tab === 'Firms' ? firmTarget(id) : { kind: 'record', tab: tab, id: id } });
    });
    var acts = [];
    if (ev && ev.k) acts.push({ label: 'Records behind the key figure', onClick: function () { openProof(ev.k); } });
    acts.push({ label: 'Go to section ' + AREA_SEC[a].replace('sec-8-', '8.') + ' →', onClick: function () { T.closeProof(); goSec(AREA_SEC[a]); } });
    if (r['Factor ID']) return P({ kind: 'record', tab: 'DeliveryFactors', id: r['Factor ID'], extra: { label: 'Evidence for this area', rows: rows }, actions: acts });
    P({ kind: 'calc', label: 'Delivery area', title: a, sub: 'Not yet rated', rows: rows, actions: acts });
  }
  function openFirm(id) { P(firmTarget(id)); }
  /* sortable tables: every data table on the page sorts by any column (click the header; click again to reverse) */
  function sortKey(td) {
    var raw = td.getAttribute('data-sv'); var t = raw != null ? raw : td.textContent.replace(/\s+/g, ' ').trim();
    if (!t || t === '—' || /^being researched|^not /i.test(t)) return { e: 1 };
    var m = t.replace(/,/g, '').match(/^[^\d\-+]*([-+]?\d+(?:\.\d+)?)/);
    if (m && /^[€$£+\-]?\s?\d/.test(t.replace(/^[^\d€$£+\-]*/, ''))) return { n: parseFloat(m[1]) };
    return { s: t.toLowerCase() };
  }
  function enableSort(root) {
    [].forEach.call(root.querySelectorAll('table.dt'), function (tb) {
      var body = tb.tBodies[0]; if (!body || body.rows.length < 3 || tb.getAttribute('data-sorted')) return;
      tb.setAttribute('data-sorted', '1');
      [].forEach.call(tb.tHead ? tb.tHead.rows[0].cells : [], function (th, i) {
        th.classList.add('th-sort'); th.style.cursor = 'pointer'; th.setAttribute('aria-sort', 'none'); th.setAttribute('tabindex', '0');
        th.insertAdjacentHTML('beforeend', '<span class="sa" aria-hidden="true">↕</span>');
        function go(ev) {
          if (ev && ev.target && ev.target.closest && ev.target.closest('details,summary,a,button')) return;
          var dir = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;
          [].forEach.call(th.parentNode.cells, function (c) { c.setAttribute('aria-sort', 'none'); c.classList.remove('act'); var s = c.querySelector('.sa'); if (s) s.textContent = '↕'; });
          th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending'); th.classList.add('act'); th.querySelector('.sa').textContent = dir === 1 ? '↑' : '↓';
          var rows = [].slice.call(body.rows);
          rows.sort(function (x, y) {
            var a = sortKey(x.cells[i] || x), b = sortKey(y.cells[i] || y);
            if (a.e || b.e) return (a.e ? 1 : 0) - (b.e ? 1 : 0);
            if (a.n != null && b.n != null) return (a.n - b.n) * dir;
            return String(a.s != null ? a.s : a.n).localeCompare(String(b.s != null ? b.s : b.n)) * dir;
          }).forEach(function (r) { body.appendChild(r); });
        }
        th.addEventListener('click', go);
        th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
      });
    });
  }
  function goSec(id) { var el = document.getElementById(id); if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); try { history.replaceState(null, '', '#' + id); } catch (e) {} }

  /* ---------- CSV ---------- */
  function csvCost() {
    T.downloadCsv('ethos-' + CODE.toLowerCase() + '-tab8-delivery.csv', ['Section', 'Record ID', 'Item', 'Value', 'Unit', 'Basis / status', 'As of', 'Source ID'],
      M.areas.map(function (x) { var r = x.r || {}; return ['Area rating', r['Factor ID'] || '', x.area, r.Rating || 'Not yet assessed', '', r['Data status'] || '', r['Last reviewed'] || '', '']; })
        .concat(M.cost.map(function (x) { return ['8.1 Cost per MW', x.p.ID, x.p.Project, x.v.toFixed(2), '€ m per MW', x.pub ? 'Published budget' : 'Estimated budget', '', ''];}))
        .concat(M.cci.map(function (x) { return ['8.1 Cost index', x.r['Series ID'], x.k, x.v == null ? '' : x.v, x.r.Unit || '', x.r['Data status'] || '', x.r['As of'] || '', x.r['Source ID'] || '']; }))
        .concat(M.figs.map(function (f) { return ['8.1/8.3 Figures', f['Figure ID'], f.Figure + (f.Scope ? ' · ' + f.Scope : ''), f.Value || '', f.Unit || '', '', f['As of'] || '', f['Source ID'] || '']; }))
        .concat(M.lead.map(function (x) { return ['8.2 Lead time', x.r['Series ID'], x.k, x.v == null ? '' : x.rg ? x.lo + '-' + x.hi : x.v, 'weeks', x.r['Data status'] || '', x.r['As of'] || '', x.r['Source ID'] || '']; }))
        .concat(M.sal.map(function (x) { return ['8.3 Salary', x.r['Series ID'], x.k, x.v == null ? '' : x.rg ? x.lo + '-' + x.hi : x.v, '€ per year', x.r['Data status'] || '', x.r['As of'] || '', x.r['Source ID'] || '']; }))
        .concat(M.codes.concat(M.docs).map(function (r) { return ['8.5/8.6 Rules', r['Rule ID'], r.Rule, r.Value || '', '', r.Status || '', r['Deadline / date'] || '', r['Source ID'] || '']; })));
  }
  function csvFirms() {
    T.downloadCsv('ethos-' + CODE.toLowerCase() + '-tab8-firms.csv', ['Firm ID', 'Name', 'Other names', 'Firm type', 'Projects', 'MW', 'HQ country', 'Offices in country', 'Website'],
      M.firms.map(function (f) { return [f['Firm ID'], f.Name, f.Aliases || '', f['Firm type'] || '', f._projects.map(function (p) { return p.ID; }).join(' '), f._mw || '', f['HQ country'] || '', f['Offices in country'] || '', f.Website || '']; }));
  }

  /* ---------- render ---------- */
  function render() {
    var root = document.getElementById('tab-app');
    root.innerHTML =
      '<div class="pg-hd t7-hd t8-hd"><div><div class="lbl">Tab 8 · Delivery environment · ' + esc(COUNTRY) + ' ' + upd() + '</div>' +
      '<h1 class="t7-h1">' + esc(headline()) + '</h1>' + (proofLine() ? '<p class="t7-sub1">' + proofLine() + '</p>' : '') + '</div>' +
      '<div class="pg-acts-col"><div class="pg-acts"><button type="button" class="sbtn" id="btn-copy">Copy view link</button><button type="button" class="sbtn" id="btn-csv">Download CSV</button><button type="button" class="sbtn pri" id="btn-suggest">+ Suggest evidence</button></div><button type="button" class="pg-help" id="btn-help">How to read this page</button></div></div>' +
      '<div id="t8-banner">' + (CHG && CHG.length ? bannerHtml() : '') + '</div>' + kpis() + nav() + board() + secCost() + secLead() + secLabour() + secFirms() + secCodes() + secDocs() + secMeans();
    enableSort(root);
  }
  function bind() {
    var root = document.getElementById('tab-app');
    root.addEventListener('keydown', function (e) { var t = e.target; if ((e.key === 'Enter' || e.key === ' ') && t && t.getAttribute && t.getAttribute('data-open-area')) { e.preventDefault(); openArea(t.getAttribute('data-open-area')); } });
    root.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return; var b;
      if ((b = t.closest('[data-proof]'))) { e.preventDefault(); e.stopPropagation(); openProof(b.getAttribute('data-proof')); return; }
      if ((b = t.closest('[data-val]'))) { e.preventDefault(); e.stopPropagation(); var v = b.getAttribute('data-val').split('|'); P({ kind: 'value', tab: v[0], id: v[1], field: v[2] }); return; }
      if ((b = t.closest('[data-srcs]'))) { e.stopPropagation(); var ids = b.getAttribute('data-srcs').split(','); P({ kind: 'calc', label: 'Sources', title: pubLabel(ids[0]) + ': ' + ids.length + ' sources', sub: 'Click a source for its details and the values it backs', rows: ids.map(function (i) { var x = srcRec(i) || {}; return { label: x.Title || i, value: [x.Tier, x['Date published']].filter(Boolean).join(' · '), go: { kind: 'source', id: i } }; }), rowsLabel: 'Sources' }); return; }
      if ((b = t.closest('[data-src]'))) { e.stopPropagation(); P({ kind: 'source', id: b.getAttribute('data-src') }); return; }
      if ((b = t.closest('[data-open-firm]'))) { openFirm(b.getAttribute('data-open-firm')); return; }
      if (t.closest('[data-stop]')) { e.stopPropagation(); var a = t.closest('a'); if (a && a.getAttribute('href').charAt(0) === '#') { e.preventDefault(); goSec(a.getAttribute('href').slice(1)); } return; }
      if ((b = t.closest('[data-open-area]'))) { if (t.closest('a')) return; openArea(b.getAttribute('data-open-area')); return; }
      if (t.closest('#btn-csv')) { csvCost(); return; }
      if (t.closest('#btn-csv-firms')) { csvFirms(); return; }
      if ((b = t.closest('#btn-copy'))) { T.copyText(location.href, b, '✓ Link copied'); return; }
      if (t.closest('#btn-help') && T.openHelpDrawer) {
        T.openHelpDrawer({
          label: 'Help',
          title: 'How to read this page',
          sub: '60-second guide · Tab 8 Delivery environment',
          items: [
            {
              head: 'Ratings compare against Europe',
              accent: '#1863DC',
              badges: [
                { t: 'Easier', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' },
                { t: 'Similar', bg: '#F4F4F5', fg: '#3A3A3F', bd: '#D0D0D4', bs: 'solid' },
                { t: 'Harder', bg: '#FFFAEB', fg: '#B54708', bd: '#FEC84B', bs: 'solid' },
                { t: 'Not yet assessed', bg: '#FFFFFF', fg: '#626266', bd: '#B8B8BC', bs: 'dashed' }
              ],
              body: 'Every delivery area in the Areas board above is rated relative to the European average. Ratings are written from verified evidence on this tab and reviewed before publishing.'
            },
            {
              head: 'Calculated vs. Researched figures',
              accent: '#12B76A',
              badges: [
                { t: 'Calculated', bg: '#F4F3FF', fg: '#5925DC', bd: '#D6BBFB', bs: 'solid' },
                { t: 'Sourced', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' }
              ],
              body: 'Calculated figures come straight from register records (Tab 3 projects, firms, and rules). Researched benchmarks carry their own source and date — click any number to inspect the records behind it.'
            },
            {
              head: 'Zero guesses where research is open',
              accent: '#9244E6',
              badges: [{ t: 'Being researched', bg: '#EFF8FF', fg: '#175CD3', bd: '#B2DDFF', bs: 'solid' }],
              body: 'Being researched means the register has a queued row waiting for a verified source. Nothing displays until found and checked, so gaps are never filled with a guess.'
            },
            {
              head: 'MW follows Tab 3 rules',
              accent: '#F79009',
              body: 'Contractor and market MW totals count Confirmed and Reported MW only; early-signal and estimated MW are excluded from headline totals.'
            }
          ],
          actions: [{ label: 'Open Tab 16 Sources & gaps →', href: 'sources.html' }],
          stamp: CTX && CTX.asof ? ('Register as of ' + CTX.asof) : ''
        });
        return;
      }
      if (t.closest('#btn-suggest') && T.openFeedbackModal) { T.openFeedbackModal({ title: 'Suggest delivery evidence', sub: 'Share a source on build costs, equipment lead times, skilled labour, contractors, codes or permit rules for verification.', placeholder: 'What it shows, figure and unit, date, and where it is published...' }); return; }
      if ((b = t.closest('a[href^="#sec-"]')) && !b.closest('.t7-nav, .t8-nav')) { e.preventDefault(); var id = b.getAttribute('href').slice(1), el = document.getElementById(id); if (id === 'sec-read' && el) el.open = true; goSec(id); }
    });
  }

  T.loadReg().then(function (ctx) {
    CTX = ctx;
    if (ctx.countries && ctx.countries[0] && ctx.countries[0].Country) COUNTRY = ctx.countries[0].Country;
    M = compute();
    render(); bind(); loadChanges();
    var _y; Promise.all([T.ensureEvidence(CTX), T.ensureSources(CTX).catch(function () {})]).then(function () { _y = window.scrollY; render(); window.scrollTo(0, _y); });
    var deep = T.getDeepFind();
    if (/^DLV-/i.test(deep)) { var r = (ctx.deliveryfactors || []).filter(function (x) { return x['Factor ID'] === deep.toUpperCase(); })[0]; if (r) openArea(r.Area); }
    else if (/^FRM-/i.test(deep)) { goSec('sec-8-4'); openFirm(deep.toUpperCase()); }
    else if (AREA_SEC[deep]) goSec(AREA_SEC[deep]);
    else if (/^sec-8-\d$/.test((location.hash || '').slice(1))) goSec(location.hash.slice(1));
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
