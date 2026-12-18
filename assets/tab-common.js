/* Shared data loader, template token resolver, modal evidence drawer, CSV export & sidebar helper for Spain Tabs 6, 7, 12, 13, 15 */
(function () {
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function fmtDate(iso) {
    var s = String(iso || '').trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return (+m[3]) + ' ' + MON[+m[2]-1] + ' ' + m[1];
    var m2 = /^(\d{4})-(\d{2})$/.exec(s);
    if (m2) return MON[+m2[2]-1] + ' ' + m2[1];
    return s;
  }
  function fmtDM(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '').trim());
    return m ? (+m[3]) + ' ' + MON[+m[2]-1] : fmtDate(iso);
  }
  function daysUntil(iso, refIso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '').trim());
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2]-1, +m[3]);
    var r = refIso && /^(\d{4})-(\d{2})-(\d{2})/.exec(refIso)
      ? Date.UTC(+refIso.slice(0,4), +refIso.slice(5,7)-1, +refIso.slice(8,10))
      : Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
    return Math.round((t - r) / 86400000);
  }
  function rowsOf(ch, prefix) {
    return Object.keys(ch || {}).filter(function (k) { return k.indexOf(prefix) === 0; }).sort()
      .reduce(function (acc, k) { return acc.concat(Array.isArray(ch[k]) ? ch[k] : []); }, []);
  }
  function num(v) {
    var x = parseFloat(String(v == null ? '' : v).replace(/[,\s€$m%]/gi, ''));
    return isFinite(x) ? x : null;
  }
  function fmtMw(v) {
    var x = num(v);
    if (x == null) return '—';
    return (x >= 100 || Math.abs(x - Math.round(x)) < 0.05 ? Math.round(x).toLocaleString('en-GB') : x.toFixed(1)) + ' MW';
  }
  function fmtEurM(v) {
    var x = num(v);
    if (x == null || x <= 0) return '—';
    if (x >= 1000) {
      var bn = x / 1000;
      return '€' + (bn >= 10 ? bn.toFixed(1) : bn.toFixed(2)).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') + 'bn';
    }
    return '€' + Math.round(x).toLocaleString('en-GB') + 'm';
  }
  function fmtEur(v) {
    var x = num(v);
    if (x == null || x <= 0) return '—';
    if (x >= 1e9) return '€' + (x / 1e9).toFixed(2).replace(/\.00$/, '') + 'bn';
    if (x >= 1e6) return '€' + (x / 1e6).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') + 'm';
    if (x >= 1e3) return '€' + Math.round(x / 1e3).toLocaleString('en-GB') + 'k';
    return '€' + Math.round(x).toLocaleString('en-GB');
  }

  /* Load register.json and build lookup maps */
  var _regP = null;
  function loadReg() {
    if (!_regP) {
      var loader = window.EthosReg ? window.EthosReg.core() : fetch('/data/core.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('register core HTTP ' + r.status);
        return r.json();
      });
      _regP = loader.then(function (d) {
        var ch = d.chunks || {};
        var projects = rowsOf(ch, 'rec-projects');
        var investments = rowsOf(ch, 'rec-investments');
        var figures = rowsOf(ch, 'rec-figures');
        var rules = rowsOf(ch, 'rec-policyrules');
        var accounts = rowsOf(ch, 'rec-accounts');
        var risks = rowsOf(ch, 'rec-risks');
        var trends = rowsOf(ch, 'rec-trends');
        var trenditems = rowsOf(ch, 'rec-trenditems');
        var deliveryfactors = rowsOf(ch, 'rec-deliveryfactors'), firms = rowsOf(ch, 'rec-firms');   // Tab 8 (18 Dec 2026)
        var marketseries = rowsOf(ch, 'rec-marketseries'), assumptions = rowsOf(ch, 'rec-assumptions');
        var tenders = rowsOf(ch, 'rec-tenders');
        var opps = rowsOf(ch, 'rec-opportunities');
        var scores = rowsOf(ch, 'rec-scores');
        var scorerubric = rowsOf(ch, 'rec-scorerubric');
        var eventsmedia = rowsOf(ch, 'rec-eventsmedia');
        var sources = rowsOf(ch, 'src-');
        var countries = rowsOf(ch, 'rec-countries');
        var news = rowsOf(ch, 'news-');
        var pagetext = rowsOf(ch, 'pagetext-');

        var byProj = {}, byFig = {}, byRule = {}, bySrc = {}, byPageText = {};
        projects.forEach(function (p) { if (p.ID) byProj[p.ID] = p; });
        figures.forEach(function (f) { if (f['Figure ID']) byFig[f['Figure ID']] = f; });
        rules.forEach(function (r) { if (r['Rule ID']) byRule[r['Rule ID']] = r; });
        sources.forEach(function (s) { if (s['Source ID']) bySrc[s['Source ID']] = s; });
        pagetext.forEach(function (pt) { if (pt['Text ID']) byPageText[pt['Text ID']] = pt; });
        var byAny = {};   // other register IDs usable in {ID.Field} tokens (Tab 8, 18 Dec 2026)
        marketseries.forEach(function (r) { if (r['Series ID']) byAny[r['Series ID']] = r; });
        deliveryfactors.forEach(function (r) { if (r['Factor ID']) byAny[r['Factor ID']] = r; });
        firms.forEach(function (r) { if (r['Firm ID']) byAny[r['Firm ID']] = r; });
        assumptions.forEach(function (r) { if (r['Assumption ID']) byAny[r['Assumption ID']] = r; });

        var ctx = {
          meta: d.meta || {},
          asof: (d.meta && d.meta.asof) || '',
          sheetUrl: (d.meta && d.meta.sheetUrl) || '',
          projects: projects, investments: investments, figures: figures, rules: rules,
          accounts: accounts, risks: risks, trends: trends, trenditems: trenditems, tenders: tenders, opps: opps,
          deliveryfactors: deliveryfactors, firms: firms, marketseries: marketseries, assumptions: assumptions,
          countries: countries, scores: scores, scorerubric: scorerubric, eventsmedia: eventsmedia, sources: sources, news: news, pagetext: pagetext,
          byProj: byProj, byFig: byFig, byRule: byRule, bySrc: bySrc, byPageText: byPageText, byAny: byAny, byEv: {},
          _srcLoaded: sources.length > 0, _evLoaded: false
        };
        if (window.Ethos && Ethos.fillAsof) Ethos.fillAsof(ctx.asof);
        return ctx;
      });
    }
    return _regP;
  }

  function ensureSources(ctx) {
    if (!ctx) return Promise.resolve(ctx);
    if (ctx._srcLoaded) return Promise.resolve(ctx);
    if (ctx._srcP) return ctx._srcP;
    var loader = window.EthosReg ? window.EthosReg.sources() : fetch('/data/sources.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('sources HTTP ' + r.status);
      return r.json();
    });
    ctx._srcP = loader.then(function (d) {
      var ch = (d && d.chunks) || {};
      var sources = rowsOf(ch, 'src-');
      ctx.sources = sources;
      ctx.bySrc = ctx.bySrc || {};
      sources.forEach(function (s) { if (s['Source ID']) ctx.bySrc[s['Source ID']] = s; });
      ctx._srcLoaded = true;
      return ctx;
    }).catch(function (e) {
      ctx._srcP = null;
      throw e;
    });
    return ctx._srcP;
  }

  /* Resolve live {ID.Field|fmt} tokens used in Risks, Opportunities, PageText */
  function resolveTokens(str, ctx) {
    if (!str) return '';
    return String(str).replace(/\{([^{}]+)\}/g, function (_, expr) {
      var parts = expr.split('|');
      var ref = parts[0].trim();
      var fmt = (parts[1] || '').trim();
      if (ref.indexOf('src:') === 0) {
        return fmt || ref.slice(4);
      }
      if (ref.indexOf('link:') === 0) {
        return fmt || ref.slice(5);
      }
      var dot = ref.indexOf('.');
      if (dot < 0) return expr;
      var id = ref.slice(0, dot).trim();
      var field = ref.slice(dot + 1).trim();
      var rec = ctx.byFig[id] || ctx.byRule[id] || ctx.byProj[id] || (ctx.byAny && ctx.byAny[id]);
      if (!rec) return '';
      var raw = rec[field];
      if (raw == null || String(raw).trim() === '') return 'not published';
      var s = String(raw).trim();
      if (fmt === 'GW1') {
        var n = num(s);
        if (n != null) return (n > 100 ? (n / 1000).toFixed(1) : n.toFixed(1)) + ' GW';
      }
      if (fmt === 'MW0') {
        var n2 = num(s);
        if (n2 != null) return Math.round(n2).toLocaleString('en-GB') + ' MW';
      }
      if (fmt === 'date') return fmtDate(s);
      if (fmt === 'dm') return fmtDM(s);
      if (fmt === 'pct') return s.indexOf('%') >= 0 ? s : s + '%';
      return s;
    });
  }

  function getPageText(id, ctx, fallback) {
    var rec = ctx && ctx.byPageText && ctx.byPageText[id];
    var txt = rec && String(rec['Current text'] || '').trim();
    if (!txt || /^Stored in/i.test(txt)) return fallback || '';
    return resolveTokens(txt, ctx);
  }

  /* Modal drawer (z-index 82, clamped top >= 76px) */
  var _scrim, _modal;
  function ensureModal() {
    if (_modal) return;
    _scrim = document.createElement('div');
    _scrim.className = 'ev-scrim';
    _scrim.addEventListener('click', closeModal);
    _modal = document.createElement('div');
    _modal.className = 'ev-modal';
    _modal.setAttribute('role', 'dialog');
    _modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(_scrim);
    document.body.appendChild(_modal);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && _modal.classList.contains('open')) closeModal();
    });
  }
  function openModal(opts) {
    ensureModal();
    _modal.classList.remove('ev-drawer');
    var h = '<div class="ev-mh"><div>' +
      (opts.kicker ? '<div class="lbl">' + esc(opts.kicker) + '</div>' : '') +
      '<h3>' + esc(opts.title || '') + '</h3></div>' +
      '<button type="button" class="ev-x" aria-label="Close">✕</button></div>';
    if (opts.badgesHtml) h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + opts.badgesHtml + '</div>';
    if (opts.bodyHtml) h += opts.bodyHtml;
    if (opts.kv && opts.kv.length) {
      h += '<dl class="ev-kv">' + opts.kv.filter(function (x) { return x[1] !== '' && x[1] != null; }).map(function (x) {
        return '<dt>' + esc(x[0]) + '</dt><dd>' + (x[2] ? x[1] : esc(x[1])) + '</dd>';
      }).join('') + '</dl>';
    }
    if (opts.quote) {
      h += '<div class="ev-q"><div class="lbl" style="margin-bottom:4px;color:var(--brand-ink)">Verified quote</div>' + esc(opts.quote) + '</div>';
    }
    if (opts.actions && opts.actions.length) {
      h += '<div class="ev-acts">' + opts.actions.map(function (a, i) {
        if (a.href) return '<a class="sbtn' + (a.pri ? ' pri' : '') + '" href="' + esc(a.href) + '"' + (a.ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(a.label) + '</a>';
        return '<button type="button" class="sbtn' + (a.pri ? ' pri' : '') + '" data-ev-act="' + i + '">' + esc(a.label) + '</button>';
      }).join('') + '</div>';
    }
    _modal.innerHTML = h;
    _modal.querySelector('.ev-x').addEventListener('click', closeModal);
    (opts.actions || []).forEach(function (a, i) {
      if (a.onClick) {
        var b = _modal.querySelector('[data-ev-act="' + i + '"]');
        if (b) b.addEventListener('click', function (ev) { a.onClick(ev, b); });
      }
    });
    _scrim.classList.add('open');
    _modal.classList.add('open');
    _modal.scrollTop = 0;
  }
  function closeModal() {
    if (_scrim) _scrim.classList.remove('open');
    if (_modal) _modal.classList.remove('open');
  }

  function openSourceModal(sid, ctx) {
    var s = ctx.bySrc[sid];
    if (!s && !ctx._srcLoaded) {
      openModal({ kicker: 'Source', title: sid, bodyHtml: '<p style="font-size:13.5px;color:var(--ink2)">Loading source ' + esc(sid) + '…</p>' });
      ensureSources(ctx).then(function () { openSourceModal(sid, ctx); }).catch(function () {
        openModal({ kicker: 'Source', title: sid, bodyHtml: '<p style="font-size:13.5px;color:var(--ink2)">Could not load source details for ' + esc(sid) + '.</p>', actions: [{ label: 'Open Tab 16 Sources →', href: 'sources.html' }] });
      });
      return;
    }
    if (!s) {
      openModal({ kicker: 'Source', title: sid, bodyHtml: '<p style="font-size:13.5px;color:var(--ink2)">Source record ' + esc(sid) + ' is not currently indexed in register.json.</p>', actions: [{ label: 'Open Tab 16 Sources →', href: 'sources.html' }] });
      return;
    }
    var acts = [];
    if (/^https?:/.test(s.URL || '')) acts.push({ label: 'Open source document ↗', href: s.URL, ext: true, pri: true });
    acts.push({ label: 'View in Tab 16 Sources →', href: 'sources.html#id=' + encodeURIComponent(sid) });
    openModal({
      kicker: 'Source · ' + sid + (s.Tier ? ' · ' + s.Tier : ''),
      title: s.Title || sid,
      kv: [
        ['Publisher', s.Publisher],
        ['Origin', s.Origin],
        ['Type', s['Source type']],
        ['Published', fmtDate(s['Date published'])],
        ['Accessed', fmtDate(s['Date accessed'])],
        ['Link status', s['Link status']],
        ['Used by', s['Used by (figure · where)']]
      ],
      quote: s.quote && s.quote[0] ? s.quote[0] : '',
      actions: acts
    });
  }

  /* Clean CSV download */
  function downloadCsv(filename, headers, rows) {
    function cell(v) {
      var s = String(v == null ? '' : v).replace(/\r?\n/g, ' ');
      return /[",]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var csv = '\uFEFF' + headers.map(cell).join(',') + '\n' + rows.map(function (r) { return r.map(cell).join(','); }).join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var u = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = u; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  }

  /* Copy plain text with button flash */
  function copyText(text, btn, okLabel) {
    function flash() {
      if (!btn) return;
      var orig = btn.getAttribute('data-orig') || btn.textContent;
      btn.setAttribute('data-orig', orig);
      btn.classList.add('ok');
      btn.textContent = okLabel || '✓ Copied';
      clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.classList.remove('ok'); btn.textContent = orig; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(flash).catch(function () {
        var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
        flash();
      });
    } else {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
      flash();
    }
  }

  /* Read query/hash find parameter (from Ctrl+K deep links) */
  function getDeepFind() {
    try {
      var sp = new URLSearchParams(location.search);
      if (sp.get('find')) return sp.get('find');
      if (sp.get('q')) return sp.get('q');
      if (location.hash) {
        var hp = new URLSearchParams(location.hash.replace(/^#/, ''));
        if (hp.get('find')) return hp.get('find');
        if (hp.get('id')) return hp.get('id');
      }
    } catch (e) {}
    return '';
  }


  function ensureEvidence(ctx) {
    if (!ctx) return Promise.resolve(ctx);
    if (ctx._evLoaded) return Promise.resolve(ctx);
    if (ctx._evP) return ctx._evP;
    var loader = window.EthosReg && EthosReg.evidence ? EthosReg.evidence() : fetch('/data/evidence.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('evidence HTTP ' + r.status);
      return r.json();
    });
    ctx._evP = loader.then(function (d) {
      var ch = (d && d.chunks) || {};
      ctx.byEv = ctx.byEv || {};
      Object.keys(ch).forEach(function (k) {
        if (k.indexOf('ev-') === 0 && ch[k] && typeof ch[k] === 'object') {
          Object.keys(ch[k]).forEach(function (ek) { ctx.byEv[ek] = ch[k][ek]; });
        }
      });
      ctx._evLoaded = true;
      return ctx;
    }).catch(function () {
      ctx._evP = null;
      return ctx;
    });
    return ctx._evP;
  }

  function getEvidenceQuote(ctx, tab, id, preferredFields) {
    var rec = ctx && ctx.byEv && ctx.byEv[tab + '|' + id];
    if (!rec || typeof rec !== 'object') return '';
    var keys = (preferredFields || []).concat(Object.keys(rec));
    for (var i = 0; i < keys.length; i++) {
      var v = rec[keys[i]];
      if (Array.isArray(v) && v[3]) {
        var q = String(v[3]).replace(/^\[Derived estimate\]\s*/i, '').trim();
        if (q && !/^NotebookLM synthesis/i.test(q) && q.length >= 12) return q;
      }
    }
    return '';
  }

  function infoTip(text, alignRight) {
    return '<details class="tw' + (alignRight ? ' r' : '') + '"><summary class="ti" aria-label="What does this mean?">i</summary><span class="tb" role="tooltip">' + esc(text) + '</span></details>';
  }

  function openHelpDrawer(opts) {
    opts = opts || {};
    ensureModal();
    _modal.classList.add('ev-drawer');
    var label = opts.label || 'Help';
    var title = opts.title || 'How to read this page';
    var sub = opts.sub || '';
    var items = opts.items || [];
    var paras = opts.paras || [];
    var extraHtml = opts.extraHtml || '';
    var actions = opts.actions || [];
    var stamp = opts.stamp || '';
    var itemsHtml = items.length ? ('<div class="ev-cards">' + items.map(function (it) {
      var bs = (it.badges || []).map(function (b) {
        return '<span class="ev-cp" style="background:' + esc(b.bg || '#FFFFFF') + ';color:' + esc(b.fg || '#3A3A3F') + ';border:1px ' + esc(b.bs || 'solid') + ' ' + esc(b.bd || '#D0D0D4') + '">' + esc(b.t || '') + '</span>';
      }).join('');
      return '<div class="ev-card" style="border-left-color:' + esc(it.accent || '#030303') + '">' +
        '<div class="ev-ch">' + esc(it.head || '') + '</div>' +
        (bs ? '<div class="ev-cb">' + bs + '</div>' : '') +
        '<div class="ev-ct">' + esc(it.body || '') + '</div></div>';
    }).join('') + '</div>') : '';
    var h = '<div class="ev-dhd"><span class="lbl">' + esc(label) + '</span><button type="button" class="ev-x" aria-label="Close panel">✕</button></div>' +
      '<div class="ev-dbd"><h3>' + esc(title) + '</h3>' +
      (sub ? '<div class="ev-dsub">' + esc(sub) + '</div>' : '') +
      itemsHtml +
      paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
      extraHtml +
      (actions.length ? '<div class="ev-acts" style="margin-top:18px;border-top:0;padding-top:0">' + actions.map(function (a, i) {
        if (a.href) return '<a class="sbtn' + (a.pri ? ' pri' : '') + '" href="' + esc(a.href) + '"' + (a.ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(a.label) + '</a>';
        return '<button type="button" class="sbtn' + (a.pri ? ' pri' : '') + '" data-ev-act="' + i + '">' + esc(a.label) + '</button>';
      }).join('') + '</div>' : '') +
      (stamp ? '<div class="ev-dstamp">' + esc(stamp) + '</div>' : '') +
      '</div>';
    _modal.innerHTML = h;
    _modal.querySelector('.ev-x').addEventListener('click', closeModal);
    actions.forEach(function (a, i) {
      if (a.onClick) {
        var b = _modal.querySelector('[data-ev-act="' + i + '"]');
        if (b) b.addEventListener('click', function (ev) { a.onClick(ev, b); });
      }
    });
    _scrim.classList.add('open');
    _modal.classList.add('open');
    var bd = _modal.querySelector('.ev-dbd');
    if (bd) bd.scrollTop = 0;
  }

  function openFeedbackModal(opts) {
    opts = opts || {};
    var title = opts.title || 'Suggest an update';
    var sub = opts.sub || 'Share a regulatory update, missing decree, or correction for verification.';
    var placeholder = opts.placeholder || 'Rule/decree name, effective date, requirement summary, and context...';
    var bodyHtml = '<p style="margin:0 0 12px;font-size:13px;color:var(--ink2);line-height:1.5">' + esc(sub) + '</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px;font-size:13px">' +
      '<label style="display:flex;flex-direction:column;gap:4px;font-weight:600">Details<textarea id="ev-fb-txt" rows="4" placeholder="' + esc(placeholder) + '" style="border:1px solid #D0D0D4;border-radius:4px;padding:8px 10px;font:inherit;font-weight:400;resize:vertical"></textarea></label>' +
      '<label style="display:flex;flex-direction:column;gap:4px;font-weight:600">Official source URL (optional)<input id="ev-fb-url" type="url" placeholder="https://..." style="border:1px solid #D0D0D4;border-radius:4px;padding:7px 10px;font:inherit;font-weight:400"></label>' +
      '</div>';
    function buildBody() {
      var t = (document.getElementById('ev-fb-txt') || {}).value || '';
      var u = (document.getElementById('ev-fb-url') || {}).value || '';
      return t + (u ? '\nSource URL: ' + u : '') + '\nPage: ' + location.href;
    }
    openModal({
      kicker: 'Register feedback',
      title: title,
      bodyHtml: bodyHtml,
      actions: [
        { label: 'Copy details', onClick: function (ev, btn) { copyText(title + '\n\n' + buildBody(), btn, 'Copied ✓'); } },
        { label: 'Send by email →', pri: true, onClick: function () {
          location.href = 'mailto:mail@davidchukwuemeka.com?subject=' + encodeURIComponent('[Ethos MI] ' + title) + '&body=' + encodeURIComponent(buildBody());
        } }
      ]
    });
  }

  window.EthosTab = {
    esc: esc, fmtDate: fmtDate, fmtDM: fmtDM, daysUntil: daysUntil,
    num: num, fmtMw: fmtMw, fmtEurM: fmtEurM, fmtEur: fmtEur,
    loadReg: loadReg, ensureSources: ensureSources, ensureEvidence: ensureEvidence, getEvidenceQuote: getEvidenceQuote,
    infoTip: infoTip, openHelpDrawer: openHelpDrawer, openFeedbackModal: openFeedbackModal,
    resolveTokens: resolveTokens, getPageText: getPageText,
    openModal: openModal, closeModal: closeModal, openSourceModal: openSourceModal,
    downloadCsv: downloadCsv, copyText: copyText, getDeepFind: getDeepFind
  };
})();
