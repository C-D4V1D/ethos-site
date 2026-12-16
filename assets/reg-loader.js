/* Ethos shared register data loader: deduplicates fetches & JSON parsing across modules and supports split data bundles + ?asof= snapshots. */
(function () {
  if (window.EthosReg) return;
  var _c = {};

  function fetchJson(key, url) {
    if (_c[key]) return _c[key];
    _c[key] = fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      return r.json();
    }).catch(function (e) {
      delete _c[key];
      throw e;
    });
    return _c[key];
  }

  function asofFull() {
    var d = window.ETHOS_ASOF;
    if (!d || window.ETHOS_ASOF_MISSING) return null;
    if (!_c.asof) {
      _c.asof = fetch('/history/register-' + d + '.json', { cache: 'no-cache' }).then(function (r) {
        if (r.ok) return r.json();
        window.ETHOS_ASOF_MISSING = d;
        return null;
      }).catch(function () {
        window.ETHOS_ASOF_MISSING = d;
        return null;
      });
    }
    return _c.asof;
  }

  function withAsof(liveFn) {
    var ap = asofFull();
    if (!ap) return liveFn();
    return ap.then(function (full) { return full || liveFn(); });
  }

  function mergeBundles(arr) {
    var base = arr[0] || {}, chunks = {};
    for (var i = 0; i < arr.length; i++) {
      var ch = (arr[i] && arr[i].chunks) || {};
      for (var k in ch) if (Object.prototype.hasOwnProperty.call(ch, k)) chunks[k] = ch[k];
    }
    var meta = Object.assign({}, base.meta || {}, { chunks: Object.keys(chunks).sort() });
    return { meta: meta, chunks: chunks };
  }

  function core() { return withAsof(function () { return fetchJson('core', '/data/core.json'); }); }
  function sources() { return withAsof(function () { return fetchJson('sources', '/data/sources.json'); }); }
  function changesCore() { return withAsof(function () { return fetchJson('changesCore', '/data/changes-core.json'); }); }
  function history() { return withAsof(function () { return fetchJson('history', '/data/history.json'); }); }
  function evidence() { return withAsof(function () { return fetchJson('evidence', '/data/evidence.json'); }); }
  function changes() { return withAsof(function () { return fetchJson('changes', '/data/changes.json'); }); }

  function shell() {
    return withAsof(function () {
      if (_c.core) return _c.core;
      return fetchJson('shell', '/data/shell.json');
    });
  }

  function news() {
    return withAsof(function () {
      if (_c.core) return _c.core;
      return fetchJson('news', '/data/news.json');
    });
  }

  function forSearch() {
    var ap = asofFull();
    if (ap) return ap.then(function (f) { return f || Promise.all([core(), sources()]).then(mergeBundles); });
    return Promise.all([core(), sources()]).then(mergeBundles);
  }

  function dcBundle(opts) {
    opts = opts || {};
    var ap = asofFull();
    if (ap) {
      return ap.then(function (f) {
        if (f) return f;
        var ps = [core()];
        if (opts.sources) ps.push(sources());
        if (opts.history) ps.push(history());
        if (opts.changesCore) ps.push(changesCore());
        return ps.length === 1 ? ps[0] : Promise.all(ps).then(mergeBundles);
      });
    }
    var ps = [core()];
    if (opts.sources) ps.push(sources());
    if (opts.history) ps.push(history());
    if (opts.changesCore) ps.push(changesCore());
    return ps.length === 1 ? ps[0] : Promise.all(ps).then(mergeBundles);
  }

  function extractDetails(bundle) {
    var ch = (bundle && bundle.chunks) || {}, ev = {}, chList = [];
    Object.keys(ch).sort().forEach(function (k) {
      if (k.indexOf('ev-') === 0 && ch[k]) Object.assign(ev, ch[k]);
      else if (k.indexOf('changes-') === 0 && Array.isArray(ch[k])) chList = chList.concat(ch[k]);
    });
    return { ev: ev, changes: chList };
  }

  function details() {
    var ap = asofFull();
    if (ap) {
      return ap.then(function (f) {
        if (f) return extractDetails(f);
        return Promise.all([evidence(), changes()]).then(function (a) {
          return extractDetails(mergeBundles(a));
        });
      });
    }
    return Promise.all([evidence(), changes()]).then(function (a) {
      return extractDetails(mergeBundles(a));
    });
  }

  function full() {
    var ap = asofFull();
    if (ap) {
      return ap.then(function (f) {
        if (f) return f;
        return Promise.all([core(), sources(), history(), evidence(), changes()]).then(mergeBundles);
      });
    }
    return Promise.all([core(), sources(), history(), evidence(), changes()]).then(mergeBundles);
  }

  function prewarm(kind) {
    if (kind === 'news') return news();
    if (kind === 'shell') return shell();
    if (kind === 'core') return core();
    if (kind === 'sources') return sources();
    if (kind === 'history') return history();
    if (kind === 'changesCore') return changesCore();
    return null;
  }

  window.EthosReg = {
    core: core,
    sources: sources,
    changesCore: changesCore,
    history: history,
    evidence: evidence,
    changes: changes,
    shell: shell,
    news: news,
    forSearch: forSearch,
    dcBundle: dcBundle,
    details: details,
    full: full,
    prewarm: prewarm
  };

  var cur = document.currentScript;
  var p = cur && cur.getAttribute('data-preload');
  if (p) {
    p.split(/\s*,\s*/).forEach(function (k) {
      if (k) { var pr = prewarm(k); if (pr && pr.catch) pr.catch(function () {}); }
    });
  }
})();
