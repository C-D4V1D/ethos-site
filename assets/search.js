/* Ethos site search: instant, typo- and accent-tolerant, grouped results with type / country / tab filters.
   Register records are indexed in the browser from /register.json (so it follows every vm2 push, no build step);
   page headings, tab names and glossary come from /assets/search-pages.json (built by pages-src/build_search_index.js).
   Also resolves deep links (#project=, #id=, #find=, #sec=, #q=) so a result opens the exact record or section. */
(function () {
  'use strict';
  if (window.Ethos && window.Ethos.search) return;
  var REG = '/register.json', PGS = '/assets/search-pages.json', LS = 'ethos.search.recent.v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TYPES = [
    { id: 'project', label: 'Projects', one: 'Project', icon: '<path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6M8 11h.01M12 11h.01M16 11h.01"/>' },
    { id: 'company', label: 'Companies', one: 'Company', icon: '<path d="M3 8h18v12H3zM8 8V5h8v3M3 13h18"/>' },
    { id: 'site', label: 'Sites', one: 'Site', icon: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>' },
    { id: 'figure', label: 'Figures', one: 'Figure', icon: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>' },
    { id: 'deal', label: 'Investments', one: 'Investment', icon: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>' },
    { id: 'grid', label: 'Grid & rules', one: 'Grid & rules', icon: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>' },
    { id: 'page', label: 'Pages', one: 'Page', icon: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>' },
    { id: 'news', label: 'News', one: 'News', icon: '<path d="M4 5h13v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zm13 4h3v9a2 2 0 0 1-2 2h-1M8 9h5M8 13h5M8 17h3"/>' },
    { id: 'source', label: 'Sources', one: 'Source', icon: '<path d="M10 13a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 11a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 19.7l1-1"/>' }
  ];
  var TYPE = {}; TYPES.forEach(function (t) { TYPE[t.id] = t; });
  var SUGGEST = ['Microsoft', 'Aragón', 'AECOM', 'PIGA', 'Madrid', 'grid access'];

  /* ---------- text helpers ---------- */
  var EXTRA = { 'ß': 'ss', 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'đ': 'd', 'ł': 'l', 'ı': 'i' }, EXTRA_RE = /[ßøæœđłı]/g;
  function fold(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(EXTRA_RE, function (m) { return EXTRA[m]; }); }
  function foldChar(ch) { return ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(EXTRA_RE, function (m) { return EXTRA[m]; }); }
  function words(f) { return f.match(/[a-z0-9]+/g) || []; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function fmtDate(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(iso || ''); }
  function mwTxt(v) { var n = parseFloat(v); return isFinite(n) ? (Math.round(n * 10) / 10).toLocaleString('en-GB') : ''; }
  function dl(a, b, max) { // Damerau-Levenshtein (optimal string alignment) with early exit
    var la = a.length, lb = b.length; if (Math.abs(la - lb) > max) return max + 1;
    var p2 = [], p1 = [], c = [], i, j, min;
    for (j = 0; j <= lb; j++) p1[j] = j;
    for (i = 1; i <= la; i++) {
      c[0] = i; min = c[0];
      for (j = 1; j <= lb; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        var v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + cost);
        if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v; if (v < min) min = v;
      }
      if (min > max) return max + 1;
      p2 = p1; p1 = c.slice();
    }
    return p1[lb];
  }

  /* ---------- index ---------- */
  var IDX = null, loadP = null;
  function rowsOf(chunks, prefix) { var o = []; Object.keys(chunks).sort().forEach(function (k) { if (k.indexOf(prefix) === 0 && Array.isArray(chunks[k])) o = o.concat(chunks[k]); }); return o; }
  function cleanName(raw) {
    var s = norm(String(raw || '').replace(/\([^)]*\)/g, ' ')); if (!s || /^(not|no|none|unknown|n\/a|tbc|tba)\b/i.test(s)) return [];
    return s.split(/\s*(?:;|\/|\+|\band\b)\s*/i).map(function (x) {
      return norm(x.replace(/[,.\s]*\b(S\.?\s?L\.?\s?U?\.?|S\.?\s?A\.?|Inc\.?|Ltd\.?|Limited|SOCIMI|Corporation|LLC|plc|SE)\s*$/i, '').replace(/[,\s]+$/, ''));
    }).filter(function (x) { return x && x.length >= 2 && x.length <= 45 && /^[A-Z0-9À-Ý]/.test(x) && !/^(not|no|none|unknown|n\/a|tbc|tba)\b/i.test(x) && !/\b(referenced|stated|named|planned)\b/i.test(x); });
  }
  function build(reg, pg) {
    var ch = reg.chunks || {}, docs = [], vocab = new Map();
    var countries = rowsOf(ch, 'rec-countries'), codeOf = {}, statusOf = {};
    countries.forEach(function (c) { codeOf[c.Country] = String(c.Code || '').toUpperCase().replace(/^UK$/, 'GB'); statusOf[c.Country] = c.Status; });
    var tabName = {}, tabPage = {};
    (pg.tabs || []).forEach(function (t) { if (t.n) tabName[t.n] = t.name; });
    Object.keys(pg.pages || {}).forEach(function (f) { tabPage[pg.pages[f].tab] = f; });
    function U(file, hash) { return '/' + file + (hash ? '#' + hash : ''); }
    function H(o) { return Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }
    function add(d, fields) {
      d.i = docs.length; d.f = []; d.w = [];
      fields.forEach(function (f) { if (f[1] != null && String(f[1]).trim() !== '' && d.f.length < 63) { d.f.push({ l: f[0], t: norm(f[1]) }); d.w.push(f[2]); } });
      d.f.forEach(function (f, k) {
        var seen = {}; words(fold(f.t)).forEach(function (w) { if (seen[w]) return; seen[w] = 1; var a = vocab.get(w); if (!a) vocab.set(w, a = []); a.push(d.i * 64 + k); });
        if (f.id) { var cj = fold(f.t).replace(/[^a-z0-9]/g, ''); if (cj && !seen[cj]) { var a2 = vocab.get(cj); if (!a2) vocab.set(cj, a2 = []); a2.push(d.i * 64 + k); } }
      });
      d.vis = {}; words(fold([d.title].concat(d.meta || [], d.val || '', (d.badge && d.badge.t) || '').join(' '))).forEach(function (w) { d.vis[w] = 1; });
      d.ft = fold(d.title); docs.push(d); return d;
    }
    function cc(name) { return name && codeOf[name] ? codeOf[name] : ''; }
    function F(l, t, w, id) { return [l, t, w, id]; }

    /* projects */
    var P = rowsOf(ch, 'rec-projects'), byCompany = {};
    function co(name, role, pid, extra) {
      var key = fold(name).replace(/[^a-z0-9]/g, ''); if (!key) return;
      var c = byCompany[key] || (byCompany[key] = { names: {}, roles: {}, pids: [], inv: [], country: '' });
      c.names[name] = (c.names[name] || 0) + 1; c.roles[role] = (c.roles[role] || 0) + 1;
      if (pid && c.pids.indexOf(pid) < 0) c.pids.push(pid);
      if (extra && c.inv.indexOf(extra) < 0) c.inv.push(extra);
    }
    var siteCampus = {}, siteTown = {}, firstPid = {};
    P.forEach(function (p) {
      var mw = mwTxt(p['Headline MW']), basis = (p['Headline basis'] || '').trim();
      var town = norm(p['Town / municipality']), prov = norm(p.Province || p.Region);
      var loc = town && prov && fold(town) !== fold(prov) ? town + ', ' + prov : (town || prov);
      var cap = mw ? mw + ' MW' + (basis ? ' ' + basis : '') : '';
      var on = norm(p['Expected online (year)']);
      var d = { type: 'project', kind: 'Project', title: p.Project || p.ID, country: p.Country || '', tab: 3, url: U('pipeline.html', H({ project: p.ID })), cert: p._cert || '', orig: p._orig || '',
        meta: [p.ID, loc, p.Developer, on ? 'online ' + on : ''].filter(Boolean), val: cap, badge: p.Stage ? { t: p.Stage, c: 'stage' } : null, pri: 1 };
      d.code = cc(d.country);
      add(d, [F('Project', p.Project, 12), F('ID', p.ID, 10, 1), F('Also known as', p['Also known as'], 9), F('Campus', p['Campus name'], 8), F('Developer', p.Developer, 7), F('Owner', p.Owner, 6), F('Operator', p.Operator, 6), F('End tenant', p['End tenant'], 6),
        F('JV partners', p['JV partners'], 4), F('Town', p['Town / municipality'], 6), F('Province', p.Province, 5), F('Region', p.Region, 5), F('Address', p['Address or site name'], 4), F('Stage', p.Stage, 4), F('Facility type', p['Facility type'], 3), F('Developer type', p['Developer type'], 2),
        F('Architect', p.Architect, 6), F('M&E designer', p['M&E designer'], 7), F('Structural engineer', p['Structural engineer'], 6), F('Main contractor', p['Main contractor'], 6), F('Project manager', p['Project manager'], 6), F('Grid operator', p['Grid operator'], 4),
        F('Permit / approval', p['Permit / approval'], 3), F('Capacity', cap, 3), F('Online', on ? 'online ' + on : '', 2), F('Build type', p['Build type (new build / expansion / retrofit)'], 2), F('Funding type', p['Funding type'], 2), F('Cooling', p['Cooling type'], 2),
        F('On-site generation', p['On-site generation type'], 2), F('Certification', p.Certification, 2), F('Renewable supply', p['Renewable supply or PPA'], 2), F('Site type', p['Brownfield or greenfield'], 2), F('Stall reason', p['Stall reason'], 2), F('Stage evidence', p['Stage evidence'], 2),
        F('Water source', p['Water source'], 1.5), F('Heat reuse', p['Heat reuse plan'], 1.5), F('Notes', p['Conflicts and notes'], 1.5), F('MW note', p['MW note'], 1.5), F('Confidence', p.Confidence, 1)]);
      firstPid[p.ID] = d;
      [['Developer', 'Developer'], ['Operator', 'Operator'], ['End tenant', 'End tenant'], ['Architect', 'Architect'], ['M&E designer', 'M&E designer'], ['Structural engineer', 'Structural engineer'], ['Main contractor', 'Main contractor'], ['Project manager', 'Project manager'], ['Grid operator', 'Grid operator']].forEach(function (rf) {
        cleanName(p[rf[0]]).forEach(function (n) { co(n, rf[1], p.ID); });
      });
      var cn = norm(p['Campus name']); if (cn) { var k = fold(cn); (siteCampus[k] = siteCampus[k] || { name: cn, ps: [] }).ps.push(p); }
      if (town) { var k2 = fold(town); (siteTown[k2] = siteTown[k2] || { name: town, ps: [] }).ps.push(p); }
    });
    /* investments (and their investors / parents as companies) */
    var INV = rowsOf(ch, 'rec-investments');
    INV.forEach(function (v) {
      cleanName(v.Investor).forEach(function (n) { co(n, 'Investor', '', v.Title); });
      cleanName(v['Parent company']).forEach(function (n) { co(n, 'Parent company', '', v.Title); });
      var amt = parseFloat(v['Amount (€ m)']);
      var d = { type: 'deal', kind: 'Investment', title: v.Title, country: v.Country || '', tab: 5, url: U('investment.html', H({ id: v['Investment ID'] })), cert: v._cert || '', orig: v._orig || '',
        meta: [v.Investor, [v.Kind, v['Investment period']].filter(Boolean).join(' · '), v.Region].filter(Boolean), val: isFinite(amt) ? '€' + amt.toLocaleString('en-GB') + ' m' : '', badge: v.Status ? { t: v.Status, c: 'plain' } : null, pri: 0.95 };
      d.code = cc(d.country);
      add(d, [F('Investment', v.Title, 12), F('ID', v['Investment ID'], 6, 1), F('Investor', v.Investor, 8), F('Parent company', v['Parent company'], 6), F('Covers', v['What it covers'], 3), F('Region', v.Region, 5), F('Municipality', v.Municipality, 5), F('Status', v.Status, 3), F('Kind of deal', v['Kind of deal'], 2),
        F('Investor type', v['Investor type'], 2), F('Public support', v['Public support'], 3), F('Linked projects', v['Linked project IDs'], 5), F('Why not counted', v['Why not counted'], 1.5)]);
    });
    /* companies */
    Object.keys(byCompany).forEach(function (k) {
      var c = byCompany[k], names = Object.keys(c.names).sort(function (a, b) { return c.names[b] - c.names[a] || a.length - b.length; });
      var name = names[0], roles = Object.keys(c.roles).sort(function (a, b) { return c.roles[b] - c.roles[a]; });
      var devN = 0; c.pids.forEach(function (pid) { var pr = P.filter(function (x) { return x.ID === pid; })[0]; if (pr && cleanName(pr.Developer).some(function (n) { return fold(n).replace(/[^a-z0-9]/g, '') === k; })) devN++; });
      var url = devN >= 2 ? U('pipeline.html', H({ q: name })) : c.pids.length ? U('pipeline.html', H({ project: c.pids[0] })) : c.inv.length ? U('investment.html', H({ find: c.inv[0] })) : U('investment.html');
      var d = { type: 'company', kind: 'Company', title: name, country: 'Spain', tab: c.pids.length ? 3 : 5, url: url,
        meta: [roles.slice(0, 4).join(', '), c.pids.length ? c.pids.length + (c.pids.length === 1 ? ' project' : ' projects') + ': ' + c.pids.slice(0, 4).join(', ') + (c.pids.length > 4 ? '…' : '') : '', c.inv.length && !c.pids.length ? c.inv.slice(0, 2).join('; ') : ''].filter(Boolean),
        val: '', badge: null, pri: 1 };
      d.code = cc(d.country);
      add(d, [F('Company', name, 12), F('Also written', names.slice(1).join('; '), 8), F('Roles', roles.join(', '), 3), F('Projects', c.pids.map(function (pid) { return firstPid[pid] ? firstPid[pid].title : pid; }).join('; '), 3), F('Deals', c.inv.join('; '), 3)]);
    });
    /* sites: campuses and towns */
    function siteDoc(s, kind) {
      var ps = s.ps, d0 = firstPid[ps[0].ID];
      var d = { type: 'site', kind: kind, title: s.name, country: ps[0].Country || '', tab: 3, url: U('pipeline.html', kind === 'Town' ? H({ q: s.name }) : H({ project: ps[0].ID })),
        meta: [kind, ps.length + (ps.length === 1 ? ' project' : ' projects'), norm(ps[0].Province || ps[0].Region)].filter(Boolean), val: '', badge: null, pri: 0.95 };
      d.code = cc(d.country);
      add(d, [F(kind, s.name, 12), F('Projects', ps.map(function (p) { return p.Project; }).join('; '), 3), F('Province', ps[0].Province, 4), F('Region', ps[0].Region, 4), F('Also known as', ps.map(function (p) { return p['Also known as']; }).filter(Boolean).join('; '), 3)]);
    }
    Object.keys(siteCampus).forEach(function (k) { siteDoc(siteCampus[k], 'Campus'); });
    Object.keys(siteTown).forEach(function (k) { siteDoc(siteTown[k], 'Town'); });
    /* figures, data series, assumptions */
    function tabOf(sec) { var m = /(?:Tab\s*|\bT)(\d+)/.exec(sec || ''); return m ? +m[1] : 0; }
    function secOf(sec) { var m = /(\d+\.\d+)/.exec(sec || ''); return m ? m[1] : ''; }
    rowsOf(ch, 'rec-figures').forEach(function (g) {
      var t = tabOf(g['Page section']), pgf = tabPage[t], val = norm(g.Value + ' ' + (g.Unit || ''));
      var d = { type: 'figure', kind: 'Figure', title: g.Figure, country: g.Country || '', tab: t || 0, url: pgf ? U(pgf, H({ sec: secOf(g['Page section']) })) : U('sources.html'), cert: g._cert || '', orig: g._orig || '',
        meta: [g.Scope, g['As of'], g.Topic].filter(Boolean), val: val, badge: g.Confidence ? { t: g.Confidence + ' confidence', c: 'plain' } : null, pri: 0.9 };
      d.code = cc(d.country);
      add(d, [F('Figure', g.Figure, 12), F('ID', g['Figure ID'], 6, 1), F('Topic', g.Topic, 4), F('Scope', g.Scope, 4), F('Value', val, 3), F('As of', g['As of'], 2), F('Source', g.Source, 2), F('Source ID', g['Source ID'], 2, 1), F('Confidence', g.Confidence, 1)]);
    });
    var ser = {};
    rowsOf(ch, 'rec-marketseries').forEach(function (r) { if (/Placeholder from the page mockup/i.test(r.Notes || '')) return; var k = r.Country + '|' + r.Series; (ser[k] = ser[k] || []).push(r); });
    Object.keys(ser).forEach(function (k) {
      var rs = ser[k], r0 = rs[0], t = tabOf(r0['Page section']), pgf = tabPage[t];
      var keys = rs.map(function (r) { return r.Key; });
      var d = { type: 'figure', kind: 'Data series', title: r0.Series, country: r0.Country || '', tab: t || 0, url: pgf ? U(pgf, H({ sec: secOf(r0['Page section']) })) : U('market-size.html'),
        meta: [rs.length + (rs.length === 1 ? ' value' : ' values'), keys.length > 1 ? keys[0] + ' to ' + keys[keys.length - 1] : keys[0], r0.Unit].filter(Boolean), val: '', badge: r0['Data status'] ? { t: r0['Data status'], c: 'plain' } : null, pri: 0.85 };
      d.code = cc(d.country);
      add(d, [F('Series', r0.Series, 12), F('Keys', keys.join(' '), 4), F('Unit', r0.Unit, 2), F('Page section', r0['Page section'], 2)]);
    });
    rowsOf(ch, 'rec-assumptions').forEach(function (a) {
      var d = { type: 'figure', kind: 'Assumption', title: a.Assumption, country: a.Country && a.Country !== 'All' ? a.Country : '', tab: 16, url: U('sources.html', H({ find: a.Assumption })),
        meta: [a['Assumption ID'], 'value used: ' + a['Value used'], a['Approved by'] ? 'approved by ' + a['Approved by'] : ''].filter(Boolean), val: '', badge: null, pri: 0.85 };
      d.code = cc(d.country);
      add(d, [F('Assumption', a.Assumption, 12), F('ID', a['Assumption ID'], 6, 1), F('Value used', a['Value used'], 3), F('Why', a.Why, 3), F('Where used', a['Where used'], 2)]);
    });
    /* grid nodes and rules */
    rowsOf(ch, 'rec-gridnodes').forEach(function (n) {
      var d = { type: 'grid', kind: 'Grid node', title: n.Node, country: n.Country || '', tab: 4, url: U('energy.html', H({ find: n.Node, sec: '4.4 Grid connection' })), cert: n._cert || '', orig: n._orig || '',
        meta: [n['Voltage (kV)'] ? n['Voltage (kV)'] + ' kV' : '', n.Operator, n.Region].filter(Boolean), val: '', badge: n.Status ? { t: n.Status, c: 'plain' } : null, pri: 0.9 };
      d.code = cc(d.country);
      add(d, [F('Node', n.Node, 12), F('ID', n['Node ID'], 5, 1), F('Operator', n.Operator, 6), F('Region', n.Region, 5), F('Voltage', n['Voltage (kV)'] ? n['Voltage (kV)'] + ' kV' : '', 3), F('Status', n.Status, 3), F('Note', n.Note, 2)]);
    });
    rowsOf(ch, 'rec-policyrules').forEach(function (r) {
      var d = { type: 'grid', kind: 'Rule', title: r.Rule, country: r.Country || '', tab: 6, url: U('policy.html', H({ find: r.Rule })),
        meta: [r.Article, r['Deadline / date'] && r['Deadline / date'] !== '—' ? fmtDate(r['Deadline / date']) : '', r['Applies to']].filter(Boolean), val: '', badge: r.Status ? { t: r.Status, c: 'plain' } : null, pri: 0.9 };
      d.code = cc(d.country);
      add(d, [F('Rule', r.Rule, 12), F('ID', r['Rule ID'], 5, 1), F('Article', r.Article, 5), F('Applies to', r['Applies to'], 4), F('Status', r.Status, 3), F('Value', r.Value, 2)]);
    });
    /* accounts, risks, tenders, opportunities, scores (Tabs 7, 12, 13, 15) */
    rowsOf(ch, 'rec-accounts').forEach(function (a) {
      if (!a.Company || String(a['Data status'] || '').toLowerCase() === 'illustrative') return;
      var d = { type: 'project', kind: 'Account', title: a.Company, country: a.Country || '', tab: 10, url: U('clients.html', H({ find: a.Company })),
        meta: [a['Account ID'], 'Sourced account', 'Tab 10'], val: '', badge: { t: 'Account', c: 'ok' }, pri: 0.92 };
      d.code = cc(d.country);
      add(d, [F('Company', a.Company, 12), F('ID', a['Account ID'], 6, 1), F('Notes', a.Notes, 4)]);
    });
    rowsOf(ch, 'rec-risks').forEach(function (r) {
      if (!r.Title) return;
      var sc = (parseInt(r['Likelihood (1-3)'], 10) || 1) * (parseInt(r['Impact (1-3)'], 10) || 1);
      var d = { type: 'grid', kind: 'Risk', title: r.Title, country: r.Country || '', tab: 9, url: U('risks.html', H({ find: r.Title })),
        meta: [r['Risk ID'], 'Score ' + sc + '/9', r.Trend, r['Linked IDs']].filter(Boolean), val: '', badge: sc >= 9 ? { t: 'Critical', c: 'warn' } : { t: 'Risk', c: 'plain' }, pri: 0.94 };
      d.code = cc(d.country);
      add(d, [F('Risk', r.Title, 12), F('ID', r['Risk ID'], 6, 1), F('Why', r.Why, 5), F('Linked', r['Linked IDs'], 4), F('Notes', r.Notes, 3)]);
    });
    rowsOf(ch, 'rec-trends').forEach(function (r) {
      if (!r.Title || /illustrat/i.test(r['Data status'] || '')) return;
      var d = { type: 'grid', kind: 'Trend', title: r.Title, country: r.Country || '', tab: 7, url: U('trends.html', H({ find: r['Trend ID'] })),
        meta: [r['Trend ID'], r['Trend area'], r.Direction, r['Linked IDs']].filter(Boolean), val: '', badge: { t: 'Trend', c: 'plain' }, pri: 0.93 };
      d.code = cc(d.country);
      add(d, [F('Trend', r.Title, 12), F('ID', r['Trend ID'], 6, 1), F('Area', r['Trend area'], 5), F('What is happening', r['What is happening'], 5), F('Key figure', r['Key figure'], 4), F('Linked', r['Linked IDs'], 4), F('M&E implication', r['M&E design implication'], 3), F('Ethos implication', r['Ethos implication'], 3), F('Notes', r.Notes, 2)]);
    });
    rowsOf(ch, 'rec-trenditems').forEach(function (r) {
      if (!r.Name || /illustrat/i.test(r['Data status'] || '')) return;
      var d = { type: 'grid', kind: r.Kind || 'Trend item', title: r.Name, country: r.Country || '', tab: 7, url: U('trends.html', H({ find: r['Item ID'] })), ext: /^https?:/.test(r['Source URL'] || '') ? r['Source URL'] : '',
        meta: [r['Item ID'], r['Company / operator'], r.Location, r['As of'] ? 'as of ' + fmtDate(r['As of']) : ''].filter(Boolean), val: '', badge: r.Status ? { t: r.Status, c: 'plain' } : null, pri: 0.93 };
      d.code = cc(d.country);
      add(d, [F('Name', r.Name, 12), F('ID', r['Item ID'], 6, 1), F('Kind', r.Kind, 5), F('Operator', r['Company / operator'], 6), F('Location', r.Location, 5), F('Area', r['Trend area'], 4), F('Status', r.Status, 3), F('Notes', r.Notes, 2)]);
    });
    rowsOf(ch, 'rec-deliveryfactors').forEach(function (r) {
      var nm = r.Area || r.Title; if (!nm || /illustrat/i.test(r['Data status'] || '')) return;
      var d = { type: 'grid', kind: 'Delivery factor', title: nm, country: r.Country || '', tab: 8, url: U('delivery.html', H({ find: r['Factor ID'] })),
        meta: [r['Factor ID'], r.Rating].filter(Boolean), val: '', badge: r.Rating ? { t: r.Rating, c: 'plain' } : null, pri: 0.93 };
      d.code = cc(d.country);
      add(d, [F('Area', nm, 12), F('ID', r['Factor ID'], 6, 1), F('Rating', r.Rating, 4), F('What it means', r['What it means'], 4), F('Key figure', r['Key figure'], 4)]);
    });
    rowsOf(ch, 'rec-firms').forEach(function (r) {
      if (!r.Name || /illustrat/i.test(r['Data status'] || '')) return;
      var d = { type: 'grid', kind: 'Firm', title: r.Name, country: r.Country || '', tab: 8, url: U('delivery.html', H({ find: r['Firm ID'] })),
        meta: [r['Firm ID'], r['Firm type']].filter(Boolean), val: '', badge: null, pri: 0.93 };
      d.code = cc(d.country);
      add(d, [F('Name', r.Name, 12), F('ID', r['Firm ID'], 6, 1), F('Type', r['Firm type'], 5)]);
    });
    rowsOf(ch, 'rec-tenders').forEach(function (t) {
      if (!t.Title) return;
      var d = { type: 'project', kind: 'Tender', title: t.Title, country: t.Country || '', tab: 13, url: U('opportunities.html', H({ find: t.Title })), ext: /^https?:/.test(t['Source URL'] || '') ? t['Source URL'] : '',
        meta: [t['Tender ID'], t.Buyer, t.Closes ? 'closes ' + fmtDate(t.Closes) : ''].filter(Boolean), val: '', badge: { t: 'Open tender', c: 'ok' }, pri: 1.02 };
      d.code = cc(d.country);
      add(d, [F('Title', t.Title, 12), F('ID', t['Tender ID'], 6, 1), F('Buyer', t.Buyer, 8), F('Scope', t.Scope, 5), F('Notes', t.Notes, 3)]);
    });
    /* Opportunity text holds live tokens such as {ES-025.M&E designer} or {ES-019.IT MW|MW0}: fill them from the register */
    var tokById = {};
    ['rec-projects', 'rec-figures', 'rec-policyrules'].forEach(function (pfx) { rowsOf(ch, pfx).forEach(function (r) { var id = r.ID || r['Figure ID'] || r['Rule ID']; if (id) tokById[id] = r; }); });
    var tok = function (str) {
      return String(str || '').replace(/\{([^{}|.]+)\.([^{}|]+)(?:\|([^{}]+))?\}/g, function (m, id, f, fm) {
        var r = tokById[id.trim()], v = r ? String(r[f.trim()] == null ? '' : r[f.trim()]).trim() : '';
        if (!v) return 'not published';
        if (fm && fm.trim() === 'MW0') { var n = parseFloat(v.replace(/,/g, '')); if (!isNaN(n)) return Math.round(n).toLocaleString('en-GB') + ' MW'; }
        return v;
      });
    };
    rowsOf(ch, 'rec-opportunities').forEach(function (o) {
      if (!o['Title on page']) return;
      var cleanTitle = String(o['Title on page']).replace(/\{[^{}]+\}/g, '').replace(/\s+·\s*$/, '').trim();
      var d = { type: 'project', kind: 'Opportunity', title: cleanTitle, country: o.Country || '', tab: 13, url: U('opportunities.html', H({ find: o['Project ID'] || cleanTitle })),
        meta: [o['Opportunity ID'], o['Project ID'], o['Rank on overview'] ? 'Overview #' + o['Rank on overview'] : ''].filter(Boolean), val: '', badge: { t: 'Pursuit', c: 'ok' }, pri: 0.96 };
      d.code = cc(d.country);
      add(d, [F('Opportunity', cleanTitle, 12), F('ID', o['Opportunity ID'], 6, 1), F('Project', o['Project ID'], 6, 1), F('Why now', tok(o['Why now']), 5), F('Next step', tok(o['Next step']), 3)]);
    });
    /* news */
    rowsOf(ch, 'news-').forEach(function (n) {
      if (!n.Headline) return;
      var d = { type: 'news', kind: 'News', title: n.Headline, country: n.Country || '', tab: 0, url: '/news.html?id=' + encodeURIComponent(n['News ID'] || ''), ext: /^https?:/.test(n['Source URL'] || '') ? n['Source URL'] : '',
        meta: [n.Impact, n.Country, n.Sector, n['Source publisher'], n.Date ? fmtDate(n.Date) : ''].filter(Boolean), val: '', badge: n.Impact === 'High' ? { t: 'High', c: 'ok' } : (n.Impact ? { t: n.Impact, c: 'plain' } : null), pri: n.Impact === 'High' ? 1.05 : 0.95 };
      d.code = cc(d.country);
      add(d, [F('Headline', n.Headline, 12), F('ID', n['News ID'], 7, 1), F('Country', n.Country, 7), F('Sector', n.Sector, 6), F('Ethos service', n['Ethos service'], 5), F('Publisher', n['Source publisher'], 6), F('Summary', n.Summary, 4), F('Why it matters', n['Why it matters'], 4)]);
    });
    /* sources */
    rowsOf(ch, 'src-').forEach(function (s) {
      if (!s.Title) return; var host = ''; try { host = new URL(s.URL).hostname.replace(/^www\./, ''); } catch (e) { }
      var d = { type: 'source', kind: 'Source', title: s.Title, country: '', tab: 16, url: U('sources.html', H({ id: s['Source ID'] })), ext: /^https?:/.test(s.URL || '') ? s.URL : '',
        meta: [s['Source ID'], s.Publisher, s['Source type'], s.Tier ? 'Tier ' + String(s.Tier).replace(/^T/, '') : '', s['Date published']].filter(Boolean), val: '', badge: null, host: host, pri: 0.8 };
      add(d, [F('Title', s.Title, 12), F('ID', s['Source ID'], 8, 1), F('Publisher', s.Publisher, 8), F('Type', s['Source type'], 3), F('Used by', s['Used by (figure · where)'], 3), F('Quote', s.quote, 2), F('Notes', s.Notes, 2), F('Website', host, 2)]);
    });
    /* pages: sections, tab names, glossary, home and Countries pages, country records */
    var pagesMeta = pg.pages || {};
    Object.keys(pagesMeta).forEach(function (f) {
      var pm = pagesMeta[f];
      pm.secs.forEach(function (t) {
        var d = { type: 'page', kind: 'Section', title: t, country: 'Spain', tab: pm.tab, url: U(f, H({ sec: t })), meta: ['Tab ' + pm.tab + (tabName[pm.tab] ? ' · ' + tabName[pm.tab] : '')], val: '', badge: null, pri: 0.8 };
        d.code = cc(d.country); add(d, [F('Section', t, 10)]);
      });
    });
    (pg.tabs || []).forEach(function (t) {
      if (!t.n) return; var f = tabPage[t.n];
      var d = { type: 'page', kind: 'Tab', title: t.name, country: 'Spain', tab: t.n, url: f ? U(f) : '/countries/#' + H({ sec: t.name }), meta: ['Tab ' + t.n, f ? 'Spain page' : 'planned, not built yet'], val: '', badge: f ? null : { t: 'Planned', c: 'plain' }, pri: 0.9 };
      d.code = cc(d.country); add(d, [F('Tab', t.name, 12), F('Number', 'tab ' + t.n, 6)]);
    });
    (pg.gloss || []).forEach(function (g) {
      var term = g.term.replace(/^(?:Tab\s*)?\d+(?:\.\d+)?[a-z]?\s+/i, '');
      var d = { type: 'page', kind: 'Glossary', title: term, country: 'Spain', tab: g.tab, url: U(g.page, H({ sec: g.term })), meta: [g.def.length > 150 ? g.def.slice(0, 147).replace(/\s+\S*$/, '') + '…' : g.def], val: '', badge: null, pri: 0.85 };
      d.code = cc(d.country); add(d, [F('Term', term, 10), F('Meaning', g.def, 3)]);
    });
    (window.ETHOS_GLOSSARY || []).forEach(function (g) {
      var d = { type: 'page', kind: 'Glossary', title: g.t, country: '', tab: 0, url: '#glossary=' + encodeURIComponent(g.t), glossaryTerm: g.t, meta: [g.d.length > 150 ? g.d.slice(0, 147).replace(/\s+\S*$/, '') + '…' : g.d], val: '', badge: { t: 'Plain English', c: 'plain' }, pri: 0.92 };
      add(d, [F('Term', g.t, 12), F('Meaning', g.d, 4)]);
    });
    Object.keys(pg.static || {}).forEach(function (u) {
      var label = u === '/' ? 'Home' : 'Countries page';
      pg.static[u].forEach(function (it) {
        var d = { type: 'page', kind: 'Section', title: it.t, country: '', tab: 0, url: u + '#' + H({ sec: it.t.slice(0, 80) }), meta: [label].concat(it.dest ? ['answered in ' + it.dest.replace(/^Tab (\d+) · /, 'Tab $1 · ')] : []), val: '', badge: null, pri: 0.75 };
        add(d, [F('Section', it.t, 9)]);
      });
    });
    countries.forEach(function (c) {
      var researched = rowsOf(ch, 'rec-scores').some(function (s) { return s.Country === c.Country && s.Part === 'Overall' && s.Score; });
      var d = { type: 'page', kind: 'Country', title: c.Country, country: c.Country, tab: 0, url: c.Country === 'Spain' ? U('overview.html') : '/countries/#' + H({ find: c.Country }), meta: [c.Status, c.Region, researched ? 'researched' : 'not yet researched'].filter(Boolean), val: '', badge: null, pri: 0.95 };
      d.code = cc(d.country); add(d, [F('Country', c.Country, 12), F('Region', c.Region, 4), F('Status', c.Status, 3), F('Code', c.Code, 5, 1)]);
    });
    var keys = Array.from(vocab.keys()).sort();
    var cset = {}, tset = {}; docs.forEach(function (d) { if (d.country) cset[d.country] = 1; if (d.tab) tset[d.tab] = 1; });
    return { docs: docs, vocab: vocab, keys: keys, countries: Object.keys(cset).sort(), tabs: Object.keys(tset).map(Number).sort(function (a, b) { return a - b; }), tabName: tabName, asof: (reg.meta || {}).asof || '', n: docs.length };
  }
  function load() {
    if (loadP) return loadP;
    var regP = window.EthosReg ? window.EthosReg.forSearch() : fetch(REG, { cache: 'no-cache' }).then(function (r) { return r.json(); });
    loadP = Promise.all([regP, fetch(PGS).then(function (r) { return r.ok ? r.json() : { tabs: [], pages: {}, gloss: [], static: {} }; })]).then(function (a) { IDX = build(a[0], a[1]); return IDX; });
    loadP.catch(function () { loadP = null; });
    return loadP;
  }

  /* ---------- querying ---------- */
  function matchToken(q) { // -> Map(vocabToken -> {m, kind})
    var out = new Map(), keys = IDX.keys, lo = 0, hi = keys.length, mid;
    while (lo < hi) { mid = (lo + hi) >> 1; if (keys[mid] < q) lo = mid + 1; else hi = mid; }
    for (var i = lo; i < keys.length && keys[i].indexOf(q) === 0; i++) out.set(keys[i], keys[i] === q ? { m: 1, kind: 'exact' } : { m: 0.85, kind: 'prefix' });
    if (!out.size && q.length >= 3) { var n = 0; for (var j = 0; j < keys.length && n < 300; j++) if (keys[j].indexOf(q) > 0) { out.set(keys[j], { m: 0.5, kind: 'sub' }); n++; } }
    if (!out.size && q.length >= 4 && !/\d/.test(q)) {
      var max = q.length >= 8 ? 2 : 1;
      for (var k = 0; k < keys.length; k++) { var w = keys[k]; if (Math.abs(w.length - q.length) > max) continue; var d = dl(q, w, max); if (d <= max) out.set(w, { m: d === 1 ? 0.6 : 0.45, kind: 'fuzzy' }); }
      if (!out.size) { // typo inside a word that is still being typed
        for (var k2 = 0; k2 < keys.length; k2++) { var w2 = keys[k2]; if (w2.length <= q.length) continue; var d2 = dl(q, w2.slice(0, q.length), 1); if (d2 <= 1) out.set(w2, { m: 0.4, kind: 'fuzzy' }); }
      }
    }
    return out;
  }
  function run(q, flt) {
    var toks = words(fold(q)), res = { toks: toks, maps: [], list: [], facets: {}, miss: [] };
    if (!toks.length) return res;
    toks.forEach(function (t) { res.maps.push(matchToken(t)); });
    res.maps.forEach(function (m, i) { if (!m.size) res.miss.push(toks[i]); });
    if (res.miss.length) return res;
    var per = res.maps.map(function (mp) {
      var best = new Map(); mp.forEach(function (info, vt) { var ps = IDX.vocab.get(vt); for (var i = 0; i < ps.length; i++) { var d = ps[i] >> 6, f = ps[i] & 63, s = IDX.docs[d].w[f] * info.m; if (!(best.get(d) >= s)) best.set(d, s); } });
      return best;
    });
    var order = per.map(function (m, i) { return i; }).sort(function (a, b) { return per[a].size - per[b].size; }), qf = fold(norm(q)), idq = qf.replace(/[^a-z0-9]/g, '');
    per[order[0]].forEach(function (_, d) {
      var sc = 0, ok = true;
      for (var i = 0; i < per.length; i++) { var s = per[i].get(d); if (s == null) { ok = false; break; } sc += s; }
      if (!ok) return;
      var doc = IDX.docs[d];
      if (qf && doc.ft === qf) sc += 40; else if (qf && doc.ft.indexOf(qf) === 0) sc += 14; else if (qf && doc.ft.indexOf(qf) >= 0) sc += 8;
      var allT = true; for (var j = 0; j < toks.length; j++) { var hit = false, tws = words(doc.ft); for (var x = 0; x < tws.length; x++) if (res.maps[j].has(tws[x])) { hit = true; break; } if (!hit) { allT = false; break; } }
      if (allT) sc += 18;
      if (idq.length > 3 && doc.f.some(function (f) { return f.id && fold(f.t).replace(/[^a-z0-9]/g, '') === idq; })) sc += 60;
      res.list.push({ d: doc, s: sc * doc.pri });
    });
    return res;
  }
  function passes(d, flt, ignoreType) {
    if (!ignoreType && flt.types.size && !flt.types.has(d.type)) return false;
    if (flt.country && d.country && d.country !== flt.country) return false;
    if (flt.tab && String(d.tab) !== String(flt.tab)) return false;
    return true;
  }

  /* ---------- highlight ---------- */
  var cur = null; // current run result, for highlighting
  function hl(text) {
    text = String(text == null ? '' : text); if (!text) return '';
    if (!cur || !cur.toks.length) return esc(text);
    var n = '', map = [], end = [], i = 0, ch, f, k;
    while (i < text.length) { var cp = text.codePointAt(i); ch = String.fromCodePoint(cp); f = foldChar(ch); for (k = 0; k < f.length; k++) { n += f[k]; map.push(i); end.push(i + ch.length); } i += ch.length; }
    var rg = /[a-z0-9]+/g, m, ranges = [];
    while ((m = rg.exec(n))) {
      var w = m[0], s = m.index;
      for (var qi = 0; qi < cur.maps.length; qi++) {
        var info = cur.maps[qi].get(w); if (!info) continue; var q = cur.toks[qi];
        if (info.kind === 'prefix') ranges.push([s, s + q.length]); else if (info.kind === 'sub') { var ix = w.indexOf(q); ranges.push([s + ix, s + ix + q.length]); } else ranges.push([s, s + w.length]);
        break;
      }
    }
    if (!ranges.length) return esc(text);
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [ranges[0].slice()]; for (var r = 1; r < ranges.length; r++) { var L = merged[merged.length - 1]; if (ranges[r][0] <= L[1]) L[1] = Math.max(L[1], ranges[r][1]); else merged.push(ranges[r].slice()); }
    var out = '', pos = 0;
    merged.forEach(function (rg2) { var a = map[rg2[0]], b = end[rg2[1] - 1]; out += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; pos = b; });
    return out + esc(text.slice(pos));
  }
  function snippet(text, len) {
    text = norm(text); if (text.length <= len) return text;
    var f = fold(text), best = -1;
    if (f.length === text.length) { var rg = /[a-z0-9]+/g, m; while ((m = rg.exec(f))) { for (var qi = 0; qi < cur.maps.length; qi++) if (cur.maps[qi].has(m[0])) { best = m.index; break; } if (best >= 0) break; } }
    if (best < 0) return text.slice(0, len - 1).replace(/\s+\S*$/, '') + '…';
    var a = Math.max(0, best - Math.floor(len * 0.35)), b = Math.min(text.length, a + len);
    if (a > 0) a = text.indexOf(' ', a) < 0 ? a : text.indexOf(' ', a) + 1;
    var part = text.slice(a, b); if (b < text.length) part = part.replace(/\s+\S*$/, '');
    return (a > 0 ? '…' : '') + part + (b < text.length ? '…' : '');
  }
  function evidence(d) { // why did this match, when the visible text doesn't show it
    var lines = [], used = {};
    for (var qi = 0; qi < cur.maps.length; qi++) {
      var vis = false; for (var w in d.vis) { if (cur.maps[qi].has(w)) { vis = true; break; } }
      if (vis) continue;
      var bestF = -1, bw = -1;
      for (var k = 0; k < d.f.length; k++) { var ws = words(fold(d.f[k].t)); if (ws.some(function (x) { return cur.maps[qi].has(x); }) && d.w[k] > bw) { bw = d.w[k]; bestF = k; } }
      if (bestF >= 0 && !used[bestF]) { used[bestF] = 1; lines.push('<span class="sx-ev"><b>' + esc(d.f[bestF].l) + ':</b> ' + hl(snippet(d.f[bestF].t, 120)) + '</span>'); }
      if (lines.length >= 2) break;
    }
    return lines.join('');
  }

  /* ---------- UI ---------- */
  var S = { q: '', types: new Set(), country: '', tab: '', exp: {}, active: 0, open: false }, root, el = {}, flat = [], lastFocus = null;
  function recents() { try { return JSON.parse(localStorage.getItem(LS) || '[]').filter(function (x) { return typeof x === 'string'; }).slice(0, 8); } catch (e) { return []; } }
  function saveRecent(q) { q = norm(q); if (q.length < 2) return; try { var r = recents().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); }); r.unshift(q); localStorage.setItem(LS, JSON.stringify(r.slice(0, 8))); } catch (e) { } }
  function delRecent(q) { try { localStorage.setItem(LS, JSON.stringify(recents().filter(function (x) { return x !== q; }))); } catch (e) { } }
  var X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var SEARCH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
  function ico(t) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + TYPE[t].icon + '</svg>'; }
  function flagImg(code) { return code ? '<img class="sx-flag" src="/assets/flags/' + code.toLowerCase() + '.svg" alt="" width="16" height="12">' : ''; }
  var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');

  function ensureRoot() {
    if (root) return;
    root = document.createElement('div'); root.id = 'sx-root';
    root.innerHTML =
      '<div class="sx-scrim" data-sx="close"></div>' +
      '<div class="sx-panel" id="sx-panel" role="dialog" aria-modal="true" aria-label="Search the Ethos platform">' +
      '<div class="sx-top"><button type="button" class="sx-back" data-sx="close" aria-label="Close search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<span class="sx-lens">' + SEARCH_ICON + '</span>' +
      '<input id="sx-input" class="sx-input" type="text" role="combobox" aria-expanded="true" aria-controls="sx-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="Search projects, companies, figures, sources, pages" aria-label="Search projects, companies, indicators">' +
      '<button type="button" class="sx-clear" data-sx="clear" aria-label="Clear search" hidden>' + X_ICON + '</button><kbd class="sx-esc">esc</kbd></div>' +
      '<div class="sx-filters"><div class="sx-chips" id="sx-chips" role="group" aria-label="Filter by type"></div>' +
      '<div class="sx-sel"><label>Country <select id="sx-country" aria-label="Filter by country"></select></label><label>Tab <select id="sx-tab" aria-label="Filter by tab"></select></label><button type="button" class="sx-reset" id="sx-reset" data-sx="reset" hidden>Clear filters</button></div></div>' +
      '<div class="sx-body" id="sx-body"><div id="sx-list" role="listbox" aria-label="Search results"></div></div>' +
      '<div class="sx-foot"><span class="sx-keys"><kbd>↑</kbd><kbd>↓</kbd> navigate <kbd>↵</kbd> open <kbd>esc</kbd> close</span><span class="sx-stat" id="sx-stat"></span></div>' +
      '<div class="sx-live" id="sx-live" aria-live="polite" role="status"></div></div>';
    document.body.appendChild(root);
    el.input = root.querySelector('#sx-input'); el.chips = root.querySelector('#sx-chips'); el.list = root.querySelector('#sx-list'); el.body = root.querySelector('#sx-body');
    el.country = root.querySelector('#sx-country'); el.tab = root.querySelector('#sx-tab'); el.reset = root.querySelector('#sx-reset'); el.clear = root.querySelector('.sx-clear'); el.stat = root.querySelector('#sx-stat'); el.live = root.querySelector('#sx-live');
    el.panel = root.querySelector('#sx-panel');
    el.input.addEventListener('input', function () { S.q = el.input.value; S.active = 0; S.exp = {}; render(true); });
    el.input.addEventListener('keydown', onKey);
    el.country.addEventListener('change', function () { S.country = el.country.value; S.active = 0; S.exp = {}; render(true); });
    el.tab.addEventListener('change', function () { S.tab = el.tab.value; S.active = 0; S.exp = {}; render(true); });
    root.addEventListener('click', onClick);
    root.addEventListener('mousemove', function (e) { var r = e.target.closest && e.target.closest('.sx-r'); if (r && +r.getAttribute('data-i') !== S.active) { setActive(+r.getAttribute('data-i'), false); } });
    root.addEventListener('keydown', trapTab);
  }
  function fillSelects() {
    if (!IDX) return;
    el.country.innerHTML = '<option value="">All countries</option>' + IDX.countries.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    el.tab.innerHTML = '<option value="">All tabs</option>' + IDX.tabs.map(function (t) { return '<option value="' + t + '">Tab ' + t + (IDX.tabName[t] ? ' · ' + esc(IDX.tabName[t]) : '') + '</option>'; }).join('');
    el.country.value = S.country; el.tab.value = S.tab;
  }
  function trapTab(e) {
    if (e.key !== 'Tab') return;
    var f = [].filter.call(el.panel.querySelectorAll('input,button,select,a.sx-r'), function (x) { return !x.hidden && !x.disabled && x.offsetParent !== null && x.tabIndex !== -1; });
    if (!f.length) return; var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function setActive(i, scroll) {
    if (!flat.length) return; S.active = (i + flat.length) % flat.length;
    [].forEach.call(el.list.querySelectorAll('.sx-r.act'), function (n) { n.classList.remove('act'); n.setAttribute('aria-selected', 'false'); });
    var n = el.list.querySelector('#sx-o-' + S.active); if (n) { n.classList.add('act'); n.setAttribute('aria-selected', 'true'); el.input.setAttribute('aria-activedescendant', n.id); if (scroll !== false) n.scrollIntoView({ block: 'nearest' }); }
  }
  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(S.active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(S.active - 1); }
    else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); setActive(0); }
    else if (e.key === 'Enter') { e.preventDefault(); var d = flat[S.active]; if (d) go(d, e.ctrlKey || e.metaKey); else if (norm(S.q).length >= 2) saveRecent(S.q); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }
  function onClick(e) {
    var t = e.target, a;
    if ((a = t.closest('[data-sx]'))) {
      var act = a.getAttribute('data-sx');
      if (act === 'close') return close();
      if (act === 'clear') { S.q = ''; el.input.value = ''; S.active = 0; render(true); el.input.focus(); return; }
      if (act === 'reset') { S.types.clear(); S.country = ''; S.tab = ''; el.country.value = ''; el.tab.value = ''; S.active = 0; render(true); return; }
      if (act === 'type') { var id = a.getAttribute('data-t'); if (S.types.has(id)) S.types.delete(id); else S.types.add(id); S.active = 0; render(true); return; }
      if (act === 'only') { S.types = new Set([a.getAttribute('data-t')]); S.active = 0; render(true); el.body.scrollTop = 0; return; }
      if (act === 'more') { var ty = a.getAttribute('data-t'); S.exp[ty] = (S.exp[ty] || 0) + 20; render(false); return; }
      if (act === 'q') { S.q = a.getAttribute('data-q'); el.input.value = S.q; S.active = 0; render(true); el.input.focus(); return; }
      if (act === 'delrec') { delRecent(a.getAttribute('data-q')); render(false); return; }
      if (act === 'clearrec') { try { localStorage.removeItem(LS); } catch (x) { } render(false); return; }
    }
    var ext = t.closest('.sx-ext'); if (ext) { e.preventDefault(); e.stopPropagation(); window.open(ext.getAttribute('data-ext'), '_blank', 'noopener'); return; }
    var r = t.closest('.sx-r');
    if (r && !(e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) { e.preventDefault(); var d = flat[+r.getAttribute('data-i')]; if (d) go(d); }
  }

  var CAP = 5;
  function render(resetScroll) {
    if (!root) return;
    if (!IDX) { el.list.innerHTML = '<div class="sx-msg"><div class="sx-spin"></div>Loading the index…</div>'; el.chips.innerHTML = ''; return; }
    var q = norm(S.q), flt = { types: S.types, country: S.country, tab: S.tab };
    var filtersOn = S.types.size || S.country || S.tab;
    el.clear.hidden = !S.q; el.reset.hidden = !filtersOn;
    var hasQ = words(fold(q)).length > 0 && (q.length >= 2 || /\d/.test(q));
    var res = null, html = '', all = [], counts = {};
    if (hasQ) { res = run(q, flt); cur = res; res.list.forEach(function (x) { if (passes(x.d, flt, true)) { counts[x.d.type] = (counts[x.d.type] || 0) + 1; all.push(x); } }); }
    else { cur = null; IDX.docs.forEach(function (d) { if (passes(d, flt, true)) counts[d.type] = (counts[d.type] || 0) + 1; }); }
    // chips
    el.chips.innerHTML = TYPES.map(function (t) {
      var n = counts[t.id] || 0, on = S.types.has(t.id);
      return '<button type="button" class="sx-chip' + (on ? ' on' : '') + (!n && !on ? ' zero' : '') + '" data-sx="type" data-t="' + t.id + '" aria-pressed="' + on + '">' + ico(t.id) + t.label + '<span class="n">' + n + '</span></button>';
    }).join('');
    flat = [];
    var show = all.filter(function (x) { return !S.types.size || S.types.has(x.d.type); });
    if (hasQ && show.length) {
      var groups = {}; show.forEach(function (x) { (groups[x.d.type] = groups[x.d.type] || []).push(x); });
      var gk = Object.keys(groups).sort(function (a, b) { var A = Math.max.apply(null, groups[a].map(function (x) { return x.s; })), B = Math.max.apply(null, groups[b].map(function (x) { return x.s; })); return B - A; });
      gk.forEach(function (t) { groups[t].sort(function (a, b) { return b.s - a.s || a.d.i - b.d.i; }); });
      var single = gk.length === 1 || S.types.size === 1;
      gk.forEach(function (t) {
        var g = groups[t], lim = (single ? 20 : CAP) + (S.exp[t] || 0), shown = g.slice(0, lim);
        html += '<section class="sx-g" aria-label="' + esc(TYPE[t].label) + '"><header class="sx-gh"><span>' + esc(TYPE[t].label) + '</span><i>' + g.length + '</i>' +
          (g.length > shown.length ? (single ? '<button type="button" class="sx-more" data-sx="more" data-t="' + t + '">Show ' + Math.min(20, g.length - shown.length) + ' more</button>' : '<button type="button" class="sx-more" data-sx="only" data-t="' + t + '">Show all ' + g.length + '</button>') : (S.types.size !== 1 && g.length > CAP ? '<button type="button" class="sx-more" data-sx="only" data-t="' + t + '">Only ' + esc(TYPE[t].label.toLowerCase()) + '</button>' : '')) + '</header>';
        shown.forEach(function (x) { html += rowHtml(x.d, flat.length); flat.push(x.d); });
        html += '</section>';
      });
      el.live.textContent = show.length + (show.length === 1 ? ' result' : ' results');
    } else if (hasQ) {
      html = noResults(q, res, all.length, filtersOn); el.live.textContent = 'No results';
    } else if (filtersOn) {
      var items = IDX.docs.filter(function (d) { return passes(d, flt, false); });
      var byT = {}; items.forEach(function (d) { (byT[d.type] = byT[d.type] || []).push(d); });
      var tk = TYPES.map(function (t) { return t.id; }).filter(function (t) { return byT[t]; });
      var single2 = tk.length === 1;
      tk.forEach(function (t) {
        var g = byT[t].slice().sort(function (a, b) { return fold(a.title) < fold(b.title) ? -1 : 1; }), lim = (single2 ? 20 : CAP) + (S.exp[t] || 0), shown = g.slice(0, lim);
        html += '<section class="sx-g"><header class="sx-gh"><span>' + esc(TYPE[t].label) + '</span><i>' + g.length + '</i>' + (g.length > shown.length ? (single2 ? '<button type="button" class="sx-more" data-sx="more" data-t="' + t + '">Show ' + Math.min(20, g.length - shown.length) + ' more</button>' : '<button type="button" class="sx-more" data-sx="only" data-t="' + t + '">Show all ' + g.length + '</button>') : '') + '</header>';
        shown.forEach(function (d) { html += rowHtml(d, flat.length); flat.push(d); });
        html += '</section>';
      });
      if (!items.length) html = noResults('', { toks: [], miss: [] }, 0, true);
      el.live.textContent = items.length + ' items';
    } else { html = emptyState(); el.live.textContent = ''; }
    el.list.innerHTML = html;
    el.stat.textContent = IDX.n.toLocaleString('en-GB') + ' items indexed' + (IDX.asof ? ' · register ' + IDX.asof : '');
    if (flat.length) setActive(Math.min(S.active, flat.length - 1), false);
    if (resetScroll) el.body.scrollTop = 0;
  }
  function rowHtml(d, i) {
    var meta = d.meta.map(function (m) { return '<span>' + hl(m) + '</span>'; }).join('<i class="sx-dot">·</i>');
    var ev = cur ? evidence(d) : '';
    var badge = d.badge ? '<span class="sx-pill ' + (d.badge.c === 'stage' ? 'stage s-' + fold(d.badge.t).replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') : 'plain') + '">' + hl(d.badge.t) + '</span>' : '';
    if ((d.cert || d.orig) && window.Ethos && window.Ethos.intelBadgeHtml) badge += ' ' + window.Ethos.intelBadgeHtml(d.cert, d.orig);
    var where = (d.code ? flagImg(d.code) : '') + (d.tab ? '<span>Tab ' + d.tab + '</span>' : '');
    return '<a class="sx-r" role="option" aria-selected="false" id="sx-o-' + i + '" data-i="' + i + '" href="' + esc(d.url) + '"><span class="sx-ic t-' + d.type + '">' + ico(d.type) + '</span>' +
      '<span class="sx-main"><span class="sx-title">' + hl(d.title) + '<em>' + esc(d.kind === TYPE[d.type].one ? '' : d.kind) + '</em></span><span class="sx-meta">' + meta + '</span>' + ev + '</span>' +
      '<span class="sx-side">' + (d.val ? '<b class="sx-val">' + hl(d.val) + '</b>' : '') + badge + (where ? '<span class="sx-where">' + where + '</span>' : '') +
      (d.ext ? '<span class="sx-ext" role="button" tabindex="-1" data-ext="' + esc(d.ext) + '" title="Open the original source in a new tab (' + esc(d.host || '') + ')" aria-label="Open original source">↗</span>' : '') + '</span></a>';
  }
  function emptyState() {
    var r = recents(), h = '';
    if (r.length) h += '<section class="sx-g"><header class="sx-gh"><span>Recent searches</span><button type="button" class="sx-more" data-sx="clearrec">Clear</button></header>' + r.map(function (x) { return '<div class="sx-rec"><button type="button" class="sx-recb" data-sx="q" data-q="' + esc(x) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>' + esc(x) + '</button><button type="button" class="sx-recx" data-sx="delrec" data-q="' + esc(x) + '" aria-label="Remove ' + esc(x) + ' from recent searches">' + X_ICON + '</button></div>'; }).join('') + '</section>';
    h += '<section class="sx-g"><header class="sx-gh"><span>Try searching for</span></header><div class="sx-sug">' + SUGGEST.map(function (x) { return '<button type="button" data-sx="q" data-q="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div></section>';
    var counts = {}; IDX.docs.forEach(function (d) { counts[d.type] = (counts[d.type] || 0) + 1; });
    h += '<section class="sx-g"><header class="sx-gh"><span>Browse by type</span></header><div class="sx-tiles">' + TYPES.map(function (t) { return '<button type="button" data-sx="only" data-t="' + t.id + '"><span class="sx-ic t-' + t.id + '">' + ico(t.id) + '</span><b>' + t.label + '</b><i>' + (counts[t.id] || 0) + '</i></button>'; }).join('') + '</div></section>';
    h += '<p class="sx-tip">Typos and accents are fine: “aragon” finds Aragón. Press <kbd>' + (IS_MAC ? '⌘' : 'Ctrl') + '</kbd><kbd>K</kbd> or <kbd>/</kbd> to open search on any page.</p>';
    return h;
  }
  function noResults(q, res, afterFilters, filtersOn) {
    var h = '<div class="sx-msg sx-none"><div class="sx-bigic">' + SEARCH_ICON + '</div><b>' + (q ? 'No results for “' + esc(q) + '”' : 'Nothing here yet') + '</b>';
    if (res.miss && res.miss.length && q) {
      var near = nearest(res.miss[0]);
      if (near) { var fixed = norm(q).split(/\s+/).map(function (w) { return fold(w) === res.miss[0] ? near : w; }).join(' '); h += '<p>Did you mean <button type="button" class="sx-dym" data-sx="q" data-q="' + esc(fixed) + '">' + esc(fixed) + '</button>?</p>'; }
      else h += '<p>“' + esc(res.miss[0]) + '” isn’t in the register or on any page.</p>';
    } else if (q && filtersOn) h += '<p>Your filters are hiding matches. <button type="button" class="sx-dym" data-sx="reset">Clear filters</button></p>';
    else if (q) h += '<p>Try fewer or different words.</p>';
    h += '<div class="sx-sug"><span>Try:</span>' + SUGGEST.map(function (x) { return '<button type="button" data-sx="q" data-q="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div></div>';
    return h;
  }
  function nearest(t) {
    var best = null, bd = 3, bc = 0, max = t.length >= 8 ? 2 : t.length >= 4 ? 2 : 1;
    IDX.keys.forEach(function (w) { if (w.length < 3 || Math.abs(w.length - t.length) > max) return; var d = dl(t, w, max); var c = IDX.vocab.get(w).length; if (d <= max && (d < bd || (d === bd && c > bc))) { best = w; bd = d; bc = c; } });
    return best;
  }

  /* ---------- open / close / navigate ---------- */
  function open(prefill) {
    ensureRoot(); lastFocus = document.activeElement;
    if (!S.open) { S.open = true; document.documentElement.classList.add('sx-open'); root.classList.add('on'); }
    if (typeof prefill === 'string') { S.q = prefill; }
    el.input.value = S.q; S.active = 0;
    render(true);
    var f = function () { el.input.focus(); el.input.select(); }; f(); setTimeout(f, 30);
    if (!IDX) load().then(function () { fillSelects(); render(false); }).catch(function () { el.list.innerHTML = '<div class="sx-msg"><b>Search could not load its data.</b><p>Check your connection and try again.</p></div>'; });
    else if (!el.country.options.length) fillSelects();
  }
  function close() {
    if (!S.open) return; S.open = false; document.documentElement.classList.remove('sx-open'); root.classList.remove('on');
    if (lastFocus && lastFocus.focus && document.contains(lastFocus) && lastFocus.tagName !== 'INPUT') { try { lastFocus.focus(); } catch (e) { } }
  }
  function go(d, newTab) {
    saveRecent(S.q);
    if (d.glossaryTerm && window.ethosOpenGlossary) { close(); window.ethosOpenGlossary(d.glossaryTerm); return; }
    var url = d.url;
    if (window.ETHOS_ASOF && /^\/(overview|market-size|pipeline|energy|investment|sources)\.html/.test(url)) url = url.replace(/^([^#?]+)(#.*)?$/, function (m, a, h) { return a + '?asof=' + window.ETHOS_ASOF + (h || ''); });
    if (newTab) { window.open(url, '_blank', 'noopener'); return; }
    var u = new URL(url, location.href);
    if (u.pathname === location.pathname || (u.pathname === '/' && location.pathname === '/index.html')) { close(); history.pushState(null, '', u.pathname + u.search + u.hash); resolve(); if (u.pathname === '/news.html') { try { window.dispatchEvent(new PopStateEvent('popstate')); } catch (e) {} } }
    else { close(); location.href = url; }
  }

  /* ---------- deep links: #project= / #id= / #find= / #sec= / #q= ---------- */
  function parseHash() {
    var h = location.hash.replace(/^#/, ''); if (!/(^|&)(project|id|find|sec|q)=/.test(h)) return null;
    var p = new URLSearchParams(h); return { project: p.get('project'), id: p.get('id'), find: p.get('find'), sec: p.get('sec'), q: p.get('q') };
  }
  function pageRoot() { return document.querySelector('#dc-root main') || document.querySelector('main') || document.body; }
  function visible(n) { var e = n.parentElement; if (!e) return false; if (e.closest('script,style,#sx-root,.eh,#m-bar,#m-tabs,aside,.tb,[hidden]')) return false; var r = e.getClientRects(); return r.length > 0 && !(e.closest('details:not([open])') && !e.closest('summary')); }
  function findText(key, mode) {
    var rt = pageRoot(), w = document.createTreeWalker(rt, NodeFilter.SHOW_TEXT), n, k = fold(norm(key)), re = null, exact = null, starts = null, inc = null;
    if (mode === 'id') re = new RegExp('(^|[^A-Za-z0-9-])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9-])');
    if (mode === 'num') re = new RegExp('^' + key.replace(/\./g, '\\.') + '(?![0-9a-z.])', 'i');
    while ((n = w.nextNode())) {
      var raw = n.nodeValue; if (!raw || raw.length < 2) continue; var t = norm(raw); if (!t) continue;
      if (re) { if (re.test(t) && visible(n)) return n.parentElement; continue; }
      var f = fold(t); if (f.indexOf(k) < 0) continue; if (!visible(n)) continue;
      if (f === k) { exact = exact || n.parentElement; break; } if (f.indexOf(k) === 0) starts = starts || n.parentElement; else inc = inc || n.parentElement;
    }
    return exact || starts || inc;
  }
  function flash(e) { if (!e) return; e.classList.remove('sx-flash'); void e.offsetWidth; e.classList.add('sx-flash'); setTimeout(function () { e.classList.remove('sx-flash'); }, 3200); }
  function reveal(e, click) {
    var tr = e.closest && e.closest('tr'), target = tr || e;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(target);
    if (click && tr) setTimeout(function () { var b = tr.querySelector('button') || tr.querySelector('td'); if (b) b.click(); }, 450);
  }
  var resolving = 0;
  function resolve() {
    var h = parseHash(); if (!h) return; var id = ++resolving, tries = 0;
    (function attempt() {
      if (id !== resolving) return;
      var rt = pageRoot(), ready = rt && norm(rt.textContent).length > 300;
      if (ready) {
        var hit = null, click = false;
        if (h.project) { hit = findText(h.project, 'id'); click = true; }
        else if (h.id) { hit = findText(h.id, 'id'); click = true; }
        else if (h.find) hit = findText(h.find);
        if (!hit && h.sec) hit = /^\d+(\.\d+)?$/.test(h.sec) ? findText(h.sec, 'num') : findText(h.sec);
        if (h.q != null && !h.project && !h.id) {
          var inp = rt.querySelector('input[placeholder^="Search"],input[type="search"]');
          if (inp) { var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, h.q); inp.dispatchEvent(new Event('input', { bubbles: true })); (inp.closest('label,div') || inp).scrollIntoView({ block: 'center', behavior: 'smooth' }); flash(inp.closest('label') || inp); return; }
        }
        if (hit) { reveal(hit, click); return; }
        if (tries > 20 && !(h.find || h.sec || h.project || h.id)) return;
      }
      if (++tries < 80) setTimeout(attempt, 100);
    })();
  }

  /* ---------- wiring ---------- */
  function isTyping(t) { return t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable); }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (S.open) close(); else open(); return; }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !S.open && !isTyping(e.target)) { e.preventDefault(); open(); return; }
    if (e.key === 'Escape' && S.open) { e.preventDefault(); close(); }
  }, true);
  function hookHeader() {
    [].forEach.call(document.querySelectorAll('.eh-tools input[aria-label^="Search projects"]'), function (inp) {
      if (inp.__sx) return; inp.__sx = 1; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('aria-haspopup', 'dialog');
      var go2 = function (e) { if (e && e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift' || e.key === 'Escape')) return; if (e && e.type === 'keydown' && e.key.length === 1) { var ch = e.key; e.preventDefault(); open(ch); inp.blur(); return; } open(); inp.blur(); };
      inp.addEventListener('focus', go2); inp.addEventListener('click', go2); inp.addEventListener('keydown', go2);
      inp.addEventListener('pointerenter', function () { if (!IDX) load(); }, { once: true });
      var hint = inp.parentElement.querySelector('.mono'); if (hint && IS_MAC) hint.textContent = '⌘ K';
    });
    [].forEach.call(document.querySelectorAll('[data-sx-open]'), function (b) { if (b.__sx) return; b.__sx = 1; b.addEventListener('click', function (e) { e.preventDefault(); open(); }); b.addEventListener('pointerenter', function () { if (!IDX) load(); }, { once: true }); });
  }
  function mountMobile() {
    var bar = document.getElementById('m-bar'); if (!bar) return false; if (bar.querySelector('.mb-search')) return true;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'mb-search'; b.setAttribute('aria-label', 'Search'); b.setAttribute('aria-haspopup', 'dialog'); b.innerHTML = SEARCH_ICON;
    b.addEventListener('click', function () { open(); });
    bar.insertBefore(b, document.getElementById('m-menu') || null); return true;
  }
  function init() {
    hookHeader();
    if (document.querySelector('#dc-root')) {
      var mobOk = mountMobile();
      var hdrOk = !!document.querySelector('.eh-tools input[aria-label^="Search projects"]');
      if (!mobOk || !hdrOk) {
        var mo = new MutationObserver(function () {
          hookHeader();
          if (!mobOk) mobOk = mountMobile();
          if (!hdrOk) hdrOk = !!document.querySelector('.eh-tools input[aria-label^="Search projects"]');
          if (mobOk && hdrOk) mo.disconnect();
        });
        mo.observe(document.body, { childList: true, subtree: true });
        setTimeout(function () { mo.disconnect(); }, 20000);
      }
    }
    resolve(); window.addEventListener('hashchange', resolve);
  }
  window.Ethos = window.Ethos || {}; window.Ethos.search = { open: open, close: close, load: load, _run: function (q) { return IDX ? run(q, { types: new Set() }) : null; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
