/* Tab 12 · Risks (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', cell: null, status: 'all' };
  var CTX = null;

  function scoreOf(r) { return (parseInt(r['Likelihood (1-3)'], 10) || 1) * (parseInt(r['Impact (1-3)'], 10) || 1); }
  function sevLabel(sc) { return sc >= 9 ? 'Critical' : (sc >= 6 ? 'High' : (sc >= 4 ? 'Moderate' : 'Low')); }
  function sevCls(sc) { return sc >= 9 ? 'err' : (sc >= 6 ? 'warn' : (sc >= 4 ? 'brand' : 'srcd')); }
  function dsBucket(ds) {
    var l = String(ds || '').toLowerCase();
    if (l.indexOf('illustrative') >= 0) return 'ill';
    if (l.indexOf('draft') >= 0 || l.indexOf('judgement') >= 0) return 'draft';
    return 'sourced';
  }
  function dsBadge(ds) {
    var b = dsBucket(ds);
    if (b === 'ill') return '<span class="chip ill">Illustrative</span>';
    if (b === 'draft') return '<span class="chip draft">Written judgement</span>';
    return '<span class="chip srcd">Sourced</span>';
  }
  function parseLinked(s) {
    return String(s || '').split(/[,;\s]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x && x.toLowerCase() !== 'none'; });
  }
  function linkHref(id) {
    if (/^ES-\d+/i.test(id)) return 'pipeline.html#find=' + encodeURIComponent(id);
    if (/^R\d+/i.test(id)) return 'policy.html#find=' + encodeURIComponent(id);
    if (/^FIG-/i.test(id)) return 'energy.html';
    return 'sources.html';
  }

  function render() {
    var root = document.getElementById('tab-app');
    var risks = CTX.risks.slice().sort(function (a, b) { return scoreOf(b) - scoreOf(a); });
    var crit = risks.filter(function (r) { return scoreOf(r) >= 9; }).length;
    var high = risks.filter(function (r) { return scoreOf(r) === 6; }).length;
    var rising = risks.filter(function (r) { return String(r.Trend || '').toLowerCase().indexOf('rising') >= 0; }).length;
    var uniqueLinks = {};
    risks.forEach(function (r) { parseLinked(r['Linked IDs']).forEach(function (id) { uniqueLinks[id] = 1; }); });

    var rows = risks.filter(function (r) {
      var l = parseInt(r['Likelihood (1-3)'], 10) || 1, im = parseInt(r['Impact (1-3)'], 10) || 1;
      if (state.cell && (state.cell.l !== l || state.cell.i !== im)) return false;
      if (state.status !== 'all' && dsBucket(r['Data status']) !== state.status) return false;
      if (state.q) {
        var why = T.resolveTokens(r.Why, CTX);
        var hay = [r['Risk ID'], r.Title, why, r['Linked IDs'], r.Notes, r['Data status']].join(' ').toLowerCase();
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

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 12 · Spain</span><span class="chip srcd">7 Sourced · 2 Judgement · 1 Illustrative</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Risks</h1>' +
      '<p class="pg-sub">Grid congestion, statutory compliance, court appeals, and environmental headwinds facing Spain\'s data-centre build-out — mapped to affected projects and rules.</p>' +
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
      '<div class="kpi warn-accent" data-tip-title="High risks (Score 6)" data-tip="Risks rated Likelihood 2 × Impact 3 — active court challenges and curtailment exposure affecting large campuses.">' +
        '<div class="lbl">High risks (2×3)</div><div class="kpi-val">' + high + '</div>' +
        '<div class="kpi-sub">QTS Calatorao &amp; AWS Aragón lawsuits, SRAP curtailment ramp</div>' +
        '<div class="kpi-foot"><span class="chip warn">High exposure</span></div></div>' +
      '<div class="kpi brand-accent" data-tip-title="Rising risk trend" data-tip="Risks where regulatory, grid, or legal pressure has increased in recent weeks.">' +
        '<div class="lbl">Trending upward</div><div class="kpi-val">' + rising + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + risks.length + '</span></div>' +
        '<div class="kpi-sub">All tracked Spain risks are currently rising</div>' +
        '<div class="kpi-foot"><span class="chip brand">↑ Rising</span></div></div>' +
      '<div class="kpi" data-tip-title="Linked projects, rules & figures" data-tip="Distinct register records directly exposed to one or more tracked risks.">' +
        '<div class="lbl">Exposed records</div><div class="kpi-val">' + Object.keys(uniqueLinks).length + '</div>' +
        '<div class="kpi-sub">Unique projects, policy rules, and grid figures linked below</div>' +
        '<div class="kpi-foot"><a href="policy.html">Policy rules (Tab 6) →</a></div></div>' +
      '</div>';

    /* 12.1 Interactive 3x3 Risk Heatmap + Key Takeaway */
    var hmHtml = '<div class="hm-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
      '<div class="lbl">Likelihood × Impact matrix</div>' +
      (state.cell ? '<button type="button" class="sbtn" id="btn-clear-cell" style="padding:3px 8px;font-size:11.5px">Clear cell (L' + state.cell.l + '×I' + state.cell.i + ')</button>' : '<span style="font-size:11.5px;color:var(--mute)">Click any cell to filter</span>') +
      '</div><div class="hm-grid">';
    [3, 2, 1].forEach(function (imp) {
      hmHtml += '<div class="hm-axis">Impact<br><b>' + imp + '</b></div>';
      [1, 2, 3].forEach(function (lik) {
        var list = mat[lik + '-' + imp] || [];
        var sc = lik * imp;
        var cls = sc >= 9 ? 'hm-l4' : (sc >= 6 ? 'hm-l3' : (sc >= 3 ? 'hm-l2' : 'hm-l1'));
        var sel = state.cell && state.cell.l === lik && state.cell.i === imp;
        hmHtml += '<button type="button" class="hm-cell ' + cls + (sel ? ' sel' : '') + '" data-cell="' + lik + '-' + imp + '" data-tip-title="Likelihood ' + lik + ' × Impact ' + imp + ' (Score ' + sc + ')" data-tip="' + list.length + ' risk(s) in this cell. Click to filter the risk register below.">' +
          '<b>' + list.length + '</b><small>L' + lik + '×I' + imp + '</small></button>';
      });
    });
    hmHtml += '<div class="hm-axis"></div><div class="hm-axis">Likely 1<br>Low</div><div class="hm-axis">Likely 2<br>Med</div><div class="hm-axis">Likely 3<br>High</div>';
    hmHtml += '</div></div>';

    var summaryBox = '<div class="card"><div class="lbl" style="margin-bottom:6px">12.1 Executive risk posture</div>' +
      '<h2 style="margin:0 0 8px;font-size:18px">Three compounding bottlenecks shape Spain delivery risk</h2>' +
      '<p style="margin:0 0 10px;font-size:13.5px;line-height:1.55;color:var(--ink2)"><b>1. Power connection gap:</b> 6.3 GW of transmission access is granted to data centres with 0 MW yet in service, already causing Merlin Properties to pause Bilbao-Arasur expansion and exposing new projects to SRAP curtailment.</p>' +
      '<p style="margin:0 0 10px;font-size:13.5px;line-height:1.55;color:var(--ink2)"><b>2. Statutory &amp; legal flux:</b> Real Decreto 1032/2026 imposes binding PUE ≤ 1.25 and 80% hourly renewable rules while Supreme Court appeals play out.</p>' +
      '<p style="margin:0;font-size:13.5px;line-height:1.55;color:var(--ink2)"><b>3. Local permitting &amp; water scrutiny:</b> Environmental lawsuits target QTS Calatorao, AWS Aragón, and Merlin Navalmoral, making waterless/closed-loop cooling design a key risk mitigant for Ethos clients.</p></div>';

    h += '<div class="sec"><div class="hm-wrap">' + hmHtml + summaryBox + '</div></div>';

    /* 12.2 Filterable Risk Register */
    h += '<div class="sec"><div class="sec-hd"><h2>12.2 Spain risk register</h2><p>Every risk links directly to affected Spain projects and policy rules</p></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Search risks, projects (e.g. ES-018, AWS, Merlin, water, SRAP)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.status === 'all' ? ' on' : '') + '" data-ds="all">All (' + risks.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'sourced' ? ' on' : '') + '" data-ds="sourced">Sourced (7)</button>' +
      '<button type="button" class="fchip' + (state.status === 'draft' ? ' on' : '') + '" data-ds="draft">Written judgement (2)</button>' +
      '<button type="button" class="fchip' + (state.status === 'ill' ? ' on' : '') + '" data-ds="ill">Illustrative (1)</button>' +
      ((state.q || state.cell || state.status !== 'all') ? '<button type="button" class="sbtn" id="btn-reset">Reset all</button>' : '') +
      '<span class="tb-cnt">Showing ' + rows.length + ' of ' + risks.length + '</span></div>';

    if (!rows.length) {
      h += '<div class="empty">No risks match that filter or matrix cell.</div>';
    } else {
      h += '<div class="cards-2">' + rows.map(function (r) {
        var sc = scoreOf(r);
        var isIll = dsBucket(r['Data status']) === 'ill';
        var why = T.resolveTokens(r.Why, CTX);
        var linked = parseLinked(r['Linked IDs']);
        var trend = String(r.Trend || '').replace(/^↑\s*/, '');
        return '<div class="tcard' + (isIll ? ' ill-card' : '') + '">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(r['Risk ID']) + '</span>' +
          '<span class="chip ' + sevCls(sc) + '">' + sevLabel(sc) + ' · L' + esc(r['Likelihood (1-3)']) + '×I' + esc(r['Impact (1-3)']) + '</span>' +
          (trend ? '<span class="chip warn">↑ ' + esc(trend) + '</span>' : '') + '</div>' +
          dsBadge(r['Data status']) + '</div>' +
          '<h3>' + esc(r.Title) + '</h3>' +
          '<p>' + esc(why) + '</p>' +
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
      T.copyText(r['Risk ID'] + ' — ' + r.Title + ' (L' + r['Likelihood (1-3)'] + '×I' + r['Impact (1-3)'] + ', ' + r.Trend + '): ' + T.resolveTokens(r.Why, CTX), b, '✓ Copied');
    }});
    T.openModal({
      kicker: 'Risk · ' + r['Risk ID'],
      title: r.Title,
      badgesHtml: '<span class="chip ' + sevCls(sc) + '">' + sevLabel(sc) + ' · Score ' + sc + '/9</span> ' + dsBadge(r['Data status']),
      kv: [
        ['Summary', T.resolveTokens(r.Why, CTX)],
        ['Likelihood / Impact', 'Likelihood ' + r['Likelihood (1-3)'] + '/3 · Impact ' + r['Impact (1-3)'] + '/3'],
        ['Trend & since', (r.Trend || '—') + (r.Since ? ' (' + r.Since + ')' : '')],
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
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state = { q: '', cell: null, status: 'all' }; render(); });
    [].forEach.call(document.querySelectorAll('[data-open-risk]'), function (b) {
      b.addEventListener('click', function () { openRiskModal(b.getAttribute('data-open-risk')); });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      T.downloadCsv('ethos-spain-risks.csv',
        ['Risk ID','Title','Why','Likelihood','Impact','Score','Trend','Since','Linked IDs','Data status','Notes'],
        rows.map(function (r) {
          return [r['Risk ID'], r.Title, T.resolveTokens(r.Why, CTX), r['Likelihood (1-3)'], r['Impact (1-3)'], scoreOf(r), r.Trend, r.Since, r['Linked IDs'], r['Data status'], r.Notes];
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
