// Vỏ extension: giữ công tắc, khung hiển thị và vài thao tác thô với tab NetSuite.
// Mọi logic (giao diện, đọc trang, nghiệp vụ) tải từ LeoEdu sau khi máy chủ xác nhận quyền.
const APP = '__APP__';
const TOOL_PAGE = APP + '/cong-cu/netsuite-supporter';
const local = chrome.storage.local, session = chrome.storage.session;
const isNetsuite = url => { try { const u = new URL(url); return u.protocol === 'https:' && u.hostname.endsWith('.netsuite.com'); } catch { return false; } };

/* ---------- Trạng thái ---------- */
async function state() {
  const s = await local.get(['on', 'token', 'userId', 'deviceId', 'mode']);
  if (!s.deviceId) await local.set({ deviceId: s.deviceId = crypto.randomUUID() });
  return { on: !!(s.on && s.token), token: s.token || null, userId: s.userId || null, deviceId: s.deviceId, mode: s.mode || 'side', scripts: await canRun() };
}
// "Allow User Scripts" đang bật?
async function canRun() { try { await chrome.userScripts.getScripts(); return true; } catch { return false; } }

async function turnOn({ token, userId }) {
  await local.set({ on: true, token, userId, reason: '' });
  await session.set({ dismissed: [] });
  await applyMode(); await closeWorker();
}
async function turnOff(reason = '') {
  const { token } = await local.get('token');
  await local.set({ on: false, token: null, reason });
  const { docked = [] } = await session.get('docked');
  await Promise.all(docked.map(id => showDock(id, false).catch(() => {})));
  await closeWorker(); await session.clear(); await applyMode();
  if (token) fetch(APP + '/api/ns/signout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }).catch(() => {});
}

/* ---------- Chế độ hiển thị ---------- */
async function applyMode() {
  const { on, mode } = await state();
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: on && mode === 'side' });
  await chrome.action.setPopup({ popup: on && mode === 'popup' ? 'shell.html?mode=popup' : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#36677d' });
  await chrome.action.setBadgeText({ text: on ? 'ON' : '' });
}
chrome.runtime.onStartup.addListener(applyMode);
chrome.runtime.onInstalled.addListener(async () => {
  await applyMode();
  // Trang LeoEdu đang mở sẵn chưa có cầu nối: chèn luôn để khỏi phải tải lại
  for (const t of await chrome.tabs.query({ url: '__APP_MATCH__' })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['bridge.js'] }).catch(() => {});
});
applyMode().catch(console.error);

function dock(src, on) {
  document.getElementById('__nsdh_dock')?.remove();
  document.body.style.paddingBottom = '';
  if (!on) return;
  const box = document.createElement('div'), grip = document.createElement('div'), frame = document.createElement('iframe');
  box.id = '__nsdh_dock';
  box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:320px;z-index:2147483646;background:#faf8f5;display:flex;flex-direction:column';
  grip.style.cssText = 'height:8px;cursor:ns-resize;background:#36677d;flex:none';
  grip.title = 'Kéo để đổi chiều cao';
  frame.src = src; frame.allow = 'clipboard-write'; frame.style.cssText = 'border:0;width:100%;flex:1';
  box.append(grip, frame); document.body.appendChild(box);
  document.body.style.paddingBottom = '320px';
  grip.onpointerdown = e => {
    grip.setPointerCapture(e.pointerId); frame.style.pointerEvents = 'none';
    grip.onpointermove = m => {
      const h = Math.min(Math.max(innerHeight - m.clientY, 120), innerHeight - 60);
      box.style.height = document.body.style.paddingBottom = h + 'px';
    };
    grip.onpointerup = () => { grip.onpointermove = null; frame.style.pointerEvents = ''; };
  };
}
const showDock = (tabId, on) => chrome.scripting.executeScript({ target: { tabId }, func: dock, args: [chrome.runtime.getURL(`shell.html?mode=bottom&tabId=${tabId}`), on] });
async function setDocked(tabId, on) {
  const { docked = [], dismissed = [] } = await session.get(['docked', 'dismissed']);
  const add = a => [...new Set([...a, tabId])], drop = a => a.filter(i => i !== tabId);
  await session.set(on ? { docked: add(docked), dismissed: drop(dismissed) } : { docked: drop(docked), dismissed: add(dismissed) });
  await showDock(tabId, on);
}
// Chế độ "Bên dưới": sang tab NetSuite là khung tự hiện, trừ khi người dùng đã đóng khung ở tab đó
async function autoDock(tab, loaded) {
  const s = await state();
  if (!s.on || s.mode !== 'bottom' || !isNetsuite(tab.url)) return;
  const { docked = [], dismissed = [] } = await session.get(['docked', 'dismissed']);
  if (dismissed.includes(tab.id)) return;
  if (!docked.includes(tab.id)) { if (tab.active) await setDocked(tab.id, true); }
  else if (loaded) await showDock(tab.id, true);
}
chrome.tabs.onUpdated.addListener((id, info, tab) => { if (info.status === 'complete') autoDock(tab, true).catch(() => {}); });
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab?.status === 'complete') autoDock(tab, false).catch(() => {});
});

const openWindow = tabId => chrome.windows.create({ url: chrome.runtime.getURL(`shell.html?mode=window&tabId=${tabId}`), type: 'popup', width: 520, height: 800 });
chrome.action.onClicked.addListener(async tab => {
  const s = await state();
  if (!s.on) return chrome.tabs.create({ url: TOOL_PAGE });
  if (s.mode === 'window') await openWindow(tab.id);
  if (s.mode === 'bottom' && isNetsuite(tab.url)) {
    const { docked = [] } = await session.get('docked');
    await setDocked(tab.id, !docked.includes(tab.id));
  }
});

/* ---------- Trang chạy nền: việc dài không bị ngắt khi đóng khung hoặc trang NetSuite tải lại ---------- */
let opening = null;
const hasWorker = async () => (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0;
async function job(msg) {
  if (!(await state()).on) throw new Error('Công cụ đang tắt.');
  if (!await hasWorker()) {
    opening ||= chrome.offscreen.createDocument({ url: 'shell.html?mode=worker', reasons: ['IFRAME_SCRIPTING'], justification: 'Chạy phần xử lý của NetSuite Supporter tải từ LeoEdu.' }).finally(() => { opening = null; });
    await opening;
  }
  const r = await chrome.runtime.sendMessage({ to: 'worker', name: msg.name, payload: msg.payload });
  if (!r) throw new Error('Phần chạy nền không trả lời. Hãy thử lại.');
  if (r.error) throw new Error(r.error);
  return r.result;
}
async function closeWorker() { if (await hasWorker()) await chrome.offscreen.closeDocument().catch(() => {}); }

/* ---------- Thao tác thô, chỉ trên tab NetSuite ---------- */
async function nsTab(tabId) {
  const t = await chrome.tabs.get(tabId);
  if (!isNetsuite(t.url)) throw new Error('Tab đang mở không phải NetSuite.');
  return t;
}
const nsUrl = url => { if (!isNetsuite(url)) throw new Error('Chỉ mở được trang NetSuite.'); return url; };
const kv = area => area === 'session' ? session : local;

const handlers = {
  state,
  off: ({ reason }) => turnOff(reason),
  openApp: () => chrome.tabs.create({ url: TOOL_PAGE }).then(() => null),
  openSettings: () => chrome.tabs.create({ url: 'chrome://extensions/?id=' + chrome.runtime.id }).then(() => null),
  activeTab: async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id,
  tab: async ({ tabId }) => { const t = await chrome.tabs.get(tabId); return { status: t.status, index: t.index, url: isNetsuite(t.url) ? t.url : '' }; },
  navigate: async ({ tabId, url }) => { await nsTab(tabId); await chrome.tabs.update(tabId, { url: nsUrl(url) }); },
  open: async ({ url, index }) => (await chrome.tabs.create({ url: nsUrl(url), index })).id,
  exec: async ({ tabId, code }) => {
    if (!(await state()).on) throw new Error('Công cụ đang tắt.');
    await nsTab(tabId);
    const [r] = await chrome.userScripts.execute({ target: { tabId }, world: 'MAIN', injectImmediately: true, js: [{ code }] });
    if (r?.error) throw new Error(r.error);
    return r?.result;
  },
  // Dữ liệu của giao diện nằm dưới tiền tố "ui." để không đụng công tắc và mã thiết bị
  get: async ({ area, k }) => (await kv(area).get('ui.' + k))['ui.' + k],
  set: ({ area, obj }) => kv(area).set(Object.fromEntries(Object.entries(obj).map(([k, v]) => ['ui.' + k, v]))),
  remove: ({ area, k }) => kv(area).remove('ui.' + k),
  mode: async ({ mode, tabId }) => {
    await local.set({ mode }); await applyMode();
    const { docked = [] } = await session.get('docked');
    if (mode === 'bottom') { if (tabId && isNetsuite((await chrome.tabs.get(tabId)).url)) await setDocked(tabId, true); }
    else {
      await Promise.all(docked.map(id => showDock(id, false).catch(() => {})));
      await session.set({ docked: [], dismissed: [] });
    }
    if (mode === 'window') await openWindow(tabId);
  },
  closeDock: ({ tabId }) => setDocked(tabId, false),
  job
};

// Lệnh từ trang LeoEdu (qua bridge.js)
const web = {
  status: async () => { const s = await state(); return { version: chrome.runtime.getManifest().version, on: s.on, userId: s.userId, deviceId: s.deviceId, mode: s.mode, scripts: s.scripts }; },
  on: async m => {
    if (typeof m.token !== 'string' || !/^[0-9a-f]{64}$/.test(m.token)) throw new Error('Mã thiết bị không hợp lệ.');
    await turnOn(m); return web.status();
  },
  off: async () => { await turnOff(); return web.status(); },
  settings: () => handlers.openSettings()
};

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg?.to === 'worker') return;
  const own = sender.url?.startsWith(chrome.runtime.getURL(''));
  const table = own ? handlers : sender.origin === APP && sender.frameId === 0 ? web : null;
  if (!table || !Object.hasOwn(table, msg.type)) {
    // Mở khung bên phải phải chạy ngay trong cú bấm của người dùng, không được chờ
    if (table === web && msg.type === 'openSide') chrome.sidePanel.open({ windowId: sender.tab.windowId }).then(() => reply({ result: true }), e => reply({ error: e.message }));
    else return;
    return true;
  }
  Promise.resolve().then(() => table[msg.type](msg)).then(result => reply({ result }), e => reply({ error: e.message || String(e) }));
  return true;
});
