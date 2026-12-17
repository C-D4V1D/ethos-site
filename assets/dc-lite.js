// dc-lite: tiny runtime that renders DC-style templates (own parser + holes + sc-if/sc-for/dc-import) with Preact.
import { h, render, Component, Fragment } from './preact.module.js';

// ---------- parser ----------
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', mdash: '—', ndash: '–',
  hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', times: '×', minus: '−', deg: '°', euro: '€',
  pound: '£', copy: '©', reg: '®', trade: '™', bull: '•', larr: '←', rarr: '→', uarr: '↑', darr: '↓', le: '≤', ge: '≥' };
const decode = s => s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const c = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1); try { return String.fromCodePoint(c); } catch { return m; } }
  return e in ENT ? ENT[e] : m;
});

// A "value" is a list of parts: static strings (already decoded) and {hole: fn(scope)}.
function compileHole(src) {
  const e = src.trim();
  if (e === 'true') return () => true;
  if (e === 'false') return () => false;
  if (e === 'null') return () => null;
  if (/^-?\d+(\.\d+)?$/.test(e)) { const n = +e; return () => n; }
  const q = e.match(/^(['"])([\s\S]*)\1$/);
  if (q) return () => q[2];
  const path = e.split('.');
  return scope => { let o = scope[path[0]]; for (let i = 1; i < path.length && o != null; i++) o = o[path[i]]; return o; };
}
function compileValue(raw, decodeStatic = true) {
  const parts = []; let last = 0, m; const re = /\{\{([\s\S]*?)\}\}/g;
  while ((m = re.exec(raw))) {
    if (m.index > last) parts.push(decodeStatic ? decode(raw.slice(last, m.index)) : raw.slice(last, m.index));
    parts.push({ hole: compileHole(m[1]) }); last = re.lastIndex;
  }
  if (last < raw.length) parts.push(decodeStatic ? decode(raw.slice(last)) : raw.slice(last));
  return parts;
}

function parse(src) {
  const root = { tag: '#root', attrs: [], children: [] }, stack = [root]; let i = 0;
  const top = () => stack[stack.length - 1];
  const addText = t => { if (t) top().children.push({ text: compileValue(t) }); };
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { addText(src.slice(i)); break; }
    if (lt > i) addText(src.slice(i, lt));
    i = lt;
    if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i + 4); i = e < 0 ? src.length : e + 3; continue; }
    if (src[i + 1] === '/') {
      const e = src.indexOf('>', i), name = src.slice(i + 2, e).trim(); i = e + 1;
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; }
      continue;
    }
    if (!/[A-Za-z]/.test(src[i + 1] || '')) { addText('<'); i++; continue; }
    let j = i + 1; while (j < src.length && !/[\s/>]/.test(src[j])) j++;
    const node = { tag: src.slice(i + 1, j), attrs: [], children: [] }; let selfClose = false;
    for (;;) {
      while (/\s/.test(src[j])) j++;
      if (src[j] === '>') { j++; break; }
      if (src[j] === '/' && src[j + 1] === '>') { selfClose = true; j += 2; break; }
      if (j >= src.length) break;
      let k = j; while (k < src.length && !/[\s=/>]/.test(src[k])) k++;
      if (k === j) { j++; continue; }
      const name = src.slice(j, k); j = k; while (/\s/.test(src[j])) j++;
      let val = null;
      if (src[j] === '=') {
        j++; while (/\s/.test(src[j])) j++;
        if (src[j] === '"' || src[j] === "'") { const e = src.indexOf(src[j], j + 1); val = src.slice(j + 1, e); j = e + 1; }
        else { k = j; while (k < src.length && !/[\s>]/.test(src[k])) k++; val = src.slice(j, k); j = k; }
      }
      node.attrs.push([name, val === null ? null : compileValue(val)]);
    }
    i = j; top().children.push(node);
    const tl = node.tag.toLowerCase();
    if (selfClose || VOID.has(tl)) continue;
    if (tl === 'style' || tl === 'textarea') {
      const m = new RegExp('</' + tl + '\\s*>', 'i').exec(src.slice(i)), raw = src.slice(i, m ? i + m.index : src.length);
      if (raw) node.children.push({ text: tl === 'style' ? [raw] : compileValue(raw) });
      i = m ? i + m.index + m[0].length : src.length; continue;
    }
    stack.push(node);
  }
  return root.children;
}

// ---------- renderer ----------
const BOOL = new Set(['checked', 'disabled', 'selected']);
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const evalParts = (parts, scope) => parts.map(p => typeof p === 'string' ? p : p.hole(scope));
const asText = v => (v == null || typeof v === 'boolean') ? '' : String(v);
const attrValue = (parts, scope) => parts.length === 1 && typeof parts[0] !== 'string' ? parts[0].hole(scope)
  : evalParts(parts, scope).map(asText).join('');

function props(node, scope, isComponent) {
  const p = {}; const attr = n => { const a = node.attrs.find(x => x[0] === n); return a && a[1] ? attrValue(a[1], scope) : undefined; };
  const tag = node.tag, type = tag === 'input' ? attr('type') : undefined;
  for (const [name, parts] of node.attrs) {
    if (name.startsWith('hint-')) continue;
    let v = parts === null ? true : attrValue(parts, scope), key = isComponent ? camel(name) : name;
    if (!isComponent) {
      if (BOOL.has(name)) v = parts === null ? true : !!v;
      if (name === 'onChange' && ((tag === 'input' && type !== 'checkbox' && type !== 'radio') || tag === 'textarea')) key = 'onInput';
      if (name === 'onClick' && tag === 'a' && typeof v === 'function' && (!attr('href') || attr('href') === '#')) {
        const fn = v; v = e => { if (!e.defaultPrevented) e.preventDefault(); return fn(e); };
      }
    }
    p[key] = v;
  }
  return p;
}

const registry = {};
function renderNodes(nodes, scope) { return nodes.map(n => renderNode(n, scope)); }
function renderNode(n, scope) {
  if (n.text) return evalParts(n.text, scope).map(asText).join('');
  switch (n.tag) {
    case 'sc-if': { const a = n.attrs.find(x => x[0] === 'value'); return a && attrValue(a[1], scope) ? h(Fragment, null, renderNodes(n.children, scope)) : null; }
    case 'sc-for': {
      const list = attrValue(n.attrs.find(x => x[0] === 'list')[1], scope), as = asText(attrValue((n.attrs.find(x => x[0] === 'as') || [0, ['item']])[1], scope));
      if (!Array.isArray(list)) return null;
      const keyAttr = n.attrs.find(x => x[0] === 'key');
      return list.map((item, i) => { const s = Object.create(scope); s[as] = item; s.$index = i; return h(Fragment, keyAttr ? { key: attrValue(keyAttr[1], s) } : null, renderNodes(n.children, s)); });
    }
    case 'x-dc': return h(Fragment, null, renderNodes(n.children, scope));
    case 'dc-import': {
      const C = registry[attrValue(n.attrs.find(x => x[0] === 'name')[1], scope)];
      if (!C) throw new Error('dc-import: unknown component ' + n.attrs.find(x => x[0] === 'name')[1]);
      const p = props({ ...n, attrs: n.attrs.filter(x => x[0] !== 'name') }, scope, true);
      return h(C, p);
    }
  }
  const p = props(n, scope, false);
  if (n.tag === 'textarea') { if (n.children.length && p.value === undefined) p.value = evalParts(n.children[0].text, scope).map(asText).join(''); return h(n.tag, p); }
  return h(n.tag, p, renderNodes(n.children, scope));
}

// ---------- components ----------
class DCLogic extends Component {
  render() {
    if (this.constructor.__waitReg && !(this.state && this.state.reg)) {
      if (this.state && this.state.regErr) {
        return h('div', { style: 'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:"Hanken Grotesk",sans-serif;background:#F4F4F4' },
          h('div', { style: 'background:#fff;border:1px solid #E2E2E2;border-radius:10px;padding:20px 24px;max-width:440px;text-align:center' },
            h('div', { style: 'font-weight:700;font-size:16px;margin-bottom:6px' }, 'Could not load register data'),
            h('div', { style: 'font-size:13px;color:#626266;margin-bottom:14px' }, String(this.state.regErr)),
            h('button', { class: 'sbtn pri', onClick: () => { this.setState({ regErr: null }); if (this.loadReg) this.loadReg(); } }, 'Retry')
          )
        );
      }
      return h('div', { class: 'dc-loading', style: 'min-height:100vh;display:flex;align-items:center;justify-content:center;color:#626266;font:14px "Hanken Grotesk",sans-serif' }, 'Loading live Spain register…');
    }
    return h(Fragment, null, renderNodes(this.constructor.__tpl, this.renderVals() || {}));
  }
}
window.DCLogic = DCLogic;

function define(name, tplSrc, logicSrc) {
  const C = new Function('DCLogic', logicSrc + '\nreturn Component;')(DCLogic);
  C.__tpl = parse(tplSrc); registry[name] = C; return C;
}

function showError(e) {
  console.error(e);
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#c00;color:#fff;padding:12px;font:13px monospace;white-space:pre-wrap';
  d.textContent = 'dc-lite error: ' + (e && e.stack || e); document.body.prepend(d);
}

(async function boot() {
  try {
    const get = (kind, n) => document.querySelector(`script[type="text/x-dc-${kind}"][data-name="${n}"]`).textContent;
    const names = [...document.querySelectorAll('script[type="text/x-dc-template"]')].map(s => s.dataset.name);
    for (const n of names) define(n, get('template', n), get('logic', n));
    if (!registry.Inspector && registry.Page && /<dc-import\b[^>]*\bname=["']Inspector["']/.test(get('template', 'Page'))) {
      const { INSPECTOR_TPL, INSPECTOR_LOGIC } = await import('./dc-inspector.js?v=20261217f6');
      define('Inspector', INSPECTOR_TPL, INSPECTOR_LOGIC);
    }
    if (registry.Page && window.DC_WAIT_REG !== false && typeof registry.Page.prototype.loadReg === 'function') {
      registry.Page.__waitReg = true;
    }
    render(h(registry.Page, {}), document.getElementById('dc-root'));
  } catch (e) { showError(e); }
})();
window.addEventListener('error', ev => showError(ev.error || ev.message));
