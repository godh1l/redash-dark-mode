"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const en = JSON.parse(read("_locales/en/messages.json"));
const ru = JSON.parse(read("_locales/ru/messages.json"));
const popupHTML = read("popup.html");
const popupJS = read("popup.js");

function keys(object) { return Object.keys(object).sort(); }
function substitutions(message) {
  return [...message.matchAll(/\$([A-Z][A-Z_0-9]*)\$/g)].map(m => m[1]).sort();
}

test("manifest declares English fallback and localized metadata", () => {
  assert.equal(manifest.default_locale, "en");
  assert.equal(manifest.name, "__MSG_extensionName__");
  assert.equal(manifest.description, "__MSG_extensionDescription__");
  assert.equal(manifest.manifest_version, 3);
});

test("English and Russian catalogs contain the same message keys", () => {
  assert.deepEqual(keys(en), keys(ru));
  assert.ok(keys(en).length > 10);
});

test("all translations are non-empty, and placeholders match across locales", () => {
  for (const [locale, catalog] of [["en", en], ["ru", ru]]) {
    for (const [key, entry] of Object.entries(catalog)) {
      assert.equal(typeof entry.message, "string", `${locale}:${key}`);
      assert.ok(entry.message.trim(), `${locale}:${key} is empty`);
      assert.deepEqual(substitutions(entry.message), substitutions(en[key].message), `${locale}:${key} placeholders differ`);
      for (const variable of substitutions(entry.message)) {
        const placeholder = entry.placeholders?.[variable.toLowerCase()];
        assert.ok(placeholder, `${locale}:${key} missing ${variable} placeholder`);
        assert.match(placeholder.content, /^\$[1-9]\d*$/);
      }
    }
  }
});

test("every HTML localization key has both translations", () => {
  const keysInHTML = [...popupHTML.matchAll(/data-i18n="([a-zA-Z][a-zA-Z0-9]*)"/g)].map(m => m[1]);
  assert.ok(keysInHTML.length >= 5);
  for (const key of keysInHTML) {
    assert.ok(en[key] && ru[key], `missing HTML key: ${key}`);
  }
});

test("every JavaScript localization key has both translations", () => {
  const keysInJS = [...popupJS.matchAll(/\bt\(['"]([a-zA-Z][a-zA-Z0-9]*)['"]/g)].map(m => m[1]);
  assert.ok(keysInJS.length >= 5);
  for (const key of keysInJS) {
    assert.ok(en[key] && ru[key], `missing JS key: ${key}`);
  }
  assert.match(popupJS, /chrome\.i18n\.getMessage/);
});

test("per-site permissions remain optional", () => {
  assert.deepEqual(manifest.optional_host_permissions, ["https://*/*", "http://*/*"]);
  assert.ok(!manifest.host_permissions, "unexpected required host permissions");
  assert.ok(!manifest.content_scripts, "unexpected globally injected content scripts");
});

test("release workflow packages translations and runs test suite", () => {
  const workflow = read(".github/workflows/release.yml");
  assert.match(workflow, /popup\.html popup\.js icons _locales README\.md/);
  assert.match(workflow, /node --test tests\/\*\.test\.js/);
});
