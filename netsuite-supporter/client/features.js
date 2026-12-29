/* ---------- Tìm kiếm kiểu Ctrl+F ---------- */
let hits = [], at = 0;
const navButtons = [...document.querySelectorAll('nav button')];
navButtons.forEach(b => b.dataset.label = b.textContent);

function runFind(keep) {
  CSS.highlights.delete('found'); CSS.highlights.delete('current'); hits = [];
  navButtons.forEach(b => b.textContent = b.dataset.label);
  const fold = s => $('#fcase').checked ? s : s.toLowerCase();
  const q = fold($('#fq').value);
  if (!$('#find').hidden && q) {
    for (const sec of document.querySelectorAll('main section')) {
      if (!$('#fall').checked && sec.hidden) continue;
      const walk = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('select,textarea,[data-nofind]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      let count = 0;
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = fold(n.data);
        for (let i = text.indexOf(q); i >= 0 && hits.length < 2000; i = text.indexOf(q, i + q.length)) {
          const r = new Range(); r.setStart(n, i); r.setEnd(n, Math.min(i + q.length, n.data.length));
          hits.push({ r, sec }); count++;
        }
      }
      const b = navButtons.find(x => x.dataset.tab === sec.id);
      if (count) b.textContent = `${b.dataset.label} (${count})`;
    }
  }
  at = keep ? Math.min(at, Math.max(hits.length - 1, 0)) : 0;
  CSS.highlights.set('found', new Highlight(...hits.map(h => h.r)));
  if (!keep && hits.length) show(0); else mark();
}
function mark() {
  $('#fcount').textContent = $('#fq').value ? `${hits.length ? at + 1 : 0}/${hits.length}` : '';
  if (hits[at]) { const h = new Highlight(hits[at].r); h.priority = 1; CSS.highlights.set('current', h); }
}
function show(i) {
  if (!hits.length) return mark();
  at = (i + hits.length) % hits.length;
  const { r, sec } = hits[at];
  if (sec.hidden) navButtons.find(b => b.dataset.tab === sec.id).click();
  for (let d = r.startContainer.parentElement.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  r.startContainer.parentElement.scrollIntoView({ block: 'center' });
  mark();
}
const openFind = () => { $('#find').hidden = false; $('#fq').focus(); $('#fq').select(); runFind(); };
const closeFind = () => { $('#find').hidden = true; runFind(); };
$('#findBtn').onclick = openFind; $('#fclose').onclick = closeFind;
$('#fq').oninput = () => runFind(); $('#fall').onchange = () => runFind(); $('#fcase').onchange = () => runFind();
$('#fnext').onclick = () => show(at + 1); $('#fprev').onclick = () => show(at - 1);
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); }
  else if (e.key === 'Escape' && !$('#find').hidden) closeFind();
  else if (e.key === 'Enter' && e.target === $('#fq') && !e.isComposing) show(at + (e.shiftKey ? -1 : 1));
});
let findTimer;
new MutationObserver(() => { if ($('#find').hidden) return; clearTimeout(findTimer); findTimer = setTimeout(() => runFind(true), 150); })
  .observe(document.querySelector('main'), { childList: true, subtree: true, characterData: true });

/* ---------- Chế độ hiển thị ---------- */
document.body.dataset.mode = MODE;
if (MODE === 'devtools') $('#mode').hidden = true;
else $('#mode').value = BRIDGE.setting;
$('#closeDock').hidden = MODE !== 'bottom';
$('#closeDock').onclick = guard(async () => send({ type: 'close' }));
$('#mode').onchange = async e => {
  const mode = e.target.value;
  if (mode === 'side') send({ type: 'openSide' }).catch(() => {}); // phải chạy ngay trong thao tác của người dùng
  try {
    await saveUi();
    await send({ type: 'switchMode', mode });
  } catch (err) {
    toast('Trình duyệt không tự mở được. Hãy bấm biểu tượng NetSuite Supporter trên thanh trình duyệt, kết quả vẫn được giữ.');
  }
};

/* ---------- Nghiệp vụ ---------- */
const SAMPLE_FLOWS = BOOT.flows;
const DOC_VI = { SalesOrd: 'SO 注文書', PurchOrd: 'PO 発注書', ItemShip: '配送', ItemRcpt: '受領書', CustInvc: '請求書', CashSale: '現金販売', VendBill: '支払請求書', WorkOrd: 'ワーク・オーダー', Build: 'アセンブリ構成' };
let flows = SAMPLE_FLOWS, group = SAMPLE_FLOWS[0].group, status = null, checks = {}, goals = {}, chosen = null, details = {};
const flow = () => flows.filter(f => f.group === group)[Number($('#flowSel').value) || 0];
const validFlows = v => Array.isArray(v) && v.length && v.every(f => f && typeof f.group === 'string' && typeof f.name === 'string' && Array.isArray(f.steps) && f.steps.length && f.steps.every(s => s && typeof s.title === 'string'));
const sameQuery = () => status && status.query === $('#docNo').value.trim() + '|' + $('#itemCode').value.trim();
const orderKind = o => o.type === 'SalesOrd' ? 'sales' : o.outsourced ? 'outsourced' : 'purchase';
const orderNow = () => sameQuery() && status.order && (flow().kind === 'sales') === (status.order.type === 'SalesOrd') && flow().kind ? status.order : null;
const docPath = t => t.type === 'item' ? `/app/common/item/item.nl?id=${encodeURIComponent(t.id)}` : `/app/accounting/transactions/transaction.nl?id=${encodeURIComponent(t.id)}`;
const show0 = v => v === null || v === undefined || v === '' ? '?' : String(v);

const goDo = (path, buttons) => guard(async () => {
  toast('Đang mở…');
  const r = await job('goDo', { path, buttons });
  if (buttons?.length) log('go', { button: buttons[0] });
  if (!buttons?.length) return;
  toast(r.button ? `Nút 「${r.button}」 đang được tô cam. Bạn tự bấm nhé.` : `Không thấy nút ${buttons[0]}. Có thể do trạng thái, quyền, hoặc nút nằm trong アクション.`);
});
const button = (text, onclick, className = '') => Object.assign(el('button', { textContent: text, className }), { onclick });
const docChip = d => button(`${DOC_VI[d.type] || d.type} ${d.tranid} · ${statusVi(d.type, d.status) || d.statusname}`, goDo(docPath(d)), 'chip');
const grid = (heads, rows) => el('div', { className: 'scroll' }, el('table', {}, el('tr', {}, ...heads.map(h => el('th', { textContent: h }))), ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, c instanceof Node ? c : String(c ?? '')))))));

/* ---------- Tính bước trên máy chủ ----------
   Tên khách, số đơn, mã hàng được thay bằng ⟦số⟧ trước khi gửi và ghép lại ở đây, nên không rời khỏi trình duyệt. */
let view = null, viewKey = '', flowSeq = 0;
const statusVi = (type, code) => view?.status[type + '|' + code] || '';
async function computeFlow(f, o, item, goal, checked) {
  const words = [], m = s => s === null || s === undefined || s === '' ? s : `⟦${words.push(String(s)) - 1}⟧`;
  const back = s => typeof s === 'string' ? s.replace(/⟦(\d+)⟧/g, (_, i) => words[i] ?? '') : s;
  const itemOf = i => i && { id: i.id, name: m(i.name), inactive: i.inactive };
  const order = o && {
    id: o.id, type: o.type, status: o.status, docsRead: o.docsRead, tranid: m(o.tranid), trandate: m(o.trandate), entity: m(o.entity),
    lines: o.lines.map(l => ({ id: l.id, woId: l.woId, assembly: l.assembly && {}, item: itemOf(l.item), name: m(l.name), quantity: l.quantity, shipped: l.shipped, billed: l.billed,
      backordered: l.backordered, closed: l.closed, itemType: l.itemType, fulfillable: l.fulfillable })),
    docs: o.docs.map(d => ({ id: d.id, type: d.type, status: d.status, tranid: m(d.tranid), lines: d.lines })),
    workorders: o.workorders.map(w => ({ id: w.id, status: w.status, components: w.components && w.components.map(c => ({ name: m(c.name), backordered: c.backordered })) }))
  };
  const seen = new Map(), pair = x => x && x.type && seen.set(x.type + '|' + x.status, [x.type, x.status]);
  if (o) { pair(o); o.docs.forEach(pair); o.workorders.forEach(w => pair({ ...w, type: 'WorkOrd' })); }
  Object.values(details).forEach(d => (d.open || []).forEach(pair));
  const args = { kind: f.kind, autos: f.steps.map(s => s.auto || ''), order, item: itemOf(item), lineIds: o && chosen ? [chosen] : null, goal, checked, pairs: [...seen.values()] };
  const k = JSON.stringify([args, words]);
  if (k === viewKey) return view;
  const r = await api('flow', args);
  const keys = [...seen.keys()], docs = new Map((o?.docs || []).map(d => [d.id, d]));
  const steps = r.steps.map((s, i) => ({ ...f.steps[i], ...s, text: back(s.text), docs: s.docs.map(id => docs.get(id)) }));
  return { key: k, end: r.end, remaining: r.remaining, steps, next: r.next === null ? null : steps[r.next], lines: r.lines, status: Object.fromEntries(r.status.map((s, i) => [keys[i], s])) };
}

async function renderFlow() {
  const seq = ++flowSeq;
  const groups = [...new Set(flows.map(f => f.group))];
  if (!groups.includes(group)) group = groups[0];
  $('#groups').replaceChildren(...groups.map(g => {
    const b = el('button', { className: 'chip' + (g === group ? ' on' : ''), textContent: g });
    b.onclick = () => { group = g; fillFlows(); };
    return b;
  }));
  const f = flow(), docNo = $('#docNo').value.trim(), code = $('#itemCode').value.trim(), o = orderNow();
  const line = o && chosen && o.lines.find(l => String(l.id) === chosen);
  const goal = Number.isInteger(goals[f.name]) && goals[f.name] < f.steps.length ? goals[f.name] : f.steps.length - 1;
  $('#goal').replaceChildren(...f.steps.map((s, i) => el('option', { value: i, textContent: `${i + 1}. ${s.title}` }))); $('#goal').value = goal;
  const tick = s => [f.name, docNo, code, s.title].join('|');
  let p;
  try { p = await computeFlow(f, o, sameQuery() ? status.item : null, goal, f.steps.map(s => !!checks[tick(s)])); }
  catch (e) { if (seq === flowSeq) $('#flowOut').replaceChildren(el('div', { className: 'warn', textContent: e.message })); return; }
  if (seq !== flowSeq) return; // đã có lần vẽ mới hơn
  view = p; viewKey = p.key;

  const cards = p.steps.map((s, i) => {
    const mark = { done: '✓', part: '!', stop: '✕', na: '–', unknown: '?' }[s.state] || String(i + 1);
    const dot = el('button', { className: 'dot', textContent: mark, title: s.manual ? 'Bấm để tick / bỏ tick' : 'Tự động theo chứng từ' });
    if (s.manual) dot.onclick = guard(async () => { checks[tick(s)] = !checks[tick(s)]; await store.set({ checks }); renderFlow(); });
    const open = !['done', 'na'].includes(s.state);
    const card = el('div', { className: 'card' }, el('b', { textContent: `${i + 1}. ${s.title}` }),
      el('div', { className: 'muted', textContent: [s.text, open && s.need, s.manual && 'tick tay'].filter(Boolean).join(' · ') }));
    if (!s.manual) {
      if (open && s.meta.where) card.append(el('div', { textContent: 'Ở đâu: ' + s.meta.where }));
      if (open && s.meta.tip) card.append(el('div', { className: 'muted', textContent: 'Lưu ý: ' + s.meta.tip }));
      const row = el('div', { className: 'row wrap' });
      if (s.target && open && !s.blocked && s.meta.buttons) row.append(button('Đến chỗ làm →', goDo(docPath(s.target), s.meta.buttons), 'primary'));
      else if (s.target) row.append(button(s.target.type === 'item' ? 'Mở item' : 'Mở chứng từ', goDo(docPath(s.target))));
      else if (open && s.auto === 'order' && s.meta.path) row.append(button('Tạo đơn mới →', goDo(s.meta.path), 'primary'));
      row.append(...s.docs.map(docChip));
      if (row.childElementCount) card.append(row);
    }
    return el('div', { className: `step ${s.state} ${s === p.next ? 'next' : ''} ${s.inGoal ? '' : 'beyond'}` }, dot, card);
  });

  const known = o || f.kind === '' || (sameQuery() && status.item);
  $('#flowOut').replaceChildren(
    ...(sameQuery() && status.error ? [el('div', { className: 'warn', textContent: status.error })] : []),
    ...(sameQuery() && status.candidates ? [el('div', { className: 'warn' }, `Có ${status.candidates.length} đơn cùng số. Chọn một đơn:`, el('div', { className: 'row wrap' }, ...status.candidates.map(c =>
      button(`${DOC_VI[c.type]} ${c.tranid} · ${c.trandate || ''} · ${c.entity || ''}`, guard(() => loadOrder({ id: c.id }))))))] : []),
    ...(sameQuery() && status.order && !o ? [el('div', { className: 'warn', textContent: 'Đơn đã đọc không thuộc luồng đang chọn. Hãy chọn đúng luồng bán hàng / mua hàng.' })] : []),
    ...(o ? [el('div', { className: 'order' }, el('b', { textContent: `${DOC_VI[o.type]} ${o.tranid}` }), ` · ${o.entity} · `, el('span', { className: 'tag', textContent: o.statusname || '?' }), ' ' + statusVi(o.type, o.status)), renderLines(o, f.kind)] : []),
    known ? el('p', { className: 'goal' }, el('b', { textContent: p.remaining ? `Còn ${p.remaining} bước để đến “${f.steps[p.end].title}”` : `Đã đạt mục tiêu “${f.steps[p.end].title}”` }),
      p.next ? ` · Làm tiếp: ${p.next.title}` : '', line ? ` · chỉ tính dòng ${line.assembly?.name || line.name}` : '')
      : el('p', { className: 'muted', textContent: 'Bấm “Lấy đơn đang mở” hoặc nhập số đơn để biết đã làm đến đâu.' }),
    ...cards,
    ...(sameQuery() && status.notes?.length ? [el('details', {}, el('summary', { textContent: `Phần không đọc được (${status.notes.length})` }), ...status.notes.map(n => el('div', { className: 'muted', textContent: n })))] : []));
}

/* Danh sách item của đơn; bấm một dòng để xem chi tiết và chỉ tính luồng cho dòng đó */
function renderLines(o, kind) {
  const sales = kind === 'sales';
  const box = el('div', {}, el('div', { className: 'muted', textContent: `${o.lines.length} dòng. Bấm vào một dòng để xem tồn kho, lô, chứng từ của item đó.` }));
  for (const l of o.lines) {
    const st = view.lines[String(l.id)] || { cls: '', label: '' }, on = String(l.id) === chosen;
    const head = el('button', { className: `line ${st.cls}${on ? ' on' : ''}` }, el('b', { textContent: l.assembly?.name || l.name || '(không có tên)' }),
      l.assembly ? el('span', { className: 'muted', textContent: ` (phí: ${l.name})` }) : '',
      el('div', { textContent: `Đặt ${show0(l.quantity)} · ${sales ? 'xuất 配送完了' : 'nhận 受領済'} ${show0(l.shipped)} · hóa đơn 請求済 ${show0(l.billed)}` }), el('div', { className: 'state', textContent: st.label }));
    head.onclick = guard(async () => {
      chosen = on ? null : String(l.id); renderFlow();
      const id = l.assembly?.id || l.itemId;
      if (!on && id && !details[id]) { try { details[id] = await call('itemDetail', id); } catch (e) { details[id] = { notes: [e.message] }; } renderFlow(); }
    });
    box.append(head);
    if (on) box.append(renderDetail(o, l, sales));
  }
  return box;
}
function renderDetail(o, l, sales) {
  const id = l.assembly?.id || l.itemId, d = details[id];
  const facts = [['場所', l.location], ['単価', l.rate], ['確保済', sales ? show0(l.committed) : ''], ['バック・オーダー', sales ? show0(l.backordered) : ''], ['部品表', [l.bom, l.revision].filter(Boolean).join(' / ')], ['終了', l.closed ? 'はい' : '']].filter(x => x[1] !== '' && x[1] !== null);
  const docs = o.docs.filter(x => x.lines.includes(String(l.id)));
  const wos = o.workorders.filter(w => l.woId ? w.id === l.woId : l.assembly && o.workorders.length === 1);
  const box = el('div', { className: 'detail' }, el('div', { textContent: facts.map(x => x.join(': ')).join(' · ') }),
    el('div', { className: 'row wrap' }, id ? button('Mở item', goDo(docPath({ type: 'item', id }))) : null, ...docs.map(docChip)));
  for (const w of wos) box.append(el('h3', { textContent: `Vật tư của ワーク・オーダー ${w.tranid} (${w.location || '場所 ?'})` }), docChip({ ...w, type: 'WorkOrd' }),
    w.components ? grid(['アイテム', '数量', '確保済', 'バック・オーダー'], w.components.map(c => [c.name, show0(c.quantity), show0(c.committed), show0(c.backordered)])) : el('div', { className: 'muted', textContent: 'Không đọc được.' }));
  if (!d) { box.append(el('div', { className: 'muted', textContent: 'Đang đọc tồn kho…' })); return box; }
  const part = (title, rows, heads, map) => box.append(el('h3', { textContent: title }), !rows ? el('div', { className: 'muted', textContent: 'Không đọc được (xem ghi chú bên dưới).' }) : rows.length ? grid(heads, rows.map(map)) : el('div', { className: 'muted', textContent: 'Không có.' }));
  part('Tồn kho theo 場所', d.stock, ['場所', '手持', '利用可能', '確保済', 'バック・オーダー', '注文中', '再オーダー・ポイント'], r => [r.location, r.onhand ?? 0, r.available ?? 0, r.committed ?? 0, r.backordered ?? 0, r.onorder ?? 0, r.reorderpoint ?? '']);
  const limit = new Date(); limit.setMonth(limit.getMonth() + 6);
  if (!d.lots || d.lots.length) part('Lô và hạn sử dụng', d.lots, ['ロット', '有効期限', '場所', '手持', '利用可能'], r => [r.lot, r.expiry ? r.expiry + (new Date(r.expiry) < limit ? ' ⚠ còn dưới 6 tháng' : '') : '', r.location, r.onhand, r.available ?? 0]);
  part('Đơn khác đang mở có item này', d.open && d.open.filter(x => x.id !== o.id), ['Chứng từ', 'Trạng thái', 'Còn lại', '場所'], r => [button(`${DOC_VI[r.type]} ${r.tranid}`, goDo(docPath(r))), statusVi(r.type, r.status) || r.statusname, r.quantity - (r.moved || 0), r.location || '']);
  if (d.notes?.length) box.append(...d.notes.map(n => el('div', { className: 'muted', textContent: n })));
  return box;
}

function fillFlows(index = 0) {
  $('#flowSel').replaceChildren(...flows.filter(f => f.group === group).map((f, i) => el('option', { value: i, textContent: f.name })));
  $('#flowSel').value = index;
  renderFlow();
}
$('#flowSel').onchange = renderFlow;
$('#goal').onchange = guard(async () => { goals[flow().name] = Number($('#goal').value); renderFlow(); await store.set({ goals }); });
let typing; $('#docNo').oninput = $('#itemCode').oninput = () => { clearTimeout(typing); typing = setTimeout(renderFlow, 250); };

async function loadOrder(query) {
  $('#flowOut').textContent = 'Đang đọc đơn…'; chosen = null; details = {};
  let r;
  try { r = await call('readOrder', query); } catch (e) { r = { error: e.message }; }
  status = r;
  if (r.order) {
    log('order', { record: r.order.type, doc: r.order.tranid });
    if (query.id) $('#docNo').value = r.order.tranid;
    // Tự chuyển sang luồng đúng loại đơn
    const kind = orderKind(r.order), current = flow().kind;
    if (current !== kind) { const f = flows.find(x => x.kind === kind) || flows.find(x => x.kind === 'purchase' && kind === 'outsourced'); if (f) { group = f.group; fillFlows(flows.filter(x => x.group === group).indexOf(f)); } }
    const code = $('#itemCode').value.trim().toLowerCase();
    if (code) {
      const names = l => [l.name, l.assembly?.name, l.item?.name].filter(Boolean).map(x => x.toLowerCase());
      const hit = r.order.lines.find(l => names(l).includes(code)) || r.order.lines.find(l => names(l).some(n => n.includes(code)));
      if (hit) { chosen = String(hit.id); const id = hit.assembly?.id || hit.itemId; if (id) call('itemDetail', id).then(d => { details[id] = d; renderFlow(); }, e => { details[id] = { notes: [e.message] }; renderFlow(); }); }
      else status.error = `Đơn ${r.order.tranid} không có dòng nào chứa mã ${$('#itemCode').value.trim()}. Đang hiện cả đơn.`;
    }
  }
  status.query = $('#docNo').value.trim() + '|' + $('#itemCode').value.trim();
  renderFlow();
}
$('#check').onclick = guard(async () => {
  const docNo = $('#docNo').value.trim(), code = $('#itemCode').value.trim();
  if (!flow().kind) return toast('Luồng này chỉ tick tay');
  if (docNo) return loadOrder(sameQuery() && status.order ? { id: status.order.id } : { docNo });
  if (!code) return toast('Hãy nhập số đơn hoặc mã sản phẩm');
  $('#flowOut').textContent = 'Đang kiểm tra…';
  try { status = await call('findItem', code); } catch (e) { status = { error: e.message }; }
  status.query = '|' + code; renderFlow();
});
$('#fromScreen').onclick = guard(async () => {
  $('#flowOut').textContent = 'Đang tìm đơn của màn hình này…';
  let r; try { r = await call('currentOrder'); } catch (e) { r = { error: e.message }; }
  $('#itemCode').value = '';
  if (r.id) return loadOrder({ id: r.id });
  status = { error: r.error, query: $('#docNo').value.trim() + '|' }; renderFlow();
});
$('#flowSave').onclick = guard(async () => {
  let v;
  try { v = JSON.parse($('#flowJson').value); } catch (e) { return toast('JSON sai cú pháp'); }
  if (!validFlows(v)) return toast('Cần mảng gồm group, name, steps[title]');
  flows = v; status = null; await store.set({ flows }); fillFlows(); toast('Đã lưu');
});
$('#flowReset').onclick = guard(async () => {
  flows = SAMPLE_FLOWS; status = null; await store.set({ flows: null });
  $('#flowJson').value = JSON.stringify(flows, null, 2); fillFlows();
});
const ready = (async () => {
  const saved = await store.get('flows');
  if (validFlows(saved)) flows = saved;
  checks = (await store.get('checks')) || {}; goals = (await store.get('goals')) || {};
  group = flows[0].group;
  $('#flowJson').value = JSON.stringify(flows, null, 2);
  fillFlows();
})();

/* ---------- Danh sách ---------- */
let list = null, nextSel = null, lastList = '';
const headerName = i => list.headers[i] || `cột ${i + 1}`;
const names_ = () => { // tên cột không trùng nhau
  const n = Math.max(list.headers.length, ...list.rows.map(r => r.cells.length)), used = new Set();
  return Array.from({ length: n }, (_, i) => { let k = headerName(i); while (used.has(k) || k === 'page' || k === 'row') k += '_'; used.add(k); return k; });
};
function matches() {
  const q = $('#lq').value.trim().toLowerCase(), c = $('#lcol').value;
  return list.rows.filter(r => !q || (c === '' ? r.cells.join('\n') : r.cells[c] || '').toLowerCase().includes(q));
}
const asObjects = () => { const n = names_(); return matches().map(r => ({ page: r.page, row: r.row, ...Object.fromEntries(n.map((k, i) => [k, r.cells[i] ?? ''])) })); };

function renderList() {
  const out = $('#listOut');
  if (!list?.rows.length) { out.replaceChildren(); $('#listStatus').textContent = list?.running ? 'Đang quét…' : list?.note || ''; $('#lcol').replaceChildren(el('option', { value: '', textContent: 'Tìm ở: tất cả các cột' })); return; }
  const short = !list.running && list.total && list.rows.length < list.total;
  $('#listStatus').replaceChildren(el('b', { textContent: `${list.running ? 'Đang quét… ' : short ? '⚠ ' : '✓ '}${list.rows.length}${list.total ? '/' + list.total : ''} dòng · ${list.pages} trang` }),
    short ? el('div', { className: 'warn', textContent: `Còn thiếu ${list.total - list.rows.length} dòng. Hãy về trang 1 trên NetSuite rồi quét lại.` }) : '',
    list.note ? el('div', { className: 'muted', textContent: list.note }) : '');
  const sel = $('#lcol'), keep = sel.value;
  sel.replaceChildren(el('option', { value: '', textContent: 'Tìm ở: tất cả các cột' }), ...names_().map((h, i) => el('option', { value: i, textContent: h })));
  sel.value = keep;
  const found = matches(), width = names_().length;
  const table = el('table', {}, el('tr', {}, ...['', 'Trang', 'Dòng', ...names_()].map(h => el('th', { textContent: h }))),
    ...found.slice(0, 300).map(r => {
      const go = el('button', { textContent: 'Đến đó' });
      go.onclick = guard(async () => {
        toast('Đang chuyển tới…');
        if (!await job('goTo', { cells: r.cells })) toast('Không thấy dòng này nữa. Dữ liệu có thể đã đổi.');
      });
      return el('tr', {}, el('td', {}, go), el('td', { textContent: r.page }), el('td', { textContent: r.row }),
        ...Array.from({ length: width }, (_, i) => el('td', { textContent: r.cells[i] ?? '' })));
    }));
  out.replaceChildren(el('div', { className: 'muted', textContent: `${found.length} kết quả${found.length > 300 ? ' (hiện 300 dòng đầu, hãy gõ thêm để lọc)' : ''}` }), table);
}
async function pollList() {
  const id = await tabId(), v = await store.get('list:' + id, 'session');
  const s = id + JSON.stringify(v || null);
  if (s === lastList) return;
  lastList = s; list = v || null;
  if (list?.selector) { nextSel = list.selector; if ($('#pickInfo').textContent.startsWith('Chưa chọn')) $('#pickInfo').textContent = 'Đã có nút trang sau từ lần quét trước.'; }
  renderList();
}
setInterval(() => pollList().catch(() => {}), 700);
$('#pick').onclick = guard(async () => {
  await call('pickNext');
  $('#pickInfo').textContent = 'Bấm vào nút “trang sau” trên NetSuite (Esc để hủy)…';
  for (let i = 0; i < 100; i++) {
    await new Promise(r => setTimeout(r, 400));
    const p = await call('picked');
    if (!p) { $('#pickInfo').textContent = 'Trang đã tải lại khi đang chọn. Hãy bấm ① lần nữa.'; return; }
    if (p.done) {
      nextSel = p.selector || null;
      $('#pickInfo').textContent = p.error || `Đã chọn: ${p.label || p.selector}`;
      return;
    }
  }
  $('#pickInfo').textContent = 'Chưa chọn được nút.';
});
$('#crawl').onclick = guard(async () => {
  await job('crawl', { selector: nextSel });
  log('crawl');
});
$('#stop').onclick = guard(() => job('cancel'));
$('#addPage').onclick = guard(() => job('addPage'));
$('#clearList').onclick = guard(async () => { await job('clearList'); nextSel = null; $('#pickInfo').textContent = 'Chưa chọn nút trang sau.'; });
$('#lq').oninput = () => list && renderList(); $('#lcol').onchange = () => list && renderList();
$('#json').onclick = () => {
  if (!list?.rows.length) return toast('Chưa có dữ liệu');
  const rows = asObjects(); copy(JSON.stringify(rows, null, 2)); log('copy_json', { count: rows.length });
};
$('#lcsv').onclick = () => {
  if (!list?.rows.length) return toast('Chưa có dữ liệu');
  const cell = v => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`; // chặn công thức khi mở bằng Excel
  const rows = asObjects(), keys = ['page', 'row', ...names_()];
  const csv = '\ufeff' + [keys, ...rows.map(r => keys.map(k => r[k]))].map(r => r.map(cell).join(',')).join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'netsuite-list.csv' });
  log('export_csv', { count: rows.length });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- Giữ kết quả đang làm khi đổi chế độ / đóng mở lại ---------- */
const FIELDS = ['scQ', 'scOff', 'q', 'onscreen', 'showval', 'src', 'docNo', 'itemCode', 'lq', 'lcol', 'fq', 'fall', 'fcase'];
let restored = false, saveTimer;
async function saveUi() {
  if (!restored) return;
  const v = Object.fromEntries(FIELDS.map(id => { const n = $('#' + id); return [id, n.type === 'checkbox' ? n.checked : n.value]; }));
  const ui = {
    v, data, picked: [...picked], status, chosen, details, group, flow: $('#flowSel').value, info: $('#info').textContent, code: $('#codeOut').textContent,
    ctx: [$('#cType').value, $('#cEntry').value], gen: [$('#gType').value, $('#gEntry').value],
    tab: document.querySelector('nav button.on').dataset.tab, find: !$('#find').hidden, ana: $('#anaOut').childElementCount > 0, deps: $('#depList').childElementCount > 0, all: !!allScripts, sc: [$('#scType').value, $('#scVer').value], scView: scView?.src ? scView : null
  };
  await store.set({ ['ui:' + await tabId()]: ui }, 'session');
}
async function restoreUi() {
  await ready;
  const ui = await store.get('ui:' + await tabId(), 'session');
  if (ui) {
    const set = id => { const n = $('#' + id); if (n.type === 'checkbox') n.checked = ui.v[id]; else n.value = ui.v[id] ?? ''; };
    FIELDS.forEach(set);
    data = ui.data; picked = new Map(ui.picked); status = ui.status; chosen = ui.chosen; details = ui.details || {}; group = ui.group; $('#info').textContent = ui.info;
    for (const [t, e, pair] of [['cType', 'cEntry', ui.ctx], ['gType', 'gEntry', ui.gen]]) {
      $('#' + t).value = pair[0]; $('#' + t).onchange(); $('#' + e).value = pair[1];
    }
    if (data) { labels = (await store.get('labels')) || {}; await loadDict(); }
    fillFlows(ui.flow);
    showPicked(); renderFields(); renderCtx(); $('#codeOut').textContent = ui.code;
    if (ui.ana) $('#analyze').click();
    navButtons.find(b => b.dataset.tab === ui.tab)?.click();
    await pollList(); set('lcol'); if (list) renderList();
    if (ui.find) { $('#find').hidden = false; runFind(); }
    if (ui.deps) $('#loadDep').click();
    if (ui.scView) { scView = ui.scView; $('#scMain').hidden = true; $('#scOut').hidden = false; drawView(); }
    if (ui.all) loadScripts().then(() => { [$('#scType').value, $('#scVer').value] = ui.sc; drawScripts(); });
  }
  restored = true;
}
for (const type of ['input', 'change', 'click']) document.addEventListener(type, () => {
  clearTimeout(saveTimer); saveTimer = setTimeout(() => saveUi().catch(() => {}), 250);
});
restoreUi().catch(() => { restored = true; });
