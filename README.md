# Redash Dark Mode

**Redash Dark Mode** is a lightweight browser extension that adds an optional dark appearance to [Redash](https://redash.io/) dashboards, queries, and visualizations.

It works with **user-selected Redash installations** rather than a hard-coded hostname. The extension supports Google Chrome and other Chromium-based browsers on Windows and macOS.

> **Current version:** **2.0.0** · **Distribution:** manual installation from GitHub · **Chrome Web Store:** not published

## Features

- **Three appearance modes:**
  - **Light** — keeps Redash's default light interface.
  - **Dark** — enables the extension's dark styling.
  - **System** — follows the operating system's light/dark preference.
- A port of a **native Redash dark theme** (built into Redash's own stylesheets, not
  guessed from the page): one palette for the whole UI, Ant Design components colored
  through their own theme variables, and dark versions of:
  - dashboards, widgets, navigation, settings pages, and dialogs;
  - the SQL editor (Ace "Tomorrow Night" colors) and query results;
  - tables, pivot tables (including the heatmap), and visualization editors;
  - Plotly charts (background, text, grid, hover labels), funnels, and other visualizations.
- **Steps aside automatically** on a Redash that already has its own dark theme, and
  keeps public dashboards and embeds light.
- **Per-site activation:** explicitly enable or disable the extension for each Redash installation.
- **Local settings:** saves the selected theme and the list of enabled sites in the browser.
- **No server changes:** does not modify the Redash backend, queries, or deployment configuration.
- **No telemetry or external API calls** in the extension's source code.

## Download the latest release

**[Download the latest release](https://github.com/godh1l/redash-dark-mode/releases/latest)**

On the release page, expand **Assets** and download the extension's ZIP archive (for example, `redash-dark-mode-v2.0.0.zip`).

If no release has been published yet, you can obtain the same source files through **Code → Download ZIP** in this repository.

The ZIP file is **not** installed directly. Extract it first, then select the extracted directory in your browser's extension manager.

## Languages

The extension popup and browser metadata are localized into **English** and **Russian** using Chrome's built-in localization system. Chrome selects the interface language automatically; English is the fallback language. No language-specific site permissions are required.

## Installation

### Google Chrome

1. Download the ZIP archive from [Releases](https://github.com/godh1l/redash-dark-mode/releases) or download the repository source.
2. Extract it to a **permanent folder** on your computer.
3. Open `chrome://extensions/`.
4. Enable **Developer mode** in the upper-right corner.
5. Click **Load unpacked**.
6. Select the extracted folder containing `manifest.json`.
7. Pin **Redash Dark Mode** to the browser toolbar if desired.

### Microsoft Edge

Follow the same procedure, but open `edge://extensions/` and enable **Developer mode** there.

Other Chromium-based browsers may support unpacked extensions, although their menus and policies can differ.

> **Important:** Do not delete, move, or rename the installed extension folder after loading it. If your organization manages browser extensions, its policies may prohibit unpacked extensions.

## Connect a Redash site

Redash Dark Mode does **not** automatically run on every website. You must authorize each site individually.

1. Open your Redash installation in a browser tab using `https://` or `http://`.
2. Click the **Redash Dark Mode** icon in the toolbar.
3. Click **Enable on this site** (the button currently appears in Russian as **«Включить на этом сайте»**).
4. Approve the browser's site-access permission request.
5. The tab reloads, and the extension applies the selected theme.

Repeat these steps for any additional Redash installations you use.

To disable the extension for a site, open that site's tab, click the extension icon, and select **Disable on this site** (**«Отключить на этом сайте»**). The extension unregisters its content scripts and removes the permission for that site.

**Security note:** The extension does not verify that a website is actually running Redash. Enable it **only on Redash sites you trust**. Chrome host permissions are granted by hostname and scheme; they cannot be restricted to a particular port through match patterns.

## Change the theme

Open the extension popup and select one of the following options:

| Mode | Behavior |
| --- | --- |
| **Light** | Uses Redash's default light appearance. |
| **Dark** | Applies the dark theme regardless of OS settings. |
| **System** | Follows the browser/operating system color-scheme preference. |

The choice is stored locally with `chrome.storage.local` and is reused when you reopen Redash. The same theme preference is shared across the Redash sites enabled in this browser profile.

The current popup UI is in Russian; the theme choices are **«Светлая»**, **«Тёмная»**, and **«Системная»**.

## Update the extension

Unpacked extensions **do not update automatically**.

1. Download the newest release ZIP.
2. Extract the new files, replacing the contents of the folder you originally loaded.
3. Open `chrome://extensions/` (or `edge://extensions/`).
4. Click **Reload** on the Redash Dark Mode extension card.
5. Refresh your open Redash tabs.

If you installed the extension from a Git clone, update it with:

```bash
git pull origin main
```

Then reload the extension in your browser.

**Upgrading from an older, single-domain build?** You may need to enable your Redash site again using the popup because the universal build uses explicit site permissions.

## Permissions and privacy

Redash Dark Mode uses [Manifest V3](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) and requests the following permissions:

| Permission | Purpose |
| --- | --- |
| `storage` | Stores the selected theme and enabled site origins locally. |
| `scripting` | Registers and unregisters the theme's JavaScript and CSS on authorized sites. |
| `activeTab` | Supports user-initiated interaction with the currently active tab. |
| Optional `https://*/*`, `http://*/*` | Allows Chrome to prompt for access to a site selected by the user. |

**Optional host permissions do not mean access to every website is granted automatically.** Access must be approved for each selected host. Once enabled, the extension can inspect the authorized page's DOM and modify presentation-related styles and attributes.

The source code does not contain tracking, telemetry, external network requests, or code that transmits query contents or page data to a remote service. Settings remain in the browser's local extension storage.

Read [PRIVACY.md](PRIVACY.md) for additional information.

## Compatibility and limitations

- **Browsers:** Google Chrome and other Chromium-based browsers supporting Manifest V3 and dynamic content-script registration.
- **Operating systems:** Windows and macOS; other desktop operating systems may work but have not been comprehensively tested.
- **Redash versions:** generated from and tested against Redash 25.1 (Ant Design 4). Other releases, custom forks, and plugins may render some components differently.
- **Charts:** user-defined series colors stay as configured. One difference from the native theme: its charts get axis lines in dark mode (Plotly draws them once an axis color is set); stock Redash charts have no axis line to color, so the extension keeps them without one.
- **Site detection:** there is no automatic check that the active website is a Redash installation.
- **Manual updates:** GitHub ZIP installations do not support automatic browser-managed updates.

This project changes the **appearance** of Redash; it does not add a native dark-mode setting to the Redash application or modify the server.

## Project structure

```text
redash-dark-mode/
├── manifest.json        # Extension manifest and permissions
├── background.js        # Site registration on install/startup
├── site.js              # Shared site-permission helpers
├── content.js           # Theme switch (data-redash-dark) and pivot heatmap colors
├── dark.css             # Dark theme, GENERATED by tools/build-dark-css.mjs
├── popup.html           # Extension popup UI
├── popup.js             # Popup state and enable/disable actions
├── src/
│   └── stock-overrides.css  # What the native theme does in JavaScript (charts, funnel, pivot)
├── tools/
│   └── build-dark-css.mjs   # Builds dark.css from a Redash build with the native theme
├── tests/               # node --test
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── README.md
├── CHANGELOG.md
└── PRIVACY.md
```

## How it works

The dark theme itself lives in Redash: a Redash build with the native dark theme switches it with
`<html data-theme="dark">` and reads every dark color from `--rd-*` CSS variables. Stock Redash
has neither, so `tools/build-dark-css.mjs` turns that build into `dark.css`:

1. every rule of the native theme, moved from `html[data-theme="dark"]` to the extension's
   `html[data-redash-dark]` attribute;
2. light rules that the native theme made palette-aware (`var(--rd-x, <light value>)`),
   repeated for dark mode only, because stock Redash still has the plain light value;
3. the class names the native theme added to Redash components, mapped to the same
   elements in stock markup (mostly their `data-test` attributes);
4. Ace "Tomorrow Night" colors for the editor, and `src/stock-overrides.css` for what the
   native theme does in JavaScript (Plotly layout, funnel bars, pivot heatmap).

`content.js` only sets `data-redash-dark` (on the Redash app, never on the login page,
public dashboards, or embeds, and never on a Redash that has its own theme) and computes
the pivot heatmap colors.

## Updating the theme

`dark.css` is generated; do not edit it by hand. To regenerate it from a Redash checkout
that ships the native dark theme:

```bash
# in the Redash checkout: build the frontend (client/dist)
yarn install --frozen-lockfile && yarn build
# in this repository
node tools/build-dark-css.mjs /path/to/redash
node --test tests/*.test.js
```

The script reads the stylesheets listed in `client/dist/index.html` and the Ace themes from
`node_modules/ace-builds`. Changes to the JavaScript-only parts go to `src/stock-overrides.css`.

## Troubleshooting

**The theme does not appear on my Redash site.**

- Open the Redash tab and check whether you have clicked **Enable on this site**.
- Make sure you accepted the permission prompt.
- Select **Dark** in the extension popup.
- Refresh the Redash tab; if necessary, reload the extension at `chrome://extensions/`.

**Chrome cannot load the extension.**

- Confirm you extracted the archive and selected the folder containing `manifest.json`.
- Check that **Developer mode** is enabled.
- Check whether a workplace browser policy blocks unpacked extensions.

**A chart or UI element is difficult to read.**

- Try reloading the page.
- Note your Redash version, browser version, and visualization type.
- Report the issue with a screenshot that does **not** expose private queries, credentials, or company data.

**The site was previously enabled but is no longer styled.**

- Check browser site permissions and enable it again through the popup.
- If you upgraded from a single-domain version, reconnect the site.

## License

This project is licensed under the MIT License.
See the [LICENSE](LICENSE) file for details.
