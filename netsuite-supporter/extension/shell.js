// Khung chứa giao diện tải từ LeoEdu. Chuyển lệnh giữa giao diện (iframe) và background.
const APP = '__APP__';
const params = new URLSearchParams(location.search);
const MODE = params.get('mode') || 'side';
document.body.dataset.mode = MODE;
const $ = s => document.querySelector(s);
const bg = async msg => {
  const r = await chrome.runtime.sendMessage(msg);
  if (r?.error) throw new Error(r.error);
  return r?.result;
};
const tabId = async () => chrome.devtools?.inspectedWindow?.tabId ?? (Number(params.get('tabId')) || bg({ type: 'activeTab' }));

/* ---------- Màn chờ: chưa bật, bị thu hồi, thiếu quyền chạy ---------- */
const GATES = {
  off: ['Công cụ đang tắt', 'Đăng nhập LeoEdu rồi bật công tắc NetSuite Supporter để dùng ở đây.', 'Mở trang bật công cụ', 'openApp'],
  revoked: ['Quyền dùng đã bị thu hồi', 'Tài khoản LeoEdu này không còn được phép dùng công cụ. Hãy liên hệ quản trị viên.', 'Mở LeoEdu', 'openApp'],
  expired: ['Cần bật lại', 'Phiên trên trình duyệt này đã hết hạn, hoặc thiết bị đã bị gỡ khỏi tài khoản.', 'Mở trang bật công cụ', 'openApp'],
  scripts: ['Còn một bước cài đặt', 'Trong trang chi tiết của NetSuite Supporter, bật “Allow User Scripts” (Cho phép tập lệnh người dùng). Chỉ cần làm một lần.', 'Mở trang cài đặt', 'openSettings']
};
function gate(key) {
  frame?.remove(); frame = null;
  const [title, text, label, action] = GATES[key] || GATES.off;
  $('#title').textContent = title; $('#text').textContent = text; $('#main').textContent = label;
  $('#main').onclick = () => bg({ type: action });
  $('#retry').hidden = key !== 'scripts';
  // Trình duyệt chỉ cấp API mới cho extension sau khi nạp lại
  $('#retry').onclick = async () => { if ((await bg({ type: 'state' })).scripts) render(); else chrome.runtime.reload(); };
  $('#gate').hidden = false;
}

let frame = null, current = null, loaded, whenLoaded = new Promise(r => { loaded = r; });
async function render() {
  current = await bg({ type: 'state' });
  if (!current.on) return gate((MODE === 'worker' ? null : (await chrome.storage.local.get('reason')).reason) || 'off');
  if (!current.scripts) return gate('scripts');
  $('#gate').hidden = true;
  frame?.remove();
  frame = document.createElement('iframe');
  frame.src = APP + '/ns-panel'; frame.allow = 'clipboard-write'; frame.title = 'NetSuite Supporter';
  document.body.append(frame);
}
if (MODE !== 'worker') chrome.storage.local.onChanged.addListener(c => { if (c.token || c.on) render(); });

/* ---------- Lệnh từ giao diện ---------- */
let opening = null, target = null;
if (MODE !== 'worker') (async () => { const id = await tabId(), t = id && await chrome.tabs?.get(id); target = t && { windowId: t.windowId }; })().catch(() => {});
const closeSelf = async () => MODE === 'bottom' ? bg({ type: 'closeDock', tabId: await tabId() }) : window.close();
const local = {
  tabId,
  loaded: () => loaded(),
  denied: ({ reason }) => bg({ type: 'off', reason }),
  // sidePanel.open chỉ chạy ngay trong thao tác của người dùng nên tách khỏi switchMode
  openSide: () => { opening = target && chrome.sidePanel ? chrome.sidePanel.open(target) : null; opening?.catch(() => {}); },
  switchMode: async ({ mode }) => {
    await bg({ type: 'mode', mode, tabId: await tabId() });
    if (mode === 'side') { if (!opening) throw new Error('no side panel'); await opening; }
    if (mode === 'popup') await chrome.action.openPopup(target || {});
    if (mode !== MODE && MODE !== 'bottom') window.close(); // khung dưới đã được background gỡ
  },
  close: closeSelf
};
const FORWARD = ['get', 'set', 'remove', 'open', 'job', ...(MODE === 'worker' ? ['tab', 'navigate', 'exec'] : [])];

const pending = new Map(); let seq = 0;
const post = m => frame?.contentWindow?.postMessage(m, APP);
window.addEventListener('message', async e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== APP) return;
  const m = e.data || {};
  if (m.type === 'ready') return post({ type: 'init', token: current.token, mode: MODE, setting: current.mode });
  if (m.type === 'reply') { pending.get(m.id)?.(m); pending.delete(m.id); return; }
  if (m.type !== 'cmd') return;
  let r;
  try {
    const { type } = m.msg;
    if (Object.hasOwn(local, type)) r = { result: await local[type](m.msg) };
    else if (FORWARD.includes(type)) r = { result: await bg(m.msg) };
    else throw new Error('Lệnh không hỗ trợ: ' + type);
  } catch (err) { r = { error: err.message || String(err) }; }
  post({ type: 'result', id: m.id, ...r });
});

// Trang chạy nền nhận việc từ background rồi giao cho phần xử lý trong iframe
if (MODE === 'worker') chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg?.to !== 'worker') return;
  const timeout = new Promise((_, no) => setTimeout(() => no(new Error('Không kết nối được LeoEdu.')), 20000));
  Promise.race([whenLoaded, timeout]).then(() => new Promise(done => {
    const id = ++seq; pending.set(id, done); post({ type: 'job', id, name: msg.name, payload: msg.payload });
  })).then(({ result, error }) => reply({ result, error }), e => reply({ error: e.message }));
  return true;
});
render();
