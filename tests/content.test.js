'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function harness() {
  const script = fs.readFileSync('content.js', 'utf8');
  const scheduled = [];
  let observerCallback;
  const calls = [];
  let dark = false;
  const root = {
    nodeType: 1,
    isConnected: true,
    contains: node => node === root,
    matches: () => false,
    querySelectorAll: selector => { calls.push(['root', selector]); return []; },
    hasAttribute: name => name === 'data-redash-dark' && dark,
    toggleAttribute(_name, enabled) { dark = enabled; }
  };
  const branch = {
    nodeType: 1,
    isConnected: true,
    contains: node => node === branch,
    matches: () => false,
    querySelectorAll: selector => { calls.push(['branch', selector]); return []; }
  };
  const document = {
    documentElement: root,
    querySelectorAll: selector => { calls.push(['document', selector]); return []; },
    addEventListener() {},
  };
  const chrome = {
    storage: {
      local: { get: (_defaults, callback) => callback({mode:'dark'}) },
      onChanged: {addListener() {}}
    }
  };
  const context = {
    document, chrome, console,
    matchMedia: () => ({matches:true, addEventListener(){}}),
    MutationObserver: class {
      constructor(fn) { observerCallback = fn; }
      observe() {}
    },
    requestAnimationFrame: fn => scheduled.push(fn),
    getComputedStyle: () => { throw Error('Should not style-read elements with theme off'); }
  };
  vm.runInNewContext(script, context);
  return {
    root, branch, calls, scheduled,
    notify: records => observerCallback(records),
    flush: () => scheduled.shift()()
  };
}

test('initial scan is scheduled and uses whole document', () => {
  const h = harness();
  assert.equal(h.scheduled.length, 1);
  h.flush();
  assert.ok(h.calls.some(([where]) => where === 'document'));
});

test('one childList mutation scans only affected subtree', () => {
  const h = harness();
  h.flush();
  h.calls.length = 0;
  h.notify([{type:'childList', target:h.branch, attributeName:null}]);
  assert.equal(h.scheduled.length, 1);
  h.flush();
  assert.ok(h.calls.some(([where]) => where === 'branch'));
  assert.ok(!h.calls.some(([where]) => where === 'document'));
});

test('multiple mutations of same subtree coalesce to one scan', () => {
  const h = harness();
  h.flush();
  h.calls.length = 0;
  h.notify([
    {type:'attributes',target:h.branch,attributeName:'class'},
    {type:'attributes',target:h.branch,attributeName:'style'},
  ]);
  assert.equal(h.scheduled.length, 1);
  h.flush();
  const selectorsCount = h.calls.length;
  assert.ok(selectorsCount > 0);
  h.calls.length = 0;
  h.notify([{type:'attributes',target:h.branch,attributeName:'class'}]);
  h.flush();
  assert.equal(h.calls.length, selectorsCount);
});

test('changing theme forces a full scan', () => {
  const h = harness();
  h.flush();
  h.calls.length = 0;
  h.notify([{type:'attributes',target:h.root,attributeName:'data-redash-dark'}]);
  h.flush();
  assert.ok(h.calls.some(([where]) => where === 'document'));
});

test('manifest has required MV3 permissions and optional hosts', () => {
  const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.optional_host_permissions,['https://*/*','http://*/*']);
  assert.ok(!manifest.content_scripts);
});
