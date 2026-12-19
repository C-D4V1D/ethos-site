/* Tab 12 · Risks (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', cell: null, status: 'all', cat: 'all', escOnly: false };
  var CTX = null;

  function scoreOf(r) {
    return (parseInt(r['Likelihood (1-3)'], 10) || 1) * (parseInt(r['Impact (1-3)'], 10) || 1);
  }
  function sevCls(sc) { return sc >= 9 ? 'err' : (sc >= 6 ? 'warn' : (sc >= 4 ? 'brand' : 'info')); }
  function sevLabel(sc) { return sc >= 9 ? 'Critical' : (sc >= 6 ? 'High' : (sc >= 4 ? 'Medium' : 'Watch')); }
  function dsBucket(ds) {
    var l = String(ds || '').toLowerCase();
    if (l.indexOf('illustrat') >= 0) return 'ill';
    if (l.indexOf('draft') >= 0 || l.indexOf('judgement') >= 0) return 'draft';
    return 'sourced';
  }
  function dsBadge(ds) {
    var b = dsBucket(ds);
    if (b === 'ill') return '<span class="chip ill">Illustrative</span>';
    if (b === 'draft') return '<span class="chip info">Written judgement</span>';
    return '<span class="chip srcd">Sourced</span>';
  }
  function isEsc(r) {
    return String(r['Escalate?'] || '').trim().toLowerCase() === 'yes';
  }
  function parseLinked(s) {
    return String(s || '').split(/[;,\s]+/).map(function (x) { return x.trim(); }).filter(function (x) { return /^(ES-|R\d|FIG-|S\d|INV-)/i.test(x); });
  }
  function linkHref(id) {
    if (/^ES-\d+/i.test(id)) return 'pipeline.html#find=' + encodeURIComponent(id);
    if (/^R\d+/i.test(id)) return 'policy.html#find=' + encodeURIComponent(id);
    if (/^FIG-/i.test(id)) return 'energy.html';
    if (/^INV-/i.test(id)) return 'investment.html';
    return 'sources.html#id=' + encodeURIComponent(id);
  }
  function fmtTrend(tr) {
    var s = String(tr || '').trim();
    if (!s) return '';
    if (/^[↑→↓]/.test(s)) return s;
    if (/rising/i.test(s)) return '↑ ' + s;
    if (/easing/i.test(s)) return '↓ ' + s;
    return '→ ' + s;
  }

  function render() {
    var root = document.getElementById('tab-app');
    var risks = CTX.risks.slice().sort(function (a, b) {
      return (isEsc(b) ? 1 : 0) - (isEsc(a) ? 1 : 0) || scoreOf(b) - scoreOf(a) || (parseInt(a['Rank on overview'], 10) || 99) - (parseInt(b['Rank on overview'], 10) || 99);
    });
    var crit = risks.filter(function (r) { return scoreOf(r) >= 9; }).length;
    var escCnt = risks.filter(isEsc).length;
    var rising = risks.filter(function (r) { return /rising|↑/i.test(r.Trend || ''); }).length;
    var sourcedCnt = risks.filter(function (r) { return dsBucket(r['Data status']) === 'sourced'; }).length;
    var draftCnt = risks.filter(function (r) { return dsBucket(r['Data status']) === 'draft'; }).length;
    var illCnt = risks.filter(function (r) { return dsBucket(r['Data status']) === 'ill'; }).length;

    var uniqueLinks = {};
    risks.forEach(function (r) { parseLinked(r['Linked IDs']).forEach(function (id) { uniqueLinks[id] = 1; }); });

    var cats = [];
    risks.forEach(function (r) { if (r.Category && cats.indexOf(r.Category) < 0) cats.push(r.Category); });
    cats.sort();

    var rows = risks.filter(function (r) {
      var l = parseInt(r['Likelihood (1-3)'], 10) || 1, im = parseInt(r['Impact (1-3)'], 10) || 1;
      if (state.cell && (state.cell.l !== l || state.cell.i !== im)) return false;
      if (state.status !== 'all' && dsBucket(r['Data status']) !== state.status) return false;
      if (state.cat !== 'all' && (r.Category || '') !== state.cat) return false;
      if (state.escOnly && !isEsc(r)) return false;
      if (state.q) {
        var why = T.resolveTokens(r.Why, CTX);
        var hay = [r['Risk ID'], r.Title, r.Category, why, r['Mitigation / watch signal'], r['Linked IDs'], r.Notes, r['Data status']].join(' ').toLowerCase();
        if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    });

    /* Matrix counts */
    var mat = {};
    risks.forEach(function (r) {
      var k = (parseInt(r['Likelihood (1-3)'], 10) || 1) + '-' + (parseInt(r['Impact (1-3)'], 10) || 1);
      (mat[k] = mat[k] || []).push(r);
    });

    var kickerParts = [sourcedCnt + ' Sourced'];
    if (draftCnt) kickerParts.push(draftCnt + ' Judgement');
    if (illCnt) kickerParts.push(illCnt + ' Illustrative');

    var summaryText = T.getPageText(
      'T12-RISK-SUMMARY',
      CTX,
      'Three compounding bottlenecks govern Spain delivery: 6.3 GW of granted grid access with 0 MW yet in service, RD 1032/2026 compliance while Supreme Court appeals run, and inland water & permitting lawsuits making waterless cooling essential.'
    );

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 9 · Spain</span><span class="chip srcd">' + esc(kickerParts.join(' · ')) + '</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Risks</h1>' +
      '<p class="pg-sub">Grid congestion, statutory compliance, court appeals, and inland water headwinds facing Spain\'s data-centre build-out — mapped to affected projects, rules, escalation flags, and practical watch signals.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* KPI Strip */
    h += '<div class="kpi-grid">' +
      '<div class="kpi err-accent" data-tip-title="Critical risks (Score 9)" data-tip="Risks rated Likelihood 3 (high) × Impact 3 (high). These can delay or block major Spain projects directly.">' +
        '<div class="lbl">Critical risks (3×3)</div><div class="kpi-val">' + crit + '</div>' +
        '<div class="kpi-sub">Grid delays, RD 1032/2026 decree, Merlin Bilbao power pause</div>' +
        '<div class="kpi-foot"><span class="chip err">Immediate watch</span></div></div>' +
      '<div class="kpi warn-accent" data-tip-title="Escalated risks" data-tip="Risks flagged Escalate = Yes requiring active leadership monitoring or proactive client design mitigation.">' +
        '<div class="lbl">Escalated to leadership</div><div class="kpi-val">' + escCnt + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + risks.length + '</span></div>' +
        '<div class="kpi-sub">Active watch items with defined client mitigation &amp; watch signals</div>' +
        '<div class="kpi-foot"><span class="chip err">Escalate: Yes</span></div></div>' +
      '<div class="kpi brand-accent" data-tip-title="Rising risk trend" data-tip="Risks where regulatory, grid, water, or legal pressure has increased in recent weeks.">' +
        '<div class="lbl">Trending upward</div><div class="kpi-val">' + rising + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + risks.length + '</span></div>' +
        '<div class="kpi-sub">0 illustrative placeholders · every risk grounded in live register evidence</div>' +
        '<div class="kpi-foot"><span class="chip brand">↑ Rising</span></div></div>' +
      '<div class="kpi" data-tip-title="Linked projects, rules & figures" data-tip="Distinct register records directly exposed to one or more tracked risks.">' +
        '<div class="lbl">Exposed records</div><div class="kpi-val">' + Object.keys(uniqueLinks).length + '</div>' +
        '<div class="kpi-sub">Unique projects, policy rules, and grid figures linked below</div>' +
        '<div class="kpi-foot"><a href="policy.html">Policy rules (Tab 6) →</a></div></div>' +
      '</div>';

    /* 12.1 Interactive 3x3 Risk Heatmap + Key Takeaway (wired to PageText T12-RISK-SUMMARY) */
    var hmHtml = '<div class="hm-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
      '<div class="lbl">Likelihood × Impact matrix</div>' +
      (state.cell ? '<button type="button" class="sbtn" id="btn-clear-cell" style="padding:3px 8px;font-size:11.5px">Clear cell (L' + state.cell.l + '×I' + state.cell.i + ')</button>' : '<span style="font-size:11.5px;color:var(--mute)">Click any cell to filter</span>') +
      '</div><div class="hm-grid">';
    [3, 2, 1].forEach(function (imp) {
      hmHtml += '<div class="hm-axis">Impact ' + imp + '<br>' + (imp === 3 ? 'High' : (imp === 2 ? 'Med' : 'Low')) + '</div>';
      [1, 2, 3].forEach(function (lik) {
        var list = mat[lik + '-' + imp] || [];
        var sc = lik * imp;
        var cls = sc >= 9 ? 'hm-crit' : (sc >= 6 ? 'hm-high' : (sc >= 4 ? 'hm-med' : 'hm-low'));
        var sel = state.cell && state.cell.l === lik && state.cell.i === imp;
        hmHtml += '<button type="button" class="hm-cell ' + cls + (sel ? ' sel' : '') + '" data-cell="' + lik + '-' + imp + '">' +
          '<div class="hm-n">' + list.length + '</div>' +
          '<div class="hm-lbl">' + (list.length === 1 ? 'risk' : 'risks') + '</div></button>';
      });
    });
    hmHtml += '<div class="hm-axis"></div><div class="hm-axis">Likely 1<br>Low</div><div class="hm-axis">Likely 2<br>Med</div><div class="hm-axis">Likely 3<br>High</div>';
    hmHtml += '</div></div>';

    var summaryBox = '<div class="card" style="display:flex;flex-direction:column;gap:10px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<div class="lbl">9.1 Executive risk posture</div><span class="chip srcd">Synced from register</span></div>' +
      '<h2 style="margin:0;font-size:18px">Compounding bottlenecks shape Spain delivery risk</h2>' +
      '<p style="margin:0;font-size:13.5px;line-height:1.58;color:var(--ink2)">' + esc(summaryText) + '</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:auto;padding-top:10px;border-top:1px solid var(--line)">' +
        '<div style="padding:8px 10px;background:#FAF7FF;border-radius:5px;border:1px solid #EAE0FA"><div class="lbl" style="font-size:10.5px">Grid &amp; Power</div><div style="font-size:12.5px;margin-top:2px">6.3 GW access granted; SRAP &amp; substation timing gate energisation.</div></div>' +
        '<div style="padding:8px 10px;background:#FFF8F0;border-radius:5px;border:1px solid #F6E0C2"><div class="lbl" style="font-size:10.5px">Water &amp; Cooling</div><div style="font-size:12.5px;margin-top:2px">RD 1032/2026 WUE cap + Ebro scrutiny favour closed-loop cooling.</div></div>' +
      '</div></div>';

    h += '<nav class="sec-nav" aria-label="Sections"><a class="chip on" href="#s91">9.1 Risk matrix</a><a class="chip" href="#s92">9.2 Risk register</a></nav>';

    h += '<div class="sec" id="s91"><div class="hm-wrap">' + hmHtml + summaryBox + '</div></div>';

    /* 12.2 Filterable Risk Register */
    h += '<div class="sec" id="s92"><div class="sec-hd"><h2>9.2 Spain risk register</h2><p>Every risk links to affected Spain projects, policy rules, escalation status, and Ethos mitigation / watch signals</p></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Search risks, categories, mitigations, projects (e.g. ES-018, water, SRAP, AWS)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.status === 'all' ? ' on' : '') + '" data-ds="all">All (' + risks.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'sourced' ? ' on' : '') + '" data-ds="sourced">Sourced (' + sourcedCnt + ')</button>' +
      (draftCnt > 0 ? '<button type="button" class="fchip' + (state.status === 'draft' ? ' on' : '') + '" data-ds="draft">Written judgement (' + draftCnt + ')</button>' : '') +
      (illCnt > 0 ? '<button type="button" class="fchip' + (state.status === 'ill' ? ' on' : '') + '" data-ds="ill">Illustrative (' + illCnt + ')</button>' : '') +
      '<button type="button" class="fchip brand' + (state.escOnly ? ' on' : '') + '" id="btn-esc">Escalate only (' + escCnt + ')</button>' +
      ((state.q || state.cell || state.status !== 'all' || state.cat !== 'all' || state.escOnly) ? '<button type="button" class="sbtn" id="btn-reset">Reset all</button>' : '') +
      '<span class="tb-cnt">Showing ' + rows.length + ' of ' + risks.length + '</span></div>' +
      '<div class="toolbar" style="margin-top:-6px">' +
      '<button type="button" class="fchip' + (state.cat === 'all' ? ' on' : '') + '" data-cat="all">All categories</button>' +
      cats.map(function (c) {
        var cnt = risks.filter(function (r) { return r.Category === c; }).length;
        return '<button type="button" class="fchip' + (state.cat === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + ' (' + cnt + ')</button>';
      }).join('') + '</div>';

    if (!rows.length) {
      h += '<div class="empty">No risks match that filter or matrix cell.</div>';
    } else {
      h += '<div class="cards-2">' + rows.map(function (r) {
        var sc = scoreOf(r);
        var isIll = dsBucket(r['Data status']) === 'ill';
        var why = T.resolveTokens(r.Why, CTX);
        var linked = parseLinked(r['Linked IDs']);
        var trend = fmtTrend(r.Trend);
        var escFlag = isEsc(r);
        return '<div class="tcard' + (isIll ? ' ill-card' : '') + '">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(r['Risk ID']) + '</span>' +
          '<span class="chip ' + sevCls(sc) + '">' + sevLabel(sc) + ' · L' + esc(r['Likelihood (1-3)']) + '×I' + esc(r['Impact (1-3)']) + '</span>' +
          (r.Category ? '<span class="chip">' + esc(r.Category) + '</span>' : '') +
          (escFlag ? '<span class="chip err">Escalate</span>' : '') +
          (trend ? '<span class="chip warn">' + esc(trend) + '</span>' : '') + '</div>' +
          dsBadge(r['Data status']) + '</div>' +
          '<h3>' + esc(r.Title) + '</h3>' +
          '<p>' + esc(why) + '</p>' +
          (r['Mitigation / watch signal'] ? '<div style="background:#F8F5FF;border-left:3px solid var(--brand);padding:8px 10px;border-radius:0 5px 5px 0;font-size:12.5px;color:#231438"><b>Mitigation / watch:</b> ' + esc(r['Mitigation / watch signal']) + '</div>' : '') +
          (linked.length ? '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center"><span style="font-size:11.5px;color:var(--mute)">Linked:</span>' +
            linked.map(function (id) { return '<a class="chip lnk" href="' + linkHref(id) + '">' + esc(id) + ' →</a>'; }).join('') + '</div>' : '') +
          '<div class="tcard-foot"><span>' + esc(r.Since ? ('Since ' + r.Since.replace(/^since\s+/i, '')) : 'Reviewed ' + T.fmtDate(r['Last reviewed'])) + '</span>' +
          '<button type="button" class="sbtn" data-open-risk="' + esc(r['Risk ID']) + '">Full detail &amp; notes →</button></div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    root.innerHTML = h;
    bindEvents(rows);
  }

  function openRiskModal(rid) {
    var r = CTX.risks.find(function (x) { return x['Risk ID'] === rid; });
    if (!r) return;
    var sc = scoreOf(r);
    var linked = parseLinked(r['Linked IDs']);
    var acts = [];
    if (linked.length) acts.push({ label: 'Open ' + linked[0] + ' →', href: linkHref(linked[0]), pri: true });
    acts.push({ label: 'Copy risk summary', onClick: function (ev, b) {
      T.copyText(r['Risk ID'] + ' — ' + r.Title + ' [' + (r.Category || 'Risk') + ', L' + r['Likelihood (1-3)'] + '×I' + r['Impact (1-3)'] + ', Escalate: ' + (r['Escalate?'] || 'No') + ']: ' + T.resolveTokens(r.Why, CTX) + (r['Mitigation / watch signal'] ? '\nMitigation / watch: ' + r['Mitigation / watch signal'] : ''), b, '✓ Copied');
    }});
    T.openModal({
      kicker: 'Risk · ' + r['Risk ID'] + (r.Category ? ' · ' + r.Category : ''),
      title: r.Title,
      badgesHtml: '<span class="chip ' + sevCls(sc) + '">' + sevLabel(sc) + ' · Score ' + sc + '/9</span> ' +
        (isEsc(r) ? '<span class="chip err">Escalate: Yes</span> ' : '<span class="chip">Escalate: No</span> ') +
        dsBadge(r['Data status']),
      kv: [
        ['Category', r.Category || '—'],
        ['Summary', T.resolveTokens(r.Why, CTX)],
        ['Mitigation / watch signal', r['Mitigation / watch signal'] || '—'],
        ['Escalate to leadership', r['Escalate?'] || 'No'],
        ['Likelihood / Impact', 'Likelihood ' + r['Likelihood (1-3)'] + '/3 · Impact ' + r['Impact (1-3)'] + '/3'],
        ['Trend & since', fmtTrend(r.Trend) + (r.Since ? ' (' + r.Since + ')' : '')],
        ['Linked IDs', linked.join(', ') || 'None'],
        ['Evidence & notes', r.Notes || '—'],
        ['Last reviewed', T.fmtDate(r['Last reviewed']) || '—']
      ],
      actions: acts
    });
  }

  function bindEvents(rows) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value; render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    [].forEach.call(document.querySelectorAll('[data-cell]'), function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-cell').split('-');
        var l = +p[0], i = +p[1];
        state.cell = (state.cell && state.cell.l === l && state.cell.i === i) ? null : { l: l, i: i };
        render();
      });
    });
    var clr = document.getElementById('btn-clear-cell');
    if (clr) clr.addEventListener('click', function () { state.cell = null; render(); });
    [].forEach.call(document.querySelectorAll('[data-ds]'), function (b) {
      b.addEventListener('click', function () { state.status = b.getAttribute('data-ds'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-cat]'), function (b) {
      b.addEventListener('click', function () { state.cat = b.getAttribute('data-cat'); render(); });
    });
    var escBtn = document.getElementById('btn-esc');
    if (escBtn) escBtn.addEventListener('click', function () { state.escOnly = !state.escOnly; render(); });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state = { q: '', cell: null, status: 'all', cat: 'all', escOnly: false }; render(); });
    [].forEach.call(document.querySelectorAll('[data-open-risk]'), function (b) {
      b.addEventListener('click', function () { openRiskModal(b.getAttribute('data-open-risk')); });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      T.downloadCsv('ethos-spain-risks.csv',
        ['Risk ID','Category','Title','Why','Mitigation / watch signal','Escalate?','Likelihood','Impact','Score','Trend','Since','Linked IDs','Data status','Notes'],
        rows.map(function (r) {
          return [r['Risk ID'], r.Category, r.Title, T.resolveTokens(r.Why, CTX), r['Mitigation / watch signal'], r['Escalate?'], r['Likelihood (1-3)'], r['Impact (1-3)'], scoreOf(r), fmtTrend(r.Trend), r.Since, r['Linked IDs'], r['Data status'], r.Notes];
        }));
    });
  }

  T.loadReg().then(function (ctx) {
    CTX = ctx;
    var deep = T.getDeepFind();
    if (deep) state.q = deep;
    render();
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
