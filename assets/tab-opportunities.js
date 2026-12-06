/* Tab 13 · Opportunities and tenders (Spain) */
(function () {
  var T = window.EthosTab, esc = T.esc;
  var state = { q: '', stage: 'all', focus: 'all' };
  var CTX = null;

  function isIllNextStep(o) {
    return String(o['Data status'] || '').toLowerCase().indexOf('illustrative') >= 0;
  }

  function render() {
    var root = document.getElementById('tab-app');
    var tenders = CTX.tenders.slice().sort(function (a, b) {
      return String(a.Closes || '9999').localeCompare(String(b.Closes || '9999'));
    });
    var urgent = tenders.filter(function (t) {
      var d = T.daysUntil(t.Closes, CTX.asof);
      return d != null && d >= 0 && d <= 14;
    });
    var opps = CTX.opps.slice().sort(function (a, b) {
      var ra = parseInt(a['Rank on overview'], 10) || 99;
      var rb = parseInt(b['Rank on overview'], 10) || 99;
      return ra - rb;
    });

    var oppMw = opps.reduce(function (sum, o) {
      var p = CTX.byProj[o['Project ID']];
      var mw = p ? (T.num(p['Headline MW']) || T.num(p['IT MW']) || T.num(p['Grid MW']) || 0) : 0;
      return sum + mw;
    }, 0);
    var openMeOpps = opps.filter(function (o) {
      var p = CTX.byProj[o['Project ID']];
      return p && !String(p['M&E designer'] || '').trim();
    });

    var filteredTenders = tenders.filter(function (t) {
      if (!state.q) return true;
      var hay = [t['Tender ID'], t.Title, t.Buyer, t.Scope, t.Notes, t.Closes].join(' ').toLowerCase();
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
      '<div class="pg-kicker"><span class="lbl">Tab 13 · Spain</span><span class="chip srcd">' + tenders.length + ' Sourced public tenders · ' + opps.length + ' Project pursuits</span>' +
      '<span class="upd"><i class="ud"></i>Updated ' + esc(T.fmtDate(CTX.asof)) + '</span></div>' +
      '<h1>Opportunities &amp; tenders</h1>' +
      '<p class="pg-sub">Live Spanish public data-centre tenders with closing countdowns, alongside prioritized M&amp;E pursuit opportunities linked directly to Spain\'s project pipeline.</p>' +
      '</div><div class="pg-acts">' +
      '<button type="button" class="sbtn" onclick="ethosCopyViewLink(event)">Copy view link</button>' +
      '<button type="button" class="sbtn pri" id="btn-csv">Download CSV</button>' +
      '</div></div>';

    /* KPI Strip */
    h += '<div class="kpi-grid">' +
      '<div class="kpi brand-accent" data-tip-title="Open public tenders" data-tip="Live Spanish public procurement tenders matching Ethos M&E / cooling / electrical design or supervision scope.">' +
        '<div class="lbl">Open public tenders</div><div class="kpi-val">' + tenders.length + '</div>' +
        '<div class="kpi-sub">100% sourced from Spanish public portals · all match Ethos scope</div>' +
        '<div class="kpi-foot"><span class="chip srcd">Sourced</span></div></div>' +
      '<div class="kpi err-accent" data-tip-title="Closing within 14 days" data-tip="Public tenders with bid deadlines in the next 14 days from the register date.">' +
        '<div class="lbl">Closing ≤ 14 days</div><div class="kpi-val">' + urgent.length + '</div>' +
        '<div class="kpi-sub">Next deadline: ' + (tenders[0] ? esc(T.fmtDate(tenders[0].Closes)) : '—') + '</div>' +
        '<div class="kpi-foot"><span class="chip err">Action now</span></div></div>' +
      '<div class="kpi ok-accent" data-tip-title="Project pursuits tracked" data-tip="Open commercial pursuits linked to major private/hyperscale Spain projects in Tab 3.">' +
        '<div class="lbl">Project pursuits</div><div class="kpi-val">' + opps.length + '</div>' +
        '<div class="kpi-sub">' + Math.round(oppMw).toLocaleString('en-GB') + ' MW combined headline capacity across linked projects</div>' +
        '<div class="kpi-foot"><a href="pipeline.html">Inspect Tab 3 →</a></div></div>' +
      '<div class="kpi warn-accent" data-tip-title="Open M&E designer pursuits" data-tip="Tracked opportunities where no M&E designer is yet named in the project register — prime direct BD outreach targets.">' +
        '<div class="lbl">M&amp;E designer open</div><div class="kpi-val">' + openMeOpps.length + ' <span style="font-size:15px;font-weight:500;color:var(--mute)">of ' + opps.length + '</span></div>' +
        '<div class="kpi-sub">Tracked opportunities with no M&amp;E designer publicly named yet</div>' +
        '<div class="kpi-foot"><a href="clients.html">See developers (Tab 7) →</a></div></div>' +
      '</div>';

    /* Search & Filter Toolbar */
    h += '<div class="toolbar">' +
      '<input type="search" class="tb-in" id="f-q" placeholder="Filter tenders and pursuits (e.g. Lantik, Guardia Civil, Meta, IREN, Bilbao, cooling)..." value="' + esc(state.q) + '">' +
      '<button type="button" class="fchip' + (state.stage === 'all' ? ' on' : '') + '" data-stg="all">All stages</button>' +
      '<button type="button" class="fchip' + (state.stage === 'com' ? ' on' : '') + '" data-stg="com">Committed</button>' +
      '<button type="button" class="fchip' + (state.stage === 'uc' ? ' on' : '') + '" data-stg="uc">Under construction</button>' +
      '<button type="button" class="fchip brand' + (state.focus === 'top3' ? ' on' : '') + '" data-foc="' + (state.focus === 'top3' ? 'all' : 'top3') + '">Overview Top 3</button>' +
      '<button type="button" class="fchip brand' + (state.focus === 'open_me' ? ' on' : '') + '" data-foc="' + (state.focus === 'open_me' ? 'all' : 'open_me') + '">M&amp;E open</button>' +
      ((state.q || state.stage !== 'all' || state.focus !== 'all') ? '<button type="button" class="sbtn" id="btn-reset">Reset all</button>' : '') +
      '<span class="tb-cnt">' + filteredTenders.length + ' tenders · ' + filteredOpps.length + ' pursuits</span></div>';

    /* Section 13.1 Open Public Tenders */
    h += '<div class="sec"><div class="sec-hd"><h2>13.1 Open public tenders (Spain)</h2><p>Sorted by soonest bid deadline — click Copy brief to share straight to Teams or email</p></div>';
    if (!filteredTenders.length) {
      h += '<div class="empty">No open public tenders match that search.</div>';
    } else {
      h += '<div class="cards-2">' + filteredTenders.map(function (t) {
        var d = T.daysUntil(t.Closes, CTX.asof);
        var cdCls = d != null && d <= 10 ? 'err' : (d != null && d <= 21 ? 'warn' : 'info');
        var cdTxt = d == null ? ('Closes ' + T.fmtDate(t.Closes)) : (d < 0 ? 'Closed ' + Math.abs(d) + 'd ago' : (d === 0 ? 'Closes TODAY' : 'Closes in ' + d + ' days · ' + T.fmtDate(t.Closes)));
        return '<div class="icard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(t['Tender ID']) + '</span>' +
          '<span class="chip ' + cdCls + '">' + esc(cdTxt) + '</span>' +
          (t['Matches Ethos scope'] === 'Yes' ? '<span class="chip srcd">Ethos scope: Yes</span>' : '') + '</div>' +
          '<span class="chip srcd">Sourced</span></div>' +
          '<h3>' + esc(t.Title) + '</h3>' +
          '<div style="font-size:12.5px;color:var(--mute)"><b>Buyer:</b> ' + esc(t.Buyer) + '</div>' +
          '<p>' + esc(t.Scope) + '</p>' +
          '<div class="icard-foot">' +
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
    h += '<div class="sec"><div class="sec-hd"><h2>13.2 Priority project pursuits</h2><p>Linked directly to Spain\'s project register — internal next-step/owner placeholders are clearly badged Illustrative</p></div>';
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
        return '<div class="icard">' +
          '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
          (o['Rank on overview'] ? '<span class="chip brand">Overview #' + esc(o['Rank on overview']) + '</span>' : '<span class="mono" style="font-size:11.5px;color:var(--mute)">' + esc(o['Opportunity ID']) + '</span>') +
          (tag ? '<span class="chip">' + esc(tag) + '</span>' : '') +
          (p.Region ? '<span class="chip info">' + esc(p.Region) + '</span>' : '') + '</div>' +
          (illNext ? '<span class="chip ill" data-tip-title="Mixed data status" data-tip="The project facts and Why-now timing are grounded in the register; the internal Next step, Owner and Due fields are illustrative placeholders awaiting Ethos BD assignment.">Next step: Illustrative</span>' : '<span class="chip srcd">Sourced</span>') +
          '</div>' +
          '<h3>' + esc(title) + '</h3>' +
          '<div style="font-size:12.5px;color:var(--mute)">' + esc(p.Developer || '') + (mw ? ' · <b>' + Math.round(mw).toLocaleString('en-GB') + ' MW</b>' : '') + (p['M&E designer'] ? ' · M&amp;E: ' + esc(p['M&E designer']) : ' · <b style="color:var(--brand-ink)">No M&amp;E designer named</b>') + '</div>' +
          '<p><b>Why now:</b> ' + esc(why) + '</p>' +
          (o['Next step'] ? '<div style="background:#F8F8FA;border:1px ' + (illNext ? 'dashed #C6C6CE' : 'solid var(--line)') + ';border-radius:5px;padding:8px 10px;font-size:12.5px;color:var(--ink2)">' +
            '<b>Next step:</b> ' + esc(o['Next step']) + (o.Owner ? ' · <b>Owner:</b> ' + esc(o.Owner) : '') + (o.Due ? ' · <b>Due:</b> ' + esc(o.Due) : '') + '</div>' : '') +
          '<div class="icard-foot">' +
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
    var acts = [];
    if (/^https?:/.test(t['Source URL'] || '')) acts.push({ label: 'Open official tender portal ↗', href: t['Source URL'], ext: true, pri: true });
    acts.push({ label: 'Copy Teams BD brief', onClick: function (ev, b) {
      T.copyText('OPEN TENDER (' + t['Tender ID'] + ') — ' + t.Title + '\nBuyer: ' + t.Buyer + '\nCloses: ' + T.fmtDate(t.Closes) + '\nScope: ' + t.Scope + '\nLink: ' + (t['Source URL'] || ''), b, '✓ Brief copied');
    }});
    T.openModal({
      kicker: 'Public Tender · ' + t['Tender ID'],
      title: t.Title,
      badgesHtml: '<span class="chip srcd">Sourced</span> <span class="chip warn">Closes ' + esc(T.fmtDate(t.Closes)) + '</span>',
      kv: [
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
    T.openModal({
      kicker: 'Opportunity · ' + o['Opportunity ID'] + ' · ' + (o['Project ID'] || ''),
      title: T.resolveTokens(o['Title on page'], CTX),
      badgesHtml: (isIllNextStep(o) ? '<span class="chip ill">Next step/Owner: Illustrative</span>' : '<span class="chip srcd">Sourced</span>'),
      kv: [
        ['Linked project', (o['Project ID'] || '') + (p.Project ? ' · ' + p.Project : '')],
        ['Developer', p.Developer || '—'],
        ['Region & stage', [p.Region, p.Stage].filter(Boolean).join(' · ') || '—'],
        ['Known M&E designer', p['M&E designer'] || 'Not named yet'],
        ['Why now', T.resolveTokens(o['Why now'], CTX)],
        ['Next step', o['Next step'] || '—'],
        ['Owner / Due', [o.Owner, o.Due].filter(Boolean).join(' · ') || '—'],
        ['Notes', o.Notes || '—']
      ],
      actions: [
        { label: 'Open project in Tab 3 →', href: 'pipeline.html#find=' + encodeURIComponent(o['Project ID'] || ''), pri: true },
        { label: 'Copy pursuit note', onClick: function (ev, b) {
          T.copyText(o['Opportunity ID'] + ' (' + o['Project ID'] + ') — ' + T.resolveTokens(o['Title on page'], CTX) + '\nWhy now: ' + T.resolveTokens(o['Why now'], CTX) + '\nNext step: ' + (o['Next step'] || ''), b, '✓ Copied');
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
    [].forEach.call(document.querySelectorAll('[data-stg]'), function (b) {
      b.addEventListener('click', function () { state.stage = b.getAttribute('data-stg'); render(); });
    });
    [].forEach.call(document.querySelectorAll('[data-foc]'), function (b) {
      b.addEventListener('click', function () { state.focus = b.getAttribute('data-foc'); render(); });
    });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', function () { state = { q: '', stage: 'all', focus: 'all' }; render(); });
    [].forEach.call(document.querySelectorAll('[data-open-tnd]'), function (b) {
      b.addEventListener('click', function () { openTenderModal(b.getAttribute('data-open-tnd')); });
    });
    [].forEach.call(document.querySelectorAll('[data-copy-tnd]'), function (b) {
      b.addEventListener('click', function () {
        var t = CTX.tenders.find(function (x) { return x['Tender ID'] === b.getAttribute('data-copy-tnd'); });
        if (t) T.copyText('OPEN TENDER (' + t['Tender ID'] + ') — ' + t.Title + '\nBuyer: ' + t.Buyer + '\nCloses: ' + T.fmtDate(t.Closes) + '\nScope: ' + t.Scope + '\nLink: ' + (t['Source URL'] || ''), b, '✓ Copied');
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
        rows.push(['Tender', t['Tender ID'], t.Title, t.Buyer, t.Closes, t.Scope, t['Source URL'], t['Data status']]);
      });
      filteredOpps.forEach(function (o) {
        rows.push(['Opportunity', o['Opportunity ID'], T.resolveTokens(o['Title on page'], CTX), o['Project ID'], o.Due || '', T.resolveTokens(o['Why now'], CTX), '', o['Data status']]);
      });
      T.downloadCsv('ethos-spain-opportunities-tenders.csv', ['Type','ID','Title','Buyer / Project ID','Deadline / Due','Scope / Why now','URL','Data status'], rows);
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
