/* Tab 6 · Policy and planning */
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

  function countryName() {
    var c0 = CTX && CTX.countries && CTX.countries[0];
    if (c0 && c0.Country) return c0.Country;
    var r0 = CTX && CTX.rules && CTX.rules[0];
    return (r0 && r0.Country) || 'Spain';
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

  function parseDateKey(raw) {
    var s = String(raw || '').trim();
    var m1 = /^(\d{4}-\d{2}-\d{2})/.exec(s);
    if (m1) return m1[1];
    var m2 = /^(\d{4}-\d{2})$/.exec(s);
    if (m2) return m2[1] + '-15';
    return '';
  }

  function syncUrl() {
    if (window.ethosSyncUrl) {
      ethosSyncUrl({
        q: state.q || '',
        st: state.status !== 'all' ? state.status : '',
        cat: state.cat !== 'all' ? state.cat : ''
      });
    }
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

  function findLegalChallenge(rules, risks) {
    var hitRule = rules.find(function (r) {
      return /supreme court|court|appeal|challenge|injunction|moratorium/i.test((r.Value || '') + ' ' + (r.Status || ''));
    });
    var hitRisk = (risks || []).find(function (rk) {
      return /decree|supreme court|appeal|policy|moratorium/i.test((rk.Title || '') + ' ' + (rk.Why || ''));
    });
    return { rule: hitRule || null, risk: hitRisk || null };
  }

  function buildSpotlightCards(rules) {
    var byCat = function (kw) {
      return rules.filter(function (r) { return (r.Category || '').toLowerCase().indexOf(kw) >= 0; });
    };
    var rEff = rules.find(function (r) { return /pue/i.test(r.Value || ''); }) || byCat('sustain')[0];
    var rWat = byCat('water')[0];
    var rRen = rules.find(function (r) { return /hourly/i.test(r.Rule || ''); }) || byCat('grid')[0];
    var regList = byCat('regional');
    var fireList = byCat('fire').concat(byCat('incentive'));

    var cards = [];
    if (rEff || rWat) {
      var nEff = byCat('sustain').length + byCat('water').length;
      cards.push({
        cat: rEff ? rEff.Category : 'Water & cooling',
        kicker: (rEff && rEff.Article ? rEff.Article + ' · ' : '') + 'Efficiency & Water',
        title: 'Strict PUE & WUE limits',
        body: [rEff && rEff['Design impact'], rWat && rWat['Design impact']].filter(Boolean)[0] ||
          'Binding efficiency and water-use limits drive dry, closed-loop and liquid-cooling architecture from concept design.',
        meta: nEff + ' tracked rules'
      });
    }
    if (rRen) {
      var nGrid = byCat('grid').length;
      cards.push({
        cat: 'Grid & power',
        kicker: (rRen.Article ? rRen.Article + ' · ' : '') + 'Grid, Power & BESS',
        title: rRen.Rule && rRen.Rule.length <= 36 ? rRen.Rule : 'Grid access & hourly renewables',
        body: rRen['Design impact'] || 'Grid-connection and hourly renewable matching rules make on-site BESS, microgrids and flexible load controls core MEP scope.',
        meta: nGrid + ' tracked rules'
      });
    }
    if (regList.length) {
      cards.push({
        cat: 'Regional permitting',
        kicker: 'Regional · Fast-Track',
        title: regList.length + ' regional fast-track regimes',
        body: 'Accelerated regional permitting regimes compress approval timelines when early utility, grid, cooling and environmental dossiers are complete.',
        meta: 'Filter ' + regList.length + ' permitting rules'
      });
    }
    if (fireList.length) {
      cards.push({
        cat: fireList[0].Category || 'Fire & building code',
        kicker: 'Fire Code & Incentives',
        title: 'Fire safety & capital grants',
        body: (fireList[0]['Design impact'] || 'Industrial fire-safety rules govern BESS and generator halls alongside regional capital-grant eligibility.'),
        meta: fireList.length + ' tracked rules'
      });
    }
    return cards;
  }

  function buildTimeline(rules, asof) {
    // Dynamic selection: include ALL Deadline rules + all dated statutory milestones >= 2025-01-01 or in the future,
    // deduplicating same-date / same-statute boilerplate where >1 rule shares the exact entry date (keeping the anchor rule + all deadlines).
    var dated = rules.filter(function (r) { return !!parseDateKey(r['Deadline / date']); });
    var anchorByDate = {};
    var selected = [];
    var seen = {};
    // Priority 1: every upcoming or Deadline rule (never drop a hard deadline like R07!)
    dated.forEach(function (r) {
      var dk = parseDateKey(r['Deadline / date']);
      var d = T.daysUntil(dk, asof);
      var isDead = statusBucket(r.Status) === 'deadline' || (d != null && d >= 0);
      if (isDead && !seen[r['Rule ID']]) {
        seen[r['Rule ID']] = 1;
        selected.push(r);
      }
    });
    // Priority 2: distinct recent past statutory enactments (>= 2025-01-01), one anchor rule per date
    dated.filter(function (r) {
      var dk = parseDateKey(r['Deadline / date']);
      return dk >= '2025-01-01' && !seen[r['Rule ID']];
    }).sort(function (a, b) {
      return String(a['Rule ID']).localeCompare(String(b['Rule ID']));
    }).forEach(function (r) {
      var dk = parseDateKey(r['Deadline / date']);
      if (anchorByDate[dk]) return;
      anchorByDate[dk] = 1;
      seen[r['Rule ID']] = 1;
      selected.push(r);
    });
    selected.sort(function (a, b) {
      var ka = parseDateKey(a['Deadline / date']), kb = parseDateKey(b['Deadline / date']);
      return ka < kb ? -1 : ka > kb ? 1 : String(a['Rule ID']).localeCompare(String(b['Rule ID']));
    });
    return selected;
  }

  function render() {
    var root = document.getElementById('tab-app');
    var rules = CTX.rules;
    var ctry = countryName();
    var inForce = rules.filter(function (r) { return statusBucket(r.Status) === 'inforce'; }).length;
    var deadlines = rules.filter(function (r) { return statusBucket(r.Status) === 'deadline'; });
    var otherCnt = rules.filter(function (r) { return statusBucket(r.Status) === 'other'; }).length;
    var regFast = rules.filter(function (r) { return r.Category === 'Regional permitting'; }).length;
    var upcoming = rules.filter(function (r) {
      var dk = parseDateKey(r['Deadline / date']);
      var d = dk ? T.daysUntil(dk, CTX.asof) : null;
      return d != null && d >= 0;
    }).sort(function (a, b) { return parseDateKey(a['Deadline / date']).localeCompare(parseDateKey(b['Deadline / date'])); });
    var nextRule = upcoming[0];
    var nextDays = nextRule ? T.daysUntil(parseDateKey(nextRule['Deadline / date']), CTX.asof) : null;

    var tlItems = buildTimeline(rules, CTX.asof);
    var legal = findLegalChallenge(rules, CTX.risks);
    var spotCards = buildSpotlightCards(rules);

    var catsPresent = CAT_ORDER.filter(function (c) {
      return rules.some(function (r) { return r.Category === c; });
    });
    rules.forEach(function (r) {
      if (r.Category && catsPresent.indexOf(r.Category) < 0) catsPresent.push(r.Category);
    });

    var summaryText = T.getPageText(
      'T6-POLICY-SUMMARY',
      CTX,
      'Binding energy, water, grid-access, fire-safety and regional permitting rules turn MEP efficiency, on-site storage and early permitting packs into day-one engineering requirements.'
    );

    var rows = filteredRules();

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 6 · ' + esc(ctry) + '</span><span class="chip srcd">100% Sourced · ' + rules.length + ' rules</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Policy &amp; planning</h1>' +
      '<p class="pg-sub">Live national and regional rules governing data-centre grid access, energy &amp; water efficiency, fire code, incentives, and fast-track permitting — mapped directly to M&amp;E design impact and Ethos advisory scope.</p>' +
      '</div><div class="pg-acts-col"><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn" id="btn-csv">Download CSV</button>' +
      '<button type="button" class="sbtn pri" id="btn-suggest">+ Suggest rule update</button>' +
      '</div><button type="button" class="pg-help" id="btn-help">How to read this page</button></div></div>';

    /* KPI Strip (evergreen country-agnostic tooltips, zero 'illustrative', interactive clicks) */
    var legalVal = legal.rule ? 'Challenge active' : 'No active challenges';
    var legalSub = legal.rule
      ? (legal.risk ? T.resolveTokens(legal.risk.Why || '', CTX) : legal.rule.Value)
      : 'No court appeals or moratorium challenges recorded against tracked rules.';
    if (legalSub.length > 115) legalSub = legalSub.slice(0, 112).replace(/\s+\S*$/, '') + '…';
    var legalHref = legal.risk && legal.risk['Risk ID']
      ? ('risks.html?find=' + encodeURIComponent(legal.risk['Risk ID']))
      : 'risks.html';

    h += '<div class="kpi-grid">' +
      '<div class="kpi brand-accent" style="cursor:pointer" id="kpi-all" data-tip-title="Tracked regulatory rules" data-tip="Total national and regional statutes, grid regulations, fire codes and incentive schemes tracked for this market, each linked to its primary legal text.">' +
        '<div class="lbl">Rules tracked</div><div class="kpi-val">' + rules.length + '</div>' +
        '<div class="kpi-sub">All ' + rules.length + ' rules backed by primary legal texts (' + regFast + ' regional fast-track regimes)</div>' +
        '<div class="kpi-foot"><span>Primary legal sources</span><span class="chip srcd">Verified</span></div></div>' +
      '<div class="kpi ok-accent" style="cursor:pointer" id="kpi-inforce" data-tip-title="Rules currently in force" data-tip="Active statutory obligations, regional permitting statutes, fire codes and approved planning frameworks already binding on data centres. Click to filter.">' +
        '<div class="lbl">In force / approved</div><div class="kpi-val">' + inForce + '</div>' +
        '<div class="kpi-sub">Active national decrees, grid codes, fire safety rules and regional fast-track laws</div>' +
        '<div class="kpi-foot"><span>Click to filter table</span><span class="chip srcd">Active</span></div></div>' +
      '<div class="kpi warn-accent" style="cursor:pointer" id="kpi-next" data-tip-title="Next statutory deadline" data-tip="Countdown to the next upcoming binding statutory milestone or compliance cut-off. Click to inspect the rule.">' +
        '<div class="lbl">Next hard deadline</div><div class="kpi-val">' + (nextRule ? esc(T.fmtDate(nextRule['Deadline / date'])) : 'None scheduled') + '</div>' +
        '<div class="kpi-sub">' + esc(nextRule ? nextRule.Rule : 'No upcoming statutory deadlines recorded') + '</div>' +
        '<div class="kpi-foot"><span>' + (nextDays != null ? (nextDays + ' days remaining') : deadlines.length + ' tracked deadlines') + '</span><span class="chip warn">Deadline</span></div></div>' +
      '<div class="kpi ' + (legal.rule ? 'err-accent' : 'ok-accent') + '" data-tip-title="Legal &amp; court status" data-tip="Tracks active court appeals, injunctions, or repeal risks affecting key data-centre legislation. Rules remain binding unless formally suspended.">' +
        '<div class="lbl">Legal &amp; court status</div><div class="kpi-val" style="font-size:22px;padding-top:4px">' + esc(legalVal) + '</div>' +
        '<div class="kpi-sub">' + esc(legalSub) + '</div>' +
        '<div class="kpi-foot"><a href="' + esc(legalHref) + '">View linked risk (Tab 9) →</a></div></div>' +
      '</div>';

    /* Sticky sub-section bar */
    h += '<nav class="sec-nav" aria-label="Sections"><a class="chip on" href="#s60">M&amp;E impact</a><a class="chip" href="#s61">6.1 Compliance timeline</a><a class="chip" href="#s62">6.2 Policy register</a></nav>';

    /* M&E Design Impact Spotlight */
    h += '<div class="spot" id="s60"><h3>What ' + esc(ctry) + '\'s policy &amp; planning rules mean for Ethos M&amp;E design</h3>' +
      '<p>' + esc(summaryText) + '</p>' +
      '<div class="cards-4" style="margin-top:12px">' +
      spotCards.map(function (sc) {
        return '<div class="tcard" style="cursor:pointer" data-cat-jump="' + esc(sc.cat) + '">' +
          '<div class="lbl">' + esc(sc.kicker) + '</div>' +
          '<h3>' + esc(sc.title) + '</h3>' +
          '<p>' + esc(sc.body) + '</p>' +
          '<div style="margin-top:8px;font-size:11.5px;color:var(--blue);font-weight:600">' + esc(sc.meta) + ' →</div></div>';
      }).join('') +
      '</div></div>';

    /* 6.1 Chronological Policy Timeline (dynamic: includes ALL deadlines incl. R07!) */
    h += '<div class="sec" id="s61"><div class="sec-hd"><h2>6.1 Statutory &amp; compliance timeline' +
      T.infoTip('Chronological view of recent statutory enactments and every upcoming compliance deadline. Click any milestone card to inspect its engineering impact, verified quote and primary legal text.') +
      '</h2><p>Click any milestone to inspect its design impact, Ethos opportunity and primary legal text</p></div>' +
      '<div class="tl-grid">' + tlItems.map(function (r) {
        var dk = parseDateKey(r['Deadline / date']);
        var d = dk ? T.daysUntil(dk, CTX.asof) : null;
        var cls = d == null ? 'future' : (d < 0 ? 'past' : (d <= 90 ? 'soon' : 'future'));
        var badge = d == null ? esc(T.fmtDate(r['Deadline / date'])) : (d < 0 ? 'In force · ' + Math.abs(d) + 'd ago' : (d === 0 ? 'Today' : 'In ' + d + ' days'));
        return '<div class="tl-it ' + cls + '" data-open-rule="' + esc(r['Rule ID']) + '">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center">' +
          '<span class="mono" style="font-size:11.5px;font-weight:700">' + esc(T.fmtDate(r['Deadline / date'])) + '</span>' +
          '<span class="chip ' + (cls === 'soon' ? 'warn' : (cls === 'past' ? 'srcd' : 'brand')) + '">' + badge + '</span></div>' +
          '<div style="font-weight:600;font-size:13.5px;line-height:1.3">' + esc(r.Rule) + '</div>' +
          '<div style="font-size:12px;color:var(--mute)">' + esc(r['Rule ID']) + (r.Category ? ' · ' + esc(r.Category) : '') + '</div></div>';
      }).join('') + '</div></div>';

    /* 6.2 Filterable Policy Rules Register */
    h += '<div class="sec" id="s62"><div class="sec-hd"><h2>6.2 Complete ' + esc(ctry) + ' policy &amp; planning register' +
      T.infoTip('Complete statutory register mapped to M&E design implications and advisory scope. Click any row to inspect the verified quote and primary legal source, or click a source badge directly.') +
      '</h2><p>Every rule mapped to M&amp;E design impact and Ethos advisory opportunity — click any row for full detail &amp; primary legal text</p></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Filter rules, categories, design impact (e.g. PUE, BESS, fire, grant, permitting)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.status === 'all' ? ' on' : '') + '" data-st="all">All (' + rules.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'inforce' ? ' on' : '') + '" data-st="inforce">In force (' + inForce + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'deadline' ? ' on' : '') + '" data-st="deadline">Deadlines (' + deadlines.length + ')</button>' +
      '<button type="button" class="fchip' + (state.status === 'other' ? ' on' : '') + '" data-st="other">Optional / Conditional (' + otherCnt + ')</button>' +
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
    bindEvents(rows, nextRule);
  }

  function contextualCrossLink(r) {
    var cat = String(r.Category || '').toLowerCase();
    var blob = ((r.Rule || '') + ' ' + (r['Applies to'] || '')).toLowerCase();
    if (cat.indexOf('regional') >= 0) {
      var regs = ['Aragón', 'Extremadura', 'Galicia', 'Madrid', 'Cataluña', 'Andalucía', 'Castilla-La Mancha', 'País Vasco'];
      for (var i = 0; i < regs.length; i++) {
        if (blob.indexOf(regs[i].toLowerCase()) >= 0) {
          return { label: 'View ' + regs[i] + ' projects (Tab 3) →', href: 'pipeline.html?region=' + encodeURIComponent(regs[i]) };
        }
      }
      return { label: 'View Project Pipeline (Tab 3) →', href: 'pipeline.html' };
    }
    if (cat.indexOf('incentive') >= 0 || /foreign buyer|fdi|571\/2023/i.test(blob)) {
      return { label: 'View Investment Climate (Tab 5) →', href: 'investment.html' };
    }
    if (cat.indexOf('fire') >= 0) {
      return { label: 'View open design projects (Tab 3) →', href: 'pipeline.html?view=open' };
    }
    return { label: 'View Grid & Energy (Tab 4) →', href: 'energy.html' };
  }

  function showRuleModal(r, src) {
    var sid = r['Source ID'];
    var acts = [];
    if (src && /^https?:/.test(src.URL || '')) acts.push({ label: 'Open primary legal text ↗', href: src.URL, ext: true, pri: true });
    if (sid) acts.push({ label: 'Inspect Source ' + sid, onClick: function () { T.openSourceModal(sid, CTX); } });
    acts.push(contextualCrossLink(r));
    var evQuote = T.getEvidenceQuote ? T.getEvidenceQuote(CTX, 'PolicyRules', r['Rule ID'], ['Value', 'Deadline / date', 'Status', 'Rule']) : '';
    var finalQuote = evQuote || (src && src.quote && src.quote[0] ? src.quote[0] : '');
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
      quote: finalQuote,
      actions: acts
    });
  }

  function openRuleModal(rid) {
    var r = CTX.byRule[rid];
    if (!r) return;
    var sid = r['Source ID'];
    var needSrc = !!(sid && !CTX.bySrc[sid] && !CTX._srcLoaded && T.ensureSources);
    var needEv = !!(!CTX._evLoaded && T.ensureEvidence);
    if (needSrc || needEv) {
      T.openModal({ kicker: 'PolicyRule · ' + r['Rule ID'], title: r.Rule, bodyHtml: '<p style="font-size:13.5px;color:var(--ink2)">Loading verified legal source &amp; quote…</p>' });
      Promise.all([
        needSrc ? T.ensureSources(CTX).catch(function () {}) : Promise.resolve(),
        needEv ? T.ensureEvidence(CTX).catch(function () {}) : Promise.resolve()
      ]).then(function () { showRuleModal(r, sid ? CTX.bySrc[sid] : null); });
      return;
    }
    showRuleModal(r, sid ? CTX.bySrc[sid] : null);
  }

  function bindEvents(rows, nextRule) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value;
      syncUrl();
      render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    [].forEach.call(document.querySelectorAll('[data-st]'), function (b) {
      b.addEventListener('click', function () { state.status = b.getAttribute('data-st'); syncUrl(); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-cat]'), function (b) {
      b.addEventListener('click', function () { state.cat = b.getAttribute('data-cat'); syncUrl(); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-cat-jump]'), function (el) {
      el.addEventListener('click', function () {
        state.cat = el.getAttribute('data-cat-jump');
        state.status = 'all';
        syncUrl();
        render();
        var s62 = document.getElementById('s62');
        if (s62 && s62.scrollIntoView) s62.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    var kAll = document.getElementById('kpi-all');
    if (kAll) kAll.addEventListener('click', function () { state = { q: '', status: 'all', cat: 'all' }; syncUrl(); render(); });
    var kInf = document.getElementById('kpi-inforce');
    if (kInf) kInf.addEventListener('click', function () { state.status = 'inforce'; state.cat = 'all'; syncUrl(); render(); });
    var kNext = document.getElementById('kpi-next');
    if (kNext && nextRule) kNext.addEventListener('click', function () { openRuleModal(nextRule['Rule ID']); });

    ['btn-reset', 'btn-reset2'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function () { state = { q: '', status: 'all', cat: 'all' }; syncUrl(); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-src]'), function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); T.openSourceModal(b.getAttribute('data-src'), CTX); });
    });
    [].forEach.call(document.querySelectorAll('[data-open-rule]'), function (el) {
      el.addEventListener('click', function () { openRuleModal(el.getAttribute('data-open-rule')); });
    });
    var helpBtn = document.getElementById('btn-help');
    if (helpBtn && T.openHelpDrawer) helpBtn.addEventListener('click', function () {
      T.openHelpDrawer({
        label: 'Help',
        title: 'How to read this page',
        sub: '60-second guide · Tab 6 Policy and planning',
        items: [
          {
            head: 'Status badges & statutory deadlines',
            accent: '#1863DC',
            badges: [
              { t: 'In force', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' },
              { t: 'Deadline', bg: '#FFFAEB', fg: '#B54708', bd: '#FEDF89', bs: 'solid' },
              { t: 'Optional', bg: '#EFF8FF', fg: '#175CD3', bd: '#B2DDFF', bs: 'solid' }
            ],
            body: 'Track binding decrees, regional fast-track laws, and upcoming compliance cut-offs in 6.1 (Timeline) and 6.2 (Full register). Click any KPI or spotlight card to filter the table instantly.'
          },
          {
            head: 'Every rule links to M&E design impact',
            accent: '#9244E6',
            body: 'Click any timeline milestone or rule row to see what it changes for MEP/cooling design, where it creates Ethos advisory scope, and its verified legal quote.'
          },
          {
            head: '100% primary legal sources',
            accent: '#12B76A',
            badges: [{ t: 'T1 Primary', bg: '#ECFDF3', fg: '#067647', bd: '#A6F4C5', bs: 'solid' }],
            body: 'Every rule cites an official gazette, regulator, or grid-operator text. Click any source badge (e.g. S34) to inspect metadata and open the official document directly.'
          },
          {
            head: 'Active court challenges & repeal watch',
            accent: '#D92D20',
            body: 'Legal appeals and suspension requests are tracked live and cross-linked to Tab 9 Risks. All rules remain legally binding unless formally suspended or repealed.'
          }
        ],
        actions: [{ label: 'Open Tab 16 Sources & methodology →', href: 'sources.html' }],
        stamp: CTX && CTX.asof ? ('Register as of ' + CTX.asof) : ''
      });
    });
    var sugBtn = document.getElementById('btn-suggest');
    if (sugBtn && T.openFeedbackModal) sugBtn.addEventListener('click', function () {
      T.openFeedbackModal({
        title: 'Suggest a policy or regulatory update',
        sub: 'Report a new decree, court ruling, grid-code change, or permitting update for verification and inclusion.',
        placeholder: 'Rule / decree name, effective date, requirement summary, and M&E impact...'
      });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      var slug = countryName().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      T.downloadCsv('ethos-' + slug + '-policy-rules.csv',
        ['Rule ID','Category','Rule','Article','Applies to','Value','Design impact','Ethos opportunity','Deadline / date','Status','Source ID'],
        rows.map(function (r) { return [r['Rule ID'], r.Category, r.Rule, r.Article, r['Applies to'], r.Value, r['Design impact'], r['Ethos opportunity'], r['Deadline / date'], r.Status, r['Source ID']]; }));
    });
  }

  T.loadReg().then(function (ctx) {
    CTX = ctx;
    try {
      var sp = new URLSearchParams(location.search);
      if (sp.get('st') && ['all','inforce','deadline','other'].indexOf(sp.get('st')) >= 0) state.status = sp.get('st');
      if (sp.get('cat')) state.cat = sp.get('cat');
    } catch (e) {}
    var deep = T.getDeepFind();
    if (deep) state.q = deep;
    render();
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
