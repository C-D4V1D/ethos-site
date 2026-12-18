/* Ethos export: PDF brief, Excel workbook, CSV, built in the browser from what the page shows plus the register
   (the same register.json the page used, so a "View as of" date is respected). Libraries are self-hosted in
   /assets/vendor and loaded only when an export is asked for. Illustrative mock-up values are left out. */
(function () {
  var FILE = (location.pathname.split('/').pop() || 'overview.html');
  var TABS = { 'overview.html': [1, 'Overview', 'Overview'], 'market-size.html': [2, 'Market size', 'MarketSize'], 'pipeline.html': [3, 'Project pipeline', 'Pipeline'],
    'energy.html': [4, 'Energy and grid', 'Energy'], 'investment.html': [5, 'Investment', 'Investment'], 'policy.html': [6, 'Policy and planning', 'Policy'], 'clients.html': [7, 'Clients and prospects', 'Clients'], 'risks.html': [12, 'Risks', 'Risks'], 'opportunities.html': [13, 'Opportunities and tenders', 'Opportunities'], 'commercial.html': [15, 'Commercial plan and signals', 'Commercial'], 'sources.html': [16, 'Sources, gaps and change log', 'Sources'] };
  var T = TABS[FILE] || [0, document.title, 'Page'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ILL = /illustrat|to confirm|values to add|placeholder/i, MARK = /^\s*(illustrative|placeholder)/i;
  function day(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(iso || ''); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  var _s = {};
  function script(src) { return _s[src] || (_s[src] = new Promise(function (res, rej) { var e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = function () { delete _s[src]; rej(new Error('Could not load ' + src.split('/').pop())); }; document.head.appendChild(e); })); }
  var regP = null;
  function reg() { if (!regP) regP = (window.EthosReg ? window.EthosReg.full() : fetch('/register.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('register ' + r.status); return r.json(); })).catch(function (e) { regP = null; throw e; }); return regP; }
  function rowsOf(ch, p) { return Object.keys(ch || {}).filter(function (k) { return k.indexOf(p) === 0; }).sort().reduce(function (a, k) { return a.concat(Array.isArray(ch[k]) ? ch[k] : []); }, []); }
  function tabsIn(s) { var r = [], m, re = /(?:Tab\s*|\bT)(\d+)/g; while ((m = re.exec(String(s || '')))) r.push(+m[1]); return r; }
  function num(x) { var v = parseFloat(String(x == null ? '' : x).replace(/[,\s~]/g, '')); return isFinite(v) ? v : null; }
  function tidyNoMw(s) {
    s = String(s == null ? '' : s);
    s = s.replace(/\s*[\u2014\u2013\-]\s*no MW\b/gi, 'MW not published');
    s = s.replace(/\b(\d+)\s+no MW\b/gi, function (_, n) { return n === '0' ? '' : n + ' with MW not published'; });
    s = s.replace(/\bpublish no (?:IT )?MW\b/gi, 'have MW not published');
    s = s.replace(/\b(?:with )?no MW published\b/gi, 'with MW not published');
    s = s.replace(/(^|[\s·,;])no MW\b/gi, '$1MW not published');
    return s.replace(/\s+·\s*$/, '').replace(/\s{2,}/g, ' ').trim();
  }

  /* ---------- read the page ---------- */
  function clean(el) {
    if (!el) return ''; var c = el.cloneNode(true);
    [].forEach.call(c.querySelectorAll('details,[role="tooltip"],.tb,.ti,script,style,.chip'), function (x) { x.remove(); });
    return norm(c.textContent);
  }
  var BLK = /^(block|flex|grid|list-item|table|table-row)$/;
  function dots(t) { return String(t).replace(/([\u25CF\u25CB\u2022\u25E6]{3,})/g, function (m) { var on = (m.match(/[\u25CF\u2022]/g) || []).length; return on + '/' + m.length; }); }
  function cellText(el, split) {
    var parts = [''];
    (function walk(n) {
      [].forEach.call(n.childNodes, function (c) {
        if (c.nodeType === 3) { parts[parts.length - 1] += c.textContent; return; }
        if (c.nodeType !== 1) return;
        if (c.matches('details,[role="tooltip"],.tb,.ti,script,style,svg')) return;
        if (c.classList.contains('chip') && MARK.test(c.textContent)) return;
        if (/→\s*$/.test(c.textContent) && /^(BUTTON|A)$/.test(c.tagName) && norm(c.textContent).length <= 22) return;
        var blk = c.tagName === 'BR' || BLK.test(getComputedStyle(c).display);
        if (blk) parts.push('');
        walk(c);
        if (blk) parts.push('');
      });
    })(el);
    parts = parts.map(function (x) { return norm(dots(x)); }).filter(Boolean);
    if (split && parts.length > 1) return tidyNoMw(parts[0]) + '\u0001' + tidyNoMw(parts.slice(1).join(' · '));
    return tidyNoMw(parts.join(' · '));
  }
  function cleanLabel(el) {
    var c = el.cloneNode(true);
    [].forEach.call(c.querySelectorAll('details,[role="tooltip"],.tb,.ti,.chip,button,div,small,.mono,.upd'), function (x) { x.remove(); });
    return norm(c.textContent);
  }
  function chipsOf(el) { return el ? [].slice.call(el.querySelectorAll('.chip')) : []; }
  function hasIll(el) { return chipsOf(el).some(function (c) { return MARK.test(c.textContent); }); }
  function dashed(e) { var st = getComputedStyle(e); return st.borderTopStyle === 'dashed' || st.borderBottomStyle === 'dashed' || st.borderLeftStyle === 'dashed'; }
  function bigNums(el) { return [].filter.call(el.querySelectorAll('.num'), function (n) { return parseFloat(getComputedStyle(n).fontSize) >= 19 && !n.closest('table'); }).length; }
  /* a number is illustrative only when its own tile or card is marked: dashed border, or an "Illustrative" chip inside a container that holds just this number */
  function numIll(v, sec) {
    for (var e = v; e && e !== sec; e = e.parentElement) { if (e !== v && dashed(e)) return true; if (e !== v && hasIll(e) && bigNums(e) <= 1) return true; }
    if (sec && hasIll(sec) && bigNums(sec) <= 1 && !sec.querySelector('table')) return true;
    return false;
  }
  function secOf(el) { var s = el.closest('section'); return s; }
  function secTitle(s) { if (!s) return ''; var h = s.querySelector('.lbl, h2, h3'); var raw = h ? clean(h) : (s.getAttribute('aria-label') || ''); return raw.replace(/Updated\s+\d+\s+\w+\s+\d{4}(?:\s*[·•]\s*\d{2}:\d{2}\s*(?:UTC|GMT)?)?.*$/i, '').replace(/Stale\s*[·•].*$/i, '').replace(/\bLive$/i, '').replace(/Black tick\s*=.*$/i, '').trim(); }
  function secIll(s) { if (!s) return false; var h = s.querySelector('.lbl'); if (!h) return false; var p = h.parentElement; var hd = (p && p !== s && p.children.length <= 4 && !p.querySelector('.num,table')) ? p : h; return hasIll(hd); }
  function secNote(s) { if (!s) return ''; var h = s.querySelector('.lbl'); var p = h && h.parentElement; var hd = (p && p !== s && p.children.length <= 4 && !p.querySelector('.num,table')) ? p : h; return chipsOf(hd).filter(function (c) { return /to confirm|illustrative/i.test(c.textContent); }).map(function (c) { return norm(c.textContent); }).join('; '); }
  function prevLabel(v) {
    var e = v;
    for (var d = 0; d < 3 && e; d++) { var p = e.previousElementSibling; while (p) { var t = clean(p).replace(/Updated \d+ \w+ \d{4}$/, '').trim(); if (t && t.length <= 70 && !p.querySelector('.num') && !/^[\d.,\s]+$/.test(t)) return t; p = p.previousElementSibling; } e = e.parentElement; if (e && (e.tagName === 'SECTION' || e.querySelector('.num') !== v && e.querySelectorAll('.num').length > 1)) break; }
    return '';
  }
  function headTitle(t) {
    var s = secOf(t), num = '', head = '';
    var n = t;
    for (var i = 0; i < 6 && n && !head; i++) {
      var p = n.previousElementSibling;
      while (p && !head) {
        if (p.matches && p.matches('.lbl')) { var lt = clean(p).replace(/Updated .*$/, '').trim(); if (/^\d+(\.\d+)?[a-z]?$/.test(lt)) num = lt; else if (!head) head = lt; }
        else if (p.matches && p.matches('h2,h3')) head = clean(p);
        else if (p.querySelector) { var q = p.querySelector('h2,h3'); if (q) { head = clean(q); var l2 = p.querySelector('.lbl'); if (l2 && /^\d+(\.\d+)?[a-z]?$/.test(clean(l2))) num = clean(l2); } }
        p = p.previousElementSibling;
      }
      n = n.parentElement; if (n && n.tagName === 'SECTION') { if (!head) { var h = n.querySelector('h2,h3,.lbl'); if (h) head = clean(h); var l3 = n.querySelector('.lbl'); if (l3 && /^\d+(\.\d+)?[a-z]?$/.test(clean(l3))) num = clean(l3); } break; }
    }
    var title = norm((num && head && head.indexOf(num) !== 0 ? num + ' ' : '') + (head || secTitle(s))).replace(/Updated \d+ \w+ \d{4}$/, '').trim();
    return title;
  }
  function page() {
    var main = document.querySelector('#dc-root main') || document.querySelector('main') || document.body;
    var out = { headline: clean(main.querySelector('h1')), kicker: '', kpis: [], tables: [], omitted: 0 };
    var k = main.querySelector('section .lbl'); out.kicker = clean(k);
    var picked = [];
    [].forEach.call(main.querySelectorAll('.num, .kpi-val'), function (v) {
      if (parseFloat(getComputedStyle(v).fontSize) < 19 || v.closest('table,svg')) return;
      var val = clean(v); if (!val || val.length > 32) return;
      if (picked.some(function (p) { return p.contains(v) || v.contains(p); })) return;
      var box = v.parentElement, l = null, sec = secOf(v);
      for (var i = 0; i < 4 && box && box !== sec; i++) { l = [].filter.call(box.querySelectorAll('.lbl'), function (x) { return !x.contains(v); })[0]; if (l) break; box = box.parentElement; }
      if (v.closest('li')) return;
      var lab = (l ? cleanLabel(l) : '') || prevLabel(v), pnote = '';
      if (!lab) { box = v.parentElement; pnote = norm(clean(v.parentElement).replace(val, '')); lab = secTitle(sec) || pnote.slice(0, 60); }
      picked.push(v);
      if (numIll(v, sec) || (l && hasIll(l)) || (box && box !== sec && dashed(box))) { out.omitted++; return; }
      var sib = v.nextElementSibling, note = sib && !sib.querySelector('.num') ? clean(sib) : pnote;
      note = tidyNoMw(note);
      if (note.length > 160) note = note.slice(0, 157).replace(/\s+\S*$/, '') + '…';
      lab = lab.replace(/(Updated|Stale|Live)\b.*$/, '').trim();
      if (/^\d+(\.\d+)?[a-z]?\s/.test(lab) && note && note.length < 60) { lab = note; note = ''; }
      if (/^[—–-]+\s*%?$/.test(val)) return;
      if (!lab) lab = secTitle(sec) || 'Figure';
      if (out.kpis.some(function (x) { return x.label === lab && x.value === val; })) return;
      out.kpis.push({ label: lab, value: val, note: note, section: secTitle(sec) });
    });
    /* written sections (used by the Overview brief) */
    out.texts = [];
    [].forEach.call(main.querySelectorAll('section'), function (sec) {
      if (sec.querySelector('table') || sec.parentElement.closest('section')) return;
      var head = sec.querySelector('.lbl'), title = secTitle(sec) || sec.getAttribute('aria-label') || '';
      if (secIll(sec)) { out.omitted++; return; }
      var note = secNote(sec);
      var lis = [].filter.call(sec.querySelectorAll('li'), function (li) { return !li.querySelector('li'); });
      var items = lis.length ? lis.map(function (li) { return hasIll(li) ? '' : cellText(li); }).filter(Boolean)
        : [].filter.call(sec.children, function (c) { return c !== head && !c.matches('h1') && !c.querySelector('h1'); }).map(function (c) { return hasIll(c) ? '' : cellText(c); }).filter(function (t) { return t && t.length > 3; });
      items = items.filter(function (x) { var a = norm(x), tt = norm(title); return !(tt && (tt.indexOf(a) === 0 || (a.indexOf(tt) === 0 && a.length < tt.length + 14))); });
      if (/illustrat/i.test(note)) items = items.map(function (x) { return x.replace(/\s*·?\s*Next:.*$/, '').replace(/\s*·\s*[A-Z]\.[A-Z]\.\s*·.*$/, ''); });
      var txt = items.join(' ');
      if (!items.length || txt.length < 25) return;
      out.texts.push({ note: note, title: title, label: sec.getAttribute('aria-label') || '', items: items.map(function (t) { return t.length > 420 ? t.slice(0, 417).replace(/\s+\S*$/, '') + '…' : t; }).slice(0, 8), list: !!lis.length });
    });
    var kSecs = {}; out.kpis.forEach(function (k) { kSecs[k.section] = 1; });
    out.texts = out.texts.filter(function (t) { return !kSecs[t.title] && !/identity/i.test(t.label); });
    out.texts.forEach(function (t) { t.items = t.items.map(function (x) { return tidyNoMw(x.replace(/\s*·?\s*Black tick\s*=.*$/i, '').replace(/([↗↘→★▲▼])(?=\S)/g, '$1 ').replace(/\s*Tab \d+ →\s*$/, '').replace(/\s+/g, ' ').trim()); }).filter(Boolean); t.title = t.title.replace(/(Live|Stale)$/, '').trim(); });
    if (FILE === 'overview.html') {
      out.headline = '';
      var hs = out.texts.filter(function (t) { return /^headline$/i.test(t.label); })[0];
      if (hs) { out.texts.splice(out.texts.indexOf(hs), 1); out.texts.unshift(hs); }
    }
    [].forEach.call(main.querySelectorAll('table'), function (t) {
      var ths = [].map.call(t.querySelectorAll('thead th'), clean); if (!ths.length) { var fr = t.querySelector('tr'); if (fr) ths = [].map.call(fr.children, clean); }
      var sec = secOf(t), title = headTitle(t);
      if (secIll(sec) || dashed(t) || (t.parentElement && dashed(t.parentElement))) { out.omitted++; return; }
      var rows = [];
      [].forEach.call(t.querySelectorAll('tbody tr'), function (tr) {
        if (tr.offsetParent === null && getComputedStyle(tr).display === 'none') return;
        var r = [].map.call(tr.children, function (td, ci) { if (hasIll(td)) { out.omitted++; return ''; } return cellText(td, ci === 0); });
        if (r.some(function (x) { return x; })) rows.push(r);
      });
      if (!rows.length) return;
      var w = Math.max(ths.length, rows[0].length); while (ths.length < w) ths.push('');
      var keep = ths.map(function (h, ci) { return rows.some(function (r) { return norm(r[ci]) !== ''; }); });
      if (keep.some(function (k) { return !k; })) { ths = ths.filter(function (h, ci) { return keep[ci]; }); rows = rows.map(function (r) { return r.filter(function (x, ci) { return keep[ci]; }); }); }
      out.tables.push({ name: title || ('Table ' + (out.tables.length + 1)), cols: ths, rows: rows, note: secNote(sec), dom: true });
    });
    return out;
  }

  /* ---------- register data for this tab ---------- */
  function strip(r, drop) { var o = {}; Object.keys(r).forEach(function (k) { if (k === '_row' || (drop && drop.indexOf(k) >= 0)) return; var kk = k === '_cert' ? 'Certainty' : (k === '_orig' ? 'Source origin' : k); o[kk] = r[k]; }); return o; }
  function objTable(name, list, opts) {
    list = list.map(function (r) { return strip(r, opts && opts.drop); }); if (!list.length) return null;
    var cols = []; list.forEach(function (r) { Object.keys(r).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
    cols = cols.filter(function (c) { return list.some(function (r) { return norm(r[c]) !== ''; }); });
    return { name: name, cols: cols, rows: list.map(function (r) { return cols.map(function (c) { var v = r[c]; return v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v)); }); }), reg: true, wide: cols.length > 12 };
  }
  function data() {
    return reg().then(function (R) {
      var ch = R.chunks || {}, meta = R.meta || {}, n = T[0];
      var code = (document.body.getAttribute('data-country') || 'ES').toUpperCase();
      var C = rowsOf(ch, 'rec-countries').filter(function (c) { return String(c.Code || '').toUpperCase().replace('UK', 'GB') === code; })[0];
      var country = (C && C.Country) || 'Spain';
      var inC = function (r) { return !r.Country || r.Country === country || r.Country === 'All'; };
      var P = rowsOf(ch, 'rec-projects').filter(inC), INV = rowsOf(ch, 'rec-investments').filter(inC);
      var FIG = rowsOf(ch, 'rec-figures').filter(inC).filter(function (f) { return tabsIn(f['Page section']).indexOf(n) >= 0 || n === 16; });
      if (n === 16) FIG = [];
      var GN = rowsOf(ch, 'rec-gridnodes').filter(inC), PR = rowsOf(ch, 'rec-policyrules').filter(inC);
      var SER = rowsOf(ch, 'rec-marketseries').filter(inC).filter(function (r) { return !/Placeholder from the page mockup/i.test(r.Notes || '') && !/illustrat/i.test(r['Data status'] || ''); });
      var SRC = rowsOf(ch, 'src-').filter(function (s) { return s['Source ID'] && s.Title; });
      var ACC = rowsOf(ch, 'rec-accounts').filter(inC);
      var RSK = rowsOf(ch, 'rec-risks').filter(inC);
      var TND = rowsOf(ch, 'rec-tenders').filter(inC);
      var OPP = rowsOf(ch, 'rec-opportunities').filter(inC);
      var SCO = rowsOf(ch, 'rec-scores').filter(inC);
      var EM = rowsOf(ch, 'rec-eventsmedia').filter(inC);
      var NWS = rowsOf(ch, 'news-');
      var PT = rowsOf(ch, 'pagetext-').filter(inC);
      var reg = [];
      if (n === 3) reg.push(objTable('Projects (all fields)', P));
      if (n === 5) reg.push(objTable('Investments (all fields)', INV));
      if (n === 4) { reg.push(objTable('Grid nodes', GN)); reg.push(objTable('Grid and connection rules', PR)); }
      if (n === 2) reg.push(objTable('Market data series', SER.filter(function (r) { return tabsIn(r['Page section']).indexOf(2) >= 0; }), { drop: ['Country'] }));
      if (n === 4) reg.push(objTable('Energy data series', SER.filter(function (r) { return tabsIn(r['Page section']).indexOf(4) >= 0; }), { drop: ['Country'] }));
      if (n === 6) reg.push(objTable('Policy and planning rules', PR));
      if (n === 7) { reg.push(objTable('Priority accounts', ACC)); reg.push(objTable('Linked Spain investments', INV)); }
      if (n === 12) reg.push(objTable('Spain risk register', RSK));
      if (n === 13) { reg.push(objTable('Open public tenders', TND)); reg.push(objTable('Priority project pursuits', OPP)); }
      if (n === 15) {
        reg.push(objTable('Country attractiveness scores', SCO));
        if (EM.length) reg.push(objTable('Spain events, associations & trade media', EM));
        var t15Pt = PT.filter(function (x) { return /^T15-/.test(x['Text ID'] || ''); });
        if (t15Pt.length) reg.push(objTable('Commercial & Ethos Group plan', t15Pt.map(function (x) { return { Slot: x['Text ID'], Text: x['Current text'] || '' }; })));
        if (NWS.length) reg.push(objTable('EMEA & Spain market signals', NWS.slice(0, 40)));
      }
      if (n === 16) {
        reg.push(objTable('Assumptions', rowsOf(ch, 'rec-assumptions').filter(inC)));
        var chg = rowsOf(ch, 'changes-').filter(inC).sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)); });
        reg.push(objTable('Change log (full)', chg));
      }
      var figT = FIG.length ? { name: 'Figures behind this tab', cols: ['ID', 'Figure', 'Value', 'Unit', 'Scope', 'As of', 'Source', 'Source ID', 'Certainty', 'Source origin', 'Confidence', 'Last checked'],
        rows: FIG.map(function (f) { return [f['Figure ID'], f.Figure, f.Value, f.Unit, f.Scope, f['As of'], f.Source, f['Source ID'], f._cert || '', f._orig || '', f.Confidence, f['Last checked']].map(function (x) { return x == null ? '' : String(x); }); }), reg: true } : null;
      /* sources used on this tab */
      var ids = {};
      if (n === 3) P.forEach(function (p) { ids[p.ID] = 1; });
      if (n === 5) INV.forEach(function (p) { ids[p['Investment ID']] = 1; });
      if (n === 4) { GN.forEach(function (g) { ids[g['Node ID']] = 1; }); PR.forEach(function (g) { ids[g['Rule ID']] = 1; }); }
      FIG.forEach(function (f) { ids[f['Figure ID']] = 1; });
      var want = {}; FIG.forEach(function (f) { String(f['Source ID'] || '').split(/[;,\s]+/).forEach(function (s) { if (s) want[s] = 1; }); });
      if (n === 4 || n === 6) (n === 4 ? GN.concat(PR) : PR).forEach(function (g) { if (g['Rule ID']) ids[g['Rule ID']] = 1; String(g['Source ID'] || '').split(/[;,\s]+/).forEach(function (s) { if (s) want[s] = 1; }); });
      if (n === 5 || n === 7) INV.forEach(function (g) { if (g['Investment ID']) ids[g['Investment ID']] = 1; String(g['Source IDs'] || '').split(/[;,\s]+/).forEach(function (s) { if (/^S\d+/.test(s)) want[s] = 1; }); });
      if (n === 7) ACC.forEach(function (a) { if (a['Account ID']) ids[a['Account ID']] = 1; });
      if (n === 12) {
        var allFig = rowsOf(ch, 'rec-figures').filter(inC);
        RSK.forEach(function (r) {
          if (r['Risk ID']) ids[r['Risk ID']] = 1;
          String(r['Linked IDs'] || '').split(/[;,\s]+/).forEach(function (id) {
            if (!id) return;
            ids[id] = 1;
            if (/^S\d+/.test(id)) want[id] = 1;
            PR.forEach(function (pr) { if (pr['Rule ID'] === id && pr['Source ID']) want[pr['Source ID']] = 1; });
            allFig.forEach(function (fg) { if (fg['Figure ID'] === id && fg['Source ID']) want[fg['Source ID']] = 1; });
          });
        });
      }
      if (n === 13) {
        TND.forEach(function (t) { if (t['Tender ID']) ids[t['Tender ID']] = 1; });
        OPP.forEach(function (o) { if (o['Opportunity ID']) ids[o['Opportunity ID']] = 1; if (o['Project ID']) ids[o['Project ID']] = 1; });
      }
      if (n === 15) {
        SCO.forEach(function (sc) { if (sc.Part) ids[sc.Part] = 1; });
      }
      var used = SRC.filter(function (s) {
        if (n === 16 || want[s['Source ID']]) return true;
        if (tabsIn(s['Used by (figure · where)']).indexOf(n) >= 0) return true;
        return String(s['Cited by (auto)'] || '').split(';').some(function (c) { return ids[norm(c.split('·')[0])]; });
      });
      var tier = function (t) { t = String(t || '').replace(/^T/i, ''); return t ? 'Tier ' + t : ''; };
      var sources = used.map(function (s) { return { id: s['Source ID'], title: norm(s.Title), publisher: norm(s.Publisher), type: norm(s['Source type']), origin: norm(s.Origin || ''), tier: tier(s.Tier), date: norm(s['Date published']), accessed: norm(s['Date accessed']), status: norm(s['Link status']), url: /^https?:/.test(s.URL || '') ? s.URL : '', used: norm(s['Used by (figure · where)']) }; })
        .sort(function (a, b) { return (parseInt(a.id.slice(1), 10) || 0) - (parseInt(b.id.slice(1), 10) || 0); });
      /* charts, computed from the same register */
      var charts = [];
      var STG = [['Operational', /^operational/i, [3, 3, 3]], ['Under construction', /^under construction/i, [24, 99, 220]], ['Committed', /^committed/i, [146, 68, 230]], ['In planning', /^in planning/i, [183, 183, 191]], ['Announced', /^announced/i, [210, 210, 216]], ['Stalled or withdrawn', /^rejected|stalled|withdrawn/i, [181, 71, 8]]];
      if (n === 1 || n === 2 || n === 3) {
        var items = STG.map(function (s) { var ps = P.filter(function (p) { return s[1].test(p.Stage || ''); }); return { label: s[0], value: Math.round(ps.reduce(function (a, p) { return a + (num(p['Headline MW']) || 0); }, 0)), sub: ps.length + (ps.length === 1 ? ' project' : ' projects'), color: s[2] }; }).filter(function (i) { return i.value > 0 || i.sub[0] !== '0'; });
        if (items.length) charts.push({ title: 'Pipeline by stage', unit: 'MW', note: 'Headline MW of ' + P.length + ' projects in the register', items: items });
      }
      if (n === 2 || n === 3) {
        var byR = {}; P.forEach(function (p) { var r = norm(p.Region); if (!r || /^(unknown|n\/?a|[\u2014\u2013\-])$/i.test(r)) r = 'Region not recorded'; byR[r] = byR[r] || { v: 0, c: 0 }; byR[r].v += num(p['Headline MW']) || 0; byR[r].c++; });
        var it2 = Object.keys(byR).map(function (k) { return { label: k, value: Math.round(byR[k].v), sub: byR[k].c + (byR[k].c === 1 ? ' project' : ' projects') }; }).filter(function (i) { return i.value > 0 || i.label !== 'Region not recorded'; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 10);
        if (it2.length) charts.push({ title: 'Pipeline by region', unit: 'MW', note: 'Headline MW, all stages', items: it2 });
      }
      if (n === 5) {
        var it3 = INV.map(function (v) { return { label: norm(v.Title), value: num(v['Amount (€ m)']) || 0, sub: norm(v.Status) }; }).filter(function (i) { return i.value > 0; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 10);
        if (it3.length) charts.push({ title: 'Announced investments', unit: '€ m', note: 'Amount in € millions, as announced', items: it3 });
      }
      if (n === 4) {
        var gt = page().tables.filter(function (t) { return /grid connection/i.test(t.name); })[0];
        if (gt) { var mi = gt.cols.findIndex(function (c) { return /MW/i.test(c); }); if (mi > 0) { var it4 = gt.rows.map(function (r) { return { label: r[0], value: num(r[mi]) || 0, sub: r[3] || '' }; }).filter(function (i) { return i.value > 0; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 12); if (it4.length) charts.push({ title: 'Grid access requested by node', unit: 'MW', note: 'From table 4.4', items: it4 }); } }
      }
      if (n === 16) {
        var byT = {}; sources.forEach(function (s) { byT[s.tier || 'No tier'] = (byT[s.tier || 'No tier'] || 0) + 1; });
        var col = { 'Tier 1': [3, 3, 3], 'Tier 2': [146, 68, 230], 'Tier 3': [183, 183, 191] };
        charts.push({ title: 'Sources by tier', unit: 'sources', note: 'Tier 1 official or primary · Tier 2 industry or trade press · Tier 3 other', items: Object.keys(byT).sort().map(function (k) { return { label: k, value: byT[k], color: col[k] }; }) });
      }
      var pg = page();
      if (n === 16) pg.tables = [];   /* the register tables below are the complete versions of these page tables */
      var kpiT = pg.kpis.length ? { name: 'Key figures', cols: ['Figure', 'Value', 'Detail', 'Section'], rows: pg.kpis.map(function (k) { return [k.label, k.value, k.note, k.section]; }) } : null;
      var main = (n === 3 || n === 4 || n === 5 || n === 6 || n === 7 || n === 12 || n === 13 || n === 15) ? (reg[0] || pg.tables[0] || kpiT) : n === 16 ? objTable('Sources', used) : n === 2 ? (pg.tables.filter(function (t) { return /location/i.test(t.name); })[0] || pg.tables[0]) : kpiT;
      var asof = meta.asof || '';
      return { country: country, code: code, tab: n, tabName: T[1], slug: T[2], asof: asof, asofDate: asof.slice(0, 10), past: !!window.ETHOS_ASOF && !window.ETHOS_ASOF_MISSING,
        generated: new Date(), url: location.origin + location.pathname, view: (window.Ethos && Ethos.tools && Ethos.tools.viewLink) ? Ethos.tools.viewLink() : location.href,
        page: pg, kpiT: kpiT, figT: figT, regTables: reg.filter(Boolean), sources: sources, charts: charts, main: main };
    });
  }
  function fname(d, ext) { return 'Ethos_' + d.country.replace(/[^A-Za-z0-9]+/g, '') + '_Tab' + d.tab + '-' + d.slug + '_' + (d.asofDate || new Date().toISOString().slice(0, 10)) + '.' + ext; }
  function genTxt(d) { var g = d.generated; var p = function (x) { return (x < 10 ? '0' : '') + x; }; var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { } return g.getDate() + ' ' + MON[g.getMonth()] + ' ' + g.getFullYear() + ', ' + p(g.getHours()) + ':' + p(g.getMinutes()) + (tz ? ' (' + tz + ')' : ''); }
  function asofTxt(d) { var m = /(\d{2}:\d{2})\s*UTC/.exec(d.asof); return day(d.asofDate) + (m ? ', ' + m[1] + ' UTC' : '') + (d.past ? ' (end-of-day snapshot)' : ''); }
  function save(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); return name;
  }

  /* ---------- CSV ---------- */
  function csv() {
    return data().then(function (d) {
      var t = d.main || d.page.tables[0] || d.kpiT; if (!t) throw new Error('No table on this tab');
      var q = function (v) { v = String(v == null ? '' : v); return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var s = '\ufeff' + [t.cols].concat(t.rows).map(function (r) { return r.map(function (x) { return q(String(x == null ? '' : x).replace(/\u0001/g, ' · ')); }).join(','); }).join('\r\n') + '\r\n';
      return save(new Blob([s], { type: 'text/csv;charset=utf-8' }), fname(d, 'csv'));
    });
  }

  /* ---------- Excel ---------- */
  function typed(v, col) {
    var s = norm(String(v == null ? '' : v).replace(/\u0001/g, ' · ')); if (s === '' || s === '—' || s === '–' || s === '-') return { v: s === '' ? null : s };
    if (/^(ID|.* ID|Code|Key|Phone|Article|Section|Ref|Reference|Tab|Source|Sources)$/i.test(col)) return { v: s };
    var m;
    if ((m = /^(-?\d{1,3}(?:,\d{3})+|-?\d+)(\.\d+)?$/.exec(s))) { var n = parseFloat(s.replace(/,/g, '')); var year = /year|online|^date|founded/i.test(col) && n >= 1900 && n <= 2100 && !m[2]; return { v: n, f: year ? '0' : m[2] ? '#,##0.0##' : '#,##0' }; }
    if ((m = /^(-?\d+(?:\.\d+)?)\s?%$/.exec(s))) return { v: parseFloat(m[1]) / 100, f: m[1].indexOf('.') >= 0 ? '0.0%' : '0%' };
    if (/^https?:\/\/\S+$/.test(s)) return { v: { text: s.length > 80 ? s.slice(0, 77) + '…' : s, hyperlink: s }, link: true };
    return { v: s };
  }
  function sheetName(n, used) { var b = norm(n).replace(/[\[\]:*?\/\\]/g, ' ').replace(/^\d+(\.\d+)?\s*/, '').slice(0, 28) || 'Table'; var x = b, i = 2; while (used[x.toLowerCase()]) x = b.slice(0, 25) + ' (' + (i++) + ')'; used[x.toLowerCase()] = 1; return x; }
  function xlsx() {
    return Promise.all([data(), script('/assets/vendor/exceljs.min.js')]).then(function (r) {
      var d = r[0], E = window.ExcelJS; var wb = new E.Workbook(); wb.creator = 'Ethos market intelligence'; wb.created = d.generated; wb.title = 'Ethos ' + d.country + ' Tab ' + d.tab;
      var used = { about: 1, sources: 1 };
      var INK = 'FF030303', PUR = 'FF9244E6', TINT = 'FFF1ECFD', LINE = 'FFE2E2E6';
      var tables = [];
      if (d.kpiT && d.tab !== 1) tables.push(d.kpiT);
      if (d.tab === 1 && d.kpiT) tables.push(d.kpiT);
      if (d.tab === 1 && d.page.texts && d.page.texts.length) tables.push({ name: 'Brief sections', cols: ['Section', 'Text'], rows: d.page.texts.reduce(function (a, t) { return a.concat(t.items.map(function (it) { return [t.title, it]; })); }, []) });
      d.page.tables.forEach(function (t) { tables.push(t); });
      d.regTables.forEach(function (t) { tables.push(t); });
      if (d.figT) tables.push(d.figT);
      var about = wb.addWorksheet('About', { properties: { tabColor: { argb: INK } }, views: [{ showGridLines: false }] });
      var contents = [];
      function addTable(t, name, color) {
        var ws = wb.addWorksheet(name, { properties: { tabColor: { argb: color || PUR } }, views: [{ state: 'frozen', ySplit: 1, xSplit: t.cols.length > 6 ? 1 : 0, showGridLines: true }] });
        var widths = t.cols.map(function (c, i) { var m = Math.max(String(c).length + 2, 8); t.rows.forEach(function (r) { var l = String(r[i] == null ? '' : r[i]).length; if (l > m) m = l; }); return Math.min(Math.max(m + 1, 8), 60); });
        ws.columns = t.cols.map(function (c, i) { return { header: c || ' ', width: widths[i] }; });
        var fmts = {};
        t.rows.forEach(function (row) {
          var rr = ws.addRow(row.map(function (v, i) { return typed(v, t.cols[i]).v; }));
          row.forEach(function (v, i) { var ty = typed(v, t.cols[i]), cell = rr.getCell(i + 1); if (ty.f) cell.numFmt = ty.f; if (typeof ty.v === 'number') cell.alignment = { horizontal: 'right', vertical: 'top', indent: 1 }; if (ty.link) cell.font = { color: { argb: 'FF1863DC' }, underline: true, name: 'Arial', size: 10 }; if (typeof ty.v === 'number') { /* right-aligned above */ } else if (widths[i] >= 60 || String(v).length > 60) cell.alignment = { wrapText: true, vertical: 'top' }; else cell.alignment = { vertical: 'top' }; });
        });
        var h = ws.getRow(1); h.height = 24;
        var numc = t.cols.map(function (c, i) { var v = t.rows.map(function (r) { return typed(r[i], c).v; }).filter(function (x) { return x != null && x !== '' && !/^[—–-]+$/.test(String(x)); }); return v.length && v.filter(function (x) { return typeof x === 'number'; }).length / v.length > 0.7; });
        ws.eachRow(function (row, ri) { if (ri > 1) row.eachCell({ includeEmpty: true }, function (c, ci) { if (numc[ci - 1] && typeof c.value !== 'number') c.alignment = { horizontal: 'right', vertical: 'top', indent: 1 }; }); });
        h.eachCell(function (c, ci) { c.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Arial', size: 10 }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INK } }; c.alignment = numc[ci - 1] ? { vertical: 'middle', wrapText: true, horizontal: 'right', indent: 1 } : { vertical: 'middle', wrapText: true }; c.border = { bottom: { style: 'medium', color: { argb: PUR } } }; });
        ws.eachRow(function (row, i) { if (i > 1) row.eachCell({ includeEmpty: false }, function (c) { if (!c.font || !c.font.underline) c.font = { name: 'Arial', size: 10 }; if (i % 2 === 0) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F7FB' } }; c.border = { bottom: { style: 'hair', color: { argb: LINE } } }; }); });
        ws.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1', margins: { left: 0.4, right: 0.4, top: 0.7, bottom: 0.7, header: 0.3, footer: 0.3 } };
        ws.headerFooter = { oddHeader: '&L&B&"Arial"ETHOS&B  ·  market intelligence&R&"Arial"' + d.country + '  ·  Tab ' + d.tab + ' ' + d.tabName.replace(/&/g, '&&'), oddFooter: '&L&"Arial"Register as of ' + d.asofDate + '&C&A&RPage &P of &N' };
        if (t.rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: t.cols.length } };
        contents.push([name, t.rows.length + (t.rows.length === 1 ? ' row' : ' rows'), t.reg ? 'Register records' : t === d.kpiT ? 'Key figures shown on the page' : 'Table as shown on the page']);
        return ws;
      }
      tables.forEach(function (t) { if (t && t.rows.length) addTable(t, sheetName(t.name, used)); });
      var S = d.sources;
      var srcT = { name: 'Sources', cols: ['ID', 'Title', 'Publisher', 'Origin', 'Type', 'Tier', 'Date published', 'Date accessed', 'Link status', 'URL', 'Used by'], rows: S.map(function (s) { return [s.id, s.title, s.publisher, s.origin, s.type, s.tier, s.date, s.accessed, s.status, s.url, s.used]; }), reg: true };
      addTable(srcT, 'Sources', 'FF1863DC');
      /* About sheet */
      about.columns = [{ width: 24 }, { width: 96 }];
      about.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
      about.mergeCells('A1:B1'); var t1 = about.getCell('A1'); t1.value = 'ETHOS  ·  market intelligence'; t1.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' }, name: 'Arial' }; t1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INK } }; about.getRow(1).height = 30; t1.alignment = { vertical: 'middle', indent: 1 };
      about.mergeCells('A2:B2'); about.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PUR } }; about.getRow(2).height = 4;
      about.mergeCells('A4:B4'); var t2 = about.getCell('A4'); t2.value = d.country + '  ·  Tab ' + d.tab + ' ' + d.tabName; t2.font = { bold: true, size: 18, name: 'Arial' };
      if (d.page.headline) { about.mergeCells('A5:B5'); var t3 = about.getCell('A5'); t3.value = d.page.headline; t3.font = { size: 12, name: 'Arial', color: { argb: 'FF3A3A3F' } }; t3.alignment = { wrapText: true }; about.getRow(5).height = 34; }
      var kv = [['Register as of', asofTxt(d)], ['Generated', genTxt(d)], ['Page', { text: d.url, hyperlink: d.url }], ['Link to this view', { text: d.view, hyperlink: d.view }], ['Country', d.country], ['Tab', 'Tab ' + d.tab + ' · ' + d.tabName]];
      var r0 = 7; kv.forEach(function (p, i) { var row = about.getRow(r0 + i); row.getCell(1).value = p[0]; row.getCell(1).font = { bold: true, name: 'Arial', size: 10, color: { argb: 'FF626266' } }; row.getCell(2).value = p[1]; row.getCell(2).font = p[1] && p[1].hyperlink ? { name: 'Arial', size: 10, color: { argb: 'FF1863DC' }, underline: true } : { name: 'Arial', size: 10 }; row.height = 18; });
      var rc = r0 + kv.length + 1; about.getCell('A' + rc).value = 'Sheets'; about.getCell('A' + rc).font = { bold: true, name: 'Arial', size: 11 };
      contents.forEach(function (c, i) { var row = about.getRow(rc + 1 + i); row.getCell(1).value = { text: c[0], hyperlink: "#'" + c[0].replace(/'/g, "''") + "'!A1" }; row.getCell(1).font = { name: 'Arial', size: 10, color: { argb: 'FF481166' }, underline: true }; row.getCell(2).value = c[1] + '  ·  ' + c[2]; row.getCell(2).font = { name: 'Arial', size: 10 }; });
      var rn = rc + contents.length + 2;
      var notes = ['Every value comes from the Ethos register (the same data the page shows' + (d.past ? ', as it stood at the end of ' + day(d.asofDate) : '') + ').',
        'Illustrative values from the page mock-up are left out' + (d.page.omitted ? ' (' + d.page.omitted + ' on this page)' : '') + '.',
        'Each figure carries its own as-of date, source and confidence where the register has them; see the Sources sheet for tiers and links.'];
      about.getCell('A' + rn).value = 'Notes'; about.getCell('A' + rn).font = { bold: true, name: 'Arial', size: 11 };
      notes.forEach(function (t, i) { about.mergeCells('A' + (rn + 1 + i) + ':B' + (rn + 1 + i)); var c = about.getCell('A' + (rn + 1 + i)); c.value = '•  ' + t; c.font = { name: 'Arial', size: 10, color: { argb: 'FF3A3A3F' } }; c.alignment = { wrapText: true, vertical: 'top' }; about.getRow(rn + 1 + i).height = 28; });
      return wb.xlsx.writeBuffer().then(function (buf) { return save(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fname(d, 'xlsx')); });
    });
  }

  /* ---------- PDF ---------- */
  function b64(buf) { var s = '', b = new Uint8Array(buf), i, CH = 0x8000; for (i = 0; i < b.length; i += CH) s += String.fromCharCode.apply(null, b.subarray(i, i + CH)); return btoa(s); }
  function fontFile(n) { return fetch('/assets/vendor/fonts/' + n).then(function (r) { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); }).then(b64); }
  function svgPng(url, w, h, recolor) {
    return fetch(url).then(function (r) { return r.text(); }).then(function (t) {
      if (recolor) t = t.replace(/fill="#030303"/g, 'fill="' + recolor + '"');
      return new Promise(function (res) { var img = new Image(); img.onload = function () { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); res(c.toDataURL('image/png')); }; img.onerror = function () { res(null); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); });
    }).catch(function () { return null; });
  }
  var OK = /[\u0020-\u007E\u00A0-\u017F\u2013\u2014\u2018-\u201E\u2022\u2026\u20AC\u2190-\u2193\u2212\u2264\u2265\u2248\u2122]/;
  function san(s) { s = String(s == null ? '' : s).replace(/\u25B2/g, '+').replace(/\u25BC/g, '-'); var o = ''; for (var i = 0; i < s.length; i++) { var c = s[i]; if (OK.test(c)) o += c; else if (c === '\n') o += ' '; else { var d = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); o += (d && OK.test(d[0])) ? d : (c === '²' ? '2' : c === '³' ? '3' : ''); } } return o; }
  function pdf() {
    return Promise.all([data(), script('/assets/vendor/jspdf.umd.min.js')]).then(function (r) {
      return script('/assets/vendor/jspdf.plugin.autotable.min.js').then(function () { return r[0]; });
    }).then(function (d) {
      return Promise.all([fontFile('HG-Regular.ttf'), fontFile('HG-Bold.ttf'), fontFile('HG-SemiBold.ttf'), fontFile('SM-Regular.ttf'), fontFile('SM-Bold.ttf'),
        svgPng('/assets/ethos-symbol.svg', 144, 144, '#FFFFFF'), svgPng('/assets/flags/' + d.code.toLowerCase() + '.svg', 160, 120)]).then(function (f) { return build(d, f); });
    });
  }
  function build(d, f) {
    var J = window.jspdf.jsPDF, doc = new J({ unit: 'mm', format: 'a4', compress: true });
    doc.addFileToVFS('HG-R.ttf', f[0]); doc.addFont('HG-R.ttf', 'HG', 'normal'); doc.addFileToVFS('HG-B.ttf', f[1]); doc.addFont('HG-B.ttf', 'HG', 'bold');
    doc.addFileToVFS('HG-S.ttf', f[2]); doc.addFont('HG-S.ttf', 'HGS', 'normal'); doc.addFileToVFS('SM-R.ttf', f[3]); doc.addFont('SM-R.ttf', 'SM', 'normal'); doc.addFileToVFS('SM-B.ttf', f[4]); doc.addFont('SM-B.ttf', 'SM', 'bold');
    var W = 210, H = 297, M = 14, CW = W - 2 * M, y = 0, TOP = 20, BOT = 282;
    var INK = [3, 3, 3], PUR = [146, 68, 230], DEEP = [72, 17, 102], GREY = [98, 98, 102], LINE = [226, 226, 230], TINT = [241, 236, 253], SOFT = [248, 247, 251];
    function font(n, st, sz, col) { doc.setFont(n, st || 'normal'); doc.setFontSize(sz); doc.setTextColor.apply(doc, col || INK); }
    function txt(s, x, yy, o) { doc.text(san(s), x, yy, o || {}); }
    function lines(s, w) { return doc.splitTextToSize(san(s), w); }
    function need(h) { if (y + h > BOT) { doc.addPage(); y = TOP + 4; return true; } return false; }
    function label(s, yy) { font('SM', 'bold', 7.2, PUR); doc.setCharSpace(0.35); txt(String(s).toUpperCase(), M, yy); doc.setCharSpace(0); }
    function sectionHead(kick, title, sub) {
      need(22); label(kick, y); y += 5.2; font('HG', 'bold', 13, INK); var L = lines(title, CW); doc.text(L, M, y); y += L.length * 5.6;
      if (sub) { font('HG', 'normal', 8.4, GREY); var S = lines(sub, CW); doc.text(S, M, y); y += S.length * 3.8; } y += 2.5;
    }
    /* ---- cover strip ---- */
    doc.setFillColor.apply(doc, INK); doc.rect(0, 0, W, 32, 'F'); doc.setFillColor.apply(doc, PUR); doc.rect(0, 32, W, 1.4, 'F');
    if (f[5]) doc.addImage(f[5], 'PNG', M, 9, 14, 14);
    font('HG', 'bold', 17, [255, 255, 255]); doc.setCharSpace(0.6); txt('ETHOS', M + 18, 19.2); doc.setCharSpace(0);
    var ew = doc.getTextWidth('ETHOS') + 0.6 * 5; doc.setDrawColor(90, 90, 96); doc.setLineWidth(0.3); doc.line(M + 18 + ew + 4, 13, M + 18 + ew + 4, 22);
    font('SM', 'normal', 8, [184, 184, 188]); txt('market intelligence', M + 18 + ew + 8, 18.8);
    font('SM', 'bold', 7.5, [203, 176, 245]); doc.setCharSpace(0.5); txt(T[0] === 1 ? 'EXECUTIVE COUNTRY BRIEF' : 'TAB EXPORT', W - M, 15.5, { align: 'right' }); doc.setCharSpace(0);
    font('SM', 'normal', 7, [138, 138, 144]); txt('ethos.davidchukwuemeka.com', W - M, 20.5, { align: 'right' });
    y = 47;
    if (f[6]) { doc.addImage(f[6], 'PNG', M, y - 8.6, 13.3, 10); doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.2); doc.rect(M, y - 8.6, 13.3, 10); }
    font('HG', 'bold', 28, INK); txt(d.country, M + (f[6] ? 17.5 : 0), y);
    y += 8; font('HGS', 'normal', 13, DEEP); txt('Tab ' + d.tab + '  ·  ' + d.tabName, M, y);
    /* meta row */
    var pagePath = (function (u) { try { var x = new URL(u); return x.pathname + x.search; } catch (e) { return String(u || '').replace(/^https?:\/\/[^/]+/, '') || u; } })(d.url);
    y += 6; var cells = [['REGISTER AS OF', asofTxt(d)], ['GENERATED', genTxt(d)], ['PAGE', pagePath]];
    var cw = [56, 58, CW - 56 - 58 - 6]; var cx = M;
    cells.forEach(function (c, i) { doc.setFillColor.apply(doc, i === 0 && d.past ? TINT : SOFT); doc.roundedRect(cx, y, cw[i], 14, 1.6, 1.6, 'F'); font('SM', 'bold', 6.2, GREY); doc.setCharSpace(0.3); txt(c[0], cx + 3, y + 4.8); doc.setCharSpace(0); font('HG', 'bold', 8.2, INK); if (i === 2) { var fs = 8.2; while (fs > 5.8 && doc.getTextWidth(c[1]) > cw[i] - 6) { fs -= 0.3; doc.setFontSize(fs); } } var L = lines(c[1], cw[i] - 6); doc.text(L.slice(0, 2), cx + 3, y + 9.4); if (i === 2) doc.link(cx, y, cw[i], 14, { url: d.url }); cx += cw[i] + 3; });
    y += 22;
    if (d.page.headline) { font('HG', 'bold', 15.5, INK); var HL = lines(d.page.headline, CW); doc.text(HL, M, y); y += HL.length * 6.6 + 1; }
    if (d.page.kicker) { font('HG', 'normal', 8.6, GREY); var KL = lines(d.page.kicker.replace(/Updated .*$/, ''), CW); doc.text(KL, M, y); y += KL.length * 3.9 + 2; }
    if (d.past) { doc.setFillColor.apply(doc, TINT); doc.roundedRect(M, y, CW, 9, 1.5, 1.5, 'F'); font('HG', 'bold', 8.4, DEEP); txt('Snapshot: the register as it stood at the end of ' + day(d.asofDate) + '. Page wording is current; figures, tables and sources are from that day.', M + 3, y + 5.7); y += 13; }
    y += 3;
    /* ---- key figures ---- */
    var K = d.page.kpis.slice(0, 16);
    if (K.length) {
      sectionHead('Key figures', 'What the page shows', K.length + ' headline figures' + (d.page.kpis.length > 16 ? ' (first 16; all are in the Excel export)' : '') + '. Every figure links back to its source in the register.');
      var cols = 4, gap = 3, w = (CW - gap * (cols - 1)) / cols;
      for (var i = 0; i < K.length; i += cols) {
        var row = K.slice(i, i + cols), hs = row.map(function (k) { font('SM', 'normal', 6.3); var a = lines(k.label.toUpperCase(), w - 6).slice(0, 2).length; font('HG', 'normal', 6.8); var b = k.note ? lines(k.note, w - 6).slice(0, 3).length : 0; font('HG', 'bold', 14); var v = lines(k.value, w - 6).slice(0, 2).length; return 6 + a * 2.8 + v * 5.6 + b * 2.9 + 2; });
        var h = Math.max.apply(null, hs); need(h + gap);
        row.forEach(function (k, j) {
          var x = M + j * (w + gap); doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.3); doc.setFillColor(255, 255, 255); doc.roundedRect(x, y, w, h, 1.6, 1.6, 'FD');
          doc.setFillColor.apply(doc, PUR); doc.rect(x, y + 3, 0.9, 5, 'F');
          var yy = y + 5.2; font('SM', 'normal', 6.3, GREY); var a = lines(k.label.toUpperCase(), w - 6).slice(0, 2); doc.text(a, x + 3, yy); yy += a.length * 2.8 + 3.6;
          font('HG', 'bold', 14, INK); var v = lines(k.value, w - 6).slice(0, 2); doc.text(v, x + 3, yy); yy += (v.length - 1) * 5.6 + 3.8;
          if (k.note) { font('HG', 'normal', 6.8, GREY); var b = lines(k.note, w - 6).slice(0, 3); doc.text(b, x + 3, yy); }
        });
        y += h + gap;
      }
      y += 4;
    }
    /* ---- priority score & pillars summary on Tab 1 ---- */
    if (T[0] === 1 && reg.length) {
      var scTbl = reg.filter(function (rt) { return /score/i.test(rt.name); })[0];
      if (scTbl && scTbl.rows && scTbl.rows.length) {
        sectionHead('Priority score', 'How ' + d.country + ' scores (1.0 - 5.0)', 'Equal-weight average of five scored pillars; click any pillar bar on the live page for full step-by-step arithmetic.');
        var pIdx = scTbl.cols.indexOf('Part'), vIdx = scTbl.cols.indexOf('Score'), rIdx = scTbl.cols.indexOf('Reason');
        var scBody = scTbl.rows.filter(function (r) { return norm(r[pIdx]) !== 'Overall'; }).map(function (r) {
          return [san(r[pIdx] || ''), san((r[vIdx] || '') + ' / 5'), san(r[rIdx] || '')];
        });
        doc.autoTable({
          startY: y,
          head: [['Pillar', 'Score', 'Rationale']],
          body: scBody,
          margin: { left: M, right: M, top: TOP + 2, bottom: H - BOT + 2 },
          theme: 'plain',
          styles: { font: 'HG', fontSize: 7.4, cellPadding: { top: 1.5, bottom: 1.5, left: 1.6, right: 1.6 }, textColor: INK, lineColor: LINE, lineWidth: { bottom: 0.15 }, overflow: 'linebreak', valign: 'top' },
          headStyles: { font: 'HG', fontStyle: 'bold', fillColor: INK, textColor: [255, 255, 255], fontSize: 7.4 },
          alternateRowStyles: { fillColor: SOFT },
          columnStyles: { 0: { cellWidth: 26, fontStyle: 'bold' }, 1: { cellWidth: 18, font: 'SM', halign: 'right' }, 2: { cellWidth: 'auto' } }
        });
        y = doc.lastAutoTable.finalY + 7;
      }
    }
    /* ---- charts ---- */
    d.charts.forEach(function (c) {
      var n = c.items.length, rowH = 6.4, h = 14 + n * rowH;
      if (y + Math.min(h, 60) > BOT) { doc.addPage(); y = TOP + 4; }
      sectionHead('Chart', c.title, c.note);
      var max = Math.max.apply(null, c.items.map(function (i) { return i.value; })) || 1, LW = 58, BW = CW - LW - 30;
      c.items.forEach(function (it, k) {
        need(rowH); var yy = y + 4;
        font('HG', 'normal', 7.8, INK); var L = lines(it.label, LW - 2)[0]; txt(L, M, yy);
        if (it.sub) { font('SM', 'normal', 5.8, GREY); txt(it.sub, M, yy + 2.6); }
        doc.setFillColor(242, 242, 245); doc.rect(M + LW, yy - 3.2, BW, 4.2, 'F');
        if (it.value > 0) { doc.setFillColor.apply(doc, it.color || PUR); doc.rect(M + LW, yy - 3.2, Math.max(0.6, BW * it.value / max), 4.2, 'F'); }
        font('SM', 'bold', 7.4, INK); txt(it.value.toLocaleString('en-GB') + ' ' + c.unit, M + LW + BW + 2.5, yy);
        y += rowH + (it.sub ? 1 : 0);
      });
      y += 6;
    });
    /* ---- written sections (Overview brief) ---- */
    if (T[0] === 1) (d.page.texts || []).forEach(function (t) {
      if (y + 24 > BOT) { doc.addPage(); y = TOP + 4; }
      sectionHead('Section', t.title, t.note ? 'Note on the page: ' + t.note : null);
      t.items.forEach(function (it) { font('HG', 'normal', 8.6, [40, 40, 44]); var L = lines((t.list || t.items.length > 1 ? '•  ' : '') + it, CW - 2); need(L.length * 3.9 + 1.6); doc.text(L, M + (t.list ? 1 : 0), y); y += L.length * 3.9 + 1.6; });
      y += 4;
    });
    /* ---- tables ---- */
    function table(t, kick, maxCols) {
      var cols = t.cols, rows = t.rows;
      if (maxCols && cols.length > maxCols) return;
      if (y + 30 > BOT) { doc.addPage(); y = TOP + 4; }
      sectionHead(kick, t.name, rows.length + (rows.length === 1 ? ' row' : ' rows') + (t.reg ? ' · from the register' : ' · as shown on the page') + (t.note ? ' · page note: ' + t.note : ''));
      var numCol = cols.map(function (c, i) { var vals = rows.map(function (r) { return r[i]; }).filter(function (v) { return v && !/^[—–-]+$/.test(String(v).trim()); }); return vals.length && vals.filter(function (v) { return /^[€~≈]?-?[\d.,]+\s?(%|MW|GW|kV|bn|m)?$/.test(v); }).length / vals.length > 0.7; });
      var fs = cols.length > 8 ? 6.3 : cols.length > 6 ? 6.9 : 7.6;
      doc.autoTable({ startY: y, head: [cols.map(san)], body: rows.map(function (r) { return r.map(function (x) { return san(String(x == null ? '' : x).replace(/\u0001/g, '|NL|')).replace(/\s*\|NL\|\s*/g, '\n'); }); }), margin: { left: M, right: M, top: TOP + 2, bottom: H - BOT + 2 }, theme: 'plain',
        styles: { font: 'HG', fontSize: fs, cellPadding: { top: 1.5, bottom: 1.5, left: 1.6, right: 1.6 }, textColor: INK, lineColor: LINE, lineWidth: { bottom: 0.15 }, overflow: 'linebreak', valign: 'top' },
        headStyles: { font: 'HG', fontStyle: 'bold', fillColor: INK, textColor: [255, 255, 255], fontSize: fs, valign: 'middle', lineWidth: 0 },
        alternateRowStyles: { fillColor: SOFT },
        columnStyles: cols.reduce(function (o, c, i) { o[i] = numCol[i] ? { halign: 'right', font: 'SM', fontSize: fs - 0.4 } : {}; return o; }, {}),
        didParseCell: function (h) {
          if (h.section === 'head' && numCol[h.column.index]) h.cell.styles.halign = 'right';
          if (h.section === 'body' && /^(stage|status)$/i.test(cols[h.column.index])) {
            var tx = (h.cell.text || []).join(' ');
            var col = /^operational/i.test(tx) ? [3, 3, 3] : /^under construction/i.test(tx) ? [24, 99, 220] : /^committed/i.test(tx) ? [146, 68, 230] : /rejected|stalled|withdrawn/i.test(tx) ? [181, 71, 8] : /^(in planning|announced)/i.test(tx) ? [98, 98, 102] : null;
            if (col) { h.cell.styles.textColor = col; h.cell.styles.fontStyle = 'bold'; }
          }
          if (h.section === 'body' && h.column.index === 0 && (h.cell.text || []).length > 1) h.cell.styles.fontStyle = 'bold';
          var body = (h.cell.text || []).join(' ');
          if (h.section === 'body' && (/MW not published/i.test(body) || /^[\u2014\u2013\-]$/.test(body))) { h.cell.styles.textColor = GREY; h.cell.styles.fontStyle = 'normal'; }
        }
      });
      y = doc.lastAutoTable.finalY + 8;
    }
    d.page.tables.forEach(function (t) { table(t, 'Table'); });
    if (!d.page.tables.length && (d.tab === 12 || d.tab === 13 || d.tab === 15)) {
      var pick = {
        'Spain risk register': ['Risk ID', 'Category', 'Title', 'Likelihood (1-3)', 'Impact (1-3)', 'Escalate?'],
        'Open public tenders': ['Tender ID', 'Title', 'Portal', 'Value (€)', 'Closes', 'Bid / no-bid'],
        'Priority project pursuits': ['Opportunity ID', 'Project ID', 'Title on page', 'Next step', 'Data status'],
        'Country attractiveness scores': ['Date', 'Part', 'Score', 'Reason', 'Data status'],
        'Spain events, associations & trade media': ['Item ID', 'Kind', 'Name', 'City / Scope', 'Dates / Cadence'],
        'Commercial & Ethos Group plan': ['Slot', 'Text']
      };
      d.regTables.forEach(function (rt) {
        var wantCols = pick[rt.name];
        if (!wantCols) return;
        var idxs = wantCols.map(function (c) { return rt.cols.indexOf(c); }).filter(function (i) { return i >= 0; });
        if (!idxs.length) return;
        table({ name: rt.name, cols: idxs.map(function (i) { return rt.cols[i]; }), rows: rt.rows.map(function (r) { return idxs.map(function (i) { return r[i]; }); }), reg: true }, 'Register');
      });
    }
    if (d.figT) table(d.figT, 'Register', 12);
    /* ---- sources ---- */
    if (d.sources.length) {
      if (y + 40 > BOT) { doc.addPage(); y = TOP + 4; }
      sectionHead('Sources', 'Sources behind this ' + (d.tab === 1 ? 'brief' : 'tab'), d.sources.length + ' sources. Tier 1 official or primary · Tier 2 industry or trade press · Tier 3 other.');
      var S = d.sources;
      doc.autoTable({ startY: y, head: [['ID', 'Source', 'Tier', 'Published', 'Link']],
        body: S.map(function (s) { return [s.id, san(s.title) + (s.publisher ? '\n' + san(s.publisher) + (s.type ? ' · ' + san(s.type) : '') : ''), s.tier, san(s.date), s.url ? san(s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) : '']; }),
        margin: { left: M, right: M, top: TOP + 2, bottom: H - BOT + 2 }, theme: 'plain',
        styles: { font: 'HG', fontSize: 6.8, cellPadding: { top: 1.4, bottom: 1.4, left: 1.6, right: 1.6 }, textColor: INK, lineColor: LINE, lineWidth: { bottom: 0.15 }, overflow: 'linebreak', valign: 'top' },
        headStyles: { font: 'HG', fontStyle: 'bold', fillColor: INK, textColor: [255, 255, 255], lineWidth: 0 },
        alternateRowStyles: { fillColor: SOFT },
        columnStyles: { 0: { cellWidth: 11, font: 'SM', fontStyle: 'bold' }, 1: { cellWidth: 82 }, 2: { cellWidth: 13 }, 3: { cellWidth: 24 }, 4: { cellWidth: 'auto', textColor: [24, 99, 220] } },
        didDrawCell: function (h) { if (h.section === 'body' && h.column.index === 4) { var s = S[h.row.index]; if (s && s.url) doc.link(h.cell.x, h.cell.y, h.cell.width, h.cell.height, { url: s.url }); } }
      });
      y = doc.lastAutoTable.finalY + 8;
    }
    /* ---- about ---- */
    need(34); sectionHead('About', 'About this export', null);
    font('HG', 'normal', 8.2, [58, 58, 63]);
    var about = ['Generated from the Ethos Market Intelligence register' + (d.past ? ' as it stood at the end of ' + day(d.asofDate) : ' (live, as of ' + asofTxt(d) + ')') + '.',
      (T[0] === 1 ? 'Executive country brief compiled directly from verified register records, fixed scoring rubrics, and cited sources.' : 'Full register records and additional fields are included in the companion Excel export.'),
      'Interactive view: ' + d.view];
    about.forEach(function (a) { var L = lines('•  ' + a, CW); need(L.length * 3.9 + 1.5); doc.text(L, M, y); y += L.length * 3.9 + 1.5; });
    /* ---- running header and footer on every page ---- */
    var N = doc.getNumberOfPages();
    for (var p = 1; p <= N; p++) {
      doc.setPage(p);
      if (p > 1) { doc.setFillColor.apply(doc, INK); doc.rect(0, 0, W, 11, 'F'); doc.setFillColor.apply(doc, PUR); doc.rect(0, 11, W, 0.7, 'F'); if (f[5]) doc.addImage(f[5], 'PNG', M, 2.8, 5.4, 5.4); font('HG', 'bold', 8.5, [255, 255, 255]); doc.setCharSpace(0.4); txt('ETHOS', M + 7.5, 7); doc.setCharSpace(0); font('SM', 'normal', 6.8, [184, 184, 188]); txt(d.country + '  ·  Tab ' + d.tab + ' ' + d.tabName, W - M, 7, { align: 'right' }); }
      doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.25); doc.line(M, 286, W - M, 286);
      font('SM', 'normal', 6.6, GREY); txt('Ethos · ' + d.country + ' · Tab ' + d.tab + ' ' + d.tabName + ' · register as of ' + day(d.asofDate) + ' · generated ' + genTxt(d), M, 290.5);
      font('SM', 'bold', 6.8, INK); txt('Page ' + p + ' of ' + N, W - M, 290.5, { align: 'right' });
    }
    doc.setProperties({ title: 'Ethos · ' + d.country + ' · Tab ' + d.tab + ' ' + d.tabName, subject: 'Register as of ' + asofTxt(d), author: 'Ethos market intelligence', creator: 'ethos.davidchukwuemeka.com' });
    return save(doc.output('blob'), fname(d, 'pdf'));
  }
  window.EthosExport = { pdf: pdf, xlsx: xlsx, csv: csv, _data: data };
})();
