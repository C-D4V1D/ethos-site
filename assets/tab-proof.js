/* Ethos proof panel for tab-shell pages (Tab 8 first; 19 Dec 2026).
   The same right-hand "Proof" drawer the dc-lite pages use (assets/dc-inspector.js), rebuilt without the
   component runtime: value, record, source and calculation views, a back stack, Esc to close, no scrim.
   API: EthosTab.openProof(target, ctx)  target.kind = 'value' | 'record' | 'source' | 'calc'
     value:  { tab, id, field, shown? }
     record: { tab, id, extra?: { label, rows:[{label,value,go}] }, actions? }
     source: { id }
     calc:   { title, sub?, value?, formula?, rows:[{label, value, go?}], excluded?, actions? }
   A row/extra "go" is another target, opened inside the panel (Back returns). */
(function () {
  'use strict';
  var T = window.EthosTab; if (!T) return;
  var esc = T.esc;
  var TABS = {
    Projects: ['projects', 'ID', 'Project', 'pipeline.html?card=', 'Open this project’s card in Tab 3 →'],
    Investments: ['investments', 'Investment ID', 'Title', 'investment.html#id=', 'Open this investment in Tab 5 →'],
    Figures: ['figures', 'Figure ID', 'Figure', '', ''],
    MarketSeries: ['marketseries', 'Series ID', 'Series', '', ''],
    PolicyRules: ['rules', 'Rule ID', 'Rule', 'policy.html#find=', 'Open in Tab 6 Policy and planning →'],
    Assumptions: ['assumptions', 'Assumption ID', 'Assumption', 'sources.html#find=', 'Open in Tab 16 Assumptions →'],
    DeliveryFactors: ['deliveryfactors', 'Factor ID', 'Area', 'delivery.html#find=', 'Open in Tab 8 Delivery environment →'],
    Firms: ['firms', 'Firm ID', 'Name', 'delivery.html#find=', 'Open in Tab 8 Delivery environment →'],
    Risks: ['risks', 'Risk ID', 'Title', 'risks.html#find=', 'Open in Tab 9 Risks →'],
    Trends: ['trends', 'Trend ID', 'Title', 'trends.html#find=', 'Open in Tab 7 Trends →'],
    TrendItems: ['trenditems', 'Item ID', 'Name', 'trends.html#find=', 'Open in Tab 7 Trends →']
  };
  var TONE = { Q: '#12B76A', E: '#7A5AF8', R: '#1863DC', L: '#1863DC', S: '#8A8A90', N: '#F79009' };
  var STATUS = { Q: 'Quote checked: the source states this value', E: 'Calculated from verified figures (the source does not print this exact number)', R: 'Approved, quote not yet stored', L: 'Source given, quote not yet checked', S: 'Only the record’s general source', N: 'Being researched' };
  var NOTE = { Q: 'The quote below was checked against the source page before the value was approved.', E: 'No published source prints this exact figure. It was calculated from verified register facts and checked before publishing.', R: 'Approved, but the exact words were not stored yet; queued for automated verification.', L: 'The source is linked but its exact words were not stored.', S: 'This record cites one source for the whole record. It may not state this exact value; queued for quote verification.', N: 'Source verification for this value is queued; treat as unconfirmed until verified.' };
  var CERT = { Calculated: ['#F4F3FF', '#5925DC', '#BDB4FE', 'solid', '#7A5AF8'], Confirmed: ['#ECFDF3', '#067647', '#A6F4C5', 'solid', '#12B76A'], Reported: ['#EFF8FF', '#175CD3', '#B2DDFF', 'solid', '#1863DC'], 'Early signal': ['#FFFAEB', '#B54708', '#FEDF89', 'solid', '#F79009'], Estimate: ['#F4F3FF', '#5925DC', '#BDB4FE', 'dashed', '#7A5AF8'], Illustrative: ['#F4F4F5', '#52525B', '#D4D4D8', 'dashed', '#8A8A90'] };

  var wrap, panel, stack = [], CTX = null, onKey = false;
  function https(u) { u = String(u || '').trim(); return /^https?:\/\//.test(u) ? u : ''; }
  function rec(tab, id) { var L = TABS[tab]; if (!L || !CTX) return null; return (CTX[L[0]] || []).filter(function (r) { return r[L[1]] === id; })[0] || null; }
  function ev(tab, id) { return (CTX && CTX.byEv && CTX.byEv[tab + '|' + id]) || null; }
  function code(e) { return e == null ? 'N' : (typeof e === 'string' ? e : e[0]); }
  function src(sid) { var s = sid && CTX && CTX.bySrc && CTX.bySrc[sid]; return s ? { id: sid, title: s.Title || '', pub: s.Publisher || '', tier: [s.Origin, s.Tier].filter(Boolean).join(' · '), date: s['Date published'] || 'not stated', url: https(s.URL || s['Archived URL']) } : null; }
  function certChip(cert, orig) {
    if (!cert) return ''; var c = CERT[cert] || ['#F4F4F5', '#3A3A3F', '#D0D0D4', 'solid', '#8A8A90'];
    return '<div class="ib-wrap" style="margin-top:10px"><span class="ib-cert" style="background:' + c[0] + ';color:' + c[1] + ';border-color:' + c[2] + ';border-style:' + c[3] + '"><i style="background:' + c[4] + '"></i>' + esc(cert) + '</span>' + (orig ? '<span class="ib-orig">' + esc(orig) + '</span>' : '') + '</div>';
  }
  function row(k, v, raw) { return '<div class="row"><span style="color:#626266;flex:0 0 34%;min-width:0">' + esc(k) + '</span><span style="text-align:right;flex:1 1 auto;min-width:0">' + (raw ? v : esc(v)) + '</span></div>'; }
  var GO = [];
  function goBtn(t, label, style) { GO.push(t); return '<button type="button" class="lnk" data-tp-go="' + (GO.length - 1) + '"' + (style ? ' style="' + style + '"' : '') + '>' + label + '</button>'; }
  function acts(list) {
    return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px">' + (list || []).map(function (a) {
      if (a.go) { GO.push(a.go); return '<button type="button" class="btn" data-tp-go="' + (GO.length - 1) + '">' + esc(a.label) + '</button>'; }
      if (a.onClick) { GO.push({ kind: '_fn', fn: a.onClick }); return '<button type="button" class="btn" data-tp-go="' + (GO.length - 1) + '">' + esc(a.label) + '</button>'; }
      return '<a class="btn" href="' + esc(a.href) + '"' + (a.ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(a.label) + '</a>';
    }).join('') + '</div>';
  }
  function pageAct(tab, id) { var L = TABS[tab]; return L && L[3] ? { label: L[4], href: L[3] + encodeURIComponent(id) } : null; }

  function valueView(t) {
    var r = rec(t.tab, t.id) || {}, all = ev(t.tab, t.id) || {}, e = all[t.field], c = code(e);
    var sid = (Array.isArray(e) && e[2]) || (c === 'S' ? all._src : '') || r['Source ID'] || '';
    var s = sid ? src(String(sid).split(/[,; ]+/)[0]) : null;
    if (c === 'N' && s) c = 'S';
    var cert = c === 'E' ? (s ? 'Calculated' : 'Estimate') : ((Array.isArray(e) && e[10]) || (c === 'Q' ? 'Confirmed' : (c === 'N' ? '' : 'Reported')));
    var orig = c === 'E' ? 'Derived' : ((Array.isArray(e) && e[11]) || (s && CTX.bySrc[s.id] && CTX.bySrc[s.id].Origin) || '');
    var val = t.shown != null ? String(t.shown) : (String(r[t.field] == null ? '' : r[t.field]).trim() || 'Being researched');
    var h = '<div style="margin-top:14px;padding:12px;border:1px solid #E2E2E2;border-radius:6px;background:#FAFAFA"><div class="lbl">' + esc(t.field) + '</div>' +
      '<div style="font-size:' + (val.length > 60 ? '14px;font-weight:500' : '22px;font-weight:700') + ';margin-top:4px;white-space:pre-wrap;line-height:1.3">' + esc(val) + '</div></div>' +
      certChip(cert, orig) +
      '<div style="display:flex;gap:8px;align-items:flex-start;margin-top:12px;font-size:13px;font-weight:600"><span class="dot" style="background:' + TONE[c] + '"></span><span>' + STATUS[c] + '</span></div>' +
      '<div style="font-size:12px;color:#3A3A3F;margin-top:4px;line-height:1.5">' + NOTE[c] + '</div>';
    var q = Array.isArray(e) ? String(e[3] || '').replace(/^\[Derived estimate\]\s*/i, '') : '';
    if (c === 'E' && q) q = q.replace(/\s*\((?:S\d{2,4}|SER-[A-Z0-9-]+|FIG-[A-Z0-9-]+)(?:\s*,\s*(?:S\d{2,4}|SER-[A-Z0-9-]+|FIG-[A-Z0-9-]+))*\)/g, '').replace(/\b(?:SER|FIG)-[A-Z]{2}-[A-Z0-9-]+\b/g, '').replace(/\s{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
    if (q) h += '<div class="lbl" style="margin-top:14px">' + (c === 'E' ? 'Derivation reasoning' : 'Exact words in the source') + '</div><blockquote>' + esc(q) + '</blockquote>';
    if (s) h += '<div class="lbl" style="margin-top:14px">Source</div><div class="row" style="border-top:0">' + goBtn({ kind: 'source', id: s.id }, esc(s.title || s.pub || 'Source document'), 'font-weight:600') + '</div>' +
      '<div style="font-size:12px;color:#3A3A3F">' + esc([s.pub, s.tier, 'published ' + s.date].filter(Boolean).join(' · ')) + '</div>';
    h += '<div style="margin-top:12px">';
    if (Array.isArray(e)) {
      if (e[1]) h += row('Review row', e[1]);
      if (e[4]) h += row('Source date', e[4]);
      if (e[5] || e[6]) h += row('Verified', [/^(ai judge|ai reviewer|auto \(rule\)|researcher|gap filler)$/i.test(String(e[5] || '').trim()) ? 'Automated verification' : e[5], e[6]].filter(Boolean).join(' · '));
      if (e[8]) { var u2 = https(e[8]); h += row('Second source', u2 ? '<a class="lnk" href="' + esc(u2) + '" target="_blank" rel="noopener">' + esc(u2.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) + ' ↗</a>' : esc(e[8]), true); }
      if (e[9]) h += row('Note', 'Value edited after approval: re-check pending');
    }
    if (r['As of']) h += row('As of', r['As of']);
    h += row('Register tab', t.tab) + '</div>';
    var a = []; var pa = pageAct(t.tab, t.id); if (pa) a.push(pa);
    if (s && s.url) a.push({ label: 'Open source document ↗', href: s.url, ext: true });
    var u = Array.isArray(e) && https(e[7]); if (u && (!s || u !== s.url)) a.push({ label: 'Open the page quoted ↗', href: u, ext: true });
    a.push({ label: 'Whole record', go: { kind: 'record', tab: t.tab, id: t.id } });
    return { kind: 'Proof', title: r[(TABS[t.tab] || [])[2]] || r.Key || t.tab, sub: t.tab + (r.Key && r[(TABS[t.tab] || [])[2]] ? ' · ' + r.Key : ''), body: h + acts(a) };
  }

  function recordView(t) {
    var r = rec(t.tab, t.id);
    if (!r) return { kind: 'Record', title: t.id, sub: t.tab, body: '<p style="font-size:13px;color:#3A3A3F;margin-top:12px">This record is not in the loaded register.</p>' };
    var L = TABS[t.tab], all = ev(t.tab, t.id) || {}, q = 0, n = 0, rows = '';
    Object.keys(r).filter(function (k) { return !/^_|^Country$|^Source IDs?$/i.test(k) && k !== L[1] && r[k] !== '' && r[k] != null; }).forEach(function (k) {
      var proofCol = /source|url|evidence|notes$|^(last checked|last reviewed|added on|date checked|confidence|data status|rank on page)$/i.test(k);
      var c = proofCol ? 'S' : code(all[k]); if (c === 'N' && all._src && !proofCol) c = 'S';
      if (!proofCol) { n++; if (c === 'Q') q++; }
      var v = String(r[k]).replace(/\s+/g, ' ').trim(); if (v.length > 110) v = v.slice(0, 107) + '…';
      rows += '<div class="row"><span style="display:flex;gap:7px;color:#626266;flex:0 0 42%"><span class="dot" style="background:' + (proofCol ? '#D0D0D0' : TONE[c]) + '"></span>' + esc(k) + '</span>' +
        goBtn({ kind: 'value', tab: t.tab, id: t.id, field: k }, esc(v), 'text-align:right;color:#030303;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px') + '</div>';
    });
    var h = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><span class="mono" style="font-size:11px;padding:3px 7px;border:1px solid #D0D0D0;border-radius:3px">' + q + ' of ' + n + ' values proven by an exact quote</span></div>' +
      '<div style="display:flex;gap:10px;margin-top:10px;font-size:11px;color:#626266;flex-wrap:wrap" class="mono">' +
      [['#12B76A', 'quote checked'], ['#1863DC', 'source given'], ['#8A8A90', 'record’s general source'], ['#7A5AF8', 'calculated'], ['#F79009', 'being researched']].map(function (x) { return '<span><span class="dot" style="background:' + x[0] + ';margin:0 4px 0 0"></span>' + x[1] + '</span>'; }).join('') + '</div>' +
      '<div style="margin-top:10px">' + rows + '</div>';
    if (t.extra && t.extra.rows && t.extra.rows.length) h += '<div class="lbl" style="margin-top:16px">' + esc(t.extra.label) + '</div>' + t.extra.rows.map(extraRow).join('');
    var sids = {}; Object.keys(all).forEach(function (k) { var e = all[k]; if (Array.isArray(e) && e[2]) String(e[2]).split(/[,; ]+/).forEach(function (s) { if (s) sids[s] = 1; }); });
    if (all._src) String(all._src).split(/[,; ]+/).forEach(function (s) { if (s) sids[s] = 1; });
    (String(r['Source ID'] || r['Source IDs'] || '').match(/S\d{2,4}/g) || []).forEach(function (s) { sids[s] = 1; });
    var sl = Object.keys(sids);
    if (sl.length) h += '<div class="lbl" style="margin-top:16px">Sources behind this record</div>' + sl.map(function (sid) { var x = src(sid); return '<div class="row">' + goBtn({ kind: 'source', id: sid }, esc(x ? (x.title || x.pub) : 'Source details')) + '<span class="mono" style="font-size:11px;color:#626266">' + esc(x ? x.tier : '') + '</span></div>'; }).join('');
    var hist = (CTX._changes || []).filter(function (c) { return c['Item ID'] === t.id; }).sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)); }).slice(0, 8);
    if (hist.length) h += '<div class="lbl" style="margin-top:16px">Change history (newest first)</div>' + hist.map(function (c) {
      var nv = String(c['New value'] || '').trim(); if (nv.length > 140) nv = nv.slice(0, 137) + '…';
      return '<div style="border-top:1px solid #EDEDED;padding-top:8px;margin-top:8px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span style="font-size:12.5px;font-weight:600">' + esc(c.Field || '') + '</span><span class="mono" style="font-size:11px;color:#626266">' + esc([String(c.Date || '').slice(0, 10), c['Review ID']].filter(Boolean).join(' · ')) + '</span></div><div style="font-size:13px;margin-top:3px">' + esc(nv || '(cleared)') + '</div></div>';
    }).join('');
    var a = (t.actions || []).slice(); var pa = pageAct(t.tab, t.id); if (pa && !a.length) a.push(pa);
    Object.keys(r).filter(function (k) { return /source url|^website$/i.test(k) && https(r[k]); }).forEach(function (k) { a.push({ label: (/website/i.test(k) ? 'Website' : 'Source document') + ' ↗', href: https(r[k]), ext: true }); });
    return { kind: 'Record', title: r[L[2]] || t.tab, sub: t.tab, body: h + acts(a) };
  }
  function extraRow(x) {
    return '<div class="row"><span style="color:#626266;flex:1 1 55%">' + (x.go ? goBtn(x.go, esc(x.label)) : esc(x.label)) + '</span><span style="text-align:right;font-weight:600">' + esc(x.value == null ? '' : x.value) + '</span></div>';
  }

  function sourceView(t) {
    var s = CTX && CTX.bySrc && CTX.bySrc[t.id];
    if (!s) return { kind: 'Source', title: t.id, sub: 'Source', body: '<p style="font-size:13px;color:#3A3A3F;margin-top:12px">' + esc(t.id) + ' is cited in the register but its details are not loaded here.</p>' + acts([{ label: 'Open in Tab 16 Sources', href: 'sources.html#id=' + encodeURIComponent(t.id) }]) };
    var lsTxt = https(s.URL) ? (s['Link status'] || 'Not yet checked') : 'No URL stored yet';
    var lsCol = /^working/i.test(lsTxt) ? '#12B76A' : (/^(no url|broken|dead|404)/i.test(lsTxt) ? '#B42318' : '#D0D0D0');
    var lsHtml = '<span style="display:inline-flex;align-items:center;gap:6px;justify-content:flex-end"><span class="ud" style="background:' + lsCol + ';margin:0"></span><span>' + esc(lsTxt) + '</span></span>';
    var h = '<div style="margin-top:12px">' + [['Publisher', s.Publisher], ['Origin', s.Origin], ['Type', s['Source type']], ['Tier', s.Tier], ['Published', s['Date published']], ['Accessed', s['Date accessed']], ['Link status', lsHtml, true], ['Language', s.Language]].filter(function (x) { return x[1]; }).map(function (x) { return row(x[0], x[1], !!x[2]); }).join('') + '</div>';
    function recLabel(id) {
      var tab = Object.keys(TABS).filter(function (k) { return rec(k, id); })[0];
      if (!tab) return id;
      var r0 = rec(tab, id) || {}, nm = r0[TABS[tab][2]] || '';
      if (r0.Key && nm && nm.indexOf(r0.Key) < 0) nm = nm + ' — ' + r0.Key;
      else if (r0.Scope && r0.Scope !== 'Country' && nm && nm.indexOf(r0.Scope) < 0) nm = nm + ' (' + r0.Scope + ')';
      return nm || tab;
    }
    if (s.quote && s.quote[0]) h += '<div class="lbl" style="margin-top:14px">Exact words in the source</div><blockquote>' + esc(s.quote[0]) + '</blockquote>' + (s.quote[2] ? '<div class="mono" style="font-size:11px;color:#626266;margin-top:4px">For ' + esc(recLabel(s.quote[2]) + (s.quote[3] ? ' · ' + s.quote[3] : '')) + '</div>' : '');
    var cited = String(s['Cited by (auto)'] || '').split(';').map(function (x) { return x.trim(); }).filter(function (x) { return x && !/not cited/.test(x); });
    if (cited.length) h += '<div class="lbl" style="margin-top:16px">Values that cite this source (' + cited.length + ')</div>' + cited.slice(0, 25).map(function (x) {
      var m = x.split(' · '), id = m[0], f = m.slice(1).join(' · '), tab = Object.keys(TABS).filter(function (k) { return rec(k, id); })[0];
      var lbl = tab ? (recLabel(id) + (f ? ' · ' + f : '')) : x.replace(/^(FIG|SER|DLV|FRM)-[A-Z0-9-]+\s*·\s*/i, '');
      return '<div class="row">' + (tab ? goBtn({ kind: 'value', tab: tab, id: id, field: f }, esc(lbl)) : '<span>' + esc(lbl) + '</span>') + '</div>';
    }).join('');
    var a = []; if (https(s.URL)) a.push({ label: 'Open source document ↗', href: https(s.URL), ext: true });
    if (https(s['Archived URL'])) a.push({ label: 'Archived copy ↗', href: https(s['Archived URL']), ext: true });
    a.push({ label: 'Open in Tab 16 Sources', href: 'sources.html#id=' + encodeURIComponent(t.id) });
    return { kind: 'Source', title: s.Title || s.Publisher || 'Source', sub: [s.Publisher, s.Origin, s.Tier].filter(Boolean).join(' · '), body: h + acts(a) };
  }

  function calcView(t) {
    var h = '';
    if (t.value != null && t.value !== '') h += '<div style="margin-top:14px;padding:12px;border:1px solid #E2E2E2;border-radius:6px;background:#FAFAFA"><div class="lbl">' + esc(t.valueLabel || 'Result') + '</div><div style="font-size:22px;font-weight:700;margin-top:4px;line-height:1.25">' + esc(t.value) + '</div></div>';
    if (t.formula) h += '<div class="lbl" style="margin-top:14px">How it is worked out</div><div style="font-size:13px;color:#3A3A3F;margin-top:4px;line-height:1.55">' + esc(t.formula) + '</div>';
    if (t.rows && t.rows.length) h += '<div class="lbl" style="margin-top:14px">' + esc(t.rowsLabel || ('Inputs (' + t.rows.length + ')')) + '</div>' + t.rows.map(extraRow).join('');
    if (t.excluded) h += '<div style="font-size:12px;color:#626266;margin-top:10px;line-height:1.5">' + esc(t.excluded) + '</div>';
    return { kind: t.label || 'Calculation', title: t.title, sub: t.sub || 'Calculated from the register', body: h + acts(t.actions) };
  }

  /* generic details (all EthosTab.openModal calls on tab-shell pages now open in this panel) */
  function htmlView(o) {
    var h = '';
    if (o.badgesHtml) h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px">' + o.badgesHtml + '</div>';
    if (o.bodyHtml) h += '<div class="tp-html" style="margin-top:12px">' + o.bodyHtml + '</div>';
    if (o.kv && o.kv.length) h += '<div style="margin-top:12px">' + o.kv.filter(function (x) { return x[1] !== '' && x[1] != null; }).map(function (x) { return row(x[0], x[2] ? x[1] : String(x[1]), !!x[2]); }).join('') + '</div>';
    if (o.quote) h += '<div class="lbl" style="margin-top:14px">Exact words in the source</div><blockquote>' + esc(o.quote) + '</blockquote>';
    return { kind: o.label, title: o.title, sub: o.sub, body: h + acts(o.actions) };
  }
  function ensurePanel() {
    if (wrap) return;
    wrap = document.createElement('div'); wrap.id = 'tp-wrap'; wrap.setAttribute('hidden', '');
    wrap.innerHTML = '<div class="ip" role="dialog" aria-label="Proof and record panel"></div>';
    document.body.appendChild(wrap); panel = wrap.firstChild;
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tp-go]'); if (b) { var g = GO[+b.getAttribute('data-tp-go')]; if (!g) return; e.preventDefault(); if (g.kind === '_fn') { g.fn(e, b); return; } stack.push(g); draw(); return; }
      if (e.target.closest('[data-tp-x]')) { close(); return; }
      if (e.target.closest('[data-tp-back]')) { stack.pop(); draw(); }
    });
    if (!onKey) { onKey = true; document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && wrap && !wrap.hasAttribute('hidden')) close(); }); }
  }
  function draw() {
    var t = stack[stack.length - 1]; if (!t) return close(); GO = [];
    var v = t.kind === 'value' ? valueView(t) : t.kind === 'record' ? recordView(t) : t.kind === 'source' ? sourceView(t) : t.kind === 'html' ? htmlView(t) : calcView(t);
    panel.innerHTML = '<div style="display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid #E2E2E2">' +
      (stack.length > 1 ? '<button type="button" class="btn" data-tp-back aria-label="Back">← Back</button>' : '') +
      '<span class="lbl" style="flex:1">' + esc(v.kind) + '</span><button type="button" class="btn" data-tp-x aria-label="Close panel">✕</button></div>' +
      '<div class="tp-bd" style="overflow-y:auto;overflow-x:hidden;flex:1;padding:16px;min-width:0;overflow-wrap:break-word;word-break:normal">' +
      '<div style="font-size:19px;font-weight:700;line-height:1.25">' + esc(v.title || '') + '</div><div class="mono" style="font-size:11px;color:#626266;margin-top:4px">' + esc(v.sub || '') + '</div>' +
      v.body + (CTX && CTX.asof ? '<div class="mono" style="font-size:11px;color:#8A8A90;margin-top:18px">' + esc('Register as of ' + T.fmtDate(String(CTX.asof).slice(0, 10))) + '</div>' : '') + '</div>';
    wrap.removeAttribute('hidden'); var bd = panel.querySelector('.tp-bd'); if (bd) bd.scrollTop = 0;
    var x = panel.querySelector('[data-tp-x]'); if (x && document.activeElement && !panel.contains(document.activeElement)) x.focus({ preventScroll: true });
  }
  function close() { if (wrap) wrap.setAttribute('hidden', ''); stack = []; }
  function openProof(target, ctx) {
    CTX = ctx || CTX; ensurePanel(); if (origClose) origClose();
    stack = [target]; draw();
    var need = []; if (CTX && !CTX._evLoaded && T.ensureEvidence) need.push(T.ensureEvidence(CTX)); if (CTX && !CTX._srcLoaded && T.ensureSources) need.push(T.ensureSources(CTX).catch(function () {}));
    if (need.length) Promise.all(need).then(function () { if (!wrap.hasAttribute('hidden')) draw(); });
  }
  var origClose = T.closeModal;
  T.openProof = openProof; T.closeProof = close;
  T.openModal = function (opts) {
    opts = opts || {}; var k = String(opts.kicker || '').split(' · ');
    openProof({ kind: 'html', label: k[0] || 'Details', sub: k.slice(1).join(' · '), title: opts.title || '', badgesHtml: opts.badgesHtml, bodyHtml: opts.bodyHtml, kv: opts.kv, quote: opts.quote,
      actions: (opts.actions || []).map(function (a) { return a.href ? { label: a.label, href: a.href, ext: a.ext } : { label: a.label, onClick: a.onClick || function () {} }; }) });
  };
  T.openSourceModal = function (sid, ctx) { openProof({ kind: 'source', id: sid }, ctx); };
  T.closeModal = function () { if (origClose) origClose(); close(); };
})();
