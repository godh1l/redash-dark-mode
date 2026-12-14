const $ = id => document.getElementById(id);
let activeOrigin = null;
let activeTabId = null;
let busy = false;

function showError(message='') { $('error').textContent = message; }
function setBusy(next) {
  busy=next;
  $('enable').disabled = next || !activeOrigin;
  $('disable').disabled = next;
}

async function refreshSiteStatus() {
  if (!activeOrigin) return;
  const [{enabledOrigins=[]}, hasAccess] = await Promise.all([
    chrome.storage.local.get({enabledOrigins:[]}),
    chrome.permissions.contains({origins:[sitePattern(activeOrigin)]})
  ]);
  const enabled = enabledOrigins.includes(activeOrigin) && hasAccess;
  $('enable').hidden = enabled;
  $('disable').hidden = !enabled;
  $('status').textContent = enabled ? 'Тема включена для этого сайта.' : 'Сайт пока не подключён.';
  setBusy(false);
}

async function initialize() {
  const {mode='dark'} = await chrome.storage.local.get({mode:'dark'});
  for (const input of document.querySelectorAll('input[name="mode"]')) {
    input.checked = input.value===mode;
    input.addEventListener('change', () => chrome.storage.local.set({mode:input.value}));
  }
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  activeTabId = tab?.id ?? null;
  activeOrigin = siteFromUrl(tab?.url);
  if (!activeOrigin) {
    $('site').textContent='Откройте страницу Redash по адресу http:// или https://.';
    $('enable').hidden=true;
    return;
  }
  $('site').textContent = activeOrigin;
  await refreshSiteStatus();
}

$('enable').addEventListener('click', async () => {
  if (!activeOrigin || busy) return;
  showError();
  const origin=activeOrigin;
  // This MUST be the first async Chrome call in the click gesture.
  // Awaiting storage or tabs first would lose the permission user gesture.
  const request = chrome.permissions.request({origins:[sitePattern(origin)]});
  setBusy(true);
  try {
    if (!await request) {
      $('status').textContent='Разрешение не предоставлено.';
      return;
    }
    await registerSite(origin);
    const {enabledOrigins=[]}=await chrome.storage.local.get({enabledOrigins:[]});
    await chrome.storage.local.set({enabledOrigins:[...new Set([...enabledOrigins,origin])]});
    await refreshSiteStatus();
    // Reload so both CSS and JS enter at document_start, even on an already-open page.
    if (activeTabId !== null) await chrome.tabs.reload(activeTabId);
  } catch(e) {showError('Не удалось включить: '+e.message);}
  finally {setBusy(false);}
});

$('disable').addEventListener('click', async () => {
  if (!activeOrigin || busy) return;
  setBusy(true); showError();
  try {
    await unregisterSite(activeOrigin);
    const {enabledOrigins=[]}=await chrome.storage.local.get({enabledOrigins:[]});
    await chrome.storage.local.set({enabledOrigins:enabledOrigins.filter(x=>x!==activeOrigin)});
    await chrome.permissions.remove({origins:[sitePattern(activeOrigin)]});
    await refreshSiteStatus();
    if (activeTabId !== null) await chrome.tabs.reload(activeTabId);
  } catch(e) {showError('Не удалось отключить: '+e.message);}
  finally {setBusy(false);}
});

initialize().catch(e=>showError('Ошибка инициализации: '+e.message));
