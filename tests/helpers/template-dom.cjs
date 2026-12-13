// Minimal, deterministic DOM for exercising the real exported template markup.
// No browser/session state and no handwritten replacement for a timer subtree.
class Element {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.children = []; this._text = '';
    this.dataset = new Proxy(Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('data-')).map(([k,v]) => [k.slice(5).replace(/-([a-z])/g, (_,c) => c.toUpperCase()),v])), {
      set: (data, key, value) => {data[key] = String(value);this.attrs['data-' + key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())] = String(value);return true;}
    });
    this.style = Object.fromEntries((attrs.style || '').split(';').filter(Boolean).map(p => {const i=p.indexOf(':');return [p.slice(0,i),p.slice(i+1)];}));
    this.classList = {add: (...names) => {this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean),...names])].join(' ');}, contains: name => this.className.split(/\s+/).includes(name)};
  }
  get className() {return this.attrs.class || '';}
  set className(v) {this.attrs.class = v;}
  get textContent() {return this._text + this.children.map(n => n.textContent).join('');}
  set textContent(v) {this._text = String(v); this.children.forEach(n => n.parentElement = null); this.children = [];}
  get firstElementChild() {return this.children[0];}
  setAttribute(k,v) {this.attrs[k] = String(v);}
  append(...nodes) {for (const n of nodes) {n.remove();n.parentElement=this;this.children.push(n);}}
  prepend(...nodes) {for (const n of nodes.reverse()) {n.remove();n.parentElement=this;this.children.unshift(n);}}
  remove() {if (this.parentElement) {const p=this.parentElement;p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}}
  replaceWith(n) {const p=this.parentElement,i=p.children.indexOf(this);n.remove();p.children[i]=n;n.parentElement=p;this.parentElement=null;}
  replaceChildren(...nodes) {for (const n of [...this.children]) n.remove();this._text='';this.append(...nodes);}
  matches(selector) {
    return selector.split(',').some(raw => {
      const s=raw.trim();
      if (s.startsWith('.')) return this.classList.contains(s.slice(1));
      const m=s.match(/^\[([^\]$=]+)(\$?=)?(?:"([^"]*)")?\]$/);
      if(m) {const v=this.attrs[m[1]];return m[2]==='$=' ? v?.endsWith(m[3]) : m[2]==='=' ? v===m[3] : v!==undefined;}
      return this.tagName===s.toUpperCase();
    });
  }
  querySelectorAll(selector) {return this.children.flatMap(n => [...(n.matches(selector)?[n]:[]),...n.querySelectorAll(selector)]);}
  querySelector(selector) {return this.querySelectorAll(selector)[0] || null;}
  set innerHTML(html) {
    this.replaceChildren();const stack=[this];
    for (const token of (html || '').match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g) || []) {
      if(token.startsWith('<!--')) continue;
      if(token.startsWith('</')) {stack.pop();continue;}
      if(token.startsWith('<')) {
        const tag=token.match(/^<([\w-]+)/)?.[1];if(!tag)continue;
        const attrs={};for(const m of token.matchAll(/([\w:-]+)="([^"]*)"/g))attrs[m[1]]=m[2];
        const node=new Element(tag,attrs);stack.at(-1).append(node);
        if(!/^(img|input|br|hr|meta|link|source)$/i.test(tag)&&!token.endsWith('/>'))stack.push(node);
      } else stack.at(-1)._text+=token.replace(/&#x27;/g,"'").replace(/&amp;/g,'&');
    }
  }
}
module.exports = {Element};
