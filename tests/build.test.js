"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../tools/build-dark-css.mjs");

test("dark selectors move to the extension attribute with one extra type selector", async () => {
  const { darkSelector } = await load();
  assert.equal(darkSelector('html[data-theme="dark"] .navbar'), "html[data-redash-dark]:is(html) .navbar");
  assert.equal(
    darkSelector(':where(html[data-theme="dark"]) .ant-btn'),
    ":where(html[data-redash-dark]):is(html) .ant-btn"
  );
  assert.throws(() => darkSelector('[data-theme="dark"] .x'), /Unsupported/);
});

test("class hooks of the native build map to stock markup", async () => {
  const { darkSelector } = await load();
  assert.equal(
    darkSelector('html[data-theme="dark"] .dashboard-wrapper .time-ago'),
    'html[data-redash-dark]:is(html) .dashboard-wrapper [data-test="TimeAgo"]'
  );
  // Whole class names only.
  assert.equal(darkSelector('html[data-theme="dark"] .time-ago-x'), "html[data-redash-dark]:is(html) .time-ago-x");
});

test("light selectors become dark-only, keeping their specificity plus one type", async () => {
  const { compatSelector } = await load();
  assert.equal(
    compatSelector(".a .b, html .c, :root"),
    ":where(html[data-redash-dark]):is(html) .a .b,\nhtml:where([data-redash-dark]):is(html) .c,\n:root:where([data-redash-dark]):is(html)"
  );
});

test("extracts dark rules and the var() part of light rules, inside their at-rules", async () => {
  const { extractTheme, parse, serialize } = await load();
  const source = `
    .plain { color: red; }
    .tab { padding: 4px; border-color: var(--rd-border, #d9d9d9) !important; border-bottom: 0 !important; border-radius: 2px; }
    @media (max-width: 768px) {
      html[data-theme="dark"] .x { color: var(--rd-text); }
      .y { margin: 0; }
    }
    @font-face { font-family: f; src: url(a.woff); }
  `;
  const css = serialize(extractTheme(parse(source)));
  assert.equal(
    css,
    [
      ":where(html[data-redash-dark]):is(html) .tab {",
      "  border-color: var(--rd-border, #d9d9d9) !important;",
      "  border-bottom: 0 !important;",
      "}",
      "@media (max-width: 768px) {",
      "  html[data-redash-dark]:is(html) .x {",
      "    color: var(--rd-text);",
      "  }",
      "}",
    ].join("\n")
  );
});

test("parser keeps strings and parentheses intact", async () => {
  const { parse, stripComments } = await load();
  const [rule] = parse(stripComments('.a[title="{;}"]::after { content: "a;b"; background: url("x;y") /* c */; }'));
  assert.equal(rule.selector, '.a[title="{;}"]::after');
  assert.deepEqual(rule.declarations, ['content: "a;b"', 'background: url("x;y")']);
});
