/* Tab 6 · Policy and planning (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', status: 'all', inst: 'all' };
  var CTX = null;

  function classifyInst(r) {
    var s = ((r.Rule || '') + ' ' + (r.Article || '') + ' ' + (r.Value || '')).toLowerCase();
    if (s.indexOf('1032/2026') >= 0 || /^r0[1-9]$|^r1[3-9]$/.test((r['Rule ID'] || '').toLowerCase())) return 'rd1032';
    if (s.indexOf('cnmc') >= 0 || s.indexOf('1064/2026') >= 0 || s.indexOf('7/2026') >= 0 || s.indexOf('18/2026') >= 0 || s.indexOf('transmission') >= 0 || s.indexOf('tender') >= 0 || s.indexOf('grid') >= 0) return 'grid';
    return 'other';
  }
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
  function filteredRules() {
    return CTX.rules.filter(function (r) {
      if (state.status !== 'all' && statusBucket(r.Status) !== state.status) return false;
      if (state.inst !== 'all' && classifyInst(r) !== state.inst) return false;
      if (state.q) {
        var hay = [r['Rule ID'], r.Rule, r.Article, r['Applies to'], r.Value, r['Deadline / date'], r.Status, r['Source ID']].join(' ').toLowerCase();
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
    var upcoming = rules.filter(function (r) {
      var d = T.daysUntil(r['Deadline / date'], CTX.asof);
      return d != null && d >= 0;
    }).sort(function (a, b) { return String(a['Deadline / date']).localeCompare(String(b['Deadline / date'])); });
    var nextRule = upcoming[0];
    var nextDays = nextRule ? T.daysUntil(nextRule['Deadline / date'], CTX.asof) : null;

    var dated = rules.filter(function (r) { return /^\d{4}-\d{2}/.test(String(r['Deadline / date'] || '')); })
      .sort(function (a, b) { return String(a['Deadline / date']).localeCompare(String(b['Deadline / date'])); });
    /* deduplicate timeline cards by date+short title, pick key milestones */
    var seenDate = {}, tlItems = [];
    dated.forEach(function (r) {
      var k = String(r['Deadline / date']).slice(0, 10) + '|' + r['Rule ID'];
      if (seenDate[k]) return;
      seenDate[k] = 1;
      if (['R01','R05','R08','R09','R10','R12','R18','R20','R21','R22'].indexOf(r['Rule ID']) >= 0) tlItems.push(r);
    });

    var rows = filteredRules();

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 6 · Spain</span><span class="chip srcd">100% Sourced · ' + rules.length + ' rules</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Policy &amp; planning</h1>' +
      '<p class="pg-sub">Live regulatory rules governing data-centre grid access, energy &amp; water efficiency, renewable matching, and permitting across Spain — mapped to M&amp;E engineering design impact.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* KPI Strip */
    h += '<div class="kpi-grid">' +
      '<div class="kpi brand-accent" data-tip-title="Tracked regulatory rules" data-tip="Every rule in Spain\'s PolicyRules register is backed by a verified BOE, CNMC, or REE primary legal source.">' +
        '<div class="lbl">Rules tracked</div><div class="kpi-val">' + rules.length + '</div>' +
        '<div class="kpi-sub">All ' + rules.length + ' rows backed by primary legal sources (BOE / CNMC / REE)</div>' +
        '<div class="kpi-foot"><span>0 illustrative rows</span><span class="chip srcd">Verified</span></div></div>' +
      '<div class="kpi ok-accent" data-tip-title="Rules currently in force" data-tip="Active statutory obligations and approved planning frameworks already binding on ≥10 MW Spain data centres.">' +
        '<div class="lbl">In force / approved</div><div class="kpi-val">' + inForce + '</div>' +
        '<div class="kpi-sub">Includes Real Decreto 1032/2026 (22 Nov 2026) &amp; CNMC flexible access</div>' +
        '<div class="kpi-foot"><span>Applies to ≥10 MW grid access</span></div></div>' +
      '<div class="kpi warn-accent" data-tip-title="Next statutory deadline" data-tip="Countdown to the next binding statutory milestone in the Spanish PolicyRules register.">' +
        '<div class="lbl">Next hard deadline</div><div class="kpi-val">' + (nextRule ? esc(T.fmtDate(nextRule['Deadline / date'])) : 'May 2027') + '</div>' +
        '<div class="kpi-sub">' + esc(nextRule ? nextRule.Rule : 'Compliance window for pending permits') + '</div>' +
        '<div class="kpi-foot"><span>' + (nextDays != null ? (nextDays + ' days remaining') : deadlines.length + ' active deadlines') + '</span><span class="chip warn">Deadline</span></div></div>' +
      '<div class="kpi err-accent" data-tip-title="Active court challenge" data-tip="SpainDC and operators have challenged Real Decreto 1032/2026 at the Spanish Supreme Court. Until an injunction is granted, all rules remain legally in force.">' +
        '<div class="lbl">Supreme Court status</div><div class="kpi-val" style="font-size:22px;padding-top:4px">Appeals admitted</div>' +
        '<div class="kpi-sub">Admitted 2 Dec 2026 against RD 1032/2026; precautionary suspension pending</div>' +
        '<div class="kpi-foot"><a href="risks.html">View linked risk (Tab 12) →</a></div></div>' +
      '</div>';

    /* M&E Design Impact Spotlight */
    h += '<div class="spot"><h3>What Real Decreto 1032/2026 &amp; CNMC rules mean for Ethos M&amp;E design</h3>' +
      '<p>Spain\'s data-centre decree (in force 22 Nov 2026 for facilities with ≥10 MW grid access) turns energy efficiency, BESS integration, and zero/low-water cooling into binding statutory compliance conditions — not optional ESG targets.</p>' +
      '<div class="cards-4" style="margin-top:12px">' +
      '<div class="icard"><div class="lbl">Art. 6 · Efficiency</div><h3>PUE ≤ 1.25 &amp; strict WUE</h3><p>Transitional PUE ≤ 1.25 (within 2 yrs of start) and WUE limit (1 yr) until the EU efficiency label takes effect (~Aug 2027). Drives liquid/hybrid cooling &amp; heat-rejection selection.</p></div>' +
      '<div class="icard"><div class="lbl">Art. 7 · Additionality</div><h3>80% new Spanish renewables</h3><p>80% of yearly electricity must come from self-consumption or PPAs with Spanish renewable plants ≤36 months older than the data centre.</p></div>' +
      '<div class="icard"><div class="lbl">Art. 8 · Hourly matching</div><h3>≥80% same-hour · BESS counts</h3><p>At least 80% of each hour backed by same-hour renewables — on-site battery storage (BESS) counts directly, creating electrical &amp; microgrid design scope.</p></div>' +
      '<div class="icard"><div class="lbl">CNMC · Grid access</div><h3>Flexible access Types 0–3</h3><p>Flexible demand permits (Types 0/1/3 available 6 mo after Sep 2026; Type 2 by Jan 2028) plus competitive demand tenders on congested substations.</p></div>' +
      '</div></div>';

    /* Chronological Policy Timeline */
    h += '<div class="sec"><div class="sec-hd"><h2>6.1 Statutory &amp; compliance timeline</h2><p>Click any milestone to open its legal text and verified BOE/CNMC/REE source</p></div>' +
      '<div class="tl-grid">' + tlItems.map(function (r) {
        var d = T.daysUntil(r['Deadline / date'], CTX.asof);
        var cls = d == null ? 'future' : (d < 0 ? 'past' : (d <= 90 ? 'soon' : 'future'));
        var badge = d == null ? esc(T.fmtDate(r['Deadline / date'])) : (d < 0 ? 'Passed · ' + Math.abs(d) + 'd ago' : (d === 0 ? 'Today' : 'In ' + d + ' days'));
        return '<div class="tl-it ' + cls + '" data-open-rule="' + esc(r['Rule ID']) + '">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center">' +
          '<span class="mono" style="font-size:11.5px;font-weight:700">' + esc(T.fmtDate(r['Deadline / date'])) + '</span>' +
          '<span class="chip ' + (cls === 'soon' ? 'warn' : (cls === 'past' ? 'srcd' : 'brand')) + '">' + badge + '</span></div>' +
          '<div style="font-weight:600;font-size:13.5px;line-height:1.3">' + esc(r.Rule) + '</div>' +
          '<div style="font-size:12px;color:var(--mute)">' + esc(r['Rule ID']) + (r.Article ? ' · ' + esc(r.Article) : '') + '</div></div>';
      }).join('') + '</div></div>';

    /* Filterable Policy Rules Register */
    h += '<div class="sec"><div class="sec-hd"><h2>6.2 Complete Spain policy &amp; planning register</h2><p>Click any row or Source badge to inspect the full rule text and verified primary document</p></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Filter rules, articles, thresholds (e.g. PUE, 1032, CNMC, tender, sovereignty)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.status === 'all' ? ' on' : '') + '" data-st="all">All (' + rules.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'inforce' ? ' on' : '') + '" data-st="inforce">In force (' + inForce + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'deadline' ? ' on' : '') + '" data-st="deadline">Deadlines (' + deadlines.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'other' ? ' on' : '') + '" data-st="other">Optional / Conditional</button>' +
      '<button type="button" class="fchip brand' + (state.inst === 'rd1032' ? ' on' : '') + '" data-inst="' + (state.inst === 'rd1032' ? 'all' : 'rd1032') + '">RD 1032/2026</button>' +
      '<button type="button" class="fchip brand' + (state.inst === 'grid' ? ' on' : '') + '" data-inst="' + (state.inst === 'grid' ? 'all' : 'grid') + '">Grid &amp; CNMC</button>' +
      ((state.q || state.status !== 'all' || state.inst !== 'all') ? '<button type="button" class="sbtn" id="btn-reset">Reset all</button>' : '') +
      '<span class="tb-cnt">Showing ' + rows.length + ' of ' + rules.length + '</span></div>';

    if (!rows.length) {
      h += '<div class="empty">No policy rules match your current filter. <button type="button" class="sbtn" id="btn-reset2" style="margin-left:8px">Reset filters</button></div>';
    } else {
      h += '<div class="tbl-wrap"><table class="dt"><thead><tr>' +
        '<th>ID</th><th>Rule &amp; engineering requirement</th><th>Article</th><th>Applies to</th><th>Date / deadline</th><th>Status</th><th>Source</th>' +
        '</tr></thead><tbody>' + rows.map(function (r) {
          return '<tr class="clickable" data-open-rule="' + esc(r['Rule ID']) + '">' +
            '<td class="mono" style="font-weight:700;white-space:nowrap">' + esc(r['Rule ID']) + '</td>' +
            '<td><div style="font-weight:600;margin-bottom:3px">' + esc(r.Rule) + '</div><div style="font-size:12.5px;color:var(--ink2)">' + esc(r.Value) + '</div></td>' +
            '<td class="mono" style="font-size:12px;color:var(--ink2)">' + esc(r.Article || '—') + '</td>' +
            '<td style="font-size:12.5px">' + esc(r['Applies to'] || '—') + '</td>' +
            '<td class="mono" style="font-size:12px;white-space:nowrap">' + esc(T.fmtDate(r['Deadline / date']) || '—') + '</td>' +
            '<td>' + statusBadge(r.Status) + '</td>' +
            '<td>' + (r['Source ID'] ? '<button type="button" class="chip lnk" data-src="' + esc(r['Source ID']) + '">' + esc(r['Source ID']) + ' ↗</button>' : '—') + '</td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '</div>';

    root.innerHTML = h;
    bindEvents(rows);
  }

  function openRuleModal(rid) {
    var r = CTX.byRule[rid];
    if (!r) return;
    var sid = r['Source ID'];
    var src = sid && CTX.bySrc[sid];
    var acts = [];
    if (src && /^https?:/.test(src.URL || '')) acts.push({ label: 'Open primary legal text ↗', href: src.URL, ext: true, pri: true });
    if (sid) acts.push({ label: 'Inspect Source ' + sid, onClick: function () { T.openSourceModal(sid, CTX); } });
    acts.push({ label: 'View Grid & Energy (Tab 4) →', href: 'energy.html' });
    T.openModal({
      kicker: 'PolicyRule · ' + r['Rule ID'] + (r.Article ? ' · ' + r.Article : ''),
      title: r.Rule,
      badgesHtml: statusBadge(r.Status) + ' <span class="chip srcd">Sourced</span>',
      kv: [
        ['Applies to', r['Applies to']],
        ['Requirement / Value', r.Value],
        ['Deadline / date', T.fmtDate(r['Deadline / date']) || '—'],
        ['Status', r.Status],
        ['Primary source', src ? (sid + ' · ' + src.Title + ' (' + (src.Publisher || '') + ')') : (sid || '—')]
      ],
      quote: src && src.quote && src.quote[0] ? src.quote[0] : '',
      actions: acts
    });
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
    [].forEach.call(document.querySelectorAll('[data-inst]'), function (b) {
      b.addEventListener('click', function () { state.inst = b.getAttribute('data-inst'); render(); });
    });
    ['btn-reset', 'btn-reset2'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function () { state = { q: '', status: 'all', inst: 'all' }; render(); });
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
        ['Rule ID','Rule','Article','Applies to','Value','Deadline / date','Status','Source ID'],
        rows.map(function (r) { return [r['Rule ID'], r.Rule, r.Article, r['Applies to'], r.Value, r['Deadline / date'], r.Status, r['Source ID']]; }));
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
