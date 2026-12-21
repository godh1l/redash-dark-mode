'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const ATTR = 'data-redash-dark';

// Runs content.js against a minimal fake page.
// page: {app, nativeTheme, path, mode, systemDark, cells, palette}
function harness(page = {}) {
  const script = fs.readFileSync('content.js', 'utf8');
  const attributes = new Set();
  const listeners = {};
  const observers = [];
  const frames = [];
  const storageListeners = [];
  const mediaListeners = [];
  let storageCallback;
  const state = {
    app: page.app !== false,
    nativeTheme: !!page.nativeTheme,
    systemDark: !!page.systemDark,
  };
  const root = {
    nodeType: 1,
    hasAttribute: name => attributes.has(name),
    toggleAttribute: (name, on) => { if (on) attributes.add(name); else attributes.delete(name); },
  };
  const document = {
    documentElement: root,
    getElementById: id => (id === 'application-root' && state.app ? {} : null),
    querySelector: selector => (selector.includes('themeBootstrap') && state.nativeTheme ? {} : null),
    querySelectorAll: () => page.cells || [],
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  const palette = page.palette || {'--rd-surface': ' #202630', '--rd-heat': ' #c94a53', '--rd-text-strong': ' #f1f3f5'};
  const context = {
    document,
    location: {pathname: page.path || '/queries'},
    chrome: {
      storage: {
        local: {get: (_defaults, callback) => { storageCallback = callback; }},
        onChanged: {addListener: fn => storageListeners.push(fn)},
      },
    },
    matchMedia: () => ({
      get matches() { return state.systemDark; },
      addEventListener: (_type, fn) => mediaListeners.push(fn),
    }),
    MutationObserver: class {
      constructor(fn) { this.fn = fn; observers.push(this); }
      observe() {}
      disconnect() { this.disconnected = true; }
    },
    requestAnimationFrame: fn => frames.push(fn),
    getComputedStyle: element => {
      assert.equal(element, root, 'only the palette on <html> is read');
      return {getPropertyValue: name => palette[name] || ''};
    },
  };
  vm.runInNewContext(script, context);
  const h = {
    state,
    dark: () => attributes.has(ATTR),
    storage: mode => storageCallback({mode}),
    changeMode: mode => storageListeners.forEach(fn => fn({mode: {newValue: mode}}, 'local')),
    changeSystem: dark => { state.systemDark = dark; mediaListeners.forEach(fn => fn()); },
    parsed: () => observers[0].fn([]),
    loaded: () => listeners.DOMContentLoaded(),
    mutate: records => observers[1].fn(records),
    frames,
    flush: () => { while (frames.length) frames.shift()(); },
    observers,
  };
  if (page.mode !== null) h.storage(page.mode || 'dark');
  return h;
}

function cell(background) {
  const props = new Map();
  return {
    style: {
      backgroundColor: background,
      getPropertyValue: name => props.get(name) || '',
      setProperty: (name, value) => props.set(name, value),
      removeProperty: name => props.delete(name),
    },
    props,
  };
}

test('dark mode turns the theme on in the Redash app', () => {
  const h = harness();
  h.loaded();
  assert.equal(h.dark(), true);
});

test('waits for the settings and for the app root while the page is parsed', () => {
  const h = harness({mode: null, app: false});
  h.parsed();
  assert.equal(h.dark(), false);
  h.state.app = true;
  h.parsed();
  assert.equal(h.dark(), false, 'mode is not known yet');
  h.storage('dark');
  assert.equal(h.dark(), true);
  h.loaded();
  assert.ok(h.observers[0].disconnected, 'page observer stops after parsing');
});

test('stays off outside the app, e.g. on the login page', () => {
  const h = harness({app: false});
  h.loaded();
  assert.equal(h.dark(), false);
});

test('stays off when Redash ships its own theme', () => {
  const h = harness({nativeTheme: true});
  h.loaded();
  assert.equal(h.dark(), false);
});

test('public dashboards and embeds stay light, like in the native theme', () => {
  for (const path of ['/public/dashboards/abc', '/org/public/dashboards/abc', '/embed/query/1/visualization/2']) {
    const h = harness({path});
    h.loaded();
    assert.equal(h.dark(), false, path);
  }
});

test('light, system and dark modes switch at runtime', () => {
  const h = harness({mode: 'light'});
  h.loaded();
  assert.equal(h.dark(), false);
  h.changeMode('system');
  assert.equal(h.dark(), false);
  h.changeSystem(true);
  assert.equal(h.dark(), true);
  h.changeMode('light');
  assert.equal(h.dark(), false);
  h.changeMode('dark');
  assert.equal(h.dark(), true);
});

test('pivot heatmap cells get the native dark scale', () => {
  const min = cell('rgb(255, 255, 255)');
  const max = cell('rgb(255, 0, 0)');
  const mid = cell('rgb(255, 128, 128)');
  const plain = cell('');
  const h = harness({cells: [min, max, mid, plain]});
  h.loaded();
  h.flush();
  assert.equal(min.props.get('--rdx-pivot-bg'), 'rgb(32, 38, 48)', 'minimum = surface');
  assert.equal(max.props.get('--rdx-pivot-bg'), 'rgb(201, 74, 83)', 'maximum = heat');
  assert.equal(mid.props.get('--rdx-pivot-bg'), 'rgb(116, 56, 65)');
  assert.equal(mid.props.get('--rdx-pivot-ink'), '#f1f3f5');
  assert.equal(plain.props.size, 0);
});

test('pivot updates are coalesced and only follow pivot table changes', () => {
  const h = harness({cells: []});
  h.loaded();
  h.flush();
  const outside = {nodeType: 1, matches: () => false, querySelector: () => null};
  const inside = {nodeType: 1, matches: selector => selector.includes('.pvtTable'), querySelector: () => null};
  h.mutate([{type: 'attributes', target: outside}]);
  assert.equal(h.frames.length, 0);
  h.mutate([{type: 'attributes', target: inside}, {type: 'attributes', target: inside}]);
  h.mutate([{type: 'childList', target: outside, addedNodes: [inside]}]);
  assert.equal(h.frames.length, 1);
});

test('manifest has required MV3 permissions and optional hosts', () => {
  const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*', 'http://*/*']);
  assert.ok(!manifest.content_scripts);
});
