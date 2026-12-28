// Phần xử lý chạy nền (trang ẩn của extension). Build ghép nội dung page.js vào hằng PAGE.
const { send, check } = BRIDGE;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const session = {
  get: k => send({ type: 'get', area: 'session', k }),
  set: (k, v) => send({ type: 'set', area: 'session', obj: { [k]: v } }),
  remove: k => send({ type: 'remove', area: 'session', k })
};
const tabInfo = tabId => send({ type: 'tab', tabId });

// Trước khi chạm vào trang NetSuite: hỏi lại máy chủ nếu lần xác nhận gần nhất đã quá 1 phút
let checkedAt = Date.now();
async function page(tabId, method, ...args) {
  if (Date.now() - checkedAt > 60000) { await check(); checkedAt = Date.now(); }
  return send({ type: 'exec', tabId, code: `${PAGE};window.__nsdh[${JSON.stringify(method)}](...${JSON.stringify(args)})` });
}

/* ---------- Quét danh sách nhiều trang ---------- */
const running = new Map(); // tabId -> {cancel}
const key = tabId => 'list:' + tabId;
const save = (tabId, data) => session.set(key(tabId), data);
const sig = rows => JSON.stringify(rows);

// Bấm nút "trang sau" rồi chờ dữ liệu đổi (kể cả khi trang tải lại)
async function nextPage(tabId, selector, prevSig) {
  if (!await page(tabId, 'clickNext', selector)) return null;
  for (let i = 0; i < 60; i++) {
    await sleep(350);
    try {
      if ((await tabInfo(tabId)).status !== 'complete') continue;
      const list = await page(tabId, 'listRows');
      if (list.rows.length && sig(list.rows) !== prevSig) return list;
    } catch (e) { /* trang đang tải */ }
  }
  return null;
}

async function crawl(tabId, selector) {
  const job = { cancel: false }; running.set(tabId, job);
  const data = { running: true, headers: [], rows: [], pages: 0, note: '', selector, startUrl: (await tabInfo(tabId)).url };
  try {
    let list = await page(tabId, 'listRows');
    if (!list.rows.length) throw new Error('Không tìm thấy bảng dữ liệu trên trang.');
    if (!selector) {
      const found = await page(tabId, 'findNext');
      if (found) selector = data.selector = found.selector;
    }
    data.total = list.total;
    const seen = new Set();
    while (list && !job.cancel && data.pages < 100) {
      const s = sig(list.rows);
      if (seen.has(s)) break;
      seen.add(s); data.pages++; data.headers = list.headers;
      list.rows.forEach((cells, i) => data.rows.push({ page: data.pages, row: i + 1, cells }));
      await save(tabId, data);
      if (!selector) break;
      if (data.total && data.rows.length >= data.total) break;
      list = await nextPage(tabId, selector, s);
    }
    data.note = job.cancel ? 'Đã dừng theo yêu cầu.' : data.pages >= 100 ? 'Dừng ở giới hạn 100 trang.'
      : data.total && data.rows.length >= data.total ? `Đủ ${data.total} dòng theo tổng trên màn hình.`
      : !selector ? 'Chưa tìm được nút trang sau nên mới gom trang đang mở. Hãy bấm ① rồi chọn nút >.'
      : data.pages === 1 ? 'Bấm nút đã chọn nhưng dữ liệu không đổi. Hãy bấm ① và chọn lại nút >.'
      : 'Hết trang (nút trang sau không còn đổi dữ liệu).';
  } catch (e) { data.note = 'Lỗi: ' + e.message; }
  data.running = false; await save(tabId, data); running.delete(tabId);
}

async function addPage(tabId) {
  const list = await page(tabId, 'listRows');
  const data = (await session.get(key(tabId))) || { headers: [], rows: [], pages: 0, selector: null, startUrl: (await tabInfo(tabId)).url };
  const known = new Set(data.rows.map(r => sig(r.cells)));
  const fresh = list.rows.filter(c => !known.has(sig(c)));
  if (fresh.length) {
    data.pages++; data.headers = list.headers;
    list.rows.forEach((cells, i) => data.rows.push({ page: data.pages, row: i + 1, cells }));
  }
  data.total = list.total; data.running = false; data.note = fresh.length ? 'Đã thêm trang đang mở.' : 'Trang này đã có trong bảng.';
  await save(tabId, data);
}

const waitLoad = async tabId => { for (let i = 0; i < 60; i++) { await sleep(350); if ((await tabInfo(tabId)).status === 'complete') return; } };

async function goTo(tabId, cells) {
  if (await page(tabId, 'highlightRow', cells)) return true;
  const data = (await session.get(key(tabId)));
  if (!data?.selector) return false;
  await send({ type: 'navigate', tabId, url: data.startUrl });
  await sleep(300); await waitLoad(tabId);
  let list = await page(tabId, 'listRows');
  for (let i = 0; i < data.pages && list; i++) {
    if (await page(tabId, 'highlightRow', cells)) return true;
    list = await nextPage(tabId, data.selector, sig(list.rows));
  }
  return false;
}

// Mở đúng chỗ cần làm rồi tô sáng nút. Người dùng tự bấm nút đó.
async function goDo(tabId, path, buttons) {
  const tab = await tabInfo(tabId);
  if (!tab.url) throw new Error('Tab đang mở không phải NetSuite.');
  const url = new URL(path, new URL(tab.url).origin);
  if (!/\.netsuite\.com$/.test(url.hostname)) throw new Error('Tab đang mở không phải NetSuite.');
  const info = await page(tabId, 'recordInfo');
  let id = tabId;
  const same = info.mode === 'view' && info.id && info.id === url.searchParams.get('id') && url.pathname.includes('/transactions/') && new URL(tab.url).pathname.includes('/transactions/');
  if (!same) {
    // Đang nhập dở (tạo/sửa) thì mở tab mới để không mất dữ liệu
    if (info.type && info.mode !== 'view') id = await send({ type: 'open', url: url.href, index: tab.index + 1 });
    else await send({ type: 'navigate', tabId, url: url.href });
    await sleep(500); await waitLoad(id);
  }
  if (!buttons?.length) return { newTab: id !== tabId, button: null };
  for (let i = 0; i < 8; i++) {
    const button = await page(id, 'pointTo', buttons).catch(() => null);
    if (button) return { newTab: id !== tabId, button };
    await sleep(500);
  }
  return { newTab: id !== tabId, button: null };
}

return {
  call: ({ tabId, method, args }) => page(tabId, method, ...args),
  crawl: ({ tabId, selector }) => { if (!running.has(tabId)) crawl(tabId, selector).catch(console.error); },
  cancel: ({ tabId }) => { const j = running.get(tabId); if (j) j.cancel = true; },
  addPage: ({ tabId }) => addPage(tabId),
  clearList: ({ tabId }) => session.remove(key(tabId)),
  goDo: ({ tabId, path, buttons }) => goDo(tabId, path, buttons),
  goTo: ({ tabId, cells }) => goTo(tabId, cells)
};
