'use strict';
// Switches the ported Redash dark theme (dark.css) with <html data-redash-dark>.
//
// The attribute is set only on the Redash app (#application-root), never on public
// dashboards and embeds (they stay light, like in the native theme), and never on a
// Redash that ships its own theme (themeBootstrap.js): then the page's own theme
// switcher is in charge and the extension stays out of the way.
(() => {
  const ATTR = 'data-redash-dark';
  const PUBLIC_PAGE = /(^|\/)(public\/dashboards|embed\/query)\//;
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');

  let mode = null; // 'dark' | 'light' | 'system'; null until storage answers
  let isApp = false;
  let hasNativeTheme = false;

  function apply() {
    const dark = mode === 'dark' || (mode === 'system' && media.matches);
    const on = dark && isApp && !hasNativeTheme && !PUBLIC_PAGE.test(location.pathname);
    if (root.hasAttribute(ATTR) !== on) root.toggleAttribute(ATTR, on);
    if (on) schedulePivot();
  }

  // The page is parsed after document_start: watch for the native theme script (in
  // <head>) and the app root (first element of <body>), before the app renders.
  function inspectPage() {
    if (!hasNativeTheme && document.querySelector('script[src*="themeBootstrap"]')) hasNativeTheme = true;
    if (!isApp && document.getElementById('application-root')) isApp = true;
  }
  const pageObserver = new MutationObserver(() => {
    const before = isApp + ':' + hasNativeTheme;
    inspectPage();
    if (before !== isApp + ':' + hasNativeTheme) apply();
  });
  pageObserver.observe(root, {childList: true, subtree: true});
  document.addEventListener('DOMContentLoaded', () => {
    pageObserver.disconnect();
    inspectPage();
    apply();
  }, {once: true});

  chrome.storage.local.get({mode: 'dark'}, value => { mode = value.mode; apply(); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.mode) { mode = changes.mode.newValue || 'dark'; apply(); }
  });
  media.addEventListener('change', apply);

  // Pivot "Table Heatmap": react-pivottable colors cells inline from white to red
  // (rgb(255, n, n), n = 255 at the minimum). The native theme blends from the panel
  // surface to --rd-heat with --rd-text-strong text instead. The original inline color
  // stays untouched; dark.css reads the replacement from --rdx-pivot-bg/-ink.
  const PIVOT_CELLS = '.pvtTable td.pvtVal, .pvtTable td.pvtTotal, .pvtTable td.pvtGrandTotal';
  let pivotPending = false;

  function hexToRgb(color) {
    let hex = color.trim().replace(/^#/, '');
    if (hex.length === 3) hex = hex.replace(/./g, c => c + c);
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    const value = parseInt(hex, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  function updatePivot() {
    pivotPending = false;
    if (!root.hasAttribute(ATTR)) return;
    const cells = document.querySelectorAll(PIVOT_CELLS);
    if (!cells.length) return;
    const palette = getComputedStyle(root);
    const from = hexToRgb(palette.getPropertyValue('--rd-surface'));
    const to = hexToRgb(palette.getPropertyValue('--rd-heat'));
    const ink = palette.getPropertyValue('--rd-text-strong').trim();
    if (!from || !to || !ink) return;
    for (const cell of cells) {
      const source = cell.style.backgroundColor.match(/^rgb\(255, (\d+), \1\)$/);
      let bg = '';
      if (source) {
        const t = 1 - Number(source[1]) / 255;
        bg = 'rgb(' + from.map((start, i) => Math.round(start + (to[i] - start) * t)).join(', ') + ')';
      }
      for (const [name, value] of [['--rdx-pivot-bg', bg], ['--rdx-pivot-ink', bg && ink]]) {
        if (cell.style.getPropertyValue(name) === value) continue;
        if (value) cell.style.setProperty(name, value);
        else cell.style.removeProperty(name);
      }
    }
  }

  function schedulePivot() {
    if (pivotPending) return;
    pivotPending = true;
    requestAnimationFrame(updatePivot);
  }

  // Re-map when a pivot table renders or React updates a cell color.
  const touchesPivot = node => node.nodeType === 1 &&
    (node.matches('.pvtTable, .pvtTable *') || node.querySelector('.pvtTable') !== null);
  new MutationObserver(records => {
    if (!root.hasAttribute(ATTR)) return;
    for (const record of records) {
      const nodes = record.type === 'attributes' ? [record.target] : record.addedNodes;
      for (const node of nodes) {
        if (touchesPivot(node)) { schedulePivot(); return; }
      }
    }
  }).observe(root, {childList: true, subtree: true, attributes: true, attributeFilter: ['style']});
})();
