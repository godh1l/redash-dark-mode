# CSS cascade audit

Automatically generated from `dark.css` by `refactor_redash_css.py`.
This is **not** a list of defects: repeated selectors and overrides can be intentional.
Do not remove or reorder rules without checking rendered pages.

- Top-level CSS rules: **180**
- Unique selector expressions: **179**
- Exact duplicate selector/body pairs: **0**
- Repeated selector expressions: **1**
- Repeated-selector properties with different values: **0**

## Exact duplicate rules

None found.

## Repeated selector expressions

- Rules 105, 117: `html[data-redash-dark] .pvtTable td.pvtVal`

## Same-selector property overrides (review only)

None found.

## Visual regression checklist

- Dashboard listing and dashboard widgets
- SQL editor, query metadata and execution states
- Visualization Editor and Chart / Plotly
- Pivot heatmaps and custom HTML widgets
- JSON Viewer and modal dialogs
- Light, Dark and System modes
