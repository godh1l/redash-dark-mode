importScripts('site.js');

// Persistent registration survives ordinary browser restarts. Reconciliation
// additionally handles extension upgrades and permissions removed in Chrome UI.
async function reconcileSites() {
  const {enabledOrigins=[]} = await chrome.storage.local.get({enabledOrigins:[]});
  const desired = new Set();
  for (const origin of enabledOrigins) {
    if (siteFromUrl(origin) !== origin) continue;
    if (await chrome.permissions.contains({origins:[sitePattern(origin)]})) {
      desired.add(origin);
    }
  }
  const registered = await chrome.scripting.getRegisteredContentScripts();
  const stale = registered.filter(item => item.id.startsWith(REDASH_SITE_PREFIX) &&
    ![...desired].some(origin => siteId(origin) === item.id)).map(item=>item.id);
  if (stale.length) await chrome.scripting.unregisterContentScripts({ids:stale});
  for (const origin of desired) await registerSite(origin);
  if (desired.size !== enabledOrigins.length) {
    await chrome.storage.local.set({enabledOrigins:[...desired]});
  }
}

chrome.runtime.onInstalled.addListener(() => { reconcileSites().catch(console.error); });
chrome.runtime.onStartup.addListener(() => { reconcileSites().catch(console.error); });
chrome.permissions.onRemoved.addListener(({origins=[]}) => {
  if (origins.length) reconcileSites().catch(console.error);
});
