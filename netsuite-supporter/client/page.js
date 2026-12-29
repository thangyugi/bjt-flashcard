// Chạy trong MAIN world của tab NetSuite. Chỉ ĐỌC record; không setValue, không save.
(() => {
  const VERSION = '2.0.0';
  if (window.__nsdh?.version === VERSION) return;
  const safe = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };
  const clean = s => (s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/\s*[*＊]\s*$/, '').trim();
  // Ngày giờ theo múi giờ máy (toISOString sẽ lùi 1 ngày ở Nhật)
  const two = n => String(n).padStart(2, '0');
  const ser = v => v instanceof Date
    ? `Date(${v.getFullYear()}-${two(v.getMonth() + 1)}-${two(v.getDate())} ${two(v.getHours())}:${two(v.getMinutes())})`
    : v;
  const esc = s => CSS.escape(s);

  const loadModules = names => new Promise(res => {
    if (typeof window.require !== 'function') return res(null);
    const t = setTimeout(() => res(null), 8000);
    try {
      window.require(names, (...m) => { clearTimeout(t); res(m); }, () => { clearTimeout(t); res(null); });
    } catch (e) { clearTimeout(t); res(null); }
  });

  function recordInfo() {
    const p = new URLSearchParams(location.search);
    const type = safe(() => window.nlapiGetRecordType(), null) || null;
    const rid = safe(() => window.nlapiGetRecordId(), null);
    const urlId = p.get('id');
    const editing = p.get('e') === 'T';
    // Màn hình tạo từ chứng từ khác (?id=<đơn gốc>&transform=salesord&e=T) hoặc bản sao: id trên URL là của bản GỐC
    const fromOther = editing && (p.has('transform') || p.get('cp') === 'T' || (type && (rid === '' || String(rid) === '-1')));
    const id = fromOther ? null : rid || urlId || null;
    let mode = 'view';
    if (p.get('cp') === 'T' || (p.get('memdoc') && p.get('memdoc') !== '0')) mode = 'copy';
    else if (fromOther || !urlId) mode = 'create';
    else if (editing) mode = 'edit';
    return { type, id: id && id !== '-1' ? String(id) : null, mode, title: document.title, url: location.href };
  }

  function labelFromDom(fieldId) {
    const el = document.getElementById(fieldId + '_fs_lbl') || document.getElementById(fieldId + '_lbl');
    return el ? clean(el.textContent) : '';
  }

  function scanDom() {
    const out = new Map();
    const add = (id, label, value, domType) => {
      if (!id || out.has(id)) return;
      out.set(id, { id, label, text: value, domType });
    };
    document.querySelectorAll('.uir-field-wrapper').forEach(w => {
      const id = w.getAttribute('data-field-name') || (w.getAttribute('data-walkthrough') || '').replace(/^Field:/, '');
      const lbl = w.querySelector('.uir-label, .smallgraytextnolink');
      const val = w.querySelector('.uir-field');
      const input = id && w.querySelector(`[name="${esc(id)}"]`);
      const text = input && input.type !== 'hidden' ? input.value : clean(val && val.textContent);
      add(id, clean(lbl && lbl.textContent), text, w.getAttribute('data-field-type') || '');
    });
    document.querySelectorAll('[id$="_fs_lbl"]').forEach(l => {
      const id = l.id.slice(0, -7);
      const v = document.getElementById(id + '_val') || document.getElementById(id + '_fs');
      add(id, clean(l.textContent), clean(v && v.textContent), '');
    });
    return out;
  }

  function domSublists() {
    return [...document.querySelectorAll('table[id$="_splits"]')].map(t => {
      const head = t.querySelector('tr.uir-machine-headerrow, tr.uir-list-headerrow');
      return {
        id: t.id.slice(0, -7),
        headers: head ? [...head.children].map(c => clean(c.getAttribute('data-label') || c.textContent)).filter(Boolean) : []
      };
    });
  }

  function fieldRow(rec, cur, id, dom) {
    const f = safe(() => rec && rec.getField({ fieldId: id }), null);
    const cf = safe(() => cur && cur.getField({ fieldId: id }), null);
    const src = cur && cf ? cur : rec;
    const d = dom.get(id);
    const meta = cf || f;
    let value = safe(() => src && src.getValue({ fieldId: id }), null);
    let text = safe(() => src && src.getText({ fieldId: id }), null);
    if (value === null && d) value = d.text;
    if ((text === null || text === '') && d) text = d.text;
    return {
      id,
      label: (d && d.label) || labelFromDom(id) || (meta && clean(meta.label)) || '',
      type: (meta && meta.type) || (d && d.domType) || '',
      value: ser(value), text: ser(text),
      mandatory: !!(meta && meta.isMandatory),
      onScreen: !!d
    };
  }

  async function scan(opts = {}) {
    const info = recordInfo();
    const dom = scanDom();
    const mods = await loadModules(['N/currentRecord', 'N/record']);
    let cur = null, rec = null, apiNote = '';
    if (mods) {
      const [currentRecord, record] = mods;
      cur = await (currentRecord.get.promise
        ? currentRecord.get.promise().catch(() => null)
        : Promise.resolve(safe(() => currentRecord.get(), null)));
      if (info.mode === 'view' || info.mode === 'edit') {
        if (info.type && info.id) {
          try { rec = await record.load.promise({ type: info.type, id: info.id }); }
          catch (e) { apiNote = 'record.load lỗi: ' + (e.name || e.message); }
        }
      }
      if (info.mode === 'view') cur = null;
      if (cur && !info.type) info.type = safe(() => cur.type, null);
    } else apiNote = 'Trang này không có require() của SuiteScript; chỉ đọc được từ giao diện.';

    const base = rec || cur;
    const ids = new Set(dom.keys());
    if (opts.allFields !== false) (safe(() => base.getFields(), []) || []).forEach(i => ids.add(i));
    const fields = [...ids].map(id => fieldRow(rec, cur, id, dom));

    const ds = domSublists();
    const sublistIds = new Set([...(safe(() => base.getSublists(), []) || []), ...ds.map(s => s.id)]);
    const sublists = [...sublistIds].map(sid => {
      const src = cur || rec;
      const count = safe(() => src.getLineCount({ sublistId: sid }), -1);
      const headers = (ds.find(s => s.id === sid) || {}).headers || [];
      let cols = safe(() => base.getSublistFields({ sublistId: sid }), []) || [];
      const columns = cols.map(fid => {
        const f = safe(() => count > 0 ? base.getSublistField({ sublistId: sid, fieldId: fid, line: 0 }) : null, null);
        const value = count > 0 ? safe(() => src.getSublistValue({ sublistId: sid, fieldId: fid, line: 0 }), null) : null;
        const text = count > 0 ? safe(() => src.getSublistText({ sublistId: sid, fieldId: fid, line: 0 }), null) : null;
        return { id: fid, label: (f && clean(f.label)) || '', type: (f && f.type) || '', value: ser(value), text: ser(text), mandatory: !!(f && f.isMandatory) };
      });
      return { id: sid, lineCount: Math.max(count, 0), columns, headers };
    }).filter(s => s.columns.length || s.headers.length);

    return { info, fields, sublists, apiNote };
  }

  async function deployments() {
    const info = recordInfo();
    if (!info.type) return { info, rows: [], error: 'Không xác định được record type. Hãy mở một trang record.' };
    if (!/^[a-z0-9_]+$/i.test(info.type)) return { info, rows: [], error: 'Record type không hợp lệ.' };
    const mods = await loadModules(['N/query']);
    if (!mods) return { info, rows: [], error: 'Không nạp được N/query trên trang này.' };
    const sql = `SELECT s.id AS id, s.name AS name, s.scriptid AS scriptid, s.scripttype AS scripttype,
        s.apiversion AS apiversion, s.isinactive AS inactive, d.scriptid AS deployid,
        d.status AS status, d.isdeployed AS deployed
      FROM script s INNER JOIN scriptdeployment d ON d.script = s.id
      WHERE UPPER(d.recordtype) = ? ORDER BY s.scripttype, s.name`;
    try {
      const q = mods[0];
      const opt = { query: sql, params: [info.type.toUpperCase()] };
      const rs = await (q.runSuiteQL.promise ? q.runSuiteQL.promise(opt) : q.runSuiteQL(opt));
      return { info, rows: rs.asMappedResults() };
    } catch (e) {
      return { info, rows: [], error: 'SuiteQL lỗi (thường do role thiếu quyền): ' + (e.message || e.name) };
    }
  }

  // Mọi script của account, kèm deployment. Chỉ đọc.
  async function scripts() {
    const { sql, notes } = await business();
    // Role không đọc được bảng file thì vẫn có danh sách, chỉ thiếu tên file
    const base = `s.id AS id, s.name AS name, s.scriptid AS scriptid, s.scripttype AS scripttype, s.apiversion AS apiversion, s.isinactive AS inactive`;
    const rows = await sql('file của script', `SELECT ${base}, s.scriptfile AS file, BUILTIN.DF(s.scriptfile) AS filename FROM script s ORDER BY s.name`)
      || await sql('danh sách script', `SELECT ${base} FROM script s ORDER BY s.name`);
    if (!rows) return { error: 'Role này không đọc được danh sách script. Cần quyền SuiteScript (View) và quyền chạy SuiteQL / SuiteAnalytics Workbook. Vẫn có thể dán code vào ô bên dưới. ' + notes.at(-1) };
    const deps = await sql('deployment', 'SELECT d.script AS script, d.scriptid AS scriptid, d.recordtype AS recordtype, d.status AS status, d.isdeployed AS deployed FROM scriptdeployment d') || [];
    const by = new Map();
    deps.forEach(d => { const k = String(d.script); by.has(k) ? by.get(k).push(d) : by.set(k, [d]); });
    if (rows.length >= 5000) notes.push('NetSuite chỉ trả tối đa 5000 dòng một lần nên danh sách có thể thiếu.');
    return { origin: location.origin, notes, rows: rows.map(r => ({ ...r, id: String(r.id), deploys: by.get(String(r.id)) || [] })) };
  }

  // Nội dung file của một script. File tiếng Nhật cũ có thể là Shift_JIS.
  async function scriptCode(id, fileId) {
    const { sql, notes } = await business();
    if (!fileId) {
      const mods = await loadModules(['N/search']);
      try { const v = mods[0].lookupFields({ type: 'script', id, columns: ['scriptfile'] }).scriptfile; fileId = Array.isArray(v) ? v[0]?.value : v; } catch (e) { notes.push(e.message || e.name); }
    }
    if (!fileId) return { error: 'Không tìm được file của script này. ' + (notes.at(-1) || '') };
    const f = (await sql('file', 'SELECT f.name AS name, f.url AS url FROM file f WHERE f.id = ?', [fileId]))?.[0];
    if (!f?.url) return { error: 'Không mở được file: role thiếu quyền Documents and Files, hoặc script thuộc bundle bị ẩn code. ' + (notes.at(-1) || '') };
    const url = new URL(f.url, location.origin);
    if (url.origin !== location.origin) return { error: 'Địa chỉ file không thuộc NetSuite.' };
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) return { error: `NetSuite không trả file (mã ${res.status}).` };
    const data = await res.arrayBuffer();
    if (data.byteLength > 1500000) return { error: 'File lớn hơn 1,5 MB nên không mở ở đây.' };
    let code;
    try { code = new TextDecoder('utf-8', { fatal: true }).decode(data); } catch { code = new TextDecoder('shift_jis').decode(data); }
    if (/^\s*<(!doctype|html)/i.test(code)) return { error: 'NetSuite trả về một trang web thay cho code: phiên đăng nhập đã hết, hoặc code của bundle này bị ẩn.' };
    return { name: f.name, code: code.replace(/\r\n?/g, '\n') };
  }

  function highlight(fieldId, sublistId) {
    const el = sublistId
      ? document.getElementById(sublistId + '_splits')
      : document.querySelector(`.uir-field-wrapper[data-field-name="${esc(fieldId)}"]`)
        || document.getElementById(fieldId + '_fs_lbl') || document.getElementById(fieldId + '_fs');
    if (!el || !el.getClientRects().length) return false;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const old = el.style.outline;
    el.style.outline = '3px solid #ff6a00';
    setTimeout(() => { el.style.outline = old; }, 2500);
    return true;
  }

  let tip = null, onMove = null, onClick = null;
  function inspect(on) {
    if (onMove) {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      tip.remove(); onMove = onClick = tip = null;
    }
    if (!on) return false;
    tip = document.createElement('div');
    tip.id = '__nsdh_tip';
    tip.style.cssText = 'position:fixed;z-index:2147483647;background:#1c1917;color:#fff;font:12px/1.5 monospace;padding:6px 9px;border-radius:6px;pointer-events:none;display:none;max-width:360px';
    document.body.appendChild(tip);
    const find = t => {
      const w = t.closest && t.closest('.uir-field-wrapper');
      if (w) {
        const id = w.getAttribute('data-field-name') || (w.getAttribute('data-walkthrough') || '').replace(/^Field:/, '');
        const l = w.querySelector('.uir-label, .smallgraytextnolink');
        return id ? { id, label: clean(l && l.textContent) } : null;
      }
      const l = t.closest && t.closest('[id$="_fs_lbl"]');
      return l ? { id: l.id.slice(0, -7), label: clean(l.textContent) } : null;
    };
    onMove = e => {
      const f = find(e.target);
      tip.style.display = f ? 'block' : 'none';
      if (!f) return;
      tip.textContent = `${f.label} → ${f.id}   (Alt+Click: copy)`;
      tip.style.left = Math.min(e.clientX + 12, innerWidth - 370) + 'px';
      tip.style.top = (e.clientY + 16) + 'px';
    };
    onClick = e => {
      const f = e.altKey && find(e.target);
      if (!f) return;
      e.preventDefault(); e.stopPropagation();
      navigator.clipboard.writeText(f.id).then(() => { tip.textContent = 'Đã copy: ' + f.id; }, () => {});
    };
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    return true;
  }

  /* ---------- Danh sách ---------- */
  const DANGER = /(保存|削除|送信|承認|却下|作成|確定|取消|save|delete|submit|approve|reject|create|remove|void)/i;
  const cellsOf = tr => [...tr.cells].map(td => clean(td.innerText));
  function listTable() {
    const score = t => {
      if (t.closest('#__nsdh_dock')) return 0;
      const ns = t.querySelectorAll(':scope > tbody > tr.uir-list-row-tr, :scope > tbody > tr.uir-machine-row, :scope > tr.uir-list-row-tr').length;
      const plain = [...t.rows].filter(r => r.cells.length > 1 && !r.querySelector('table')).length;
      return ns * 1000 + plain;
    };
    return [...document.querySelectorAll('table')].map(t => [score(t), t]).filter(x => x[0] > 1).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  }
  function dataRows(t) {
    const ns = [...t.rows].filter(r => r.matches('.uir-list-row-tr, .uir-machine-row'));
    if (ns.length) return ns;
    return [...t.rows].filter(r => r.cells.length > 1 && !r.querySelector('th') && !r.closest('thead') && !r.matches('.uir-list-headerrow, .uir-machine-headerrow'));
  }
  function listRows() {
    const t = listTable();
    if (!t) return { headers: [], rows: [], total: null };
    const h = [...t.rows].find(r => r.matches('.uir-list-headerrow, .uir-machine-headerrow') || r.querySelector('th') || r.closest('thead'));
    const headers = h ? [...h.cells].map(c => clean(c.getAttribute('data-label') || c.innerText)) : [];
    return { headers, rows: dataRows(t).map(cellsOf), total: total() };
  }
  function highlightRow(cells) {
    const t = listTable(); if (!t) return false;
    const want = JSON.stringify(cells);
    const tr = dataRows(t).find(r => JSON.stringify(cellsOf(r)) === want);
    if (!tr) return false;
    tr.scrollIntoView({ block: 'center' });
    const old = tr.style.cssText;
    tr.style.outline = '3px solid #ff6a00'; tr.style.background = '#ffe566';
    setTimeout(() => { tr.style.cssText = old; }, 4000);
    return true;
  }
  function selectorOf(el) {
    if (el.id && !/\d{5,}/.test(el.id)) return '#' + esc(el.id);
    const path = [];
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n !== el && n.id) { path.unshift('#' + esc(n.id)); return path.join(' > '); }
      const same = [...n.parentElement.children].filter(c => c.tagName === n.tagName);
      path.unshift(n.tagName.toLowerCase() + `:nth-of-type(${same.indexOf(n) + 1})`);
    }
    return 'body > ' + path.join(' > ');
  }
  const describe = el => clean([el.innerText, el.value, el.title, el.getAttribute('aria-label'), el.getAttribute('alt'), el.id, el.getAttribute('name'), el.getAttribute('href')].filter(Boolean).join(' '));
  let picking = null;
  const CLICKABLE = 'a,button,input,[role=button],[onclick],[tabindex]';
  const clickableOf = t => t.closest(CLICKABLE) || (t.closest('svg') ? t.closest('svg').parentElement : t);
  // Nhiều nút của NetSuite chạy ngay từ pointerdown/mousedown nên phải chặn toàn bộ chuỗi sự kiện
  const EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
  function pickNext() {
    picking = { done: false };
    let chosen = null;
    const stop = () => { EVENTS.forEach(n => window.removeEventListener(n, on, true)); window.removeEventListener('keydown', key, true); };
    const on = e => {
      if (e.target.closest('#__nsdh_dock')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!chosen) {
        chosen = clickableOf(e.target);
        picking = DANGER.test(describe(chosen))
          ? { done: true, error: 'Nút này có vẻ thay đổi dữ liệu nên không được chọn. Chỉ chọn nút chuyển trang.' }
          : { done: true, selector: selectorOf(chosen), label: describe(chosen).slice(0, 60) || 'nút mũi tên' };
        setTimeout(stop, 800);
      }
      if (e.type === 'click') stop();
    };
    const key = e => { if (e.key === 'Escape') { stop(); picking = { done: true, error: 'Đã hủy chọn.' }; } };
    EVENTS.forEach(n => window.addEventListener(n, on, true)); window.addEventListener('keydown', key, true);
    return true;
  }
  const picked = () => picking;

  const TOTAL = /^\s*(合計|総件数|Total)\s*[:：]\s*([\d,]+)\s*$/i;
  function totalNode() {
    const all = [...document.body.querySelectorAll('*')].filter(e => !e.closest('#__nsdh_dock') && e.textContent.length < 40 && TOTAL.test(e.textContent));
    return all[all.length - 1] || null;
  }
  const total = () => { const n = totalNode(); return n ? Number(n.textContent.match(TOTAL)[2].replace(/,/g, '')) : null; };
  // Tự tìm nút “trang sau”: theo tên, nếu không có thì lấy nút mũi tên ngay trước chữ “合計 / Total”
  function findNext() {
    const arrowLike = el => /^(|[>›»▶〉＞]|次へ.*|次|next.*)$/i.test(clean(el.innerText)) && !DANGER.test(describe(el));
    const named = [...document.querySelectorAll('a,button,[role=button]')].find(el =>
      /(次のページ|次へ|next page|^next$)/i.test(clean(el.getAttribute('aria-label') || el.title || el.innerText)) && el.getClientRects().length && !DANGER.test(describe(el)));
    if (named) return { selector: selectorOf(named), label: describe(named).slice(0, 60) };
    const t = totalNode();
    for (let box = t && t.parentElement, i = 0; box && i < 4; box = box.parentElement, i++) {
      const before = [...box.querySelectorAll('a,button,[role=button]')].filter(el =>
        el.getClientRects().length && (t.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) && !el.contains(t));
      const last = before[before.length - 1];
      if (before.length >= 2 && arrowLike(last)) return { selector: selectorOf(last), label: 'mũi tên cạnh ' + clean(t.textContent) };
    }
    return null;
  }
  function clickNext(selector) {
    const el = document.querySelector(selector);
    if (!el || el.closest('[disabled],[aria-disabled="true"],[class*="disabled" i]') || DANGER.test(describe(el))) return false;
    setTimeout(() => {
      const o = { bubbles: true, cancelable: true, composed: true, view: window, button: 0 };
      el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new MouseEvent('mousedown', o));
      el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('mouseup', o));
      if (el.click) el.click(); else el.dispatchEvent(new MouseEvent('click', o));
    }, 30);
    return true;
  }

  /* ---------- Nghiệp vụ: chỉ SELECT và record.load ---------- */
  const TYPE_OF = { salesorder: 'SalesOrd', purchaseorder: 'PurchOrd' };
  const RECORD_OF = { SalesOrd: 'salesorder', PurchOrd: 'purchaseorder' };
  const isYes = v => v === true || v === 'T';
  // Trống = không đọc được (null), khác với 0
  const qty = v => v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Math.abs(Number(v));
  // SuiteQL có thể trả 'B' hoặc 'SalesOrd:B'
  const letter = v => { const x = String(v ?? '').split(':').pop().trim(); return /^[A-Z]$/.test(x) ? x : null; };
  const STATUS_REF = { pendingapproval: 'A', pendingsupapproval: 'A', pendingfulfillment: 'B', pendingreceipt: 'B', cancelled: 'C', rejected: 'C', rejectedbysupervisor: 'C', partiallyfulfilled: 'D', partiallyreceived: 'D',
    pendingbillingpartfulfilled: 'E', pendingbillpartreceived: 'E', pendingbillingpartreceived: 'E', pendingbilling: 'F', pendingbill: 'F', fullybilled: 'G', closed: 'H' };

  async function business() {
    const mods = await loadModules(['N/query', 'N/record']);
    if (!mods) throw new Error('Không nạp được N/query. Hãy mở một trang NetSuite (ví dụ một record).');
    const [q, record] = mods, notes = [];
    // Mỗi phần lỗi riêng: thiếu quyền một bảng không làm hỏng phần còn lại
    const sql = async (label, query, params = []) => {
      try {
        const rs = await (q.runSuiteQL.promise ? q.runSuiteQL.promise({ query, params }) : q.runSuiteQL({ query, params }));
        return rs.asMappedResults();
      } catch (e) { notes.push(`Không đọc được ${label}: ${e.message || e.name}`); return null; }
    };
    const load = async (label, type, id) => {
      try { return await (record.load.promise ? record.load.promise({ type, id }) : record.load({ type, id })); }
      catch (e) { notes.push(`Không mở được ${label}: ${e.message || e.name}`); return null; }
    };
    return { sql, load, notes };
  }

  // Đơn SO/PO ứng với màn hình đang mở (kể cả khi đang ở phiếu xuất, hóa đơn, ワーク・オーダー...)
  async function currentOrder() {
    const info = recordInfo();
    if (!info.type || !info.id) return { error: 'Màn hình này không phải chứng từ đã lưu. Hãy mở SO/PO hoặc nhập số đơn.' };
    if (TYPE_OF[info.type]) return { id: info.id, type: TYPE_OF[info.type] };
    const { sql, notes } = await business();
    let ids = [info.id];
    for (let depth = 0; depth < 3 && ids.length; depth++) {
      const marks = ids.map(() => '?').join(',');
      const a = await sql('chứng từ nguồn', `SELECT DISTINCT previousdoc AS id, previoustype AS type FROM previoustransactionlinelink WHERE nextdoc IN (${marks})`, ids) || [];
      const b = await sql('作成元', `SELECT DISTINCT t.id AS id, t.type AS type FROM transactionline tl INNER JOIN transaction t ON t.id = tl.createdfrom WHERE tl.transaction IN (${marks})`, ids) || [];
      const all = [...a, ...b], hit = all.find(x => RECORD_OF[x.type]);
      if (hit) return { id: String(hit.id), type: hit.type };
      ids = [...new Set(all.map(x => String(x.id)))].slice(0, 20);
    }
    return { error: 'Không tìm thấy SO/PO liên quan đến màn hình này.' + (notes.length ? ' ' + notes[0] : '') };
  }

  const LINE_FIELDS = {
    SalesOrd: { shipped: 'quantityfulfilled' },
    PurchOrd: { shipped: 'quantityreceived' }
  };
  function linesFromRecord(rec, type) {
    const n = safe(() => rec.getLineCount({ sublistId: 'item' }), 0) || 0;
    return Array.from({ length: n }, (_, line) => {
      const v = f => safe(() => rec.getSublistValue({ sublistId: 'item', fieldId: f, line }), null);
      const t = f => safe(() => rec.getSublistText({ sublistId: 'item', fieldId: f, line }), '') || '';
      const assemblyId = v('assembly');
      return {
        id: String(v('line') || line + 1), itemId: v('item') ? String(v('item')) : null, name: t('item') || t('item_display') || String(v('item_display') || ''),
        assembly: assemblyId ? { id: String(assemblyId), name: t('assembly') } : null, woId: v('woid') ? String(v('woid')) : null,
        bom: t('billofmaterials'), revision: t('billofmaterialsrevision'),
        quantity: qty(v('quantity')), shipped: qty(v(LINE_FIELDS[type].shipped)), billed: qty(v('quantitybilled')),
        committed: qty(v('quantitycommitted')), backordered: qty(v('quantitybackordered')), closed: isYes(v('isclosed')),
        itemType: v('itemtype') || '', fulfillable: null, location: t('location') || safe(() => rec.getText({ fieldId: 'location' }), '') || '', rate: v('rate') ?? '', units: t('units')
      };
    });
  }
  const linesFromSql = rows => rows.map(r => ({
    id: String(r.id), itemId: r.item ? String(r.item) : null, name: r.itemname || '', assembly: null, woId: null, bom: '', revision: '',
    quantity: qty(r.quantity), shipped: qty(r.shipped), billed: qty(r.billed), committed: qty(r.committed), backordered: qty(r.backordered),
    closed: isYes(r.isclosed), itemType: r.itemtype || '', fulfillable: null, location: r.locationname || '', rate: r.rate ?? '', units: ''
  }));
  // Dòng 外注: cột アイテム là phí gia công, sản phẩm nằm ở cột アセンブリ. Đọc thêm từ màn hình nếu đang mở đúng đơn.
  function addFromScreen(lines, orderId) {
    const info = recordInfo(), t = document.getElementById('item_splits');
    if (!t || info.id !== String(orderId) || info.mode !== 'view') return;
    const head = [...t.rows].find(r => r.matches('.uir-machine-headerrow, .uir-list-headerrow') || r.querySelector('th'));
    if (!head) return;
    const names = [...head.cells].map(c => clean(c.getAttribute('data-label') || c.textContent));
    const col = re => names.findIndex(n => re.test(n));
    const a = col(/^(アセンブリ|Assembly)$/i), w = col(/^(ワーク・オーダーを作成|ワーク・オーダー|Create WO|Work Order)$/i);
    const rows = [...t.rows].filter(r => r !== head && r.cells.length === head.cells.length);
    if (rows.length !== lines.length) return;
    const linkId = c => { const h = c?.querySelector('a[href]')?.getAttribute('href') || ''; return (h.match(/[?&]id=(\d+)/) || [])[1] || null; };
    rows.forEach((r, i) => {
      if (a >= 0 && !lines[i].assembly && linkId(r.cells[a])) lines[i].assembly = { id: linkId(r.cells[a]), name: clean(r.cells[a].textContent) };
      if (w >= 0 && !lines[i].woId) lines[i].woId = linkId(r.cells[w]);
    });
  }

  async function readOrder({ id = null, docNo = '' }) {
    const { sql, load, notes } = await business();
    const cols = `id, tranid, TO_CHAR(trandate, 'YYYY-MM-DD') AS trandate, type, status, BUILTIN.DF(status) AS statusname, BUILTIN.DF(entity) AS entity`;
    const found = await sql('đơn hàng', id
      ? `SELECT ${cols} FROM transaction WHERE id = ? AND type IN ('SalesOrd','PurchOrd')`
      : `SELECT ${cols} FROM transaction WHERE UPPER(tranid) = ? AND type IN ('SalesOrd','PurchOrd') ORDER BY id DESC`, [id || docNo.toUpperCase()]);
    if (!found) return { error: notes.join('\n') };
    if (!found.length) return { error: `Không tìm thấy SO/PO ${docNo || id}. Kiểm tra số đơn và quyền xem của role.` };
    // Số đơn có thể trùng (ví dụ PO "6" và SO "6"): để người dùng chọn, không cộng gộp
    if (found.length > 1) return { candidates: found.map(f => ({ id: String(f.id), type: f.type, tranid: f.tranid, trandate: f.trandate, entity: f.entity, statusname: f.statusname })) };
    const h = found[0], type = h.type;
    const order = { id: String(h.id), type, tranid: h.tranid, trandate: h.trandate || '', entity: h.entity || '', status: letter(h.status), statusname: h.statusname || '', lines: [], docs: [], docsRead: false, workorders: [] };

    const rec = await load('đơn ' + h.tranid, RECORD_OF[type], order.id);
    if (rec) {
      order.lines = linesFromRecord(rec, type);
      order.status ||= STATUS_REF[String(safe(() => rec.getValue({ fieldId: 'statusRef' }), '')).toLowerCase()] || null;
    } else {
      const rows = await sql('dòng hàng', `SELECT id, item, BUILTIN.DF(item) AS itemname, quantity, quantityshiprecv AS shipped, quantitybilled AS billed, quantitycommitted AS committed,
          quantitybackordered AS backordered, isclosed, itemtype, BUILTIN.DF(location) AS locationname, rate
        FROM transactionline WHERE transaction = ? AND mainline = 'F' AND taxline = 'F' ORDER BY linesequencenumber`, [order.id]);
      order.lines = linesFromSql(rows || []);
    }
    addFromScreen(order.lines, order.id);

    const itemIds = [...new Set(order.lines.flatMap(l => [l.itemId, l.assembly?.id]).filter(Boolean))].slice(0, 500);
    if (itemIds.length) {
      const marks = itemIds.map(() => '?').join(',');
      const [items, ship] = await Promise.all([
        sql('thông tin item', `SELECT id, itemid, itemtype, isinactive FROM item WHERE id IN (${marks})`, itemIds),
        sql('cờ xuất hàng của item', `SELECT id, isfulfillable FROM item WHERE id IN (${marks})`, itemIds)]);
      const by = new Map((items || []).map(i => [String(i.id), i])), flag = new Map((ship || []).map(i => [String(i.id), i.isfulfillable]));
      for (const l of order.lines) {
        const i = by.get(l.itemId), main = by.get(l.assembly?.id || l.itemId);
        if (i) l.itemType = i.itemtype || l.itemType;
        if (!l.name && i) l.name = i.itemid;
        const f = flag.get(l.itemId); l.fulfillable = f === 'T' ? true : f === 'F' ? false : null;
        l.item = main ? { id: String(main.id), name: main.itemid, inactive: isYes(main.isinactive) } : null;
      }
    }

    const doc = `t.id AS id, t.type AS type, t.tranid AS tranid, TO_CHAR(t.trandate, 'YYYY-MM-DD') AS trandate, t.status AS status, BUILTIN.DF(t.status) AS statusname`;
    const [linked, created] = await Promise.all([
      sql('chứng từ theo dòng', `SELECT DISTINCT l.previousline AS line, ${doc} FROM previoustransactionlinelink l INNER JOIN transaction t ON t.id = l.nextdoc WHERE l.previousdoc = ?`, [order.id]),
      sql('chứng từ tạo từ đơn', `SELECT DISTINCT ${doc} FROM transactionline tl INNER JOIN transaction t ON t.id = tl.transaction WHERE tl.createdfrom = ?`, [order.id])]);
    order.docsRead = !!(linked || created);
    const docs = new Map();
    for (const d of [...(linked || []), ...(created || [])]) {
      const k = String(d.id);
      if (!docs.has(k)) docs.set(k, { id: k, type: d.type, tranid: d.tranid || k, trandate: d.trandate || '', status: letter(d.status), statusname: d.statusname || '', lines: [] });
      if (d.line !== null && d.line !== undefined && !docs.get(k).lines.includes(String(d.line))) docs.get(k).lines.push(String(d.line));
    }
    order.docs = [...docs.values()].sort((a, b) => Number(a.id) - Number(b.id));

    if (type === 'PurchOrd') {
      const ids = [...new Set([...order.lines.map(l => l.woId), ...order.docs.filter(d => d.type === 'WorkOrd').map(d => d.id)].filter(Boolean))].slice(0, 10);
      const heads = ids.length ? await sql('ワーク・オーダー', `SELECT id, tranid, status, BUILTIN.DF(status) AS statusname FROM transaction WHERE id IN (${ids.map(() => '?').join(',')})`, ids) : [];
      order.workorders = await Promise.all(ids.map(async wid => {
        const w = (heads || []).find(x => String(x.id) === wid) || {}, wr = await load('ワーク・オーダー ' + (w.tranid || wid), 'workorder', wid);
        const count = wr ? safe(() => wr.getLineCount({ sublistId: 'item' }), 0) : 0;
        const v = (f, line) => safe(() => wr.getSublistValue({ sublistId: 'item', fieldId: f, line }), null);
        return { id: wid, tranid: w.tranid || wid, status: letter(w.status), statusname: w.statusname || '',
          location: wr ? safe(() => wr.getText({ fieldId: 'location' }), '') || '' : '',
          components: wr ? Array.from({ length: Math.max(count, 0) }, (_, i) => ({ itemId: String(v('item', i) || ''), name: safe(() => wr.getSublistText({ sublistId: 'item', fieldId: 'item', line: i }), '') || String(v('item_display', i) || v('item', i) || ''),
            quantity: qty(v('quantity', i)), committed: qty(v('quantitycommitted', i)), backordered: qty(v('quantitybackordered', i)) })) : null };
      }));
      order.outsourced = order.lines.some(l => l.assembly || l.woId);
    }
    return { order, notes };
  }

  async function findItem(code) {
    const { sql, notes } = await business();
    const rows = await sql('item', 'SELECT id, itemid, itemtype, isinactive FROM item WHERE UPPER(itemid) = ?', [code.toUpperCase()]);
    if (!rows) return { error: notes.join('\n') };
    if (!rows.length) return { error: 'Không tìm thấy mã sản phẩm ' + code };
    return { item: { id: String(rows[0].id), name: rows[0].itemid, inactive: isYes(rows[0].isinactive) }, notes };
  }

  // Bấm vào một item: tồn theo kho, lô/hạn dùng, đơn đang mở
  async function itemDetail(itemId) {
    const { sql, notes } = await business();
    const [stock, lots, open] = await Promise.all([
      sql('tồn kho theo 場所', `SELECT BUILTIN.DF(location) AS location, quantityonhand AS onhand, quantityavailable AS available, quantitycommitted AS committed, quantitybackordered AS backordered, quantityonorder AS onorder, reorderpoint
        FROM aggregateitemlocation WHERE item = ?`, [itemId]),
      sql('lô / hạn dùng', `SELECT BUILTIN.DF(b.location) AS location, n.inventorynumber AS lot, TO_CHAR(n.expirationdate, 'YYYY-MM-DD') AS expiry, b.quantityonhand AS onhand, b.quantityavailable AS available
        FROM inventorybalance b INNER JOIN inventorynumber n ON n.id = b.inventorynumber WHERE b.item = ? AND b.quantityonhand <> 0 ORDER BY n.expirationdate`, [itemId]),
      sql('đơn đang mở', `SELECT t.id AS id, t.type AS type, t.tranid AS tranid, t.status AS status, BUILTIN.DF(t.status) AS statusname, tl.quantity AS quantity, tl.quantityshiprecv AS moved, BUILTIN.DF(tl.location) AS location
        FROM transactionline tl INNER JOIN transaction t ON t.id = tl.transaction
        WHERE tl.item = ? AND tl.mainline = 'F' AND tl.isclosed = 'F' AND t.type IN ('SalesOrd','PurchOrd','WorkOrd') AND ABS(NVL(tl.quantity, 0)) > ABS(NVL(tl.quantityshiprecv, 0)) ORDER BY t.id DESC`, [itemId])]);
    const has = r => ['onhand', 'available', 'committed', 'backordered', 'onorder', 'reorderpoint'].some(k => Number(r[k]));
    return { stock: stock && stock.filter(has), lots,
      open: open && open.map(o => ({ ...o, id: String(o.id), status: letter(o.status), quantity: qty(o.quantity), moved: qty(o.moved) })).filter(o => !['C', 'G', 'H'].includes(o.status)).slice(0, 30), notes };
  }

  // Tô sáng nút có đúng chữ này. KHÔNG bấm thay người dùng.
  function pointTo(labels) {
    const want = labels.map(l => l.toLowerCase());
    const text = e => clean(e.tagName === 'INPUT' ? e.value : e.innerText).toLowerCase();
    const all = [...document.querySelectorAll('input[type=button],input[type=submit],button,[role=button],a')].filter(e => !e.closest('#__nsdh_dock') && e.getClientRects().length && !e.disabled);
    const hit = want.map(w => all.find(e => text(e) === w)).find(Boolean);
    if (!hit) return null;
    hit.scrollIntoView({ block: 'center' });
    const old = hit.style.cssText;
    hit.style.outline = '4px solid #ff6a00'; hit.style.outlineOffset = '3px';
    setTimeout(() => { hit.style.cssText = old; }, 8000);
    return clean(hit.tagName === 'INPUT' ? hit.value : hit.innerText);
  }

  window.__nsdh = { version: VERSION, scan, deployments, scripts, scriptCode, highlight, inspect, recordInfo, listRows, highlightRow, pickNext, picked, findNext, clickNext, currentOrder, readOrder, findItem, itemDetail, pointTo };
})();
