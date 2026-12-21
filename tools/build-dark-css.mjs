#!/usr/bin/env node
// Builds dark.css from a Redash checkout that ships the native dark theme
// (<html data-theme="dark">, --rd-* palette), after its frontend build:
//
//   node tools/build-dark-css.mjs <redash checkout with client/dist built>
//
// The native theme is switched by <html data-theme="dark">. Stock Redash has no
// such theme, so this script ports it:
//   1. every rule with [data-theme="dark"] (palette tokens, antd colors, Redash rules);
//   2. every light rule that reads a --rd-* variable. The native build changed these
//      light rules to `var(--rd-x, <light value>)`; stock Redash still has the plain
//      light value, so the extension repeats the var() part for dark mode only;
//   3. Ace "tomorrow_night" colors for the stock "textmate" editor theme;
//   4. src/stock-overrides.css: what the native build does in JavaScript
//      (Plotly layout, funnel and pivot colors, an inline text color).
//
// Selectors are rewritten from html[data-theme="dark"] to html[data-redash-dark]:is(html).
// The extra :is(html) adds one type selector: Chrome inserts extension CSS before the
// page's own stylesheets, so without it a dark rule would lose every specificity tie
// that it wins in the native build (where it comes after the light rule).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DARK = "html[data-redash-dark]:is(html)";
const DARK_WHERE = ":where(html[data-redash-dark]):is(html)";

// Class hooks added by the native build -> the same element in stock Redash markup.
// Each replacement keeps the specificity of one class.
export const HOOKS = [
  [".redash-create-source-dialog", ':where(.ant-modal):has([data-test="CreateSourceDialog"])'],
  [".input-with-copy", ":where(.ant-input-group-wrapper):has(.anticon-copy)"],
  [".parameter-settings-button", '[data-test^="ParameterSettings-"]'],
  [".time-ago", '[data-test="TimeAgo"]'],
  [".cards-list", '[data-test="CardsList"]'],
  [".textbox-dialog-wrap", '[data-test="TextboxDialog"]'],
  [".widget-menu-button", '[data-test="WidgetDropdownButton"]'],
  [".widget-delete-button", '[data-test="WidgetDeleteButton"]'],
  [".criteria-editor", '[data-test="Criteria"]'],
  [".query-page-editor-area", ".p-absolute:where(.flex-fill.p-relative > .d-flex.flex-column.p-l-15.p-r-15)"],
  [".query-control-dropdown-button", '[data-test="QueryControlDropdownButton"]'],
  [".text-alignment-left", ':where(.ant-radio-button-wrapper):has([data-test="TextAlignmentSelect.Left"])'],
  [".text-alignment-center", ':where(.ant-radio-button-wrapper):has([data-test="TextAlignmentSelect.Center"])'],
  [".text-alignment-right", ':where(.ant-radio-button-wrapper):has([data-test="TextAlignmentSelect.Right"])'],
];

// ---------------------------------------------------------------- CSS parsing
// Minimal parser for compiled CSS: rules, nested at-rules, at-statements.
// Comments are dropped; strings and parentheses are respected.

function skipString(css, i) {
  const quote = css[i];
  for (i++; i < css.length; i++) {
    if (css[i] === "\\") i++;
    else if (css[i] === quote) return i + 1;
  }
  return i;
}

export function stripComments(css) {
  let out = "";
  for (let i = 0; i < css.length; ) {
    if (css[i] === '"' || css[i] === "'") {
      const end = skipString(css, i);
      out += css.slice(i, end);
      i = end;
    } else if (css.startsWith("/*", i)) {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 2;
    } else out += css[i++];
  }
  return out;
}

// Index of the "}" closing the block whose "{" is at `open`.
function blockEnd(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    const ch = css[i];
    if (ch === '"' || ch === "'") i = skipString(css, i) - 1;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return i;
  }
  throw new Error("Unclosed CSS block");
}

const NESTED_AT_RULES = /^@(media|supports|document|-moz-document)\b/;

export function parse(css) {
  const nodes = [];
  for (let i = 0; i < css.length; ) {
    while (i < css.length && /\s/.test(css[i])) i++;
    if (i >= css.length) break;
    // Prelude: up to "{" or (for at-statements) ";", outside strings and parentheses.
    let j = i;
    let parens = 0;
    for (; j < css.length; j++) {
      const ch = css[j];
      if (ch === '"' || ch === "'") j = skipString(css, j) - 1;
      else if (ch === "(") parens++;
      else if (ch === ")") parens--;
      else if (parens === 0 && (ch === "{" || ch === ";" || ch === "}")) break;
    }
    const prelude = css.slice(i, j).trim();
    if (css[j] !== "{") {
      if (prelude) nodes.push({ type: "statement", text: prelude });
      i = j + 1;
      continue;
    }
    const end = blockEnd(css, j);
    const body = css.slice(j + 1, end);
    if (prelude.startsWith("@")) {
      nodes.push(
        NESTED_AT_RULES.test(prelude)
          ? { type: "at", prelude, children: parse(body) }
          : { type: "raw", prelude, body }
      );
    } else {
      nodes.push({ type: "rule", selector: prelude, declarations: splitTopLevel(body, ";") });
    }
    i = end + 1;
  }
  return nodes;
}

export function splitTopLevel(text, separator) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'") i = skipString(text, i) - 1;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (ch === separator && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map(part => part.trim().replace(/\s+/g, " ")).filter(Boolean);
}

// ---------------------------------------------------------------- selectors

const DARK_FORMS = [
  [':where(html[data-theme="dark"])', DARK_WHERE],
  ['html[data-theme="dark"]', DARK],
];

export function applyHooks(selector) {
  for (const [from, to] of HOOKS) {
    // Whole class names only: ".time-ago" must not match ".time-ago-x".
    const pattern = new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w-])", "g");
    selector = selector.replace(pattern, to);
  }
  return selector;
}

export function darkSelector(selector) {
  let out = selector;
  for (const [from, to] of DARK_FORMS) out = out.split(from).join(to);
  if (out.includes("data-theme")) throw new Error(`Unsupported dark selector: ${selector}`);
  return applyHooks(out);
}

// A light selector, active in dark mode only, with one extra type selector.
export function compatSelector(selector) {
  const scoped = splitTopLevel(selector, ",").map(part => {
    const root = part.match(/^(html|:root)(?![\w-])/);
    if (root) return root[1] + ":where([data-redash-dark]):is(html)" + part.slice(root[1].length);
    return DARK_WHERE + " " + part;
  });
  return applyHooks(scoped.join(",\n"));
}

// ---------------------------------------------------------------- extraction

const IS_DARK = /data-theme="dark"/;
const USES_PALETTE = /var\(--rd-/;
const property = declaration => declaration.split(":")[0].trim();

// Longhands of a border property as "side-aspect" pairs ("top-color", ...).
const SIDES = ["top", "right", "bottom", "left"];
const ASPECTS = ["color", "style", "width"];
function borderLonghands(name) {
  const match = name.match(/^border(?:-(top|right|bottom|left))?(?:-(color|style|width))?$/);
  if (!match) return null;
  const [, side, aspect] = match;
  const sides = side ? [side] : SIDES;
  const aspects = aspect ? [aspect] : ASPECTS;
  return sides.flatMap(s => aspects.map(a => `${s}-${a}`));
}

// Whether declaring `later` after `earlier` overrides part of it.
function overlaps(earlier, later) {
  const a = borderLonghands(earlier);
  const b = borderLonghands(later);
  if (a && b) return a.some(longhand => b.includes(longhand));
  return later === earlier || later.startsWith(earlier + "-") || earlier.startsWith(later + "-");
}

// The var() declarations of a light rule, plus later declarations of the same rule
// that override part of them (`border-color: var(--rd-border); border-bottom: 0` keeps
// the bottom border reset).
function paletteDeclarations(declarations) {
  const themed = [];
  return declarations.filter(declaration => {
    const name = property(declaration).replace(/^-webkit-/, "");
    if (USES_PALETTE.test(declaration)) {
      themed.push(name);
      return true;
    }
    return themed.some(earlier => overlaps(earlier, name));
  });
}

// Rules of the native theme, in source order, inside their original at-rules.
export function extractTheme(nodes) {
  const out = [];
  for (const node of nodes) {
    if (node.type === "at") {
      const children = extractTheme(node.children);
      if (children.length) out.push({ ...node, children });
    } else if (node.type === "rule") {
      if (IS_DARK.test(node.selector)) {
        out.push({ ...node, selector: darkSelector(node.selector) });
      } else {
        const declarations = paletteDeclarations(node.declarations);
        if (declarations.length) out.push({ ...node, selector: compatSelector(node.selector), declarations });
      }
    }
  }
  return out;
}

export function serialize(nodes, indent = "") {
  return nodes
    .map(node => {
      if (node.type === "at") {
        return `${indent}${node.prelude} {\n${serialize(node.children, indent + "  ")}\n${indent}}`;
      }
      const body = node.declarations.map(d => `${indent}  ${d};`).join("\n");
      return `${indent}${splitTopLevel(node.selector, ",").join(`,\n${indent}`)} {\n${body}\n${indent}}`;
    })
    .join("\n");
}

// ---------------------------------------------------------------- Ace editor

// CSS string literals of an Ace module (themes keep their CSS in JS strings).
function aceCssStrings(source) {
  const strings = [];
  const literal = /"((?:[^"\\]|\\[\s\S])*)"/g;
  let match;
  while ((match = literal.exec(source))) {
    if (match[1].includes("{")) strings.push(match[1].replace(/\\\n/g, "\n").replace(/\\"/g, '"').replace(/\\n/g, "\n"));
  }
  return strings.join("\n");
}

// Stock Redash always uses the "textmate" theme (.ace-tm); the native dark theme
// switches the editor to "tomorrow_night" (.ace-tomorrow-night + .ace_dark).
export function aceRules(aceDir) {
  const read = name => fs.readFileSync(path.join(aceDir, name), "utf8");
  const textmate = parse(stripComments(aceCssStrings(read("theme-textmate.js")))).filter(n => n.type === "rule");
  const tomorrow = parse(stripComments(aceCssStrings(read("theme-tomorrow_night.js")))).filter(n => n.type === "rule");
  const core = ["ace.js", "ext-language_tools.js"]
    .map(name => parse(stripComments(aceCssStrings(read(name)))))
    .flat()
    .filter(n => n.type === "rule" && n.selector.includes(".ace_dark"));

  const scope = (selector, from) =>
    splitTopLevel(selector, ",")
      .map(part => `${DARK} ${part.split(from).join(".ace-tm")}`)
      .join(", ");
  // Textmate colors that tomorrow_night doesn't define fall back like in tomorrow_night:
  // text inherits the editor color, backgrounds disappear.
  const reset = textmate
    .filter(rule => rule.selector !== ".ace-tm")
    .map(rule => {
      const declarations = rule.declarations
        .map(d => d.split(":")[0].trim())
        .map(prop =>
          prop === "color" ? "color: inherit" : /^background/.test(prop) ? "background: none" : prop === "box-shadow" ? "box-shadow: none" : null
        )
        .filter(Boolean);
      return { type: "rule", selector: scope(rule.selector, ".ace-tm"), declarations };
    })
    .filter(rule => rule.declarations.length);
  const theme = tomorrow.map(rule => ({ ...rule, selector: scope(rule.selector, ".ace-tomorrow-night") }));
  const dark = core.map(rule => ({ ...rule, selector: scope(rule.selector, ".ace_dark") }));
  return [...reset, ...theme, ...dark];
}

// ---------------------------------------------------------------- build

function cssFiles(redashDir) {
  const dist = path.join(redashDir, "client", "dist");
  const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  const files = [...html.matchAll(/href="?\/?static\/([^"\s>]+\.css)/g)].map(m => path.join(dist, m[1]));
  if (!files.length) throw new Error(`No stylesheets in ${dist}/index.html`);
  return files; // vendors~app first, then app: the page's own order
}

export function build(redashDir, overridesCss) {
  const theme = cssFiles(redashDir).flatMap(file => extractTheme(parse(stripComments(fs.readFileSync(file, "utf8")))));
  const ace = aceRules(path.join(redashDir, "node_modules", "ace-builds", "src-noconflict"));
  return [
    "/*",
    " * Redash Dark Mode. GENERATED by tools/build-dark-css.mjs, do not edit by hand.",
    " * Source: the native Redash dark theme; see README.md (Updating the theme).",
    " * Active while <html data-redash-dark> is set by content.js.",
    " */",
    "",
    "/* ==== Native theme: palette, antd colors, Redash rules ==== */",
    serialize(theme),
    "",
    "/* ==== Ace editor: tomorrow_night colors on the textmate theme ==== */",
    serialize(ace),
    "",
    "/* ==== Stock Redash: what the native theme does in JavaScript (src/stock-overrides.css) ==== */",
    overridesCss.trim(),
    "",
  ].join("\n");
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const redashDir = process.argv[2];
  if (!redashDir) {
    console.error("Usage: node tools/build-dark-css.mjs <redash checkout with client/dist built>");
    process.exit(1);
  }
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const overrides = fs.readFileSync(path.join(repo, "src", "stock-overrides.css"), "utf8");
  const css = build(path.resolve(redashDir), overrides);
  fs.writeFileSync(path.join(repo, "dark.css"), css);
  console.log(`dark.css: ${css.length} bytes`);
}
