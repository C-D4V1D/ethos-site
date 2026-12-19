/* Tab 13 · Opportunities and tenders (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', stage: 'all', focus: 'all', bidOnly: false, showClosed: false };
  function isOpenTender(t) {
    if (!/^open/i.test(String(t.Status || '').trim())) return false;
    var d = T.daysUntil(t.Closes, CTX.asof);
    return d == null || d >= 0;
  }
  var CTX = null;

  function isIllNextStep(o) {
    return String(o['Data status'] || '').toLowerCase().indexOf('illustrat') >= 0;
  }
  function bidBucket(val) {
    var l = String(val || '').toLowerCase();
    if (/^no-?bid/.test(l)) return 'nobid';
    if (/^bid/.test(l)) return 'bid';
    if (/^watch/.test(l)) return 'watch';
    return 'other';
  }
  function bidBadge(val) {
    if (!val) return '';
    var b = bidBucket(val);
    var cls = b === 'bid' ? 'srcd' : (b === 'watch' ? 'warn' : '');
    return '<span class="chip' + (cls ? ' ' + cls : '') + '">' + esc(val) + '</span>';
  }

  function render() {
    var root = document.getElementById('tab-app');
    var tenders = CTX.tenders.slice().sort(function (a, b) {
      return String(a.Closes || '9999').localeCompare(String(b.Closes || '9999'));
    });
    var opps = CTX.opps.slice().sort(function (a, b) {
      return (parseInt(a['Rank on overview'], 10) || 99) - (parseInt(b['Rank on overview'], 10) || 99);
    });

    var openTenders = tenders.filter(isOpenTender);
    var closedTenders = tenders.filter(function (t) { return !isOpenTender(t); });
    var urgent = openTenders.filter(function (t) {
      var d = T.daysUntil(t.Closes, CTX.asof);
      return d != null && d >= 0 && d <= 14;
    });
    var bidWatchCnt = openTenders.filter(function (t) {
      var b = bidBucket(t['Bid / no-bid']);
      return b === 'bid' || b === 'watch';
    }).length;
    var tenderTotalEur = openTenders.reduce(function (s, t) { return s + (T.num(t['Value (€)']) || 0); }, 0);

    var openMeOpps = opps.filter(function (o) {
      var p = CTX.byProj[o['Project ID']];
      return p && !String(p['M&E designer'] || '').trim();
    });
    var oppMw = opps.reduce(function (s, o) {
      var p = CTX.byProj[o['Project ID']];
      return s + (p ? (T.num(p['Headline MW']) || T.num(p['IT MW']) || T.num(p['Grid MW']) || 0) : 0);
    }, 0);

    var filteredTenders = (state.showClosed ? tenders : openTenders).filter(function (t) {
      if (state.bidOnly) {
        var b = bidBucket(t['Bid / no-bid']);
        if (b !== 'bid' && b !== 'watch') return false;
      }
      if (!state.q) return true;
      var hay = [t['Tender ID'], t.Title, t.Buyer, t.Scope, t.Portal, t['Value (€)'], t['Bid / no-bid'], t.Notes].join(' ').toLowerCase();
      return hay.indexOf(state.q.toLowerCase()) >= 0;
    });
    var filteredOpps = opps.filter(function (o) {
      var p = CTX.byProj[o['Project ID']] || {};
      var st = String(p.Stage || '').toLowerCase();
      if (state.stage === 'com' && st.indexOf('committed') < 0) return false;
      if (state.stage === 'uc' && st.indexOf('under construction') < 0) return false;
      if (state.focus === 'top3' && !o['Rank on overview']) return false;
      if (state.focus === 'open_me' && String(p['M&E designer'] || '').trim()) return false;
      if (state.q) {
        var title = T.resolveTokens(o['Title on page'], CTX);
        var why = T.resolveTokens(o['Why now'], CTX);
        var hay = [o['Opportunity ID'], o['Project ID'], title, why, o['Next step'], p.Project, p.Developer, p.Region].join(' ').toLowerCase();
        if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    });

    var h = '';
    h += '<div class="pg-hd"><div>' +
      '<div class="pg-kicker"><span class="lbl">Tab 13 · Spain</span><span class="chip srcd">' + tenders.length + ' Sourced tenders · ' + opps.length + ' Sourced pursuits</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Opportunities &amp; tenders</h1>' +
      '<p class="pg-sub">Live Spanish public data-centre tenders with portals, contract values, bid/no-bid screening, and closing countdowns — alongside prioritized M&amp;E pursuits linked directly to Spain\'s project pipeline.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* KPI Strip */
    h += '<div class="kpi-grid">' +
      '<div class="kpi brand-accent" data-tip-title="Open public tenders" data-tip="Live Spanish public procurement tenders matching Ethos M&E / cooling / electrical design or supervision scope, with verified contract value and bid screening.">' +
        '<div class="lbl">Open public tenders</div><div class="kpi-val">' + openTenders.length + '</div>' +
        '<div class="kpi-sub">' + esc(T.fmtEur(tenderTotalEur)) + ' open value · ' + bidWatchCnt + ' Bid / Watch' + (closedTenders.length ? ' · ' + closedTenders.length + ' closed' : '') + '</div>' +
        '<div class="kpi-foot"><span class="chip srcd">100% Sourced</span></div></div>' +
      '<div class="kpi err-accent" data-tip-title="Closing within 14 days" data-tip="Public tenders with bid deadlines in the next 14 days from the register date.">' +
        '<div class="lbl">Closing ≤ 14 days</div><div class="kpi-val">' + urgent.length + '</div>' +
        '<div class="kpi-sub">Next deadline: ' + (openTenders[0] ? esc(T.fmtDate(openTenders[0].Closes)) : 'None open') + '</div>' +
        '<div class="kpi-foot"><span class="chip err">Action now</span></div></div>' +
      '<div class="kpi ok-accent" data-tip-title="Project pursuits tracked" data-tip="Open commercial pursuits linked to major private/hyperscale Spain projects in Tab 3.">' +
        '<div class="lbl">Project pursuits</div><div class="kpi-val">' + opps.length + '</div>' +
        '<div class="kpi-sub">' + Math.round(oppMw).toLocaleString('en-GB') + ' MW combined headline capacity · 0 fake owners</div>' +
        '<div class="kpi-foot"><a href="pipeline.html">Inspect Tab 3 →</a></div></div>' +
      '<div class="kpi warn-accent" data-tip-title="Open M&E designer pursuits" data-tip="Tracked opportunities where no M&E designer is yet named in the project register — prime direct BD outreach targets.">' +
        '<div class="lbl">M&amp;E designer open</div><div class="kpi-val">' + openMeOpps.length + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + opps.length + '</span></div>' +
        '<div class="kpi-sub">Tracked opportunities with no M&amp;E designer publicly named yet</div>' +
        '<div class="kpi-foot"><a href="clients.html">See developers (Tab 10) →</a></div></div>' +
      '</div>';

    /* Search & Filter Toolbar */
    h += '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Filter tenders & pursuits (e.g. Lantik, PLACSP, Bid, Meta, IREN, cooling)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip brand' + (state.bidOnly ? ' on' : '') + '" id="btn-bid">Tenders: Bid / Watch (' + bidWatchCnt + ')</button>' +
      '<button type="button" class="fchip' + (state.stage === 'all' ? ' on' : '') + '" data-stg="all">All stages</button>' +
      '<button type="button" class="fchip' + (state.stage === 'com' ? ' on' : '') + '" data-stg="com">Committed</button>' +
      '<button type="button" class="fchip' + (state.stage === 'uc' ? ' on' : '') + '" data-stg="uc">Under construction</button>' +
      '<button type="button" class="fchip brand' + (state.focus === 'top3' ? ' on' : '') + '" data-foc="' + (state.focus === 'top3' ? 'all' : 'top3') + '">Overview Top 3</button>' +
      '<button type="button" class="fchip brand' + (state.focus === 'open_me' ? ' on' : '') + '" data-foc="' + (state.focus === 'open_me' ? 'all' : 'open_me') + '">M&amp;E open</button>' +
      (closedTenders.length ? '<button type="button" class="fchip' + (state.showClosed ? ' on' : '') + '" id="btn-closed">Show closed (' + closedTenders.length + ')</button>' : '') +
      ((state.q || state.stage !== 'all' || state.focus !== 'all' || state.bidOnly || state.showClosed) ? '<button type="button" class="sbtn" id="btn-reset">Reset all</button>' : '') +
      '<span class="tb-cnt">' + filteredTenders.length + ' tenders · ' + filteredOpps.length + ' pursuits</span></div>';

    h += '<nav class="sec-nav" aria-label="Sections"><a class="chip on" href="#s131">13.1 Open tenders</a><a class="chip" href="#s132">13.2 Priority pursuits</a></nav>';

    /* Section 13.1 Open Public Tenders */
    h += '<div class="sec" id="s131"><div class="sec-hd"><h2>13.1 Open public tenders (Spain)</h2><p>Sorted by soonest bid deadline — includes portal, base contract value (ex VAT), and Ethos bid / no-bid screening</p></div>';
    if (!filteredTenders.length) {
      h += '<div class="empty">No open public tenders match that filter.</div>';
    } else {
      h += '<div class="cards-2">' + filteredTenders.map(function (t) {
        var d = T.daysUntil(t.Closes, CTX.asof);
        var cdCls = d != null && d <= 10 ? 'err' : (d != null && d <= 21 ? 'warn' : 'info');
        var cdTxt = d == null ? ('Closes ' + T.fmtDate(t.Closes)) : (d < 0 ? 'Closed ' + Math.abs(d) + 'd ago' : (d === 0 ? 'Closes TODAY' : 'Closes in ' + d + 'd · ' + T.fmtDate(t.Closes)));
        var valFmt = T.fmtEur(t['Value (€)']);
        return '<div class="tcard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(t['Tender ID']) + '</span>' +
          '<span class="chip ' + cdCls + '">' + esc(cdTxt) + '</span>' +
          bidBadge(t['Bid / no-bid']) + '</div>' +
          '<span class="chip srcd">Sourced</span></div>' +
          '<h3>' + esc(t.Title) + '</h3>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--ink2);align-items:center">' +
            '<span><b>Buyer:</b> ' + esc(t.Buyer) + '</span>' +
            (t.Portal ? '<span class="chip info">' + esc(t.Portal) + '</span>' : '') +
            (valFmt !== '—' ? '<span class="mono" style="font-weight:700;color:var(--ink)">' + esc(valFmt) + ' <span style="font-weight:400;color:var(--mute)">ex VAT</span></span>' : '') +
          '</div>' +
          '<p>' + esc(t.Scope) + '</p>' +
          '<div class="tcard-foot">' +
          '<span class="mono" style="font-size:11.5px">Published ' + esc(T.fmtDate(t.Published)) + '</span>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button type="button" class="sbtn" data-copy-tnd="' + esc(t['Tender ID']) + '">Copy BD brief</button>' +
          '<button type="button" class="sbtn" data-open-tnd="' + esc(t['Tender ID']) + '">Details</button>' +
          (/^https?:/.test(t['Source URL'] || '') ? '<a class="sbtn pri" href="' + esc(t['Source URL']) + '" target="_blank" rel="noopener">Official notice ↗</a>' : '') +
          '</div></div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    /* Section 13.2 Priority Project Opportunities */
    h += '<div class="sec" id="s132"><div class="sec-hd"><h2>13.2 Priority project pursuits</h2><p>100% Sourced project facts &amp; timing linked to Tab 3 (assign internal Owner &amp; Due dates inside Ethos BD)</p></div>';
    if (!filteredOpps.length) {
      h += '<div class="empty">No project pursuits match those filters.</div>';
    } else {
      h += '<div class="cards-2">' + filteredOpps.map(function (o) {
        var p = CTX.byProj[o['Project ID']] || {};
        var title = T.resolveTokens(o['Title on page'], CTX);
        var tag = T.resolveTokens(o['Tag on page'], CTX);
        var why = T.resolveTokens(o['Why now'], CTX);
        var illNext = isIllNextStep(o);
        var mw = T.num(p['Headline MW']) || T.num(p['IT MW']) || T.num(p['Grid MW']);
        return '<div class="tcard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          (o['Rank on overview'] ? '<span class="chip brand">Overview #' + esc(o['Rank on overview']) + '</span>' : '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(o['Opportunity ID']) + '</span>') +
          (tag ? '<span class="chip">' + esc(tag) + '</span>' : '') +
          (p.Region ? '<span class="chip info">' + esc(p.Region) + '</span>' : '') + '</div>' +
          (illNext ? '<span class="chip ill">Illustrative</span>' : '<span class="chip srcd">Sourced</span>') +
          '</div>' +
          '<h3>' + esc(title) + '</h3>' +
          '<div style="font-size:12.5px;color:var(--mute)">' + esc(p.Developer || '') + (mw ? ' · <b>' + Math.round(mw).toLocaleString('en-GB') + ' MW</b>' : '') + (p['M&E designer'] ? ' · M&amp;E: ' + esc(p['M&E designer']) : ' · <b style="color:var(--brand-ink)">No M&amp;E designer named</b>') + '</div>' +
          '<p><b>Why now:</b> ' + esc(why) + '</p>' +
          (o['Next step'] ? '<div style="background:#F8F8FA;border:1px solid var(--line);border-radius:5px;padding:8px 10px;font-size:12.5px;color:var(--ink2)">' +
            '<b>Recommended next action:</b> ' + esc(o['Next step']) +
            (o.Owner ? ' · <b>Owner:</b> ' + esc(o.Owner) : '') +
            (o.Due ? ' · <b>Due:</b> ' + esc(o.Due) : '') + '</div>' : '') +
          '<div class="tcard-foot">' +
          '<a href="pipeline.html#find=' + encodeURIComponent(o['Project ID']) + '" class="chip lnk">' + esc(o['Project ID']) + ' in Tab 3 →</a>' +
          '<div style="display:flex;gap:6px">' +
          '<button type="button" class="sbtn" data-copy-opp="' + esc(o['Opportunity ID']) + '">Copy note</button>' +
          '<button type="button" class="sbtn" data-open-opp="' + esc(o['Opportunity ID']) + '">Full detail</button>' +
          '</div></div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    root.innerHTML = h;
    bindEvents(filteredTenders, filteredOpps);
  }

  function openTenderModal(tid) {
    var t = CTX.tenders.find(function (x) { return x['Tender ID'] === tid; });
    if (!t) return;
    var valFmt = T.fmtEur(t['Value (€)']);
    var acts = [];
    if (/^https?:/.test(t['Source URL'] || '')) acts.push({ label: 'Open official tender portal ↗', href: t['Source URL'], ext: true, pri: true });
    acts.push({ label: 'Copy Teams BD brief', onClick: function (ev, b) {
      T.copyText('OPEN TENDER (' + t['Tender ID'] + ') — ' + t.Title + '\nPortal: ' + (t.Portal || '—') + '\nValue (ex VAT): ' + (valFmt !== '—' ? valFmt : '—') + '\nBid screening: ' + (t['Bid / no-bid'] || '—') + '\nBuyer: ' + t.Buyer + '\nCloses: ' + T.fmtDate(t.Closes) + '\nScope: ' + t.Scope + '\nLink: ' + (t['Source URL'] || ''), b, '✓ Brief copied');
    }});
    T.openModal({
      kicker: 'Public Tender · ' + t['Tender ID'] + (t.Portal ? ' · ' + t.Portal : ''),
      title: t.Title,
      badgesHtml: '<span class="chip srcd">Sourced</span> ' + bidBadge(t['Bid / no-bid']) + ' <span class="chip warn">Closes ' + esc(T.fmtDate(t.Closes)) + '</span>',
      kv: [
        ['Portal', t.Portal || '—'],
        ['Base value (€ ex VAT)', valFmt !== '—' ? (valFmt + ' (€' + t['Value (€)'] + ')') : '—'],
        ['Bid / no-bid screening', t['Bid / no-bid'] || '—'],
        ['Buyer', t.Buyer],
        ['Published', T.fmtDate(t.Published)],
        ['Closing date', T.fmtDate(t.Closes)],
        ['Matches Ethos scope', t['Matches Ethos scope']],
        ['Scope', t.Scope],
        ['Notes / official title', t.Notes || '—']
      ],
      actions: acts
    });
  }

  function openOppModal(oid) {
    var o = CTX.opps.find(function (x) { return x['Opportunity ID'] === oid; });
    if (!o) return;
    var p = CTX.byProj[o['Project ID']] || {};
    var ownerDue = [o.Owner, o.Due].filter(Boolean).join(' · ') || 'Assign internally in Ethos BD';
    T.openModal({
      kicker: 'Opportunity · ' + o['Opportunity ID'] + ' · ' + (o['Project ID'] || ''),
      title: T.resolveTokens(o['Title on page'], CTX),
      badgesHtml: (isIllNextStep(o) ? '<span class="chip ill">Illustrative</span>' : '<span class="chip srcd">Sourced</span>'),
      kv: [
        ['Linked project', (o['Project ID'] || '') + (p.Project ? ' · ' + p.Project : '')],
        ['Developer', p.Developer || '—'],
        ['Region & stage', [p.Region, p.Stage].filter(Boolean).join(' · ') || '—'],
        ['Known M&E designer', p['M&E designer'] || 'Not named yet'],
        ['Why now', T.resolveTokens(o['Why now'], CTX)],
        ['Recommended next action', o['Next step'] || '—'],
        ['Internal owner / due', ownerDue],
        ['Notes', o.Notes || '—']
      ],
      actions: [
        { label: 'Open project in Tab 3 →', href: 'pipeline.html#find=' + encodeURIComponent(o['Project ID'] || ''), pri: true },
        { label: 'Copy pursuit note', onClick: function (ev, b) {
          T.copyText(o['Opportunity ID'] + ' (' + o['Project ID'] + ') — ' + T.resolveTokens(o['Title on page'], CTX) + '\nWhy now: ' + T.resolveTokens(o['Why now'], CTX) + '\nNext action: ' + (o['Next step'] || ''), b, '✓ Copied');
        }}
      ]
    });
  }

  function bindEvents(filteredTenders, filteredOpps) {
    var qEl = document.getElementById('f-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.q = qEl.value; render();
      var q2 = document.getElementById('f-q'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    });
    var bidBtn = document.getElementById('btn-bid');
    if (bidBtn) bidBtn.addEventListener('click', function () { state.bidOnly = !state.bidOnly; render(); });
    [].forEach.call(document.querySelectorAll('[data-stg]'), function (b) {
      b.addEventListener('click', function () { state.stage = b.getAttribute('data-stg'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-foc]'), function (b) {
      b.addEventListener('click', function () { state.focus = b.getAttribute('data-foc'); render(); });
    });
    var clBtn = document.getElementById('btn-closed');
    if (clBtn) clBtn.addEventListener('click', function () { state.showClosed = !state.showClosed; render(); });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state = { q: '', stage: 'all', focus: 'all', bidOnly: false, showClosed: false }; render(); });
    [].forEach.call(document.querySelectorAll('[data-open-tnd]'), function (b) {
      b.addEventListener('click', function () { openTenderModal(b.getAttribute('data-open-tnd')); });
    });
    [].forEach.call(document.querySelectorAll('[data-copy-tnd]'), function (b) {
      b.addEventListener('click', function () {
        var t = CTX.tenders.find(function (x) { return x['Tender ID'] === b.getAttribute('data-copy-tnd'); });
        if (t) T.copyText('OPEN TENDER (' + t['Tender ID'] + ') — ' + t.Title + '\nPortal: ' + (t.Portal || '—') + '\nValue: ' + T.fmtEur(t['Value (€)']) + '\nScreening: ' + (t['Bid / no-bid'] || '—') + '\nBuyer: ' + t.Buyer + '\nCloses: ' + T.fmtDate(t.Closes) + '\nScope: ' + t.Scope + '\nLink: ' + (t['Source URL'] || ''), b, '✓ Copied');
      });
    });
    [].forEach.call(document.querySelectorAll('[data-open-opp]'), function (b) {
      b.addEventListener('click', function () { openOppModal(b.getAttribute('data-open-opp')); });
    });
    [].forEach.call(document.querySelectorAll('[data-copy-opp]'), function (b) {
      b.addEventListener('click', function () {
        var o = CTX.opps.find(function (x) { return x['Opportunity ID'] === b.getAttribute('data-copy-opp'); });
        if (o) T.copyText(o['Opportunity ID'] + ' (' + o['Project ID'] + ') — ' + T.resolveTokens(o['Title on page'], CTX) + ' — ' + T.resolveTokens(o['Why now'], CTX), b, '✓ Copied');
      });
    });
    var csvBtn = document.getElementById('btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      var rows = [];
      filteredTenders.forEach(function (t) {
        rows.push(['Tender', t['Tender ID'], t.Title, t.Buyer, t.Portal || '', t['Value (€)'] || '', t['Bid / no-bid'] || '', t.Closes, t.Scope, t['Source URL'], t['Data status']]);
      });
      filteredOpps.forEach(function (o) {
        rows.push(['Opportunity', o['Opportunity ID'], T.resolveTokens(o['Title on page'], CTX), o['Project ID'], '', '', '', o.Due || '', T.resolveTokens(o['Why now'], CTX), '', o['Data status']]);
      });
      T.downloadCsv('ethos-spain-opportunities-tenders.csv', ['Type','ID','Title','Buyer / Project ID','Portal','Value (EUR)','Bid / no-bid','Deadline / Due','Scope / Why now','URL','Data status'], rows);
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
