/**
 * Khung trống mà extension nhúng vào. Trang này công khai nhưng không chứa gì: nó nhận mã thiết bị từ extension,
 * gửi lên /api/ns/app, và chỉ khi máy chủ xác nhận quyền mới có giao diện (hoặc phần xử lý chạy nền) để hiện.
 */
const BOOT = String.raw`
(() => {
  const waiting = new Map(); let seq = 0, init = null, shell = null, jobs = null;
  const post = m => parent.postMessage(m, shell || '*');
  const send = msg => new Promise((ok, no) => { const id = ++seq; waiting.set(id, { ok, no }); post({ type: 'cmd', id, msg }); });
  const server = async (path, body) => {
    let res;
    try { res = await fetch(path, { method: 'POST', headers: { Authorization: 'Bearer ' + init.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); }
    catch { throw new Error('Không kết nối được LeoEdu.'); }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { send({ type: 'denied', reason: data.error }).catch(() => {}); throw new Error('Quyền dùng công cụ đã hết hiệu lực.'); }
    if (!res.ok) throw new Error(res.status === 503 ? 'Máy chủ LeoEdu đang bận. Hãy thử lại sau.' : data.error || 'Máy chủ báo lỗi.');
    return data;
  };
  const run = (js, ...args) => {
    const s = document.createElement('script'); s.textContent = 'window.__ns=' + js; document.head.append(s); s.remove();
    const f = window.__ns; delete window.__ns; return f(...args);
  };
  async function start() {
    const note = document.getElementById('boot');
    try {
      if (init.mode === 'worker') {
        const { js } = await server('/api/ns/app', { part: 'worker' });
        jobs = run(js, { send, check: () => server('/api/ns/check') });
      } else {
        const { html, css, js, boot } = await server('/api/ns/app', { part: 'panel' });
        document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
        document.body.innerHTML = html;
        run(js, { send, mode: init.mode, setting: init.setting, api: async (op, args) => (await server('/api/ns/run', { op, args })).result,
          log: events => server('/api/ns/log', { events }), save: snippet => server('/api/ns/snippet', snippet), project: q => server('/api/ns/project', q), prefs: p => server('/api/ns/prefs', p) }, boot);
      }
      send({ type: 'loaded' });
    } catch (e) {
      if (!note) throw e;
      note.textContent = e.message + ' ';
      const b = document.createElement('button'); b.textContent = 'Thử lại'; b.onclick = () => location.reload(); note.append(b);
    }
  }
  addEventListener('message', async e => {
    if (e.source !== parent || !e.origin.startsWith('chrome-extension://') || (shell && e.origin !== shell)) return;
    const m = e.data || {};
    if (m.type === 'init' && !init) { shell = e.origin; init = m; start(); }
    else if (m.type === 'result') { const w = waiting.get(m.id); waiting.delete(m.id); if (w) m.error ? w.no(new Error(m.error)) : w.ok(m.result); }
    else if (m.type === 'job' && jobs) {
      let r; try { r = { result: await jobs[m.name](m.payload) }; } catch (err) { r = { error: err.message || String(err) }; }
      post({ type: 'reply', id: m.id, ...r });
    }
  });
  if (parent !== window) parent.postMessage({ type: 'ready' }, '*');
  else document.getElementById('boot').textContent = 'Trang này chỉ dùng bên trong extension NetSuite Supporter.';
})();`;

const HTML = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>NetSuite Supporter</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Geist+Mono&display=swap" media="print" onload="this.media='all'">
<style>body{margin:0;background:#faf8f5;color:#57524d;font:14px/1.6 system-ui,sans-serif}#boot{padding:20px}</style></head>
<body><p id="boot">Đang tải…</p><script>${BOOT}</script></body></html>`;

export const dynamic = "force-static";

export function GET() {
  return new Response(HTML, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      // Chỉ nhúng được trong extension, kể cả khi khung nằm trên trang NetSuite hoặc trong F12
      "Content-Security-Policy": "frame-ancestors chrome-extension: devtools: https://*.netsuite.com",
    },
  });
}
