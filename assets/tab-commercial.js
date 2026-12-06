/* Tab 15 · Commercial plan and signals (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { newsScope: 'all', impact: 'all', q: '' };
  var CTX = null;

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

  function render() {
    var root = document.getElementById('tab-app');
    var spainScores = CTX.scores.filter(function (s) { return !s.Country || s.Country === 'Spain'; });
    var latestDate = spainScores.map(function (s) { return s.Date || ''; }).sort().pop() || '';
    var latestParts = spainScores.filter(function (s) { return s.Date === latestDate && s.Part !== 'Overall'; });
    var latestOverall = spainScores.find(function (s) { return s.Date === latestDate && s.Part === 'Overall'; }) || { Score: '3.8', Reason: '' };
    var history = spainScores.filter(function (s) { return s.Part === 'Overall'; }).sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); });

    var topOpps = CTX.opps.slice().sort(function (a, b) {
      return (parseInt(a['Rank on overview'], 10) || 99) - (parseInt(b['Rank on overview'], 10) || 99);
    }).slice(0, 5);
    var nextTenders = CTX.tenders.slice().sort(function (a, b) {
      return String(a.Closes || '9999').localeCompare(String(b.Closes || '9999'));
    }).slice(0, 4);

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
      '<div class="pg-kicker"><span class="lbl">Tab 15 · Spain</span><span class="chip brand">Priority score ' + esc(latestOverall.Score) + ' / 5 (Focus)</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Commercial plan &amp; signals</h1>' +
      '<p class="pg-sub">Spain\'s weighted market attractiveness scorecard, immediate BD pursuit &amp; tender priorities, and live EMEA/Spain market signals — built to decide who Ethos calls this week.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* 15.1 Country Attractiveness Scorecard */
    h += '<div class="sec"><div class="sec-hd"><h2>15.1 Spain attractiveness scorecard</h2><p>Equal-weight average across 5 sourced pillars (' + esc(T.fmtDate(latestDate)) + '); historical Jul–Nov trend points are clearly marked Illustrative</p></div>' +
      '<div class="cards-2" style="align-items:stretch">' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
          '<div><div class="lbl">Overall country score</div><div style="font-size:44px;font-weight:700;line-height:1.05;letter-spacing:-.03em;margin-top:4px">' + esc(latestOverall.Score) + '<span style="font-size:20px;color:var(--mute);font-weight:500"> / 5.0</span></div></div>' +
          '<span class="chip srcd">Sourced · ' + esc(T.fmtDate(latestDate)) + '</span></div>' +
        '<p style="margin:0;font-size:13.5px;color:var(--ink2);line-height:1.5">' + esc(latestOverall.Reason) + '</p>' +
        '<div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--line)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="lbl">Score trajectory</span><span class="chip ill">Jul–Nov: Illustrative · Dec: Sourced</span></div>' +
          buildHistorySvg(history) +
        '</div></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="lbl">5 weighted pillars (all Sourced · ' + esc(T.fmtDate(latestDate)) + ')</div>' +
        latestParts.map(function (p) {
          var sc = parseFloat(p.Score) || 0;
          var pct = Math.min(100, Math.round((sc / 5) * 100));
          var cls = sc >= 4 ? 'ok' : (sc >= 3 ? '' : 'warn');
          return '<div>' +
            '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px">' +
              '<b style="font-size:14px">' + esc(p.Part) + '</b>' +
              '<span class="mono" style="font-weight:700;font-size:13.5px">' + sc.toFixed(1) + ' / 5</span></div>' +
            '<div class="bar-track" style="margin-bottom:4px"><div class="bar-fill ' + cls + '" style="width:' + pct + '%"></div></div>' +
            '<div style="font-size:12.5px;color:var(--ink2)">' + esc(p.Reason) + '</div></div>';
        }).join('') +
      '</div></div></div>';

    /* 15.2 Priority Commercial Action Board */
    h += '<div class="sec"><div class="sec-hd"><h2>15.2 Commercial action board — who to call &amp; what to bid</h2><p>Live synthesis of open M&amp;E pursuits, imminent public tenders, and engineering hooks</p></div>' +
      '<div class="cards-2">' +
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div class="lbl">Top 5 project pursuits</div><a href="opportunities.html" style="font-size:12.5px">All 10 in Tab 13 →</a></div>' +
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
          return '<div style="padding:8px 10px;border:1px solid var(--line);border-radius:5px;display:flex;justify-content:space-between;gap:8px;align-items:center">' +
            '<div><div style="font-weight:600;font-size:13.5px">' + esc(t.Title) + '</div>' +
            '<div style="font-size:12px;color:var(--mute)">' + esc(t.Buyer) + '</div></div>' +
            '<span class="chip ' + (d != null && d <= 10 ? 'err' : 'warn') + '">' + (d != null && d >= 0 ? d + 'd left' : T.fmtDate(t.Closes)) + '</span></div>';
        }).join('') +
        '<div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--line)">' +
          '<div class="lbl" style="margin-bottom:6px">High-value BD talking points for Spain calls</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<a class="chip lnk" href="policy.html">RD 1032/2026: PUE ≤ 1.25 &amp; BESS →</a>' +
            '<a class="chip lnk" href="risks.html">Waterless cooling vs Aragón scrutiny →</a>' +
            '<a class="chip lnk" href="clients.html">Open M&amp;E developers (Tab 7) →</a>' +
          '</div></div></div></div></div>';

    /* 15.3 Live Spain & EMEA Market Signals (from register.json news-*) */
    h += '<div class="sec"><div class="sec-hd"><div><h2>15.3 Live EMEA &amp; Spain market signals</h2><p>Fed automatically from the daily EMEA News pipeline — click any signal for Quick Read or Teams copy</p></div>' +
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
        return '<div class="icard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="chip ' + (n.Impact === 'High' ? 'brand' : 'info') + '">' + esc(n.Impact || 'Medium') + ' impact</span>' +
          (n.Country ? '<span class="chip">' + esc(n.Country) + '</span>' : '') +
          (n.Sector ? '<span class="chip">' + esc(n.Sector) + '</span>' : '') + '</div>' +
          '<span class="mono" style="font-size:11px;color:var(--mute)">' + esc(T.fmtDate(n.Date)) + '</span></div>' +
          '<h3>' + esc(n.Headline) + '</h3>' +
          '<p>' + esc(n.Summary) + '</p>' +
          (n['Why it matters'] ? '<div style="background:#F8F5FF;border-left:3px solid var(--brand);padding:8px 10px;border-radius:0 5px 5px 0;font-size:12.5px;color:#231438"><b>Why it matters for Ethos:</b> ' + esc(n['Why it matters']) + '</div>' : '') +
          '<div class="icard-foot"><span>' + esc(n['Source publisher'] || '') + '</span>' +
          '<div style="display:flex;gap:6px">' +
          '<button type="button" class="sbtn" data-copy-nws="' + esc(n['News ID']) + '">Copy brief</button>' +
          '<button type="button" class="sbtn" data-open-nws="' + esc(n['News ID']) + '">Quick read</button>' +
          '</div></div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    root.innerHTML = h;
    bindEvents(latestParts, filteredNews);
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

  function bindEvents(latestParts, filteredNews) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value; render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    [].forEach.call(document.querySelectorAll('[data-ns]'), function (b) {
      b.addEventListener('click', function () { state.newsScope = b.getAttribute('data-ns'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-imp]'), function (b) {
      b.addEventListener('click', function () { state.impact = b.getAttribute('data-imp'); render(); });
    });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state = { newsScope: 'all', impact: 'all', q: '' }; render(); });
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
      filteredNews.forEach(function (n) { rows.push(['Signal', n['News ID'], n.Impact, n.Date, n.Headline + ' — ' + (n['Why it matters'] || ''), n.Country, n['Source URL']]); });
      T.downloadCsv('ethos-spain-commercial-plan.csv', ['Type','Item','Score / Impact','Date','Detail','Status / Country','URL'], rows);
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
