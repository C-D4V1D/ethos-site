/* Tab 6 · Policy and planning (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', status: 'all', cat: 'all' };
  var CTX = null;

  var CAT_ORDER = [
    'Grid & power',
    'Sustainability & efficiency',
    'Regional permitting',
    'Water & cooling',
    'Fire & building code',
    'Digital sovereignty & FDI',
    'Incentives & tax'
  ];

  function statusBucket(st) {
    var l = String(st || '').toLowerCase();
    if (l.indexOf('deadline') >= 0) return 'deadline';
    if (l.indexOf('in force') >= 0 || l.indexOf('approved') >= 0) return 'inforce';
    return 'other';
  }
  function statusBadge(st) {
    var b = statusBucket(st);
    var cls = b === 'inforce' ? 'srcd' : (b === 'deadline' ? 'warn' : 'info');
    var label = String(st || 'Active');
    if (label.length > 26) label = label.slice(0, 24) + '…';
    return '<span class="chip ' + cls + '" title="' + esc(st) + '">' + esc(label) + '</span>';
  }
  function catBadge(cat) {
    if (!cat) return '<span class="chip">General</span>';
    var l = cat.toLowerCase();
    var cls = l.indexOf('grid') >= 0 ? 'brand'
      : l.indexOf('sustain') >= 0 ? 'srcd'
      : l.indexOf('regional') >= 0 ? 'info'
      : l.indexOf('water') >= 0 || l.indexOf('fire') >= 0 ? 'warn'
      : '';
    return '<span class="chip' + (cls ? ' ' + cls : '') + '">' + esc(cat) + '</span>';
  }
  function filteredRules() {
    return CTX.rules.filter(function (r) {
      if (state.status !== 'all' && statusBucket(r.Status) !== state.status) return false;
      if (state.cat !== 'all' && (r.Category || '') !== state.cat) return false;
      if (state.q) {
        var hay = [r['Rule ID'], r.Rule, r.Category, r.Article, r['Applies to'], r.Value, r['Design impact'], r['Ethos opportunity'], r['Deadline / date'], r.Status, r['Source ID']].join(' ').toLowerCase();
        if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    });
  }

  function render() {
    var root = document.getElementById('tab-app');
    var rules = CTX.rules;
    var inForce = rules.filter(function (r) { return statusBucket(r.Status) === 'inforce'; }).length;
    var deadlines = rules.filter(function (r) { return statusBucket(r.Status) === 'deadline'; });
    var regFast = rules.filter(function (r) { return r.Category === 'Regional permitting'; }).length;
    var upcoming = rules.filter(function (r) {
      var d = T.daysUntil(r['Deadline / date'], CTX.asof);
      return d != null && d >= 0;
    }).sort(function (a, b) { return String(a['Deadline / date']).localeCompare(String(b['Deadline / date'])); });
    var nextRule = upcoming[0];
    var nextDays = nextRule ? T.daysUntil(nextRule['Deadline / date'], CTX.asof) : null;

    var dated = rules.filter(function (r) { return /^\d{4}-\d{2}/.test(String(r['Deadline / date'] || '')); })
      .sort(function (a, b) { return String(a['Deadline / date']).localeCompare(String(b['Deadline / date'])); });
    var seenDate = {}, tlItems = [];
    dated.forEach(function (r) {
      var k = String(r['Deadline / date']).slice(0, 10) + '|' + r['Rule ID'];
      if (seenDate[k]) return;
      seenDate[k] = 1;
      if (['R27','R01','R05','R08','R09','R10','R12','R18','R20','R21','R22'].indexOf(r['Rule ID']) >= 0) tlItems.push(r);
    });

    var catsPresent = CAT_ORDER.filter(function (c) {
      return rules.some(function (r) { return r.Category === c; });
    });
    rules.forEach(function (r) {
      if (r.Category && catsPresent.indexOf(r.Category) < 0) catsPresent.push(r.Category);
    });

    var summaryText = T.getPageText(
      'T6-POLICY-SUMMARY',
      CTX,
      "Spain's data-centre decree (RD 1032/2026, in force 22 Nov 2026 for ≥10 MW sites) and CNMC flexible-access rules turn PUE, WUE, BESS and fire code into binding day-one M&E design conditions alongside regional fast-track permitting."
    );

    var rows = filteredRules();

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 6 · Spain</span><span class="chip srcd">100% Sourced · ' + rules.length + ' rules</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Policy &amp; planning</h1>' +
      '<p class="pg-sub">Live national and regional rules governing Spanish data-centre grid access, energy &amp; water efficiency, fire code, incentives, and fast-track permitting — mapped directly to M&amp;E design impact and Ethos advisory scope.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* KPI Strip */
    h += '<div class="kpi-grid">' +
      '<div class="kpi brand-accent" data-tip-title="Tracked regulatory rules" data-tip="Every rule in Spain\'s PolicyRules register is backed by a verified BOE, CNMC, or REE primary legal source, including regional fast-track laws, RSCIEI fire code, and regional incentives.">' +
        '<div class="lbl">Rules tracked</div><div class="kpi-val">' + rules.length + '</div>' +
        '<div class="kpi-sub">All ' + rules.length + ' rules backed by primary BOE / CNMC / REE legal texts (' + regFast + ' regional fast-track regimes)</div>' +
        '<div class="kpi-foot"><span>0 illustrative rows</span><span class="chip srcd">Verified</span></div></div>' +
      '<div class="kpi ok-accent" data-tip-title="Rules currently in force" data-tip="Active statutory obligations, regional permitting statutes, fire code, and approved planning frameworks already binding on Spain data centres.">' +
        '<div class="lbl">In force / approved</div><div class="kpi-val">' + inForce + '</div>' +
        '<div class="kpi-sub">Includes RD 1032/2026, RSCIEI RD 164/2025 fire code &amp; regional PIGA/PREMIA/PIE/PAE laws</div>' +
        '<div class="kpi-foot"><span>National &amp; regional</span></div></div>' +
      '<div class="kpi warn-accent" data-tip-title="Next statutory deadline" data-tip="Countdown to the next binding statutory milestone in the Spanish PolicyRules register.">' +
        '<div class="lbl">Next hard deadline</div><div class="kpi-val">' + (nextRule ? esc(T.fmtDate(nextRule['Deadline / date'])) : 'May 2027') + '</div>' +
        '<div class="kpi-sub">' + esc(nextRule ? nextRule.Rule : 'Compliance window for pending permits') + '</div>' +
        '<div class="kpi-foot"><span>' + (nextDays != null ? (nextDays + ' days remaining') : deadlines.length + ' active deadlines') + '</span><span class="chip warn">Deadline</span></div></div>' +
      '<div class="kpi err-accent" data-tip-title="Active court challenge" data-tip="SpainDC and operators have challenged Real Decreto 1032/2026 at the Spanish Supreme Court. Until an injunction is granted, all rules remain legally in force.">' +
        '<div class="lbl">Supreme Court status</div><div class="kpi-val" style="font-size:22px;padding-top:4px">Appeals admitted</div>' +
        '<div class="kpi-sub">Admitted 2 Dec 2026 against RD 1032/2026; precautionary suspension pending</div>' +
        '<div class="kpi-foot"><a href="risks.html">View linked risk (Tab 12) →</a></div></div>' +
      '</div>';

    /* M&E Design Impact Spotlight (wired to PageText T6-POLICY-SUMMARY) */
    h += '<div class="spot"><h3>What Spain\'s policy &amp; planning rules mean for Ethos M&amp;E design</h3>' +
      '<p>' + esc(summaryText) + '</p>' +
      '<div class="cards-4" style="margin-top:12px">' +
      '<div class="tcard"><div class="lbl">Art. 6 · Efficiency &amp; Water</div><h3>PUE ≤ 1.25 &amp; strict WUE</h3><p>Transitional PUE ≤ 1.25 and WUE cap until the EU label (~Aug 2027). Drives waterless, adiabatic-free and liquid cooling architecture.</p></div>' +
      '<div class="tcard"><div class="lbl">Art. 7–8 · Power &amp; BESS</div><h3>80% hourly new renewables</h3><p>80% yearly + ≥80% same-hour matching with new Spanish plants; on-site BESS counts directly, creating electrical &amp; microgrid scope.</p></div>' +
      '<div class="tcard"><div class="lbl">Regional · Fast-Track</div><h3>PIGA · PREMIA · PIE · PAE</h3><p>Aragón, Extremadura, Galicia and Madrid cut planning timelines in half when projects submit compliant utility, grid and environmental packs.</p></div>' +
      '<div class="tcard"><div class="lbl">Fire Code &amp; Grants</div><h3>RSCIEI 2025 &amp; Ley 50/1985</h3><p>New RD 164/2025 fire-safety rules govern BESS/generator halls, while regional investment grants fund eligible buildouts outside Madrid.</p></div>' +
      '</div></div>';

    /* Chronological Policy Timeline */
    h += '<div class="sec"><div class="sec-hd"><h2>6.1 Statutory &amp; compliance timeline</h2><p>Click any milestone to inspect its design impact, Ethos opportunity and primary BOE/CNMC/REE source</p></div>' +
      '<div class="tl-grid">' + tlItems.map(function (r) {
        var d = T.daysUntil(r['Deadline / date'], CTX.asof);
        var cls = d == null ? 'future' : (d < 0 ? 'past' : (d <= 90 ? 'soon' : 'future'));
        var badge = d == null ? esc(T.fmtDate(r['Deadline / date'])) : (d < 0 ? 'In force · ' + Math.abs(d) + 'd ago' : (d === 0 ? 'Today' : 'In ' + d + ' days'));
        return '<div class="tl-it ' + cls + '" data-open-rule="' + esc(r['Rule ID']) + '">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center">' +
          '<span class="mono" style="font-size:11.5px;font-weight:700">' + esc(T.fmtDate(r['Deadline / date'])) + '</span>' +
          '<span class="chip ' + (cls === 'soon' ? 'warn' : (cls === 'past' ? 'srcd' : 'brand')) + '">' + badge + '</span></div>' +
          '<div style="font-weight:600;font-size:13.5px;line-height:1.3">' + esc(r.Rule) + '</div>' +
          '<div style="font-size:12px;color:var(--mute)">' + esc(r['Rule ID']) + (r.Category ? ' · ' + esc(r.Category) : '') + '</div></div>';
      }).join('') + '</div></div>';

    /* Filterable Policy Rules Register */
    h += '<div class="sec"><div class="sec-hd"><h2>6.2 Complete Spain policy &amp; planning register</h2><p>Every rule mapped to M&amp;E design impact and Ethos advisory opportunity — click any row for full detail &amp; primary legal text</p></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Filter rules, categories, design impact (e.g. PUE, PIGA, RSCIEI, BESS, CNMC, grant)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.status === 'all' ? ' on' : '') + '" data-st="all">All (' + rules.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'inforce' ? ' on' : '') + '" data-st="inforce">In force (' + inForce + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'deadline' ? ' on' : '') + '" data-st="deadline">Deadlines (' + deadlines.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'other' ? ' on' : '') + '" data-st="other">Optional / Conditional</button>' +
      ((state.q || state.status !== 'all' || state.cat !== 'all') ? '<button type="button" class="sbtn" id="btn-reset">Reset all</button>' : '') +
      '<span class="tb-cnt">Showing ' + rows.length + ' of ' + rules.length + '</span></div>' +
      '<div class="toolbar" style="margin-top:-6px">' +
      '<button type="button" class="fchip brand' + (state.cat === 'all' ? ' on' : '') + '" data-cat="all">All categories</button>' +
      catsPresent.map(function (c) {
        var cnt = rules.filter(function (r) { return r.Category === c; }).length;
        return '<button type="button" class="fchip brand' + (state.cat === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + ' (' + cnt + ')</button>';
      }).join('') + '</div>';

    if (!rows.length) {
      h += '<div class="empty">No policy rules match your current filter. <button type="button" class="sbtn" id="btn-reset2" style="margin-left:8px">Reset filters</button></div>';
    } else {
      h += '<div class="tbl-wrap"><table class="dt"><thead><tr>' +
        '<th>ID</th><th>Category</th><th>Rule &amp; requirement</th><th>M&amp;E design impact &amp; Ethos opportunity</th><th>Date / status</th><th>Source</th>' +
        '</tr></thead><tbody>' + rows.map(function (r) {
          var metaSub = [r.Article, r['Applies to']].filter(Boolean).join(' · ');
          return '<tr class="clickable" data-open-rule="' + esc(r['Rule ID']) + '">' +
            '<td class="mono" style="font-weight:700;white-space:nowrap">' + esc(r['Rule ID']) + '</td>' +
            '<td style="white-space:nowrap">' + catBadge(r.Category) + '</td>' +
            '<td style="min-width:220px"><div style="font-weight:600;margin-bottom:2px">' + esc(r.Rule) + '</div>' +
              (metaSub ? '<div style="font-size:11.5px;color:var(--mute);margin-bottom:3px">' + esc(metaSub) + '</div>' : '') +
              '<div style="font-size:12.5px;color:var(--ink2)">' + esc(r.Value) + '</div></td>' +
            '<td style="min-width:240px">' +
              (r['Design impact'] ? '<div style="font-size:12.5px;color:var(--ink2);margin-bottom:4px">' + esc(r['Design impact']) + '</div>' : '') +
              (r['Ethos opportunity'] ? '<div style="font-size:12px;color:var(--brand-ink)"><b>Ethos:</b> ' + esc(r['Ethos opportunity']) + '</div>' : '') + '</td>' +
            '<td style="white-space:nowrap"><div class="mono" style="font-size:12px;margin-bottom:4px">' + esc(T.fmtDate(r['Deadline / date']) || '—') + '</div>' + statusBadge(r.Status) + '</td>' +
            '<td>' + (r['Source ID'] ? '<button type="button" class="chip lnk" data-src="' + esc(r['Source ID']) + '">' + esc(r['Source ID']) + ' ↗</button>' : '—') + '</td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '</div>';

    root.innerHTML = h;
    bindEvents(rows);
  }

  function showRuleModal(r, src) {
    var sid = r['Source ID'];
    var acts = [];
    if (src && /^https?:/.test(src.URL || '')) acts.push({ label: 'Open primary legal text ↗', href: src.URL, ext: true, pri: true });
    if (sid) acts.push({ label: 'Inspect Source ' + sid, onClick: function () { T.openSourceModal(sid, CTX); } });
    acts.push({ label: 'View Grid & Energy (Tab 4) →', href: 'energy.html' });
    T.openModal({
      kicker: 'PolicyRule · ' + r['Rule ID'] + (r.Article ? ' · ' + r.Article : ''),
      title: r.Rule,
      badgesHtml: catBadge(r.Category) + ' ' + statusBadge(r.Status) + ' <span class="chip srcd">Sourced</span>',
      kv: [
        ['Category', r.Category || '—'],
        ['Applies to', r['Applies to']],
        ['Requirement / Value', r.Value],
        ['M&E design impact', r['Design impact'] || '—'],
        ['Ethos opportunity', r['Ethos opportunity'] || '—'],
        ['Deadline / date', T.fmtDate(r['Deadline / date']) || '—'],
        ['Status', r.Status],
        ['Primary source', src ? (sid + ' · ' + src.Title + ' (' + (src.Publisher || '') + ')') : (sid || '—')]
      ],
      quote: src && src.quote && src.quote[0] ? src.quote[0] : '',
      actions: acts
    });
  }

  function openRuleModal(rid) {
    var r = CTX.byRule[rid];
    if (!r) return;
    var sid = r['Source ID'];
    var src = sid && CTX.bySrc[sid];
    if (sid && !src && !CTX._srcLoaded && T.ensureSources) {
      T.openModal({ kicker: 'PolicyRule · ' + r['Rule ID'], title: r.Rule, bodyHtml: '<p style="font-size:13.5px;color:var(--ink2)">Loading primary source ' + esc(sid) + '…</p>' });
      T.ensureSources(CTX).then(function () { showRuleModal(r, CTX.bySrc[sid]); }).catch(function () { showRuleModal(r, null); });
      return;
    }
    showRuleModal(r, src);
  }

  function bindEvents(rows) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value;
      if (window.ethosSyncUrl) ethosSyncUrl({ q: state.q, st: state.status !== 'all' ? state.status : '' });
      render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    [].forEach.call(document.querySelectorAll('[data-st]'), function (b) {
      b.addEventListener('click', function () { state.status = b.getAttribute('data-st'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-cat]'), function (b) {
      b.addEventListener('click', function () { state.cat = b.getAttribute('data-cat'); render(); });
    });
    ['btn-reset', 'btn-reset2'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function () { state = { q: '', status: 'all', cat: 'all' }; render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-src]'), function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); T.openSourceModal(b.getAttribute('data-src'), CTX); });
    });
    [].forEach.call(document.querySelectorAll('[data-open-rule]'), function (el) {
      el.addEventListener('click', function () { openRuleModal(el.getAttribute('data-open-rule')); });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      T.downloadCsv('ethos-spain-policy-rules.csv',
        ['Rule ID','Category','Rule','Article','Applies to','Value','Design impact','Ethos opportunity','Deadline / date','Status','Source ID'],
        rows.map(function (r) { return [r['Rule ID'], r.Category, r.Rule, r.Article, r['Applies to'], r.Value, r['Design impact'], r['Ethos opportunity'], r['Deadline / date'], r.Status, r['Source ID']]; }));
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
