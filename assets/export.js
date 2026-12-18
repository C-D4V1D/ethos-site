/* Ethos export: PDF brief, Excel workbook, CSV, built in the browser from what the page shows plus the register
   (the same register.json the page used, so a "View as of" date is respected). Libraries are self-hosted in
   /assets/vendor and loaded only when an export is asked for. Illustrative mock-up values are left out. */
(function () {
  var FILE = (location.pathname.split('/').pop() || 'overview.html');
  var TABS = { 'overview.html': [1, 'Overview', 'Overview'], 'market-size.html': [2, 'Market size', 'MarketSize'], 'pipeline.html': [3, 'Project pipeline', 'Pipeline'],
    'energy.html': [4, 'Energy and grid', 'Energy'], 'investment.html': [5, 'Investment', 'Investment'], 'policy.html': [6, 'Policy and planning', 'Policy'], 'clients.html': [10, 'Clients and prospects', 'Clients'], 'risks.html': [9, 'Risks', 'Risks'], 'trends.html': [7, 'Trends', 'Trends'], 'delivery.html': [8, 'Delivery environment', 'Delivery'], 'opportunities.html': [13, 'Opportunities and tenders', 'Opportunities'], 'commercial.html': [15, 'Commercial plan and signals', 'Commercial'], 'sources.html': [16, 'Sources, gaps and change log', 'Sources'] };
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
  function strip(r, drop) { var o = {}; Object.keys(r).forEach(function (k) { if (k === '_row' || k === '_notes_digest' || k === '_mw_cert' || k === '_fc' || (drop && drop.indexOf(k) >= 0)) return; var kk = k === '_cert' ? 'Certainty' : (k === '_orig' ? 'Source origin' : k); o[kk] = r[k]; }); return o; }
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
      var notIll = function (r) { return !/illustrat/i.test(r['Data status'] || ''); };
      var TRD = rowsOf(ch, 'rec-trends').filter(inC), TRI = rowsOf(ch, 'rec-trenditems').filter(inC);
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
      if (n === 10) { reg.push(objTable('Priority accounts', ACC)); reg.push(objTable('Linked Spain investments', INV)); }
      if (n === 9) reg.push(objTable('Spain risk register', RSK));
      if (n === 7) { reg.push(objTable('Trends', TRD.filter(notIll))); reg.push(objTable('Trend evidence items', TRI.filter(notIll))); }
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
      if (n === 5 || n === 10) INV.forEach(function (g) { if (g['Investment ID']) ids[g['Investment ID']] = 1; String(g['Source IDs'] || '').split(/[;,\s]+/).forEach(function (s) { if (/^S\d+/.test(s)) want[s] = 1; }); });
      if (n === 10) ACC.forEach(function (a) { if (a['Account ID']) ids[a['Account ID']] = 1; });
      if (n === 7) {
        TRD.forEach(function (r) { if (r['Trend ID']) ids[r['Trend ID']] = 1; String(r['Linked IDs'] || '').split(/[;,\s]+/).forEach(function (id) { if (/^S\d+/.test(id)) want[id] = 1; }); });
        TRI.forEach(function (r) { if (r['Item ID']) ids[r['Item ID']] = 1; if (/^S\d+/.test(r['Source ID'] || '')) want[r['Source ID']] = 1; });
      }
      if (n === 9) {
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
      var main = (n === 3 || n === 4 || n === 5 || n === 6 || n === 7 || n === 9 || n === 10 || n === 13 || n === 15) ? (reg[0] || pg.tables[0] || kpiT) : n === 16 ? objTable('Sources', used) : n === 2 ? (pg.tables.filter(function (t) { return /location/i.test(t.name); })[0] || pg.tables[0]) : kpiT;
      var asof = meta.asof || '';
      return { country: country, code: code, tab: n, tabName: T[1], slug: T[2], asof: asof, asofDate: asof.slice(0, 10), past: !!window.ETHOS_ASOF && !window.ETHOS_ASOF_MISSING,
        generated: new Date(), url: location.origin + location.pathname, view: (window.Ethos && Ethos.tools && Ethos.tools.viewLink) ? Ethos.tools.viewLink() : location.href,
        page: pg, kpiT: kpiT, figT: figT, regTables: reg.filter(Boolean), sources: sources, charts: charts, main: main, scores: (function () { var by = {}; SCO.forEach(function (r) { var k = norm(r.Part); if (!k) return; if (!by[k] || String(r.Date || '') >= String(by[k].Date || '')) by[k] = r; }); return Object.keys(by).map(function (k) { var r = by[k]; return { part: k, score: norm(r.Score), reason: norm(r.Reason), date: norm(r.Date), status: norm(r['Data status']) }; }); })() };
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
  /* Print-ready brief. Presentation only: every figure is printed as the page or the register gives it. */
  function b64(buf) { var s = '', b = new Uint8Array(buf), i, CH = 0x8000; for (i = 0; i < b.length; i += CH) s += String.fromCharCode.apply(null, b.subarray(i, i + CH)); return btoa(s); }
  function fontFile(n) { return fetch('/assets/vendor/fonts/' + n).then(function (r) { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); }).then(b64); }
  function svgPng(url, w, h, recolor) {
    return fetch(url).then(function (r) { return r.text(); }).then(function (t) {
      if (recolor) t = t.replace(/fill="#030303"/g, 'fill="' + recolor + '"');
      return new Promise(function (res) { var img = new Image(); img.onload = function () { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); res(c.toDataURL('image/png')); }; img.onerror = function () { res(null); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); });
    }).catch(function () { return null; });
  }
  /* characters the embedded fonts can draw; arrows and triangles the fonts lack become words or signs */
  var OK = /[\u0020-\u007E\u00A0-\u017F\u2013\u2014\u2018-\u201E\u2022\u2026\u20AC\u2190\u2192\u2212\u2264\u2265\u2248\u2122]/;
  function san(s) {
    s = String(s == null ? '' : s).replace(/\u25B2\s*/g, '+').replace(/\u25BC\s*/g, '\u2212').replace(/[\u2191\u2197]\s*/g, '').replace(/[\u2193\u2198]\s*/g, '').replace(/\u25BE/g, '');
    var o = ''; for (var i = 0; i < s.length; i++) { var c = s[i]; if (OK.test(c)) o += c; else if (c === '\n') o += ' '; else { var d = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); o += (d && OK.test(d[0])) ? d : (c === '\u00B2' ? '2' : c === '\u00B3' ? '3' : ''); } }
    return o.replace(/ {2,}/g, ' ');
  }
  function pdf() {
    return Promise.all([data(), script('/assets/vendor/jspdf.umd.min.js')]).then(function (r) {
      return script('/assets/vendor/jspdf.plugin.autotable.min.js').then(function () { return r[0]; });
    }).then(function (d) {
      return Promise.all([fontFile('HG-Regular.ttf'), fontFile('HG-Bold.ttf'), fontFile('HG-SemiBold.ttf'), fontFile('SM-Regular.ttf'), fontFile('SM-Bold.ttf'),
        svgPng('/assets/ethos-symbol.svg', 144, 144, '#FFFFFF'), svgPng('/assets/flags/' + d.code.toLowerCase() + '.svg', 160, 120), svgPng('/assets/ethos-symbol.svg', 144, 144)]).then(function (f) { return build(d, f); });
    });
  }
  /* section titles on the page carry numbers and "Updated …" stamps that mean nothing on paper */
  function ct(s) { return norm(String(s == null ? '' : s).replace(/^\d+(\.\d+)?[a-z]?(\s+|$)/, '').replace(/(Updated|Checked|Inputs set|Stale)\b.*$/, '').replace(/\s*(Live|Stale)$/, '').replace(/\s*[·•]\s*$/, '')); }
  function cap1(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function parts(s) { return String(s || '').split(/\s+·\s+/).map(function (x) { return norm(x.replace(/[\u2191\u2193\u2197\u2198\u2605\u26A0\uFE0F]/g, '').replace(/\s*\u2192\s*$/, '')); }).filter(Boolean); }
  function longest(a) { return a.reduce(function (m, x) { return x.length > m.length ? x : m; }, ''); }
  function build(d, f) {
    var J = window.jspdf.jsPDF, doc = new J({ unit: 'mm', format: 'a4', compress: true });
    doc.addFileToVFS('HG-R.ttf', f[0]); doc.addFont('HG-R.ttf', 'HG', 'normal'); doc.addFileToVFS('HG-B.ttf', f[1]); doc.addFont('HG-B.ttf', 'HG', 'bold');
    doc.addFileToVFS('HG-S.ttf', f[2]); doc.addFont('HG-S.ttf', 'HGS', 'normal'); doc.addFileToVFS('SM-R.ttf', f[3]); doc.addFont('SM-R.ttf', 'SM', 'normal'); doc.addFileToVFS('SM-B.ttf', f[4]); doc.addFont('SM-B.ttf', 'SM', 'bold');
    var W = 210, H = 297, M = 16, CW = W - 2 * M, y = 0, TOP = 25, BOT = 278;
    var INK = [3, 3, 3], BODY = [38, 38, 42], PUR = [146, 68, 230], DEEP = [72, 17, 102], GREY = [98, 98, 102], MUTE = [140, 140, 146], LINE = [226, 226, 230],
      TINT = [241, 236, 253], SOFT = [248, 247, 251], RISK = [181, 71, 8], RISKT = [253, 240, 232], TRACK = [236, 236, 240];
    var BRIEF = d.tab === 1, SYM = f[7], FLAG = f[6];
    var DOCNAME = BRIEF ? 'Executive country brief' : d.tabName;
    var live = String(d.url || '').replace(/^https?:\/\//, '').replace(/^www\./, '');
    function font(n, st, sz, col) { doc.setFont(n, st || 'normal'); doc.setFontSize(sz); doc.setTextColor.apply(doc, col || INK); }
    function fill(c) { doc.setFillColor(c[0], c[1], c[2]); }
    function rule(c, w) { doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(w); }
    function txt(s, x, yy, o) { doc.text(san(s), x, yy, o || {}); }
    function lines(s, w) { return doc.splitTextToSize(san(s), w); }
    function newPage() { doc.addPage(); y = TOP; }
    function need(h) { if (y + h > BOT) { newPage(); return true; } return false; }
    function capsW(s, sz, bold) { font('SM', bold === false ? 'normal' : 'bold', sz); return doc.getTextWidth(san(String(s).toUpperCase())) + 0.35 * Math.max(0, san(s).length - 1); }
    function caps(s, x, yy, col, sz, bold) { font('SM', bold === false ? 'normal' : 'bold', sz || 6.6, col || PUR); doc.setCharSpace(0.35); txt(String(s).toUpperCase(), x, yy); doc.setCharSpace(0); }
    /* section heading, kept with what follows it */
    function section(kick, title, sub, keep) {
      need((keep || 24) + 14);
      fill(PUR); doc.rect(M, y - 2.6, 1.1, 3.2, 'F'); caps(kick, M + 3, y); y += 6;
      font('HG', 'bold', 14, INK); var L = lines(title, CW); doc.text(L, M, y); y += (L.length - 1) * 5.8 + 2.2;
      if (sub) { font('HG', 'normal', 7.9, GREY); var S = lines(sub, CW); y += 1.8; doc.text(S, M, y); y += (S.length - 1) * 3.5 + 1; }
      y += 4.5;
    }
    /* ---------- the figures to print ---------- */
    function kpis() {
      var out = [];
      d.page.kpis.forEach(function (k) {
        var lab = ct(k.label), val = norm(k.value), note = norm(k.note), sec = ct(k.section), m;
        if (/^\/\s*\d+$/.test(norm(k.label))) { lab = sec || 'Score'; val = val + ' ' + norm(k.label); }
        if (lab && sec && lab === sec && (m = /^([a-z][a-z \-]{2,40}?)\s*(?:\(([^)]*)\))?\s*(?:·\s*(.*))?$/.exec(note))) { lab = m[1]; note = [m[2] ? cap1(m[2]) : '', m[3] || ''].filter(Boolean).join(' · '); }
        lab = cap1(lab);
        var dm = /^(.*?\S)\s*([\u25B2\u25BC])\s*(\S.*)$/.exec(val), delta = '';
        if (dm) { val = dm[1]; delta = (dm[2] === '\u25B2' ? '+' : '\u2212') + dm[3]; }
        var core = val.replace(/[^\d.,]/g, ''), words = lab.toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length > 3; });
        if (out.some(function (o) { return core && o.core === core && (o.value === val || o.words.some(function (w) { return words.indexOf(w) >= 0; })); })) return;
        out.push({ label: lab, value: val, delta: delta, note: note, section: sec, core: core, words: words });
      });
      return out;
    }
    function cols(n) { return n <= 4 ? Math.max(n, 2) : n === 5 || n === 10 ? 5 : n === 6 || n === 9 ? 3 : 4; }
    var K = kpis();
    var TX = (d.page.texts || []).slice(), used = [];
    function pick(re) { var t = TX.filter(function (x) { return used.indexOf(x) < 0 && (re.test(x.label) || re.test(x.title)); })[0]; if (t) used.push(t); return t; }
    var SC = (d.scores || []).filter(function (s) { return s.part && s.score !== ''; }), OVER = SC.filter(function (s) { return /^overall$/i.test(s.part); })[0], PILL = SC.filter(function (s) { return s !== OVER; });
    var scoreK = K.filter(function (k) { return /score/i.test(k.label) && /\/\s*\d/.test(k.value); })[0];
    var SCALE = (function () { var m = scoreK && /\/\s*(\d+(\.\d+)?)\s*$/.exec(scoreK.value); return m ? +m[1] : 5; })();
    /* ---------- drawing blocks ---------- */
    function tiles(list, cols, opt) {
      opt = opt || {}; var gap = 3, w = (CW - gap * (cols - 1)) / cols, vs = opt.big ? 15.5 : 13;
      for (var i = 0; i < list.length; i += cols) {
        var row = list.slice(i, i + cols);
        var hs = row.map(function (k) {
          font('SM', 'bold', 6); var a = lines(k.label.toUpperCase(), w - 5).slice(0, 3).length;
          font('HG', 'normal', 6.9); var b = k.note ? lines(k.note, w - 5).slice(0, 9).length : 0;
          return 5.8 + a * 2.7 + 2.2 + vs * 0.36 + (k.delta ? 3.2 : 0) + (b ? 1.6 + b * 2.9 : 0) + 3;
        });
        var h = Math.max.apply(null, hs); need(h + gap);
        row.forEach(function (k, j) {
          var x = M + j * (w + gap); fill(SOFT); doc.rect(x, y, w, h, 'F'); fill(INK); doc.rect(x, y, w, 0.7, 'F');
          var yy = y + 5.6; font('SM', 'bold', 6, GREY); doc.setCharSpace(0.25); var a = lines(k.label.toUpperCase(), w - 5).slice(0, 3); doc.text(a, x + 2.6, yy); doc.setCharSpace(0); yy += (a.length - 1) * 2.7 + 2.2 + vs * 0.36;
          var fs = vs; font('HG', 'bold', fs, INK); while (fs > 8 && doc.getTextWidth(san(k.value)) > w - 5) { fs -= 0.5; doc.setFontSize(fs); }
          txt(k.value, x + 2.6, yy);
          if (k.delta) { yy += 3.4; font('HG', 'bold', 7, /^\u2212/.test(k.delta) ? RISK : DEEP); txt(k.delta, x + 2.6, yy); }
          if (k.note) { yy += 3.6; font('HG', 'normal', 6.9, GREY); doc.text(lines(k.note, w - 5).slice(0, 9), x + 2.6, yy); }
        });
        y += h + gap;
      }
      y += 3;
    }
    function chartH(c, w) { var LW = Math.min(72, w * 0.4); font('HG', 'bold', 7.6); var ex = c.items.reduce(function (s, i) { return s + (lines(i.label, LW - 2).length > 1 ? 3.2 : 0); }, 0); font('HG', 'normal', 6.9); return 9 + (c.note ? lines(c.note, w).length * 3.2 : 0) + c.items.length * 7.4 + ex + 2; }
    function chart(c, x, w, y0) {
      var yy = y0; caps(c.title, x, yy, INK, 6.8); yy += 3.6;
      if (c.note) { font('HG', 'normal', 6.9, GREY); var L = lines(c.note, w); doc.text(L, x, yy); yy += L.length * 3.2; }
      yy += 2.4;
      var LW = Math.min(72, w * 0.4), VW = 22, BW = w - LW - VW, max = Math.max.apply(null, c.items.map(function (i) { return i.value; })) || 1;
      c.items.forEach(function (it) {
        font('HG', 'bold', 7.6, INK); var ll = lines(it.label, LW - 2).slice(0, 2); doc.text(ll, x, yy + 2.6); var ex = (ll.length - 1) * 3.2;
        if (it.sub) { font('HG', 'normal', 6.2, MUTE); txt(lines(it.sub, LW - 2)[0], x, yy + 5.5 + ex); }
        fill(TRACK); doc.rect(x + LW, yy, BW, 4.2, 'F');
        if (it.value > 0) { fill(it.color || PUR); doc.rect(x + LW, yy, Math.max(0.7, BW * it.value / max), 4.2, 'F'); }
        font('HG', 'bold', 7.8, INK); txt(it.value.toLocaleString('en-GB') + ' ' + c.unit, x + w, yy + 3.2, { align: 'right' });
        yy += 7.4 + ex;
      });
      return yy;
    }
    function charts(list) {
      for (var i = 0; i < list.length; i += 2) {
        var a = list[i], b = list[i + 1];
        if (b && a.items.length <= 12 && b.items.length <= 12) {
          var w = (CW - 9) / 2, h = Math.max(chartH(a, w), chartH(b, w)); need(h + 4);
          var y1 = chart(a, M, w, y), y2 = chart(b, M + w + 9, w, y); rule(LINE, 0.2); doc.line(M + w + 4.5, y, M + w + 4.5, Math.max(y1, y2) - 3); y = Math.max(y1, y2) + 5;
        } else { [a, b].forEach(function (c) { if (!c) return; need(Math.min(chartH(c, CW), 70)); y = chart(c, M, CW, y) + 5; }); }
      }
    }
    var STAGE = function (tx) { return /^operational/i.test(tx) ? INK : /^under construction/i.test(tx) ? [24, 99, 220] : /^committed/i.test(tx) ? PUR : /rejected|stalled|withdrawn/i.test(tx) ? RISK : /^(in planning|announced)/i.test(tx) ? GREY : null; };
    function table(t, kick, opt) {
      opt = opt || {}; var cols = t.cols, rows = t.rows;
      if (!rows || !rows.length || (opt.maxCols && cols.length > opt.maxCols)) return;
      section(kick, opt.title || ct(t.name) || 'Table', opt.sub != null ? opt.sub : (rows.length + (rows.length === 1 ? ' row' : ' rows') + (t.reg ? ', from the register' : ', as shown on the live page') + (t.note ? '. Page note: ' + t.note : '') + '.'), 30);
      var numCol = cols.map(function (c, i) { var vals = rows.map(function (r) { return r[i]; }).filter(function (v) { return v && !/^[\u2014\u2013-]+$/.test(String(v).trim()); }); return vals.length && vals.filter(function (v) { return /^[\u20AC~\u2248]?-?[\d.,]+\s?(%|MW|GW|kV|bn|m)?$/.test(String(v).trim()); }).length / vals.length > 0.7; });
      var fs = cols.length > 9 ? 6.1 : cols.length > 7 ? 6.6 : cols.length > 5 ? 7.1 : 7.7;
      doc.autoTable({ startY: y, head: [cols.map(function (c) { return san(c).toUpperCase(); })], body: rows.map(function (r) { return r.map(function (x) { return san(String(x == null ? '' : x).replace(/\u0001/g, '|NL|')).replace(/\s*\|NL\|\s*/g, '\n'); }); }),
        margin: { left: M, right: M, top: TOP, bottom: H - BOT }, theme: 'plain', rowPageBreak: 'avoid', showHead: 'everyPage',
        styles: { font: 'HG', fontSize: fs, cellPadding: { top: 1.7, bottom: 1.7, left: 1.8, right: 1.8 }, textColor: BODY, lineColor: LINE, lineWidth: { bottom: 0.15 }, overflow: 'linebreak', valign: 'top' },
        headStyles: { font: 'SM', fontStyle: 'bold', fontSize: fs - 1.3, textColor: GREY, fillColor: false, lineColor: INK, lineWidth: { bottom: 0.4 }, valign: 'bottom' },
        alternateRowStyles: { fillColor: SOFT },
        columnStyles: cols.reduce(function (o, c, i) { o[i] = numCol[i] ? { halign: 'right', fontStyle: 'bold', textColor: INK } : (opt.widths && opt.widths[i] ? { cellWidth: opt.widths[i] } : {}); return o; }, {}),
        didParseCell: function (h) {
          if (h.section === 'head' && numCol[h.column.index]) h.cell.styles.halign = 'right';
          if (h.section !== 'body') return;
          var body = (h.cell.text || []).join(' ');
          if (/^(stage|status)$/i.test(cols[h.column.index])) { var col = STAGE(body); if (col) { h.cell.styles.textColor = col; h.cell.styles.fontStyle = 'bold'; } }
          if (h.column.index === 0) { h.cell.styles.textColor = INK; if ((h.cell.text || []).length > 1 || cols.length > 2) h.cell.styles.fontStyle = 'bold'; }
          if (/MW not published/i.test(body) || /^[\u2014\u2013-]$/.test(body)) { h.cell.styles.textColor = MUTE; h.cell.styles.fontStyle = 'normal'; }
        }
      });
      y = doc.lastAutoTable.finalY + 9;
    }
    /* page text that is really chart or widget residue (number lists, record strings, empty labels) stays out of print; the brief's own sections are parsed above */
    function residue(it) { var s = String(it), p = s.split(/\s+\u00B7\s+/); if (p.length >= 4 && p.filter(function (x) { return /^[\d.,%\u20AC~\s\u2013-]+$/.test(x.trim()); }).length / p.length >= 0.5) return true; return !BRIEF && (p.length >= 4 || s.length < 40); }
    function bullets(t) {
      t = { title: t.title, label: t.label, note: t.note, list: t.list, items: t.items.filter(function (it) { return !residue(it); }) };
      if (!t.items.length) return;
      var title = ct(t.title) || ct(t.label) || 'Notes';
      need(22); caps(title, M, y, INK, 6.8); y += 4.6;
      if (t.note) { font('HG', 'normal', 7.2, GREY); var nl = lines('Page note: ' + t.note, CW); doc.text(nl, M, y); y += nl.length * 3.3 + 0.8; }
      t.items.forEach(function (it) {
        font('HG', 'normal', 8.3, BODY); var L = lines(it, CW - 5); need(L.length * 3.8 + 1.8);
        if (t.list || t.items.length > 1) { fill(PUR); doc.rect(M + 0.4, y - 1.9, 1.3, 1.3, 'F'); }
        doc.text(L, M + ((t.list || t.items.length > 1) ? 4 : 0), y); y += L.length * 3.8 + 1.8;
      });
      y += 4;
    }
    /* ---------- running header and footer (added at the end) ---------- */
    function chrome(p, N) {
      doc.setPage(p);
      if (p > 1) {
        if (SYM) doc.addImage(SYM, 'PNG', M, 9.2, 4.6, 4.6);
        font('HG', 'bold', 8.4, INK); doc.setCharSpace(0.45); txt('ETHOS', M + 6.4, 12.9); doc.setCharSpace(0);
        var ew = doc.getTextWidth('ETHOS') + 0.45 * 4; font('SM', 'normal', 6.4, MUTE); txt('Market intelligence', M + 6.4 + ew + 3, 12.8);
        font('HG', 'normal', 7.4, GREY); txt(d.country + '  \u00B7  ' + DOCNAME, W - M, 12.9, { align: 'right' });
        rule(LINE, 0.25); doc.line(M, 16.4, W - M, 16.4);
      }
      rule(LINE, 0.25); doc.line(M, 284, W - M, 284);
      font('SM', 'normal', 6.2, MUTE); txt('Register as of ' + asofTxt(d) + '  \u00B7  prepared ' + genTxt(d), M, 288.6);
      font('SM', 'bold', 6.4, INK); txt(p + ' / ' + N, W - M, 288.6, { align: 'right' });
    }
    /* ---------- first page ---------- */
    function masthead() {
      if (SYM) doc.addImage(SYM, 'PNG', M, 12.5, 8.4, 8.4);
      font('HG', 'bold', 15, INK); doc.setCharSpace(0.7); txt('ETHOS', M + 11.2, 19.4); doc.setCharSpace(0);
      var ew = doc.getTextWidth('ETHOS') + 0.7 * 4; rule(LINE, 0.3); doc.line(M + 11.2 + ew + 3.5, 14, M + 11.2 + ew + 3.5, 20.5);
      font('SM', 'normal', 7.2, GREY); txt('Market intelligence', M + 11.2 + ew + 7, 18.9);
      var k = BRIEF ? 'Executive country brief' : 'Country data pack'; caps(k, W - M - capsW(k, 6.6), 15.6, PUR, 6.6);
      font('SM', 'normal', 6.4, MUTE); txt('Data-centre markets', W - M, 20, { align: 'right' });
      fill(INK); doc.rect(M, 26, CW, 0.6, 'F');
    }
    function metaRow() {
      var cells = [['Register as of', asofTxt(d)], ['Prepared', genTxt(d)], ['Live page', live]], cw = [CW * 0.33, CW * 0.33, CW * 0.34], x = M;
      cells.forEach(function (c, i) {
        if (i) { rule(LINE, 0.25); doc.line(x - 3, y - 2.4, x - 3, y + 5.6); }
        caps(c[0], x, y, MUTE, 5.8); var fs = 8.2; font('HG', 'bold', fs, INK); while (fs > 6 && doc.getTextWidth(san(c[1])) > cw[i] - 6) { fs -= 0.3; doc.setFontSize(fs); }
        txt(c[1], x, y + 4.4); if (i === 2) doc.link(x, y - 3, cw[i] - 4, 9, { url: d.url }); x += cw[i] + 1;
      });
      y += 11;
      if (d.past) { fill(TINT); doc.rect(M, y, CW, 9, 'F'); font('HG', 'bold', 7.8, DEEP); txt('Snapshot: the register as it stood at the end of ' + day(d.asofDate) + '. Page wording is current; figures, tables and sources are from that day.', M + 3, y + 5.7); y += 13; }
    }
    function scorePanel() {
      var val = OVER ? OVER.score : scoreK ? scoreK.value.replace(/\s*\/\s*\d+\s*$/, '') : '';
      if (!val) return;
      var rows = PILL.length, h = Math.max(40, 17 + rows * 7.6), LWp = 60, x2 = M + LWp + 8, bw = CW - LWp - 8 - 27 - 20;
      need(h + 6); fill(INK); doc.rect(M, y, CW, h, 'F');
      caps('Priority score', M + 6, y + 8.5, [203, 176, 245], 6.6);
      font('HG', 'bold', 40, [255, 255, 255]); txt(val, M + 6, y + 25); var vw = doc.getTextWidth(san(val));
      font('HG', 'normal', 15, [150, 150, 158]); txt('/ ' + SCALE, M + 6 + vw + 2, y + 25);
      font('HG', 'normal', 7, [184, 184, 190]); var sl = lines(OVER && OVER.reason ? OVER.reason : 'Overall attractiveness for Ethos, as the live page shows it.', LWp - 6); doc.text(sl.slice(0, 4), M + 6, y + 31.5);
      if (rows) {
        rule([60, 60, 66], 0.25); doc.line(x2 - 4, y + 6, x2 - 4, y + h - 6);
        caps('How it breaks down', x2, y + 8.5, [150, 150, 158], 5.8);
        var yy = y + 14.5;
        PILL.forEach(function (p) {
          var v = num(p.score) || 0; font('HG', 'bold', 8, [255, 255, 255]); txt(p.part, x2, yy + 3);
          fill([48, 48, 54]); doc.rect(x2 + 27, yy, bw, 3.6, 'F'); fill(v < SCALE * 0.6 ? [235, 140, 90] : [178, 132, 245]); doc.rect(x2 + 27, yy, Math.max(0.6, bw * Math.min(v, SCALE) / SCALE), 3.6, 'F');
          font('HG', 'bold', 9, [255, 255, 255]); txt(p.score, W - M - 6, yy + 3.2, { align: 'right' });
          yy += 7.6;
        });
      }
      y += h + 8;
    }
    function headline(t) {
      section('The headline', 'What leadership needs to know', null, 30);
      t.items.forEach(function (it, i) {
        var p = parts(it), tag = p.length > 1 && p[0].length < 24 ? p.shift() : '', s = p.join(' \u00B7 ').replace(/\s*See [^.]*\(Tab \d+\)\s*$/, '');
        font('HG', 'normal', 9.4, INK); var L = lines(s, CW - 34); need(L.length * 4.3 + 5);
        if (i) { rule(LINE, 0.2); doc.line(M, y - 3.4, W - M, y - 3.4); }
        if (tag) { var risk = /risk/i.test(tag); font('HG', 'bold', 8.2, risk ? RISK : DEEP); doc.setCharSpace(0.4); txt(tag.toUpperCase(), M, y); doc.setCharSpace(0); }
        doc.text(L, M + 34, y); y += L.length * 4.3 + 4.2;
      });
      y += 3;
    }
    /* ---------- executive summary (Overview brief) ---------- */
    function summary() {
      var brief = pick(/60-second|executive brief/i), opp = pick(/opportunit/i), risk = pick(/top risk/i), dates = pick(/next \d*\s*dates|key dates/i), health = pick(/data health/i);
      if (!brief && !opp && !risk) return;
      newPage();
      section('Executive summary', 'In 60 seconds', 'The three points, the openings and the risks a pursuit decision rests on.', 40);
      if (brief) {
        var n = Math.min(3, brief.items.length), gap = 5, w = (CW - gap * (n - 1)) / n, cards = brief.items.slice(0, n).map(function (it, i) { var p = parts(it); if (/^\d+$/.test(p[0])) p.shift(); return { n: i + 1, t: p.length > 1 ? p.shift() : '', b: p.join(' \u00B7 ') }; });
        var hh = Math.max.apply(null, cards.map(function (c) { font('HG', 'bold', 9); var a = lines(c.t, w - 8).length; font('HG', 'normal', 8.2); return 17 + a * 4 + lines(c.b, w - 8).length * 3.8 + 4; }));
        need(hh + 6);
        cards.forEach(function (c, i) {
          var x = M + i * (w + gap); fill(SOFT); doc.rect(x, y, w, hh, 'F'); fill(PUR); doc.rect(x, y, w, 0.8, 'F');
          font('HG', 'bold', 17, PUR); txt(String(c.n), x + 4, y + 10);
          font('HG', 'bold', 9, INK); var a = lines(c.t, w - 8); doc.text(a, x + 4, y + 16.5);
          font('HG', 'normal', 8.2, BODY); doc.text(lines(c.b, w - 8), x + 4, y + 16.5 + a.length * 4 + 1.2);
        });
        y += hh + 9;
      }
      if (opp || risk) {
        var cw = (CW - 9) / 2, x2 = M + cw + 9;
        function oppItems(t) { return (t ? t.items : []).map(function (it) { var p = parts(it); if (/^\d+$/.test(p[0])) p.shift(); var name = p.shift() || ''; var next = p.filter(function (x) { return /^next:/i.test(x); })[0] || ''; var size = p.filter(function (x) { return /^[~\u2248]?[\d.,]+\s*(MW|GW)\b/.test(x); })[0] || ''; var rest = p.filter(function (x) { return x !== next && x !== size; }); var desc = longest(rest); return { name: name, meta: [size].concat(rest.filter(function (x) { return x !== desc; })).filter(Boolean).join(' \u00B7 '), desc: desc, next: next.replace(/^next:\s*/i, '') }; }); }
        function riskItems(t) { return (t ? t.items : []).map(function (it) { var p = parts(it); var name = p.shift() || ''; var desc = longest(p); return { name: name, meta: p.filter(function (x) { return x !== desc; }).map(cap1).join(' \u00B7 '), desc: desc, next: '' }; }); }
        function itemH(o, w) { font('HG', 'bold', 9); var a = lines(o.name, w - 7).length; font('HG', 'normal', 7.9); var b = o.desc ? lines(o.desc, w - 7).length : 0; font('HG', 'bold', 7.6); var c = o.next ? lines('\u2192 Next: ' + o.next, w - 7).length : 0; return a * 4 + (o.meta ? 3.6 : 0) + b * 3.6 + (c ? 1 + c * 3.6 : 0) + 5.5; }
        function column(title, list, x, w, accent, y0) {
          var yy = y0; caps(title, x, yy, INK, 6.8); yy += 2.2; fill(accent); doc.rect(x, yy, w, 0.6, 'F'); yy += 6;
          list.forEach(function (o, i) {
            fill(accent); doc.circle(x + 2.3, yy - 1.2, 2.3, 'F'); font('SM', 'bold', 6.6, [255, 255, 255]); txt(String(i + 1), x + 2.3, yy - 0.1, { align: 'center' });
            font('HG', 'bold', 9, INK); var a = lines(o.name, w - 7); doc.text(a, x + 7, yy); yy += (a.length - 1) * 4 + 3.6;
            if (o.meta) { font('HG', 'bold', 7, accent); txt(lines(o.meta, w - 7)[0], x + 7, yy); yy += 3.6; }
            if (o.desc) { font('HG', 'normal', 7.9, BODY); var b = lines(o.desc, w - 7); doc.text(b, x + 7, yy); yy += b.length * 3.6; }
            if (o.next) { font('HG', 'bold', 7.6, DEEP); var c = lines('\u2192 Next: ' + o.next, w - 7); yy += 1; doc.text(c, x + 7, yy); yy += c.length * 3.6; }
            yy += 1.6; if (i < list.length - 1) { rule(LINE, 0.2); doc.line(x + 7, yy - 1.6, x + w, yy - 1.6); } yy += 3.9;
          });
          return yy;
        }
        var OL = oppItems(opp), RL = riskItems(risk);
        var hO = 8 + OL.reduce(function (s, o) { return s + itemH(o, cw); }, 0), hR = 8 + RL.reduce(function (s, o) { return s + itemH(o, cw); }, 0);
        need(Math.max(hO, hR) + 4);
        var y1 = OL.length ? column('Top opportunities', OL, M, cw, PUR, y) : y, y2 = RL.length ? column('Top risks', RL, x2, cw, RISK, y) : y;
        y = Math.max(y1, y2) + 4;
      }
      if (dates && dates.items.length) {
        var dl = dates.items.slice(0, 4).map(function (it) { var p = parts(it), today = /\s+Today$/i.test(it); return { d: p.shift() || '', w: p.join(' \u00B7 ').replace(/\s+Today$/i, ''), today: today }; });
        var n2 = dl.length, g2 = 4, w2 = (CW - g2 * (n2 - 1)) / n2;
        var h2 = 9 + Math.max.apply(null, dl.map(function (o) { font('HG', 'normal', 7.8); return lines(o.w, w2 - 6).length * 3.6; })) + 3;
        need(h2 + 12); caps('Coming up', M, y, INK, 6.8); y += 3.5;
        dl.forEach(function (o, i) {
          var x = M + i * (w2 + g2); rule(LINE, 0.3); doc.rect(x, y, w2, h2, 'S'); fill(o.today ? RISK : INK); doc.rect(x, y, 0.9, h2, 'F');
          font('HG', 'bold', 8, INK); txt(o.d, x + 3.6, y + 5.2);
          if (o.today) { var tw = capsW('Today', 5.6) + 3; fill(RISKT); doc.rect(x + w2 - tw - 2.5, y + 2, tw, 4.2, 'F'); caps('Today', x + w2 - tw - 1, y + 5.1, RISK, 5.6); }
          font('HG', 'normal', 7.8, BODY); doc.text(lines(o.w, w2 - 6), x + 3.6, y + 9.6);
        });
        y += h2 + 9;
      }
      /* data confidence and Ethos footprint */
      var stats = [];
      if (health) { var hp = parts(health.items.join(' \u00B7 ').replace(/Breakdown/g, '')).filter(function (x) { return !/data health|^live$/i.test(x); }); for (var i = 0; i < hp.length - 1; i++) { if (!/^[~\u2248]?[\d.,]+\s?%?$/.test(hp[i]) && /^[~\u2248]?[\d.,]+\s?%?$/.test(hp[i + 1])) { stats.push({ v: hp[i + 1], l: hp[i] }); i++; } } }
      K.filter(function (k) { return /footprint/i.test(k.section); }).forEach(function (k) { stats.push({ v: k.value, l: 'Ethos: ' + k.label.toLowerCase(), ethos: true }); });
      if (stats.length) {
        stats = stats.slice(0, 6); var n3 = stats.length, g3 = 3, w3 = (CW - g3 * (n3 - 1)) / n3;
        need(24); caps('Data confidence and Ethos footprint', M, y, INK, 6.8); y += 3.5;
        var h3 = 6 + Math.max.apply(null, stats.map(function (s) { font('HG', 'normal', 6.8); return lines(s.l, w3 - 5).length * 3; })) + 7;
        stats.forEach(function (s, i) { var x = M + i * (w3 + g3); fill(s.ethos ? TINT : SOFT); doc.rect(x, y, w3, h3, 'F'); font('HG', 'bold', 13, s.ethos ? DEEP : INK); txt(s.v, x + 2.6, y + 7.4); font('HG', 'normal', 6.8, GREY); doc.text(lines(s.l, w3 - 5), x + 2.6, y + 11.4); });
        y += h3 + 8;
      }
    }
    /* ---------- build ---------- */
    masthead(); y = 38;
    if (FLAG) { doc.addImage(FLAG, 'PNG', M, y - 9.4, 14.6, 11); rule(LINE, 0.2); doc.rect(M, y - 9.4, 14.6, 11); }
    font('HG', 'bold', BRIEF ? 32 : 26, INK); txt(d.country, M + (FLAG ? 18.5 : 0), y);
    if (!BRIEF) { var cw0 = doc.getTextWidth(san(d.country)); font('HG', 'normal', 26, MUTE); txt('/', M + (FLAG ? 18.5 : 0) + cw0 + 3, y); font('HG', 'bold', 26, DEEP); var tn = d.tabName, tf = 26; while (tf > 14 && doc.getTextWidth(san(tn)) > CW - (FLAG ? 18.5 : 0) - cw0 - 12) { tf -= 1; doc.setFontSize(tf); } txt(tn, M + (FLAG ? 18.5 : 0) + cw0 + 10, y); }
    y += 6.5;
    var kick = norm(String(d.page.kicker || '').replace(/(Updated|Checked).*$/, ''));
    if (BRIEF && kick) { font('HG', 'normal', 8.8, GREY); var KL = lines(kick, CW); doc.text(KL, M, y); y += KL.length * 4; }
    else if (!BRIEF) { font('HG', 'normal', 8.8, GREY); txt('Tab ' + d.tab + ' of the ' + d.country + ' country page', M, y); y += 4; }
    y += 5; metaRow();
    if (!BRIEF && d.page.headline && d.page.headline.length > 28 && norm(d.page.headline).toLowerCase() !== d.tabName.toLowerCase()) { font('HG', 'bold', 15, INK); var HL = lines(d.page.headline, CW); need(HL.length * 6.4 + 4); doc.text(HL, M, y + 2); y += HL.length * 6.4 + 5; }
    if (BRIEF) {
      scorePanel();
      var hd = pick(/^headline$/i) || pick(/headline|analyst view/i);
      if (hd) headline(hd);
      var cover = K.filter(function (k) { return k !== scoreK && !/footprint/i.test(k.section); });
      if (cover.length) { need(30); caps('Key figures', M, y, INK, 6.8); y += 3.5; tiles(cover.slice(0, 10), cols(Math.min(10, cover.length))); }
      summary();
    } else if (K.length) { section('Key figures', 'At a glance', K.length + ' headline figures from the live page.', 30); tiles(K, cols(K.length)); }
    /* detail */
    var CH = d.charts.slice(), reg2 = pick(/where the pipeline is/i);
    if (BRIEF && reg2 && !CH.some(function (c) { return /region/i.test(c.title); })) {
      var ri = reg2.items.map(function (it) { var p = parts(it), mw = p.filter(function (x) { return /MW$/.test(x); })[0]; return mw ? { label: p[0], value: num(mw.replace(/MW$/, '')) || 0, sub: p.filter(function (x) { return /%$/.test(x); })[0] || '' } : null; }).filter(Boolean);
      if (ri.length) CH.push({ title: 'Pipeline by region', unit: 'MW', note: 'Share of qualified MW, as shown on the live page', items: ri }); else used.splice(used.indexOf(reg2), 1);
    } else if (reg2) used.splice(used.indexOf(reg2), 1);
    var opK = K.filter(function (k) { return /^operational$/i.test(k.label); })[0];
    CH.forEach(function (c) { if (opK && /stage/i.test(c.title) && c.items.some(function (i) { return /^operational/i.test(i.label); })) c.note = (c.note ? c.note + '. ' : '') + 'Operational counts tracked projects only; the market-wide figure is ' + opK.value + '.'; });
    if (CH.length) {
      if (BRIEF) newPage();
      section(BRIEF ? 'Market detail' : 'Charts', BRIEF ? 'Where the capacity is' : 'What the register shows', 'Computed from the same register as the live page.', Math.min(110, chartH(CH[0], CH[1] ? (CW - 9) / 2 : CW)));
      charts(CH);
    }
    if (BRIEF && PILL.length) table({ name: 'How the score is built', cols: ['Pillar', 'Score', 'Basis'], rows: PILL.concat(OVER ? [OVER] : []).map(function (p) { return [p.part, p.score + ' / ' + SCALE, p.reason]; }), reg: true }, 'Priority score', { sub: 'Each part as the register scores it, with the register\'s reason' + (OVER && OVER.date ? ', as of ' + day(OVER.date) : '') + '.', widths: { 0: 26, 2: 'auto' } });
    var chg = pick(/what changed/i);
    if (chg) {
      var cr = chg.items.map(function (it) { var p = parts(it), when = p.shift() || ''; if (/^\d{1,2}:\d{2}$/.test(p[0] || '')) when += ', ' + p.shift(); var ci = -1; p.forEach(function (x, i) { if (ci < 0 && /\u2192/.test(x)) ci = i; }); if (ci < 1) return [when, '', p.join(' \u00B7 ')]; var ch = p[ci]; if (ch.length > 160) ch = ch.slice(0, 157).replace(/\s+\S*$/, '') + '\u2026'; return [when, p.slice(0, ci - 1).join(' \u00B7 ') || p[ci - 1], (ci > 1 ? p[ci - 1] + ': ' : '') + ch]; });
      table({ name: 'What changed since the last update', cols: ['When', 'Record', 'Change'], rows: cr }, 'Latest changes', { sub: 'The most recent register edits behind this page. Long entries are shortened; the full log is on the Sources tab.', widths: { 0: 24, 1: 52 } });
    }
    TX.filter(function (t) { return used.indexOf(t) < 0 && !/^tab \d+\s*·/i.test(t.title) && !/identity/i.test(t.label) && t.items.some(function (it) { return !residue(it); }); }).forEach(function (t, i) { if (!i) section('On the page', BRIEF ? 'Further detail' : 'What the page says', null, 30); bullets(t); });
    d.page.tables.forEach(function (t) { table(t, 'Table'); });
    if (!d.page.tables.length && (d.tab === 7 || d.tab === 9 || d.tab === 13 || d.tab === 15)) {
      var pk = {
        'Trends': ['Trend ID', 'Trend area', 'Title', 'What is happening', 'Direction', 'Data status'],
        'Trend evidence items': ['Item ID', 'Kind', 'Name', 'Company / operator', 'Status', 'Live from'],
        'Spain risk register': ['Risk ID', 'Category', 'Title', 'Likelihood (1-3)', 'Impact (1-3)', 'Escalate?'],
        'Open public tenders': ['Tender ID', 'Title', 'Portal', 'Value (\u20AC)', 'Closes', 'Bid / no-bid'],
        'Priority project pursuits': ['Opportunity ID', 'Project ID', 'Title on page', 'Next step', 'Data status'],
        'Country attractiveness scores': ['Date', 'Part', 'Score', 'Reason', 'Data status'],
        'Spain events, associations & trade media': ['Item ID', 'Kind', 'Name', 'City / Scope', 'Dates / Cadence'],
        'Commercial & Ethos Group plan': ['Slot', 'Text']
      };
      d.regTables.forEach(function (rt) {
        var key = Object.keys(pk).filter(function (k) { return k === rt.name || k.replace(/^Spain /, d.country + ' ') === rt.name || k.replace(/^Spain /, '') === rt.name.replace(new RegExp('^' + d.country + ' '), ''); })[0];
        var wantCols = pk[key]; if (!wantCols) return;
        var idxs = wantCols.map(function (c) { return rt.cols.indexOf(c); }).filter(function (i) { return i >= 0; });
        if (!idxs.length) return;
        table({ name: rt.name, cols: idxs.map(function (i) { return rt.cols[i]; }), rows: rt.rows.map(function (r) { return idxs.map(function (i) { return r[i]; }); }), reg: true }, 'Register');
      });
    }
    if (d.figT) {
      var fw = ['ID', 'Figure', 'Value', 'Unit', 'As of', 'Source ID', 'Certainty', 'Confidence'], fi = fw.map(function (c) { return d.figT.cols.indexOf(c); }).filter(function (i) { return i >= 0; });
      table({ name: 'Figures behind this ' + (BRIEF ? 'brief' : 'tab'), cols: fi.map(function (i) { return d.figT.cols[i]; }), rows: d.figT.rows.map(function (r) { return fi.map(function (i) { return r[i]; }); }), reg: true }, 'Evidence', { sub: d.figT.rows.length + (d.figT.rows.length === 1 ? ' figure' : ' figures') + ' from the register. Scope, source names and check dates are in the Excel export.' });
    }
    /* about */
    var about = ['Built from the Ethos market-intelligence register' + (d.past ? ' as it stood at the end of ' + day(d.asofDate) : ', as of ' + asofTxt(d)) + '. Figures are printed exactly as the register and the live page give them.',
      'Illustrative or placeholder values on the live page are left out' + (d.page.omitted ? ' (' + d.page.omitted + ' on this page)' : '') + '.',
      BRIEF && SC.length ? 'The priority score and its parts are printed as the register records them, with the register\'s reason for each.' : '',
      'Every record and field, and the full source list, are in the Excel export of this page.',
      'Live page: ' + live];
    about = about.filter(Boolean);
    var ah = 12 + about.reduce(function (s, a) { font('HG', 'normal', 7.6); return s + lines(a, CW - 10).length * 3.5 + 1.4; }, 0);
    need(ah + 4); fill(SOFT); doc.rect(M, y, CW, ah, 'F'); caps('About this ' + (BRIEF ? 'brief' : 'export'), M + 5, y + 6.5, INK, 6.6);
    var ay = y + 11.5; about.forEach(function (a, i) { font('HG', 'normal', 7.6, BODY); var L = lines(a, CW - 10); doc.text(L, M + 5, ay); if (i === about.length - 1) doc.link(M + 5, ay - 3, CW - 10, L.length * 3.5 + 1, { url: d.url }); ay += L.length * 3.5 + 1.4; });
    y += ah + 4;
    /* sources */
    if (d.sources.length) {
      var S = d.sources;
      section('Sources', 'Sources behind this ' + (BRIEF ? 'brief' : 'tab'), S.length + (S.length === 1 ? ' source' : ' sources') + '. Tier 1 official or primary \u00B7 Tier 2 industry or trade press \u00B7 Tier 3 other. Each link opens the source.', 30);
      doc.autoTable({ startY: y, head: [['ID', 'SOURCE', 'TIER', 'PUBLISHED', 'LINK']],
        body: S.map(function (s) { return [s.id, san(s.title) + (s.publisher ? '\n' + san(s.publisher) + (s.type ? ' \u00B7 ' + san(s.type) : '') : ''), s.tier.replace(/^Tier\s*/, 'T'), san(s.date), s.url ? san(s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) : '']; }),
        margin: { left: M, right: M, top: TOP, bottom: H - BOT }, theme: 'plain', rowPageBreak: 'avoid', showHead: 'everyPage',
        styles: { font: 'HG', fontSize: 6.6, cellPadding: { top: 1.15, bottom: 1.15, left: 1.8, right: 1.8 }, textColor: BODY, lineColor: LINE, lineWidth: { bottom: 0.15 }, overflow: 'linebreak', valign: 'top' },
        headStyles: { font: 'SM', fontStyle: 'bold', fontSize: 5.8, textColor: GREY, fillColor: false, lineColor: INK, lineWidth: { bottom: 0.4 } },
        alternateRowStyles: { fillColor: SOFT },
        columnStyles: { 0: { cellWidth: 12, font: 'SM', fontStyle: 'bold', textColor: INK }, 1: { cellWidth: 92 }, 2: { cellWidth: 10, font: 'SM', fontStyle: 'bold', halign: 'center' }, 3: { cellWidth: 25 }, 4: { cellWidth: 'auto', textColor: [24, 99, 220], overflow: 'ellipsize' } },
        didParseCell: function (h) { if (h.section === 'body' && h.column.index === 2) { var t = (h.cell.text || []).join(''); h.cell.styles.textColor = t === 'T1' ? INK : t === 'T2' ? DEEP : GREY; } },
        didDrawCell: function (h) { if (h.section === 'body' && h.column.index === 4) { var s = S[h.row.index]; if (s && s.url) doc.link(h.cell.x, h.cell.y, h.cell.width, h.cell.height, { url: s.url }); } }
      });
      y = doc.lastAutoTable.finalY + 9;
    }
    var N = doc.getNumberOfPages(); for (var p = 1; p <= N; p++) chrome(p, N);
    doc.setProperties({ title: 'Ethos \u00B7 ' + d.country + ' \u00B7 ' + DOCNAME, subject: 'Register as of ' + asofTxt(d), author: 'Ethos market intelligence', creator: 'ethos.davidchukwuemeka.com' });
    return save(doc.output('blob'), fname(d, 'pdf'));
  }
  window.EthosExport = { pdf: pdf, xlsx: xlsx, csv: csv, _data: data };
})();
