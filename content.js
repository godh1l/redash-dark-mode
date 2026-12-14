const media = matchMedia('(prefers-color-scheme: dark)');
let mode = 'dark';
function apply(){document.documentElement.toggleAttribute('data-redash-dark', mode === 'dark' || (mode === 'system' && media.matches));}
chrome.storage.local.get({mode:'dark'}, x=>{mode=x.mode;apply();});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local' && changes.mode){mode=changes.mode.newValue || 'dark';apply();}});
media.addEventListener('change',apply);

// Inspect structural surfaces only; never modify chart series or table body cells.
let pending = false;
const structural = 'header,footer,aside,section,div,th,button,label,span';
// Scan only a changed subtree. A full-document scan is reserved for startup and theme switches.
function scan(root=document){
  const queryAll = selector => {
    const matches = root.nodeType === 1 && root.matches(selector) ? [root] : [];
    return matches.concat(Array.from(root.querySelectorAll(selector)));
  };
  if(!document.documentElement.hasAttribute('data-redash-dark')) return;
  // Neutral-only fallback for custom HTML widgets and query panel wrappers.
  const rgb = value => { const m = value.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/); return m ? m.slice(1).map(Number) : null; };
  const neutral = (v, spread=20) => v && Math.max(...v)-Math.min(...v)<=spread;
  for(const el of queryAll('div,section,aside,footer,span,p,strong,b,small,label,a')){
    if(el.closest('svg,canvas,.ace_editor,tbody,[contenteditable=true],.ant-alert,.alert,button,.btn,.ant-btn')) continue;
    const st=getComputedStyle(el), bg=rgb(st.backgroundColor), ink=rgb(st.color);
    if(neutral(bg) && Math.min(...bg)>=235) el.setAttribute('data-rd-neutral-bg','');
    if(neutral(ink,30) && Math.max(...ink)<155 && (el.closest('[data-rd-neutral-bg],.widget,.dashboard-widget,.tag,.tags,.badge') || el.hasAttribute('data-rd-neutral-bg'))) el.setAttribute('data-rd-neutral-text','');
    const border=rgb(st.borderTopColor);
    if(el.closest('[data-rd-neutral-bg]') && neutral(border) && Math.min(...border)>=220 && parseFloat(st.borderTopWidth)>0) el.setAttribute('data-rd-neutral-border','');
  }
  for(const el of queryAll(structural)){
    if(el.closest('svg,canvas,.ace_editor,tbody,.markdown, .markdown-body,[contenteditable=true]')) continue;
    const cls=typeof el.className==='string'?el.className:'';
    const loader=/skeleton|shimmer|loading-placeholder|placeholder-loading/i.test(cls);
    if(loader && el.childElementCount===0){el.setAttribute('data-rd-loader','');continue;}
    const relevant=/header|footer|parameter|schema|resiz|split|gutter|toolbar|widget-title|visualization-title|menu-item|list-group|query-editor|query-result|dashboard-title|select|tag|button|table-head/i.test(cls)||el.matches('header,footer,aside,th,button,label');
    if(!relevant) continue;
    const st=getComputedStyle(el);
    const rgb=st.backgroundColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
    if(rgb && Math.min(...rgb.slice(1).map(Number))>=225 && Math.max(...rgb.slice(1).map(Number))-Math.min(...rgb.slice(1).map(Number))<25) el.setAttribute('data-rd-surface','');
    const ink=st.color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
    if(ink && Math.max(...ink.slice(1).map(Number))<100 && !el.closest('a,.btn-primary,.ant-btn-primary')) el.setAttribute('data-rd-ink','');
  }
  // Restrict fallback to widget text and query schema ancestors; preserve chart traces.
  const widgetRoot = '.widget,.dashboard-widget,.visualization-container,.react-json-view,.json-viewer';
  for(const el of queryAll('div,span,p,strong,b,small,td,th')){
    if(el.closest('svg,canvas,.ace_editor,button,input,[contenteditable=true],.ant-picker-dropdown,.ant-select-dropdown')) continue;
    if(!el.closest(widgetRoot)) continue;
    const st=getComputedStyle(el), ink=rgb(st.color), bg=rgb(st.backgroundColor);
    if(ink && neutral(ink,35) && Math.max(...ink)<155 && !el.closest('a')) el.setAttribute('data-rd4-ink','');
    if(ink && !neutral(ink,35) && Math.max(...ink)<210 && el.closest('.widget,.dashboard-widget,.visualization-container') && !el.closest('.react-json-view,.json-viewer')){
      const [r,g,b]=ink;
      if(g>r*1.35 && g>b*1.2) el.setAttribute('data-rd4-green','');
      if(r>g*1.5 && r>b*1.3) el.setAttribute('data-rd4-red','');
    }
    if(el.matches('th,[role=columnheader]') && neutral(bg) && Math.min(...bg)>220) el.setAttribute('data-rd4-header','');
    if(el.closest('.react-json-view,.json-viewer') && parseFloat(st.borderLeftWidth)>0) el.setAttribute('data-rd4-border','');
  }
  for(const root of queryAll('.schema-browser,[class*="schema-browser"],[class*="SchemaBrowser"]')){
    let el=root;
    for(let i=0;el && i<5 && el!==document.body;i++,el=el.parentElement){
      if(el.querySelector('.ace_editor')) break;
      const bg=rgb(getComputedStyle(el).backgroundColor);
      if(neutral(bg) && Math.min(...bg)>220) el.setAttribute('data-rd4-surface','');
    }
  }

  // Inline text colors in custom HTML, including table body content.
  for(const el of queryAll('[style]')){
    if(el.closest('svg,canvas,.ace_editor,.pvtTable,.react-json-view,.json-viewer,button,input,[contenteditable=true],.ant-alert,.alert')) continue;
    if(!el.style.color || !el.textContent.trim()) continue;
    const ink=rgb(el.style.color);
    if(!ink) continue;
    const [r,g,b]=ink;
    if(Math.max(...ink)<155 && Math.max(...ink)-Math.min(...ink)<55) el.setAttribute('data-rd5-ink','');
    else if(g>r*1.35 && g>b*1.2 && g<180) el.setAttribute('data-rd5-green','');
    else if(r>g*1.5 && r>b*1.3 && r<220) el.setAttribute('data-rd5-red','');
  }
  for(const el of queryAll('thead th,thead td,[role=columnheader]')){
    if(el.closest('.pvtTable')) continue;
    const bg=rgb(getComputedStyle(el).backgroundColor);
    if(neutral(bg) && Math.min(...bg)>220) el.setAttribute('data-rd5-header','');
  }

  // Map the original inline heatmap color, not the numeric cell value.
  // CSS variables are only consumed in dark mode; original styles stay intact.
  for(const el of queryAll('.pvtTable td.pvtVal')){
    const source=rgb(el.style.backgroundColor);
    let bg='', ink='';
    if(source && !neutral(source,0)){
      const [r,g,b]=source;
      if(r===255 && g===b){
        const t=1-g/255;
        bg=`rgb(${Math.round(28+173*t)}, ${Math.round(32+42*t)}, ${Math.round(37+46*t)})`;
        ink='#f1f3f5';
      } else {
        bg=el.style.backgroundColor;
        const lum=source.map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;});
        ink=(lum[0]*0.2126+lum[1]*0.7152+lum[2]*0.0722)>0.179?'#111318':'#ffffff';
      }
    }
    for(const [key,value] of [['--rd-pivot-bg',bg],['--rd-pivot-ink',ink]]){
      if(el.style.getPropertyValue(key)!==value){if(value)el.style.setProperty(key,value);else el.style.removeProperty(key);}
    }
  }

}
// Coalesce DOM mutations and scan only the smallest affected roots.
const dirtyRoots = new Set();
let fullScan = false;
function flushScan() {
  pending = false;
  if (fullScan) {
    fullScan = false;
    dirtyRoots.clear();
    scan();
    return;
  }
  const roots = [...dirtyRoots];
  dirtyRoots.clear();
  for (const root of roots) {
    if (!root.isConnected) continue;
    if (roots.some(other => other !== root && other.contains(root))) continue;
    scan(root);
  }
}
function schedule(root=document.documentElement) {
  if (root === document.documentElement || !root.isConnected) {
    fullScan = true;
    dirtyRoots.clear();
  } else if (!fullScan) {
    dirtyRoots.add(root);
    // On large DOM updates, one full scan is cheaper than many subtree scans.
    if (dirtyRoots.size > 40) {
      fullScan = true;
      dirtyRoots.clear();
    }
  }
  if (!pending) {
    pending = true;
    requestAnimationFrame(flushScan);
  }
}
new MutationObserver(records => {
  for (const record of records) {
    if (record.attributeName === 'data-redash-dark') {
      schedule();
      return;
    }
    schedule(record.target);
  }
}).observe(document.documentElement, {
  subtree: true, childList: true, attributes: true,
  attributeFilter: ['class', 'style', 'data-redash-dark']
});
document.addEventListener('DOMContentLoaded', () => schedule());
schedule();
