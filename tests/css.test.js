"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const css = fs.readFileSync("dark.css", "utf8");
const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");

test("dark.css has balanced rule blocks and named sections", () => {
  assert.ok(css.includes("SECTION 13 | Page header background"));
  assert.ok(css.includes("SECTION 01") || css.includes("01 Base theme"));
  let depth = 0;
  for (const ch of stripped) {
    if (ch === "{") depth++;
    if (ch === "}") depth--;
    assert.ok(depth >= 0, "unexpected closing brace");
  }
  assert.equal(depth, 0, "unclosed CSS block");
});

test("dark theme and page-header styling are preserved", () => {
  assert.match(stripped, /data-redash-dark/);
  assert.match(stripped, /\.page-header-wrapper/);
  assert.match(stripped, /background:\s*transparent\s*!important/);
});
