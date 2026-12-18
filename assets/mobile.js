// Ethos mobile layer: compact top bar, slide-in menu, bottom tabs, and card-style tables.
// Only adds elements that are hidden by CSS on desktop (>=1100px); reads page structure, no country hard-coding.
(function () {
  var mq = window.matchMedia('(max-width:1099px)');
  function ensureCss() {
    if (document.getElementById('m-css')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'm-css'; l.href = '/assets/mobile.css?v=20261216p'; l.media = '(max-width:1099px)'; document.head.appendChild(l);
  }
  if (mq.matches) ensureCss();
  if (mq.addEventListener) mq.addEventListener('change', function () { if (mq.matches) ensureCss(); });
  var root = document.getElementById('dc-root');
  if (!root) return;
  var ICON = {
    overview: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"/>',
    market: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    pipeline: '<path d="M4 6h16M4 12h10M4 18h6"/><circle cx="19" cy="17" r="2.5"/>',
    energy: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    invest: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    policy: '<path d="M12 3l8 4v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7l8-4z"/>',
    clients: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    delivery: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.5"/><circle cx="17" cy="17.5" r="1.5"/>',
    trends: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    risks: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    opportunities: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    commercial: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sources: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    all: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    other: '<circle cx="12" cy="12" r="8"/>'
  };
  function key(href, text) {
    var s = (href + ' ' + text).toLowerCase();
    if (/index\.html|overview/.test(s)) return 'overview';
    if (/market/.test(s)) return 'market';
    if (/pipeline|project/.test(s)) return 'pipeline';
    if (/energy|grid|power/.test(s)) return 'energy';
    if (/invest/.test(s)) return 'invest';
    if (/policy|planning/.test(s)) return 'policy';
    if (/client|prospect/.test(s)) return 'clients';
    if (/trend/.test(s)) return 'trends';
    if (/deliver/.test(s)) return 'delivery';
    if (/risk/.test(s)) return 'risks';
    if (/opportunit|tender/.test(s)) return 'opportunities';
    if (/commercial/.test(s)) return 'commercial';
    if (/source|evidence/.test(s)) return 'sources';
    return 'other';
  }
  var SHORT = {
    overview: 'Overview', market: 'Market', pipeline: 'Pipeline', energy: 'Energy', invest: 'Invest',
    policy: 'Policy', clients: 'Clients', trends: 'Trends', delivery: 'Delivery', risks: 'Risks', opportunities: 'Opps', commercial: 'Plan',
    sources: 'Sources', all: 'All tabs'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[k] || ICON.other) + '</svg>'; }
  function clean(t) { return (t || '').replace(/\s+/g, ' ').trim().replace(/^\d+\s+/, ''); }
  var here = (location.pathname.split('/').pop() || 'overview.html');

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function open(v) { document.documentElement.classList.toggle('m-nav-open', v); var b = document.getElementById('m-menu'); if (b) b.setAttribute('aria-expanded', v ? 'true' : 'false'); }

  var built = false;
  function build() {
    var aside = root.querySelector('aside a.nav') && root.querySelector('aside a.nav').closest('aside');
    if (!aside || built) return !!built;
    built = true;
    aside.id = aside.id || 'm-side';
    var links = [].slice.call(aside.querySelectorAll('a.nav')).filter(function (a) { var h = a.getAttribute('href'); return h && h !== '#'; });
    var active = [].slice.call(aside.querySelectorAll('a.nav')).filter(function (a) { if (a.classList.contains('on') || a.getAttribute('aria-current') === 'page') return true; var b = (a.style.background || a.style.backgroundColor || '').replace(/\s/g, ''); return /rgb\(3,3,3\)|#030303/i.test(b); })[0];
    var title = active ? clean(active.textContent) : '';
    var flag0 = aside.querySelector('span[aria-hidden="true"]'); var ctryBtn = flag0 ? flag0.parentElement : null;
    var ctry = ctryBtn ? ([].filter.call(ctryBtn.querySelectorAll('span'), function (s) { return s.style.fontWeight === '600'; })[0] || {}).textContent : '';
    var flag = ctryBtn ? ctryBtn.querySelector('span[aria-hidden="true"]') : null;

    var bar = el('div', { id: 'm-bar', role: 'banner' });
    bar.innerHTML = '<a class="mb-brand" href="/" aria-label="Ethos market intelligence, home"><span class="mb-word">ETHOS</span><span class="mb-sub">' + (title || 'market intelligence').replace(/</g, '&lt;') + '</span></a>';
    if (ctry) {
      var c = el('button', { class: 'mb-ctry', type: 'button', 'aria-label': 'Country: ' + ctry + '. Open menu' });
      if (flag) { var f = flag.cloneNode(true); f.style.width = '20px'; f.style.height = '14px'; f.style.flex = 'none'; c.appendChild(f); }
      c.appendChild(el('span', {}, ctry.replace(/</g, '&lt;')));
      c.onclick = function () { open(true); };
      bar.appendChild(c);
    }
    var mb = el('button', { id: 'm-menu', class: 'mb-btn', type: 'button', 'aria-label': 'Open menu', 'aria-controls': aside.id, 'aria-expanded': 'false' },
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>');
    mb.onclick = function () { open(!document.documentElement.classList.contains('m-nav-open')); };
    bar.appendChild(mb);
    document.body.insertBefore(bar, root);

    var scrim = el('div', { id: 'm-scrim', 'aria-hidden': 'true' });
    scrim.onclick = function () { open(false); };
    document.body.appendChild(scrim);

    var seen = {}, tabs = el('nav', { id: 'm-tabs', 'aria-label': 'Pages' });
    var hasMore = links.length > 5;
    var maxDirect = hasMore ? 4 : 5;
    links.forEach(function (a) {
      var h = a.getAttribute('href'), k = key(h, a.textContent);
      if (tabs.children.length >= maxDirect || seen[k] || k === 'other') return;
      seen[k] = 1;
      var t = el('a', { href: h }, svg(k) + '<span>' + (SHORT[k] || clean(a.textContent)) + '</span>');
      if (a.querySelector('span[title]')) t.appendChild(el('span', { class: 'dot', title: 'Changed since your last visit' }));
      tabs.appendChild(t);
    });
    var ov = el('a', { href: 'overview.html' }, svg('overview') + '<span>Overview</span>');
    if (!seen.overview) tabs.insertBefore(ov, tabs.firstChild);
    while (tabs.children.length > maxDirect) tabs.removeChild(tabs.lastChild);
    var matched = false;
    [].forEach.call(tabs.children, function (t) {
      if (t.getAttribute('href') === here) { t.className = 'on'; t.setAttribute('aria-current', 'page'); matched = true; }
    });
    if (hasMore) {
      var more = el('a', { href: '#all-tabs', role: 'button', 'aria-label': 'All tabs' }, svg('all') + '<span>All (' + links.length + ')</span>');
      if (!matched) { more.className = 'on'; more.setAttribute('aria-current', 'page'); }
      more.onclick = function (e) { e.preventDefault(); open(!document.documentElement.classList.contains('m-nav-open')); };
      tabs.appendChild(more);
    }
    document.body.appendChild(tabs);

    aside.addEventListener('click', function (e) { if (e.target.closest('a')) open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });
    mq.addEventListener && mq.addEventListener('change', function () { if (!mq.matches) open(false); else tick(); });
    return true;
  }

  // Wide tables -> stacked cards: copy each header's text onto its cells.
  function label() {
    [].forEach.call(root.querySelectorAll('table'), function (t) {
      var ths = t.querySelectorAll('thead th');
      if (ths.length < 5) return;
      t.classList.add('m-cards');
      if (ths.length >= 7) t.classList.add('m-c3');
      var names = [].map.call(ths, function (th) {
        var c = th.cloneNode(true); [].forEach.call(c.querySelectorAll('details'), function (d) { d.remove(); });
        return clean(c.textContent);
      });
      var firsts = [].map.call(t.querySelectorAll('tbody tr > td:first-child'), function (td) { return td.textContent.trim().length; });
      var avg = firsts.length ? firsts.reduce(function (a, b) { return a + b; }, 0) / firsts.length : 99;
      t.classList.toggle('m-idfirst', avg > 0 && avg <= 12 && ths.length >= 4);
      [].forEach.call(t.querySelectorAll('tbody tr'), function (tr) {
        [].forEach.call(tr.children, function (td, i) {
          if (names[i] && td.getAttribute('data-l') !== names[i]) td.setAttribute('data-l', names[i]);
          var empty = !td.textContent.trim() || /^[—–-]$/.test(td.textContent.trim());
          td.classList.toggle('m-empty', empty && i > 0);
        });
      });
    });
  }


  // Tag inline-styled layout pieces with classes so mobile.css can reflow them (desktop CSS ignores these classes).
  function px(v) { var m = /(\d+(?:\.\d+)?)px/.exec(v || ''); return m ? +m[1] : 0; }
  function classify() {
    var main = root.querySelector('main'); if (!main) return;
    [].forEach.call(main.querySelectorAll('[style]'), function (e) {
      var st = e.style, g = (st.gridTemplateColumns || '').replace(/\s+/g, ' '), add = [];
      var m;
      if ((m = /repeat\(auto-fit, ?minmax\((\d+)px/.exec(g))) {
        var kids = e.children, small = kids.length >= 3 && +m[1] <= 260;
        for (var i = 0; small && i < kids.length; i++) if (kids[i].textContent.replace(/\s+/g, ' ').length > 110 || kids[i].querySelector('table,svg[width="100%"]')) small = false;
        add.push(+m[1] < 200 || small ? 'm-g2' : 'm-g1');
        e.classList.remove(+m[1] < 200 || small ? 'm-g1' : 'm-g2');
      }
      else if (/^\d+px (minmax\(0(px)?, ?1fr\)|1fr)$/.test(g) && px(g) >= 110) add.push('m-glab');
      else if (/^\d+px (minmax\(0(px)?, ?1fr\)|1fr) \d+px$/.test(g) && px(g) >= 150) add.push(px(g.split(' ').pop()) >= 200 ? 'm-gstack' : 'm-gbar');
      else if (/^repeat\(5,/.test(g)) add.push('m-g5');
      if (/^repeat\((7|6),/.test(g)) add.push('m-scrollx');
      if (px(st.width) >= 480 && st.maxWidth === '100%' && e.tagName !== 'svg' && e.tagName !== 'SVG' && e.querySelector('svg')) { add.push('m-wide'); if (e.parentElement && !e.parentElement.classList.contains('m-hwrap')) e.parentElement.classList.add('m-hwrap'); }
      if (st.display === 'flex' && st.flexWrap !== 'wrap' && (!st.flexDirection || st.flexDirection === 'row')) {
        var sum = 0; [].forEach.call(e.children, function (c) { sum += px(c.style.flexBasis) || 0; });
        if (sum >= 300) add.push('m-wrap');
      }
      if (px(st.flexBasis) >= 280) add.push('m-fb');
      if (px(st.minWidth) >= 180 && e.tagName !== 'TABLE') add.push('m-nomin');
      if (st.textAlign === 'right' && st.lineHeight === '1.7') add.push('m-left');
      if (e.tagName === 'LI' && st.display === 'flex' && e.firstElementChild && px(e.firstElementChild.style.flexBasis) >= 80) add.push('m-stack');
      add.forEach(function (c) { if (!e.classList.contains(c)) e.classList.add(c); });
    });
  }

  var pending = false;
  function tick() { pending = false; if (!mq.matches) return; build(); label(); classify(); }
  new MutationObserver(function () { if (!pending) { pending = true; requestAnimationFrame(tick); } }).observe(root, { childList: true, subtree: true, characterData: true });
  tick();
})();
