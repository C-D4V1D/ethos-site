/* Tab 15 · Commercial plan and signals (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { newsScope: 'all', impact: 'all', emKind: 'all', q: '' };
  var CTX = null;

  var GROUP_CO = [
    { name: 'Ethos Engineering', role: 'Lead MEP, HV power & cooling', hook: 'RD 1032/2026 PUE ≤ 1.25, waterless/liquid cooling & 80% hourly BESS electrical design.' },
    { name: 'Hanley Pepper', role: 'Civil & structural engineering', hook: 'Large-span AI halls, seismic/wind resilience & fast-track PIGA/PREMIA civils packs.' },
    { name: '3DEC', role: 'Project management, BIM & digital delivery', hook: 'Hyperscale project management, cost control & BIM coordination across Zaragoza, Madrid & Extremadura campuses.' },
    { name: 'MEPCO', role: 'Energy consultancy, BESS & commissioning', hook: 'Hourly renewable matching, BESS compliance modelling, IST & grid handover testing.' },
    { name: 'SimStudio', role: 'CFD, thermal & energy modelling', hook: 'Dynamic hourly renewable matching, WUE/waterless thermal proof & AI rack CFD.' }
  ];

  function buildHistorySvg(history) {
    if (!history.length) return '';
    var w = 320, h = 110, padX = 28, padY = 18;
    var minY = 2.5, maxY = 5.0;
    var pts = history.map(function (r, idx) {
      var x = history.length === 1 ? w / 2 : padX + (idx / (history.length - 1)) * (w - padX * 2);
      var sc = parseFloat(r.Score) || 3.5;
      var y = h - padY - ((sc - minY) / (maxY - minY)) * (h - padY * 2);
      return { x: x, y: y, sc: sc, date: r.Date, ill: String(r['Data status'] || '').toLowerCase() !== 'sourced' };
    });
    var pathD = pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;max-width:340px;height:auto;display:block" role="img" aria-label="Spain overall score history">';
    [3, 4, 5].forEach(function (v) {
      var y = h - padY - ((v - minY) / (maxY - minY)) * (h - padY * 2);
      svg += '<line x1="' + padX + '" y1="' + y.toFixed(1) + '" x2="' + (w - padX) + '" y2="' + y.toFixed(1) + '" stroke="#EAEAEF" stroke-width="1"/>';
      svg += '<text x="4" y="' + (y + 3).toFixed(1) + '" font-size="9.5" fill="#8A8A90" font-family="Space Mono,monospace">' + v + '.0</text>';
    });
    svg += '<path d="' + pathD + '" fill="none" stroke="#9244E6" stroke-width="2" stroke-dasharray="4 3"/>';
    pts.forEach(function (p) {
      svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p.ill ? 4 : 5.5) + '" fill="' + (p.ill ? '#FFFFFF' : '#9244E6') + '" stroke="#9244E6" stroke-width="2"/>';
      svg += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 9).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#030303" font-family="Space Mono,monospace">' + p.sc.toFixed(1) + '</text>';
      svg += '<text x="' + p.x.toFixed(1) + '" y="' + (h - 3) + '" text-anchor="middle" font-size="9" fill="#626266" font-family="Space Mono,monospace">' + esc(T.fmtDate(p.date).replace(/^\d+\s+/, '').replace(/\s+\d{4}$/, '')) + '</text>';
    });
    svg += '</svg>';
    return svg;
  }

  function kindBadge(kind) {
    var l = String(kind || '').toLowerCase();
    if (l === 'event') return '<span class="chip brand">Event</span>';
    if (l === 'association') return '<span class="chip srcd">Association</span>';
    return '<span class="chip info">' + esc(kind || 'Trade media') + '</span>';
  }

  function render() {
    var root = document.getElementById('tab-app');
    var spainScores = CTX.scores.filter(function (s) { return !s.Country || s.Country === 'Spain'; });
    var PILLAR_ORDER = ['Open opportunity', 'Market momentum', 'Grid deliverability', 'Policy and stability', 'Ability to win'];
    /* Focus line from the ScoreRubric tab: a Spain row overrides the 'All' row */
    var rbFocus = (CTX.scorerubric || []).filter(function (r) { return r.Part === 'Overall' && r.Setting === 'Focus line' && (r.Country === 'Spain' || r.Country === 'All'); })
      .sort(function (a, b) { return (a.Country === 'Spain' ? 0 : 1) - (b.Country === 'Spain' ? 0 : 1); })[0];
    var focusLine = (rbFocus && parseFloat(rbFocus.Value)) || 3.5;
    var byPart = {};
    spainScores.forEach(function (s) {
      var k = String(s.Part || '').trim();
      if (!k) return;
      if (!byPart[k] || String(s.Date || '') >= String(byPart[k].Date || '')) byPart[k] = s;
    });
    var latestDate = Object.keys(byPart).map(function (k) { return byPart[k].Date || ''; }).sort().pop() || '';
    var latestParts = PILLAR_ORDER.filter(function (k) { return !!byPart[k]; }).map(function (k) { return byPart[k]; })
      .concat(Object.keys(byPart).filter(function (k) { return k !== 'Overall' && PILLAR_ORDER.indexOf(k) < 0; }).map(function (k) { return byPart[k]; }));
    var latestOverall = byPart['Overall'] || { Score: '—', Reason: '' };
    var tierTxt = parseFloat(latestOverall.Score) >= focusLine ? 'Focus' : 'Watch';
    var illParts = latestParts.filter(function (p) { return /illustrative/i.test(p['Data status'] || ''); });
    var history = spainScores.filter(function (s) { return s.Part === 'Overall'; }).sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); });

    var topOpps = CTX.opps.slice().sort(function (a, b) {
      return (parseInt(a['Rank on overview'], 10) || 99) - (parseInt(b['Rank on overview'], 10) || 99);
    }).slice(0, 5);
    var openTenders = CTX.tenders.filter(function (t) {
      if (!/^open/i.test(String(t.Status || '').trim())) return false;
      var d = T.daysUntil(t.Closes, CTX.asof);
      return d == null || d >= 0;
    });
    var bidRank = function (t) { var b = String(t['Bid / no-bid'] || '').toLowerCase(); return /^bid/.test(b) ? 0 : (/^watch/.test(b) ? 1 : 2); };
    var nextTenders = openTenders.slice().sort(function (a, b) {
      var br = bidRank(a) - bidRank(b);
      if (br !== 0) return br;
      return String(a.Closes || '9999').localeCompare(String(b.Closes || '9999'));
    }).slice(0, 4);

    var emAll = (CTX.eventsmedia || []).filter(function (e) { return !e.Country || e.Country === 'Spain'; });
    var filteredEm = emAll.filter(function (e) {
      if (state.emKind !== 'all' && (e.Kind || '') !== state.emKind) return false;
      return true;
    });

    var sectorDc = T.getPageText('T15-SECTOR-DC', CTX, 'Target hyperscalers, colocation builders and infrastructure funds across Madrid and Aragón where grid capacity is secured but M&E design teams remain open.');
    var sectorEn = T.getPageText('T15-SECTOR-ENERGY', CTX, 'Target DC operators, IPPs and grid-constrained campuses with on-site BESS for 80% hourly renewable matching, private substation design and flexible-access readiness.');
    var campPlan = T.getPageText('T15-CAMPAIGN-PLAN', CTX, 'Lead outreach around RD 1032/2026 May 2027 compliance readiness and waterless AI cooling briefs, paired with direct calls to open-M&E developers from Tab 10.');
    var groupAngle = T.getPageText('T15-GROUP-ANGLE', CTX, 'Position one Ethos Group team in Spain: Ethos Engineering for M&E and power, Hanley Pepper for civil and structural, 3DEC for digital BIM, MEPCO for commissioning and SimStudio for thermal CFD.');

    var news = CTX.news.slice().sort(function (a, b) {
      var ip = (b.Impact === 'High' ? 1 : 0) - (a.Impact === 'High' ? 1 : 0);
      return String(b.Date || '').localeCompare(String(a.Date || '')) || ip;
    });
    var filteredNews = news.filter(function (n) {
      if (state.newsScope === 'spain') {
        var hayS = ((n.Country || '') + ' ' + (n.Headline || '') + ' ' + (n.Summary || '')).toLowerCase();
        if (hayS.indexOf('spain') < 0 && hayS.indexOf('madrid') < 0 && hayS.indexOf('arag') < 0 && hayS.indexOf('iberia') < 0) return false;
      }
      if (state.impact === 'High' && n.Impact !== 'High') return false;
      if (state.q) {
        var hay = [n.Headline, n.Summary, n['Why it matters'], n.Country, n.Sector, n['Ethos service'], n['Source publisher']].join(' ').toLowerCase();
        if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    });

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 15 · Spain</span><span class="chip brand">Priority score ' + esc(latestOverall.Score) + ' / 5 (' + tierTxt + ')</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Commercial plan &amp; signals</h1>' +
      '<p class="pg-sub">Spain\'s weighted market attractiveness scorecard, immediate BD pursuit &amp; tender priorities, sector &amp; Ethos Group cross-sell plan, verified Spain events &amp; trade media, and live market signals.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    h += '<nav class="sec-nav" aria-label="Sections"><a class="chip on" href="#s151">15.1 Scorecard</a><a class="chip" href="#s152">15.2 Action board</a><a class="chip" href="#s153">15.3 Sector plan</a><a class="chip" href="#s154">15.4 Cross-sell</a><a class="chip" href="#s155">15.5 Events &amp; media</a><a class="chip" href="#s156">15.6 Signals</a></nav>';

    /* 15.1 Country Attractiveness Scorecard */
    h += '<div class="sec" id="s151"><div class="sec-hd"><h2>15.1 Spain attractiveness scorecard</h2><p>Weighted total of ' + latestParts.length + ' parts, worked out every hour from the register (' + esc(T.fmtDate(latestDate)) + '). ' + focusLine.toFixed(1) + ' or more marks a Focus market. The rules are in the ScoreRubric tab of the register.</p></div>' +
      '<div class="cards-2" style="align-items:stretch">' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
          '<div><div class="lbl">Overall country score</div><div style="font-size:44px;font-weight:700;line-height:1.05;letter-spacing:-.03em;margin-top:4px">' + esc(latestOverall.Score) + '<span style="font-size:20px;color:var(--mute);font-weight:500"> / 5.0</span></div></div>' +
          (illParts.length ? '<span class="chip ill">Partly illustrative · ' + esc(T.fmtDate(latestDate)) + '</span>' : '<span class="chip srcd">Sourced · ' + esc(T.fmtDate(latestDate)) + '</span>') + '</div>' +
        '<p style="margin:0;font-size:13.5px;color:var(--ink2);line-height:1.5">' + esc(latestOverall.Reason) + '</p>' +
        '<div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--line)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="lbl">Score trajectory</span><span class="chip">Updated hourly</span></div>' +
          buildHistorySvg(history) +
        '</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="lbl">' + latestParts.length + ' weighted parts · ' + esc(T.fmtDate(latestDate)) + '</div>' +
        latestParts.map(function (p) {
          var sc = parseFloat(p.Score) || 0;
          var pct = Math.min(100, Math.round((sc / 5) * 100));
          var cls = sc >= 4 ? 'ok' : (sc >= 3 ? '' : 'warn');
          return '<div>' +
            '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px">' +
              '<b style="font-size:14px">' + esc(p.Part) + (parseFloat(p.Weight) ? ' <span style="font-weight:500;color:var(--mute);font-size:12.5px">' + Math.round(parseFloat(p.Weight) * 100) + '% of the score</span>' : '') + (/illustrative/i.test(p['Data status'] || '') ? ' <span class="chip ill">Illustrative</span>' : '') + '</b>' +
              '<span class="mono" style="font-weight:700;font-size:13.5px">' + sc.toFixed(1) + ' / 5</span></div>' +
            '<div class="bar-track" style="margin-bottom:4px"><div class="bar-fill ' + cls + '" style="width:' + pct + '%"></div></div>' +
            '<div style="font-size:12.5px;color:var(--ink2)">' + esc(p.Reason) + '</div></div>';
        }).join('') +
      '</div></div></div>';

    /* 15.2 Priority Commercial Action Board */
    h += '<div class="sec" id="s152"><div class="sec-hd"><h2>15.2 Commercial action board — who to call &amp; what to bid</h2><p>Live synthesis of open M&amp;E pursuits, imminent public tenders, and engineering hooks</p></div>' +
      '<div class="cards-2">' +
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div class="lbl">Top 5 project pursuits</div><a href="opportunities.html" style="font-size:12.5px">All ' + CTX.opps.length + ' in Tab 13 →</a></div>' +
        topOpps.map(function (o, idx) {
          var p = CTX.byProj[o['Project ID']] || {};
          var mw = T.num(p['Headline MW']) || T.num(p['IT MW']) || T.num(p['Grid MW']);
          return '<div style="padding:10px 0;border-top:' + (idx ? '1px solid #EFEFF2' : '0') + '">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">' +
              '<a href="pipeline.html#find=' + encodeURIComponent(o['Project ID']) + '" style="font-weight:700;font-size:14px;color:var(--ink)">' + (idx + 1) + '. ' + esc(T.resolveTokens(o['Title on page'], CTX)) + '</a>' +
              '<span class="mono" style="font-size:12px;color:var(--brand-ink);white-space:nowrap">' + (mw ? Math.round(mw) + ' MW' : '') + '</span></div>' +
            '<div style="font-size:12.5px;color:var(--ink2);margin-top:3px">' + esc(T.resolveTokens(o['Why now'], CTX)) + '</div></div>';
        }).join('') + '</div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><div class="lbl">Imminent public tenders</div><a href="opportunities.html" style="font-size:12.5px">All ' + CTX.tenders.length + ' in Tab 13 →</a></div>' +
        nextTenders.map(function (t) {
          var d = T.daysUntil(t.Closes, CTX.asof);
          var valFmt = T.fmtEur(t['Value (€)']);
          return '<div style="padding:8px 10px;border:1px solid var(--line);border-radius:5px;display:flex;justify-content:space-between;gap:8px;align-items:center">' +
            '<div><div style="font-weight:600;font-size:13.5px">' + esc(t.Title) + '</div>' +
            '<div style="font-size:12px;color:var(--mute)">' + esc(t.Buyer) + (valFmt !== '—' ? ' · ' + esc(valFmt) : '') + (t['Bid / no-bid'] ? ' · ' + esc(t['Bid / no-bid']) : '') + '</div></div>' +
            '<span class="chip ' + (d != null && d <= 10 ? 'err' : 'warn') + '">' + (d != null && d >= 0 ? d + 'd left' : T.fmtDate(t.Closes)) + '</span></div>';
        }).join('') +
        '<div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--line)">' +
          '<div class="lbl" style="margin-bottom:6px">High-value BD talking points for Spain calls</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<a class="chip lnk" href="policy.html">RD 1032/2026: PUE ≤ 1.25 &amp; BESS →</a>' +
            '<a class="chip lnk" href="risks.html">Waterless cooling vs Aragón scrutiny →</a>' +
            '<a class="chip lnk" href="clients.html">Open M&amp;E developers (Tab 10) →</a>' +
          '</div></div></div></div></div>';

    /* 15.3 Sector & Campaign Plan (backed by PageText T15-SECTOR-DC, T15-SECTOR-ENERGY, T15-CAMPAIGN-PLAN) */
    h += '<div class="sec" id="s153"><div class="sec-hd"><h2>15.3 Sector &amp; campaign plan</h2><p>Go-to-market positioning for Spain across data centres, energy/grid infrastructure, and quarterly BD outreach</p></div>' +
      '<div class="cards-3">' +
      '<div class="tcard"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Sector 1 · Data centres</span><span class="chip brand">Core focus</span></div>' +
        '<h3>Hyperscale &amp; AI campuses</h3><p>' + esc(sectorDc) + '</p>' +
        '<div class="tcard-foot"><a href="clients.html">Target accounts (Tab 10) →</a></div></div>' +
      '<div class="tcard"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Sector 2 · Energy &amp; grid</span><span class="chip srcd">Growth angle</span></div>' +
        '<h3>BESS, substations &amp; hourly matching</h3><p>' + esc(sectorEn) + '</p>' +
        '<div class="tcard-foot"><a href="energy.html">Grid &amp; nodes (Tab 4) →</a></div></div>' +
      '<div class="tcard"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Campaign execution</span><span class="chip info">Quarterly</span></div>' +
        '<h3>Compliance &amp; cooling outreach</h3><p>' + esc(campPlan) + '</p>' +
        '<div class="tcard-foot"><a href="policy.html">Statutory hooks (Tab 6) →</a></div></div>' +
      '</div></div>';

    /* 15.4 Ethos Group Cross-Sell Angle (backed by PageText T15-GROUP-ANGLE) */
    h += '<div class="sec" id="s154"><div class="sec-hd"><h2>15.4 Ethos Group cross-sell angle</h2><p>How the wider Ethos Group disciplines bundle together on complex Spanish hyperscale and energy projects</p></div>' +
      '<div class="spot" style="margin-bottom:0"><h3>One integrated group team for Spain</h3>' +
      '<p>' + esc(groupAngle) + '</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-top:12px">' +
      GROUP_CO.map(function (g) {
        return '<div class="tcard" style="padding:12px"><div class="lbl">' + esc(g.name) + '</div>' +
          '<div style="font-weight:700;font-size:13px;margin:2px 0 4px">' + esc(g.role) + '</div>' +
          '<p style="font-size:12px;margin:0">' + esc(g.hook) + '</p></div>';
      }).join('') +
      '</div></div></div>';

    /* 15.5 Spain Events, Associations & Trade Media (backed by EventsMedia register tab) */
    var evCnt = emAll.filter(function (e) { return e.Kind === 'Event'; }).length;
    var asCnt = emAll.filter(function (e) { return e.Kind === 'Association'; }).length;
    var tmCnt = emAll.filter(function (e) { return e.Kind === 'Trade media'; }).length;
    h += '<div class="sec" id="s155"><div class="sec-hd"><h2>15.5 Spain events, associations &amp; trade media</h2><p>Verified Spain industry calendar, trade bodies and specialist press — checked quarterly (90-day cadence)</p></div>' +
      '<div class="toolbar">' +
      '<button type="button" class="fchip' + (state.emKind === 'all' ? ' on' : '') + '" data-em="all">All (' + emAll.length + ')</button>' +
      '<button type="button" class="fchip brand' + (state.emKind === 'Event' ? ' on' : '') + '" data-em="Event">Events (' + evCnt + ')</button>' +
      '<button type="button" class="fchip' + (state.emKind === 'Association' ? ' on' : '') + '" data-em="Association">Associations (' + asCnt + ')</button>' +
      '<button type="button" class="fchip' + (state.emKind === 'Trade media' ? ' on' : '') + '" data-em="Trade media">Trade media (' + tmCnt + ')</button>' +
      '<span class="tb-cnt">Showing ' + filteredEm.length + ' of ' + emAll.length + ' verified items</span></div>';

    if (!filteredEm.length) {
      h += '<div class="empty">No Spain events or trade media items match that filter.</div>';
    } else {
      h += '<div class="cards-3">' + filteredEm.map(function (e) {
        return '<div class="tcard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center">' + kindBadge(e.Kind) + '<span class="mono" style="font-size:11px;color:var(--mute)">' + esc(e['Item ID']) + '</span></div>' +
          '<span class="mono" style="font-size:11.5px;color:var(--ink2)">' + esc(e['Dates / Cadence'] || '') + '</span></div>' +
          '<h3>' + esc(e.Name) + '</h3>' +
          '<div style="font-size:12px;color:var(--mute);margin-top:-4px">' + esc([e['Organiser / Publisher'], e['City / Scope']].filter(Boolean).join(' · ')) + '</div>' +
          '<p>' + esc(e['Why it matters for Ethos'] || '') + '</p>' +
          '<div class="tcard-foot"><span style="font-size:11.5px;color:var(--mute)">Checked ' + esc(T.fmtDate(e['Last checked'])) + '</span>' +
          (/^https?:/.test(e.URL || '') ? '<a class="sbtn" href="' + esc(e.URL) + '" target="_blank" rel="noopener">Visit ↗</a>' : '') +
          '</div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    /* 15.6 Live Spain & EMEA Market Signals (from register.json news-*) */
    h += '<div class="sec" id="s156"><div class="sec-hd"><div><h2>15.6 Live EMEA &amp; Spain market signals</h2><p>Fed automatically from the daily EMEA News pipeline — click any signal for Quick Read or Teams copy</p></div>' +
      '<a href="/news.html" class="sbtn">Full EMEA News archive →</a></div>' +
      '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Filter market signals (e.g. Spain, AWS, grid, AI, liquid cooling)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.newsScope === 'all' ? ' on' : '') + '" data-ns="all">All EMEA (' + news.length + ')</button>' +
      '<button type="button" class="fchip brand' + (state.newsScope === 'spain' ? ' on' : '') + '" data-ns="spain">Spain-focused</button>' +
      '<button type="button" class="fchip' + (state.impact === 'High' ? ' on' : '') + '" data-imp="' + (state.impact === 'High' ? 'all' : 'High') + '">High impact only</button>' +
      ((state.q || state.newsScope !== 'all' || state.impact !== 'all') ? '<button type="button" class="sbtn" id="btn-reset">Reset</button>' : '') +
      '<span class="tb-cnt">Showing ' + filteredNews.length + ' of ' + news.length + '</span></div>';

    if (!filteredNews.length) {
      h += '<div class="empty">No market signals match that filter. Try switching to All EMEA signals.</div>';
    } else {
      h += '<div class="cards-2">' + filteredNews.map(function (n) {
        return '<div class="tcard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="chip ' + (n.Impact === 'High' ? 'brand' : 'info') + '">' + esc(n.Impact || 'Medium') + ' impact</span>' +
          (n.Country ? '<span class="chip">' + esc(n.Country) + '</span>' : '') +
          (n.Sector ? '<span class="chip">' + esc(n.Sector) + '</span>' : '') + '</div>' +
          '<span class="mono" style="font-size:11px;color:var(--mute)">' + esc(T.fmtDate(n.Date)) + '</span></div>' +
          '<h3>' + esc(n.Headline) + '</h3>' +
          '<p>' + esc(n.Summary) + '</p>' +
          (n['Why it matters'] ? '<div style="background:#F8F5FF;border-left:3px solid var(--brand);padding:8px 10px;border-radius:0 5px 5px 0;font-size:12.5px;color:#231438"><b>Why it matters for Ethos:</b> ' + esc(n['Why it matters']) + '</div>' : '') +
          '<div class="tcard-foot"><span>' + esc(n['Source publisher'] || '') + '</span>' +
          '<div style="display:flex;gap:6px">' +
          '<button type="button" class="sbtn" data-copy-nws="' + esc(n['News ID']) + '">Copy brief</button>' +
          '<button type="button" class="sbtn" data-open-nws="' + esc(n['News ID']) + '">Quick read</button>' +
          '</div></div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    root.innerHTML = h;
    bindEvents(latestParts, filteredEm, filteredNews);
  }

  function openNewsModal(nid) {
    var n = CTX.news.find(function (x) { return x['News ID'] === nid; });
    if (!n) return;
    var acts = [];
    if (/^https?:/.test(n['Source URL'] || '')) acts.push({ label: 'Read original article ↗', href: n['Source URL'], ext: true, pri: true });
    acts.push({ label: 'Copy Teams brief', onClick: function (ev, b) {
      T.copyText(n.Headline + '\n' + n.Summary + '\nWhy it matters: ' + (n['Why it matters'] || '') + '\nSource: ' + (n['Source URL'] || ''), b, '✓ Brief copied');
    }});
    acts.push({ label: 'Open in News archive →', href: '/news.html?id=' + encodeURIComponent(nid) });
    T.openModal({
      kicker: 'Market Signal · ' + nid + ' · ' + T.fmtDate(n.Date),
      title: n.Headline,
      badgesHtml: '<span class="chip ' + (n.Impact === 'High' ? 'brand' : 'info') + '">' + esc(n.Impact || 'Medium') + ' impact</span> ' +
        (n.Country ? '<span class="chip">' + esc(n.Country) + '</span> ' : '') +
        (n['Ethos service'] ? '<span class="chip srcd">' + esc(n['Ethos service']) + '</span>' : ''),
      kv: [
        ['Summary', n.Summary],
        ['Why it matters', n['Why it matters']],
        ['Publisher', n['Source publisher']],
        ['Sector', n.Sector]
      ],
      actions: acts
    });
  }

  function bindEvents(latestParts, filteredEm, filteredNews) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value; render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    [].forEach.call(document.querySelectorAll('[data-em]'), function (b) {
      b.addEventListener('click', function () { state.emKind = b.getAttribute('data-em'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-ns]'), function (b) {
      b.addEventListener('click', function () { state.newsScope = b.getAttribute('data-ns'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-imp]'), function (b) {
      b.addEventListener('click', function () { state.impact = b.getAttribute('data-imp'); render(); });
    });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state.newsScope = 'all'; state.impact = 'all'; state.q = ''; render(); });
    [].forEach.call(document.querySelectorAll('[data-open-nws]'), function (b) {
      b.addEventListener('click', function () { openNewsModal(b.getAttribute('data-open-nws')); });
    });
    [].forEach.call(document.querySelectorAll('[data-copy-nws]'), function (b) {
      b.addEventListener('click', function () {
        var n = CTX.news.find(function (x) { return x['News ID'] === b.getAttribute('data-copy-nws'); });
        if (n) T.copyText(n.Headline + ' — ' + n.Summary + ' | Ethos angle: ' + (n['Why it matters'] || '') + ' | ' + (n['Source URL'] || ''), b, '✓ Copied');
      });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      var rows = [];
      latestParts.forEach(function (p) { rows.push(['Score', p.Part, p.Score, p.Date, p.Reason, p['Data status'], '']); });
      filteredEm.forEach(function (e) { rows.push([e.Kind || 'Event', e.Name, e['City / Scope'] || '', e['Dates / Cadence'] || '', e['Why it matters for Ethos'] || '', e.Status || 'Verified', e.URL || '']); });
      filteredNews.forEach(function (n) { rows.push(['Signal', n['News ID'], n.Impact, n.Date, n.Headline + ' — ' + (n['Why it matters'] || ''), n.Country, n['Source URL']]); });
      T.downloadCsv('ethos-spain-commercial-plan.csv', ['Type','Item','Score / Scope / Impact','Date / Cadence','Detail','Status / Country','URL'], rows);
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
