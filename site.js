// Helpers shared by the popup and the service worker. No host is enabled by default.
const REDASH_SITE_PREFIX = 'redash-site-';

function siteFromUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    // Chrome match patterns do not support ports: one grant covers all ports.
    return url.protocol + '//' + url.hostname;
  } catch (_) {
    return null;
  }
}

function sitePattern(origin) {
  return origin + '/*';
}

function siteId(origin) {
  // Deterministic ASCII identifier; each origin gets a separate registration.
  const encoded = Array.from(new TextEncoder().encode(origin), byte =>
    byte.toString(16).padStart(2, '0')).join('');
  return REDASH_SITE_PREFIX + encoded;
}

function siteScript(origin) {
  return {
    id: siteId(origin),
    matches: [sitePattern(origin)],
    js: ['content.js'],
    css: ['dark.css'],
    runAt: 'document_start',
    allFrames: false,
    persistAcrossSessions: true
  };
}

async function registerSite(origin) {
  const script = siteScript(origin);
  const current = await chrome.scripting.getRegisteredContentScripts({ids:[script.id]});
  if (current.length) await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
}

async function unregisterSite(origin) {
  const id = siteId(origin);
  const current = await chrome.scripting.getRegisteredContentScripts({ids:[id]});
  if (current.length) await chrome.scripting.unregisterContentScripts({ids:[id]});
}
