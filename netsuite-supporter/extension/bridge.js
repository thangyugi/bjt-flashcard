// Cầu nối giữa trang LeoEdu và extension: chuyển nguyên câu hỏi / câu trả lời
if (!window.__nsBridge) {
  window.__nsBridge = true;
  const TYPES = ['status', 'on', 'off', 'settings', 'openSide'];
  window.addEventListener('message', async e => {
    const m = e.data;
    if (e.source !== window || e.origin !== location.origin || m?.ns !== 'leo-ns' || m.dir !== 'req' || !TYPES.includes(m.type)) return;
    let r;
    try { r = await chrome.runtime.sendMessage({ type: m.type, token: m.token, userId: m.userId }); }
    catch { r = { error: 'reload' }; } // extension vừa được cập nhật: cần tải lại trang
    window.postMessage({ ns: 'leo-ns', dir: 'res', id: m.id, ...r }, location.origin);
  });
  window.postMessage({ ns: 'leo-ns', dir: 'hello' }, location.origin);
}
