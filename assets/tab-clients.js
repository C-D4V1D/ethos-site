/* Tab 7 · Clients and prospects (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', filter: 'all', showIll: false, sort: 'mw' };
  var CTX = null, DEVS = [];

  function normDev(name) {
    var s = String(name || '').trim();
    if (!s) return 'Unattributed';
    if (/amazon web services|\baws\b/i.test(s)) return 'Amazon Web Services';
    if (/microsoft/i.test(s)) return 'Microsoft';
    if (/meta\b|zarza/i.test(s)) return 'Meta Platforms';
    if (/merlin/i.test(s)) return 'Merlin Properties';
    if (/ferrovial/i.test(s)) return 'Ferrovial';
    if (/qts|blackstone/i.test(s)) return 'QTS Data Centers';
    if (/panattoni/i.test(s)) return 'Panattoni Iberia';
    if (/nabiax|aermont/i.test(s)) return 'Nabiax';
    if (/global switch/i.test(s)) return 'Global Switch';
    if (/acs|iridium/i.test(s)) return 'ACS Group / Iridium';
    if (/iren|riocaya|nostrum/i.test(s)) return 'IREN (ex-Nostrum)';
    if (/solaria/i.test(s)) return 'Solaria';
    if (/iron mountain/i.test(s)) return 'Iron Mountain';
    if (/alto|sierra dc/i.test(s)) return 'Alto Infrastructure';
    if (/quetta|azora/i.test(s)) return 'Quetta / Azora';
    if (/echelon|iberdrola/i.test(s)) return 'Echelon / Iberdrola';
    if (/\bapto\b|pimco/i.test(s)) return 'Apto';
    return s.split('(')[0].trim();
  }

  function matchAccount(devName, accounts) {
    var dl = devName.toLowerCase();
    return accounts.find(function (a) {
      if (String(a['Data status'] || '').toLowerCase() === 'illustrative') return false;
      var cl = String(a.Company || '').toLowerCase();
      return normDev(a.Company) === devName || cl === dl || dl.indexOf(cl.split(' ')[0]) >= 0 || cl.indexOf(dl.split(' ')[0]) >= 0;
    }) || null;
  }

  function buildDevelopers() {
    var map = {};
    CTX.projects.forEach(function (p) {
      var k = normDev(p.Developer);
      if (!map[k]) map[k] = { name: k, projects: [], projIds: {}, mw: 0, stalledMw: 0, uc: 0, com: 0, early: 0, stalled: 0, regions: {}, designers: {}, openMe: 0, types: {}, investments: [], invEurM: 0 };
      var g = map[k];
      g.projects.push(p);
      if (p.ID) g.projIds[p.ID] = 1;
      var isRecEarly = /early signal|estimate/i.test(String(p._cert || ''));
      var isMwEarly = isRecEarly || /^estimate$/i.test(String(p._mw_cert || ''));
      var mw = isMwEarly ? 0 : (T.num(p['Headline MW']) || T.num(p['IT MW']) || T.num(p['Grid MW']) || T.num(p['Facility MW']) || 0);
      var st = String(p.Stage || '').toLowerCase();
      var isStalled = st.indexOf('rejected') >= 0 || st.indexOf('withdrawn') >= 0 || st.indexOf('stalled') >= 0;
      if (isStalled) { g.stalled++; g.stalledMw += mw; }
      else if (!isRecEarly) { g.mw += mw; if (st.indexOf('under construction') >= 0) g.uc++; else if (st.indexOf('committed') >= 0) g.com++; else g.early++; }
      if (p.Region) g.regions[p.Region] = 1;
      if (p['Facility type']) g.types[p['Facility type']] = 1;
      var me = String(p['M&E designer'] || '').trim();
      if (me && !/^(unknown|not stated|not published|n\/a|-|—)$/i.test(me)) g.designers[me] = 1;
      else if (st.indexOf('committed') >= 0 || st.indexOf('under construction') >= 0) g.openMe++;
    });

    /* Cross-link Tab 5 Investments to each developer */
    var invs = (CTX.investments || []).filter(function (v) { return !v.Country || v.Country === 'Spain'; });
    Object.keys(map).forEach(function (k) {
      var g = map[k];
      var seenInv = {};
      invs.forEach(function (v) {
        var vid = v['Investment ID'] || v.Title;
        if (seenInv[vid]) return;
        var linkedIds = String(v['Linked project IDs'] || '').split(/[,;\s]+/).filter(Boolean);
        var byProj = linkedIds.some(function (pid) { return !!g.projIds[pid]; });
        var byInv = normDev(v.Investor) === g.name || (v['Parent company'] && normDev(v['Parent company']) === g.name);
        if (byProj || byInv) {
          seenInv[vid] = 1;
          g.investments.push(v);
          var amt = T.num(v['Amount (€ m)']);
          if (amt != null && amt > 0) g.invEurM += amt;
        }
      });
    });

    return Object.keys(map).map(function (k) {
      var g = map[k];
      g.account = matchAccount(g.name, CTX.accounts);
      g.opps = CTX.opps.filter(function (o) {
        return g.projects.some(function (p) { return p.ID === o['Project ID']; });
      });
      return g;
    });
  }

  function render() {
    var root = document.getElementById('tab-app');
    var sourcedAccs = CTX.accounts.filter(function (a) { return String(a['Data status'] || '').toLowerCase() === 'sourced'; });
    var illAccs = CTX.accounts.filter(function (a) { return String(a['Data status'] || '').toLowerCase() !== 'sourced'; });
    var totalMw = DEVS.reduce(function (s, d) { return s + d.mw; }, 0);
    var totalInvM = (CTX.investments || []).filter(function (v) {
      return (!v.Country || v.Country === 'Spain') && String(v['Counted in headline total'] || '').toLowerCase() !== 'no';
    }).reduce(function (s, v) { return s + (T.num(v['Amount (€ m)']) || 0); }, 0);
    var openMeDevs = DEVS.filter(function (d) { return d.openMe > 0; });

    var filteredDevs = DEVS.filter(function (d) {
      if (state.filter === 'open_me' && d.openMe === 0) return false;
      if (state.filter === 'sourced_acc' && !d.account) return false;
      if (state.filter === 'has_opp' && d.opps.length === 0) return false;
      if (state.filter === 'has_inv' && d.invEurM <= 0) return false;
      if (state.q) {
        var hay = [d.name, Object.keys(d.regions).join(' '), Object.keys(d.designers).join(' '),
          d.account ? (d.account['Company type'] || '') + ' ' + (d.account.HQ || '') + ' ' + (d.account.Notes || '') : '',
          d.projects.map(function (p) { return p.ID + ' ' + p.Project; }).join(' ')].join(' ').toLowerCase();
        if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    }).sort(function (a, b) {
      if (state.sort === 'name') return a.name.localeCompare(b.name);
      if (state.sort === 'projects') return b.projects.length - a.projects.length || b.mw - a.mw;
      if (state.sort === 'open') return b.openMe - a.openMe || b.mw - a.mw;
      if (state.sort === 'inv') return b.invEurM - a.invEurM || b.mw - a.mw;
      return b.mw - a.mw || b.projects.length - a.projects.length;
    });

    var maxMw = Math.max.apply(null, DEVS.map(function (d) { return d.mw; }).concat([1]));
    var shownAccs = state.showIll ? CTX.accounts : sourcedAccs;

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 10 · Spain</span><span class="chip srcd">' + DEVS.length + ' Active developers · ' + sourcedAccs.length + ' Sourced accounts</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Clients &amp; prospects</h1>' +
      '<p class="pg-sub">Live developer pipeline aggregated directly from Spain\'s ' + CTX.projects.length + ' verified projects, cross-linked with Tab 5 committed investment (€), profiled priority accounts, and open M&amp;E design-team opportunities.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* KPI Strip */
    h += '<div class="kpi-grid">' +
      '<div class="kpi brand-accent" data-tip-title="Active Spain developers" data-tip="Distinct developers and operators building or planning data-centre campuses in Spain\'s verified project register.">' +
        '<div class="lbl">Active developers</div><div class="kpi-val">' + DEVS.length + '</div>' +
        '<div class="kpi-sub">Aggregated live across all ' + CTX.projects.length + ' verified Spain projects</div>' +
        '<div class="kpi-foot"><a href="pipeline.html">Inspect projects (Tab 3) →</a></div></div>' +
      '<div class="kpi ok-accent" data-tip-title="Sourced priority accounts" data-tip="Named developer accounts profiled in the Accounts register with company type, HQ, and sourced project portfolios.">' +
        '<div class="lbl">Sourced accounts</div><div class="kpi-val">' + sourcedAccs.length + '</div>' +
        '<div class="kpi-sub">' + (illAccs.length === 0 ? '100% Sourced priority accounts · 0 illustrative rows' : 'Profiled priority developers (' + illAccs.length + ' illustrative rows separated below)') + '</div>' +
        '<div class="kpi-foot"><span class="chip srcd">100% Sourced</span></div></div>' +
      '<div class="kpi warn-accent" data-tip-title="Accounts with open M&E scope" data-tip="Developers with committed or under-construction Spain projects where no M&E designer has been publicly named yet — top BD call targets.">' +
        '<div class="lbl">Open M&amp;E targets</div><div class="kpi-val">' + openMeDevs.length + '</div>' +
        '<div class="kpi-sub">Developers with committed / active projects &amp; no M&amp;E designer named</div>' +
        '<div class="kpi-foot"><a href="opportunities.html">See pursuits (Tab 13) →</a></div></div>' +
      '<div class="kpi" data-tip-title="Committed investment linked from Tab 5" data-tip="Headline committed Spain investment totals from Tab 5 alongside tracked headline pipeline capacity.">' +
        '<div class="lbl">Tracked capex &amp; MW</div><div class="kpi-val">' + esc(T.fmtEurM(totalInvM)) + '</div>' +
        '<div class="kpi-sub">' + Math.round(totalMw).toLocaleString('en-GB') + ' MW active pipeline (excl. stalled) across ' + CTX.projects.length + ' projects</div>' +
        '<div class="kpi-foot"><a href="investment.html">See investment register (Tab 5) →</a></div></div>' +
      '</div>';

    h += '<nav class="sec-nav" aria-label="Sections"><a class="chip on" href="#s101">10.1 Developer leaderboard</a><a class="chip" href="#s102">10.2 Priority accounts</a></nav>';

    /* Section 7.1 Developer Pipeline Leaderboard */
    h += '<div class="sec" id="s101"><div class="sec-hd"><h2>10.1 Spain developer pipeline leaderboard</h2><p>Click any developer row to open their full Spain dossier, Tab 5 committed investment, M&amp;E status, and linked opportunities</p></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Search developer, company type, HQ, region, or M&E designer..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.filter === 'all' ? ' on' : '') + '" data-flt="all">All developers (' + DEVS.length + ')</button>' +
      '<button type="button" class="fchip brand' + (state.filter === 'open_me' ? ' on' : '') + '" data-flt="open_me">M&amp;E open (' + openMeDevs.length + ')</button>' +
      '<button type="button" class="fchip' + (state.filter === 'sourced_acc' ? ' on' : '') + '" data-flt="sourced_acc">Profiled accounts (' + DEVS.filter(function (d) { return !!d.account; }).length + ')</button>' +
      '<button type="button" class="fchip' + (state.filter === 'has_inv' ? ' on' : '') + '" data-flt="has_inv">Committed € linked (' + DEVS.filter(function (d) { return d.invEurM > 0; }).length + ')</button>' +
      '<button type="button" class="fchip' + (state.filter === 'has_opp' ? ' on' : '') + '" data-flt="has_opp">Linked opportunity (' + DEVS.filter(function (d) { return d.opps.length > 0; }).length + ')</button>' +
      ((state.q || state.filter !== 'all') ? '<button type="button" class="sbtn" id="btn-reset">Reset</button>' : '') +
      '<span class="tb-cnt">Showing ' + filteredDevs.length + ' of ' + DEVS.length + '</span></div>';

    if (!filteredDevs.length) {
      h += '<div class="empty">No developers match that filter.</div>';
    } else {
      h += '<div class="tbl-wrap"><table class="dt lb71"><colgroup><col class="c-dev"><col class="c-mw"><col class="c-eur"><col class="c-stg"><col class="c-reg"><col class="c-me"><col class="c-pro"></colgroup><thead><tr>' +
        '<th data-sort="name">Developer</th><th data-sort="mw">Pipeline MW</th><th data-sort="inv">Committed € (Tab 5)</th><th data-sort="projects">Projects &amp; stages</th><th>Regions</th><th data-sort="open">Known M&amp;E / BD status</th><th>Profile</th>' +
        '</tr></thead><tbody>' + filteredDevs.map(function (d) {
          var pct = Math.max(4, Math.round((d.mw / maxMw) * 100));
          var des = Object.keys(d.designers);
          var meHtml = des.length
            ? '<span class="chip info">' + esc(des.join(', ')) + '</span>'
            : (d.openMe > 0 ? '<span class="chip brand">No M&amp;E named (' + d.openMe + ' active)</span>' : (d.stalled > 0 && d.stalled === d.projects.length ? '<span class="chip err">Stalled</span>' : '<span class="chip">Early / not stated</span>'));
          var subMeta = d.account && (d.account['Company type'] || d.account.HQ)
            ? [d.account['Company type'], d.account.HQ].filter(Boolean).join(' · ')
            : (Object.keys(d.types).slice(0, 2).join(' · ') || 'Data centre developer');
          return '<tr class="clickable" data-dev="' + esc(d.name) + '">' +
            '<td><div style="font-weight:700">' + esc(d.name) + '</div>' +
            '<div style="font-size:12px;color:var(--mute)">' + esc(subMeta) + '</div></td>' +
            '<td><div class="mono num" style="font-weight:700;margin-bottom:4px">' + (d.mw > 0 ? Math.round(d.mw).toLocaleString('en-GB') + ' MW' : (d.stalledMw > 0 ? '<span style="color:var(--mute)">0 MW active</span>' : 'MW not published')) + '</div>' + (d.stalledMw > 0 ? '<div style="font-size:11px;color:var(--mute);margin-bottom:4px">' + Math.round(d.stalledMw).toLocaleString('en-GB') + ' MW stalled</div>' : '') +
            '<div class="bar-track"><div class="bar-fill" style="width:' + (d.mw > 0 ? pct : 0) + '%"></div></div></td>' +
            '<td>' + (d.invEurM > 0
              ? '<div class="mono" style="font-weight:700">' + esc(T.fmtEurM(d.invEurM)) + '</div><div style="font-size:11.5px;color:var(--mute)">' + d.investments.length + ' Tab 5 deal' + (d.investments.length === 1 ? '' : 's') + '</div>'
              : '<span style="color:var(--mute)">—</span>') + '</td>' +
            '<td><b>' + d.projects.length + '</b> ' +
            (d.uc ? '<span class="chip srcd">' + d.uc + ' UC</span> ' : '') +
            (d.com ? '<span class="chip brand">' + d.com + ' Com</span> ' : '') +
            (d.early ? '<span class="chip">' + d.early + ' Early</span> ' : '') + (d.stalled ? '<span class="chip err">' + d.stalled + ' Stalled</span>' : '') + '</td>' +
            '<td style="font-size:12.5px">' + esc(Object.keys(d.regions).join(', ') || '—') + '</td>' +
            '<td class="me-cell">' + meHtml + '</td>' +
            '<td class="pro-cell">' + (d.account ? '<span class="chip srcd">' + esc(d.account['Account ID']) + '</span>' : '<span class="chip">Pipeline only</span>') +
            (d.opps.length ? ' <span class="chip warn">' + d.opps.length + ' opp</span>' : '') + '</td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '</div>';

    /* Section 7.2 Profiled Accounts Register */
    h += '<div class="sec" id="s102"><div class="sec-hd"><div><h2>10.2 Profiled priority accounts register</h2><p>100% Sourced company profiles from the Accounts register with type, HQ, and live Tab 5 investment links (internal CRM relationship stages await Ethos BD input)</p></div>' +
      (illAccs.length > 0 ? '<label class="tb-chk"><input type="checkbox" id="chk-ill"' + (state.showIll ? ' checked' : '') + '> Show ' + illAccs.length + ' mockup placeholders (Illustrative)</label>' : '') + '</div>' +
      '<div class="cards-2">' + shownAccs.map(function (a) {
        var isIll = String(a['Data status'] || '').toLowerCase() !== 'sourced';
        var dev = DEVS.find(function (d) { return d.account && d.account['Account ID'] === a['Account ID']; });
        return '<div class="tcard' + (isIll ? ' ill-card' : '') + '">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(a['Account ID']) + '</span>' +
          (a['Company type'] ? '<span class="chip info">' + esc(a['Company type']) + '</span>' : '') +
          (dev && dev.invEurM > 0 ? '<span class="chip brand">' + esc(T.fmtEurM(dev.invEurM)) + ' committed</span>' : '') + '</div>' +
          (isIll ? '<span class="chip ill">Illustrative · Mockup</span>' : '<span class="chip srcd">Sourced</span>') + '</div>' +
          '<h3>' + esc(a.Company) + '</h3>' +
          (a.HQ ? '<div style="font-size:12px;color:var(--mute);margin-top:-4px">HQ: ' + esc(a.HQ) + '</div>' : '') +
          '<p>' + esc(a.Notes || 'No profile notes recorded yet.') + '</p>' +
          '<div class="tcard-foot"><span>' + (dev ? (dev.projects.length + ' Spain project' + (dev.projects.length === 1 ? '' : 's') + ' · ' + (dev.mw > 0 ? Math.round(dev.mw).toLocaleString('en-GB') + ' MW' : 'MW tbd')) : 'Added ' + esc(T.fmtDate(a['Added on']))) + '</span>' +
          (dev ? '<button type="button" class="sbtn" data-dev="' + esc(dev.name) + '">Open dossier →</button>' : '<span class="chip">CRM stage: to add</span>') + '</div></div>';
      }).join('') + '</div></div>';

    root.innerHTML = h;
    bindEvents(filteredDevs);
  }

  function openDevModal(name) {
    var d = DEVS.find(function (x) { return x.name === name; });
    if (!d) return;
    var invList = d.investments.length ? ('<div style="margin:10px 0"><div class="lbl" style="margin-bottom:6px">Linked Tab 5 investments (' + d.investments.length + ' · ' + esc(T.fmtEurM(d.invEurM)) + ')</div>' +
      d.investments.map(function (v) {
        return '<div style="padding:8px 10px;border:1px solid var(--line);border-radius:5px;margin-bottom:6px;display:flex;justify-content:space-between;gap:8px;align-items:center">' +
          '<div><div style="font-weight:600;font-size:13.5px">' + esc(v.Title) + '</div>' +
          '<div style="font-size:12px;color:var(--mute)">' + esc(v['Investment ID']) + ' · ' + esc(v.Region || '') + ' · ' + esc(v.Status || '') + '</div></div>' +
          '<div style="text-align:right;white-space:nowrap"><div class="mono" style="font-weight:700;font-size:12.5px">' + esc(T.fmtEurM(v['Amount (€ m)'])) + '</div>' +
          '<a href="investment.html" style="font-size:11.5px">Tab 5 →</a></div></div>';
      }).join('') + '</div>') : '';

    var projList = '<div style="margin:10px 0"><div class="lbl" style="margin-bottom:6px">Spain projects (' + d.projects.length + ')</div>' +
      d.projects.map(function (p) {
        var mw = T.num(p['Headline MW']) || T.num(p['IT MW']) || T.num(p['Grid MW']);
        return '<div style="padding:8px 10px;border:1px solid var(--line);border-radius:5px;margin-bottom:6px;display:flex;justify-content:space-between;gap:8px;align-items:center">' +
          '<div><div style="font-weight:600;font-size:13.5px">' + esc(p.Project) + '</div>' +
          '<div style="font-size:12px;color:var(--mute)">' + esc(p.ID) + ' · ' + esc(p.Region || '') + ' · ' + esc(p.Stage || '') + (p['M&E designer'] ? ' · M&amp;E: ' + esc(p['M&E designer']) : ' · M&amp;E not named') + '</div></div>' +
          '<div style="text-align:right;white-space:nowrap"><div class="mono" style="font-weight:700;font-size:12.5px">' + (mw ? Math.round(mw) + ' MW' : '—') + '</div>' +
          '<a href="pipeline.html#find=' + encodeURIComponent(p.ID) + '" style="font-size:11.5px">Tab 3 →</a></div></div>';
      }).join('') + '</div>';

    var acts = [{ label: 'Filter in Tab 3 Pipeline →', href: 'pipeline.html#find=' + encodeURIComponent(d.name.split(' ')[0]), pri: true }];
    if (d.investments.length) acts.push({ label: 'View investments (Tab 5) →', href: 'investment.html' });
    if (d.opps.length) acts.push({ label: 'View linked opportunities (Tab 13) →', href: 'opportunities.html' });

    T.openModal({
      kicker: 'Developer dossier' + (d.account ? ' · ' + d.account['Account ID'] : ''),
      title: d.name,
      badgesHtml: (d.account ? '<span class="chip srcd">Sourced Account</span> ' : '<span class="chip">Pipeline Developer</span> ') +
        (d.account && d.account['Company type'] ? '<span class="chip info">' + esc(d.account['Company type']) + '</span> ' : '') +
        (d.invEurM > 0 ? '<span class="chip brand">' + esc(T.fmtEurM(d.invEurM)) + ' committed</span> ' : '') +
        (d.openMe > 0 ? '<span class="chip warn">Open M&amp;E Target</span>' : ''),
      kv: [
        ['Company type', d.account && d.account['Company type'] ? d.account['Company type'] : (Object.keys(d.types).join(', ') || '—')],
        ['Headquarters', d.account && d.account.HQ ? d.account.HQ : '—'],
        ['Total headline MW', d.mw > 0 ? Math.round(d.mw).toLocaleString('en-GB') + ' MW' : 'Not published'],
        ['Committed investment', d.invEurM > 0 ? (T.fmtEurM(d.invEurM) + ' across ' + d.investments.length + ' Tab 5 deal' + (d.investments.length === 1 ? '' : 's')) : 'Not published in Tab 5'],
        ['Projects', d.projects.length + ' (' + d.uc + ' under construction, ' + d.com + ' committed, ' + d.early + ' early)'],
        ['Regions', Object.keys(d.regions).join(', ') || '—'],
        ['Known M&E designers', Object.keys(d.designers).join(', ') || 'None publicly named'],
        ['Account notes', d.account ? d.account.Notes : 'Derived directly from Spain Projects register']
      ],
      bodyHtml: invList + projList,
      actions: acts
    });
  }

  function bindEvents(filteredDevs) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value;
      render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    [].forEach.call(document.querySelectorAll('[data-flt]'), function (b) {
      b.addEventListener('click', function () { state.filter = b.getAttribute('data-flt'); render(); });
    });
    [].forEach.call(document.querySelectorAll('th[data-sort]'), function (th) {
      th.addEventListener('click', function () { state.sort = th.getAttribute('data-sort'); render(); });
    });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state.q = ''; state.filter = 'all'; render(); });
    var chk = document.getElementById('chk-ill');
    if (chk) chk.addEventListener('change', function () { state.showIll = chk.checked; render(); });
    [].forEach.call(document.querySelectorAll('[data-dev]'), function (el) {
      el.addEventListener('click', function () { openDevModal(el.getAttribute('data-dev')); });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      T.downloadCsv('ethos-spain-clients-developers.csv',
        ['Developer','Company type','HQ','Pipeline MW','Committed EUR m','Tab 5 Deals','Projects','Under construction','Committed','Regions','Known M&E','Account ID','Open opportunities'],
        filteredDevs.map(function (d) {
          return [d.name, d.account ? (d.account['Company type'] || '') : '', d.account ? (d.account.HQ || '') : '', Math.round(d.mw), Math.round(d.invEurM), d.investments.length, d.projects.length, d.uc, d.com, Object.keys(d.regions).join('; '), Object.keys(d.designers).join('; ') || 'Not named', d.account ? d.account['Account ID'] : '', d.opps.length];
        }));
    });
  }

  T.loadReg().then(function (ctx) {
    CTX = ctx;
    DEVS = buildDevelopers();
    var deep = T.getDeepFind();
    if (deep) state.q = deep;
    render();
  }).catch(function (err) {
    document.getElementById('tab-app').innerHTML = '<div class="empty">Could not load register data (' + esc(err.message) + ').</div>';
  });
})();
