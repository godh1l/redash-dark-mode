# Changelog

## 1.1.2 — Table column label contrast

- Fixed low-contrast renamed column labels in the Table Visualization Editor.
- Improved readability of secondary column names in dark mode.
- Preserved existing table styling and behavior.


## 1.1.1 — CSS organization and audit

- Organized dark.css with documented sections.
- Added a CSS cascade audit covering 180 rules.
- Added automated CSS smoke tests.
- Preserved existing CSS declarations, rule order, and appearance.


## 1.1.0 — English and Russian localization

- Localized extension popup and metadata into English and Russian using Chrome i18n.
- Added English fallback and automatic language selection from the browser.
- Added automated translation completeness, placeholder, and manifest permission checks.
- Preserved per-site activation and optional host permissions.


## 1.0.2 — Performance improvements and automated checks

- Optimized DOM change handling: repeated scans now focus on affected subtrees and coalesce multiple mutations.
- Retained full-document scans on initial page load and when the appearance mode changes.
- Added tests for DOM scanning, JavaScript syntax, and the extension manifest in GitHub Actions.
- Kept the appearance and per-site permissions model unchanged.

## 1.0.1 — Page header styling

- Removed the page-header background and shadow in dark mode while preserving titles and action buttons.
- Added automatic ZIP packaging in GitHub Actions and release publishing from version tags.

## 1.0.0 — User-selected Redash sites

- Added enable/disable controls for user-selected Redash installations.
- Removed the hard-coded hostname restriction.
- Added optional browser host permissions, granted separately for each site.
- Preserved Light, Dark, and System appearance modes.
- Preserved existing CSS rules and interface styling.
- Added extension icons and installation instructions.

**Note:** This universal build supersedes an earlier site-specific build also labeled `1.0.0`. Users upgrading from that earlier build must re-enable their Redash site in the extension popup.
