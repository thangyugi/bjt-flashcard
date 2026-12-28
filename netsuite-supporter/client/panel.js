// Giao diện NetSuite Supporter. Chạy trong khung /ns-panel; build gộp panel.js + features.js vào một hàm nhận BRIDGE, BOOT.
// BRIDGE.send: lệnh tới extension; BRIDGE.api: phần logic chạy trên máy chủ LeoEdu (src/lib/ns/ops.ts).
let DICT = {};
const $ = s => document.querySelector(s);
let data = null, labels = {}, picked = new Map();

// Mọi nội dung từ trang đều đưa vào DOM dạng text (không dùng innerHTML)
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return n;
};
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1600); };
const copy = s => navigator.clipboard.writeText(s).then(() => toast('Đã copy'), () => {
  const t = el('textarea', { value: s }); document.body.append(t); t.select();
  toast(document.execCommand('copy') ? 'Đã copy' : 'Không copy được'); t.remove();
});

const MODE = BRIDGE.mode;
const send = BRIDGE.send;
const api = BRIDGE.api;
const tabId = () => send({ type: 'tabId' });
// Việc chạy trong trang chạy nền (client/worker.js), không bị ngắt khi khung này đóng
const job = async (name, payload = {}) => send({ type: 'job', name, payload: { ...payload, tabId: await tabId() } });
const call = (method, ...args) => job('call', { method, args });
const store = {
  get: (k, area = 'local') => send({ type: 'get', area, k }),
  set: (obj, area = 'local') => send({ type: 'set', area, obj })
};
const guard = fn => async (...a) => {
  try { await fn(...a); }
  catch (e) { $('#info').textContent = 'Lỗi: ' + e.message + ' — công cụ chỉ chạy trên trang *.netsuite.com.'; }
};

/* ---------- Trường ---------- */
const langOf = s => /[\u3040-\u30ff\u3400-\u9fff]/.test(s) ? 'ja' : 'en';
const key = (sid, id) => `${data.info.type || '?'}|${sid || ''}|${id}`;
function names(sid, f) {
  const m = labels[key(sid, f.id)] || {}; const d = DICT[f.id] || [];
  return { ja: m.ja || (d[0] ? d[0] + ' (từ điển)' : ''), en: m.en || (d[1] ? d[1] + ' (từ điển)' : '') };
}
const shown = (sid, f) => f.label || (labels[key(sid, f.id)] || {}).ja || (labels[key(sid, f.id)] || {}).en || '';

async function loadDict() {
  const ids = [...new Set([...data.fields, ...data.sublists.flatMap(s => s.columns)].map(f => f.id))];
  DICT = await api('dict', { ids });
}
async function remember() {
  labels = (await store.get('labels')) || {};
  const put = (sid, f) => { if (f.label) (labels[key(sid, f.id)] ||= {})[langOf(f.label)] = f.label; };
  data.fields.forEach(f => put('', f));
  data.sublists.forEach(s => s.columns.forEach(c => put(s.id, c)));
  await store.set({ labels }); // chỉ lưu nhãn, không lưu giá trị
}

const valueText = f => {
  const v = Array.isArray(f.value) ? f.value.join(', ') : f.value;
  const t = Array.isArray(f.text) ? f.text.join(', ') : f.text;
  if (v === null || v === undefined || v === '') return t ? String(t) : '(trống)';
  return t && String(t) !== String(v) ? `${v}  →  ${t}` : String(v);
};

function fieldItem(sid, f) {
  const k = `${sid}|${f.id}`, n = names(sid, f), label = shown(sid, f);
  const other = [n.ja, n.en].filter(x => x && x.replace(' (từ điển)', '') !== label).join(' / ');
  const cb = el('input', { type: 'checkbox', checked: picked.has(k), title: 'Chọn để sinh code' });
  cb.onchange = () => { cb.checked ? picked.set(k, { sublistId: sid, id: f.id, label }) : picked.delete(k); showPicked(); };
  const id = el('code', { textContent: f.id, title: 'Bấm để copy' }); id.onclick = () => copy(f.id);
  const name = el('div', { style: 'cursor:pointer' }, el('b', { textContent: label || '(không có nhãn)' }), ' ',
    f.type ? el('span', { className: 'tag', textContent: f.type }) : null, ' ',
    f.mandatory ? el('span', { className: 'tag req', textContent: '必須 / bắt buộc' }) : null,
    other ? el('div', { className: 'muted', textContent: other }) : null);
  name.onclick = guard(async () => { if (!await call('highlight', f.id, sid)) toast('Field không hiển thị (có thể ở tab/subtab khác)'); });
  return el('div', { className: 'f' }, cb, name, id,
    $('#showval').checked ? el('div', { className: 'v', textContent: valueText(f) }) : null);
}

function renderFields() {
  const box = $('#fieldList'); box.replaceChildren();
  if (!data) return;
  const q = $('#q').value.trim().toLowerCase();
  const match = (sid, f) => { const n = names(sid, f); return !q || [f.id, shown(sid, f), n.ja, n.en].join(' ').toLowerCase().includes(q); };
  const body = data.fields.filter(f => (!$('#onscreen').checked || f.onScreen) && match('', f));
  box.append(el('h3', { textContent: `Body fields (${body.length})` }), ...body.map(f => fieldItem('', f)));
  for (const s of data.sublists) {
    const cols = s.columns.filter(c => match(s.id, c));
    if (!cols.length && q) continue;
    box.append(el('details', { open: !!q || s.id === 'item' || s.id === 'line' },
      el('summary', { textContent: `Sublist: ${s.id} — ${s.lineCount} dòng (giá trị = dòng 0)` }),
      s.headers.length ? el('div', { className: 'muted', textContent: 'Cột trên màn hình: ' + s.headers.join(' | ') }) : null,
      ...cols.map(c => fieldItem(s.id, c))));
  }
}

const doScan = guard(async () => {
  $('#info').textContent = 'Đang quét…';
  data = await call('scan', {});
  picked.clear(); showPicked();
  await loadDict();
  await remember();
  const i = data.info;
  $('#info').textContent = `record type: ${i.type || '?'} · id: ${i.id || '(mới)'} · chế độ: ${i.mode}` + (data.apiNote ? ' · ' + data.apiNote : '');
  renderFields(); renderCtx();
});

$('#csv').onclick = () => {
  if (!data) return toast('Chưa quét');
  const val = $('#showval').checked;
  const clean = s => String(s ?? '').replace(/[\t\r\n]+/g, ' ').replace(/^[=+\-@]/, "'$&");
  const row = (sid, f) => { const n = names(sid, f); return [sid, f.id, shown(sid, f), n.ja, n.en, f.type, val ? valueText(f) : ''].map(clean).join('\t'); };
  copy(['sublist\tfieldId\tlabel\t日本語\tEnglish\ttype\tvalue',
    ...data.fields.filter(f => !$('#onscreen').checked || f.onScreen).map(f => row('', f)),
    ...data.sublists.flatMap(s => s.columns.map(c => row(s.id, c)))].join('\n'));
};
$('#xml').onclick = guard(async () => {
  const info = await call('recordInfo');
  if (!info.id) return toast('Record chưa được lưu');
  const u = new URL(info.url); u.searchParams.set('xml', 'T');
  await send({ type: 'open', url: u.href });
});

/* ---------- Script ---------- */
const DEP_TYPE = { CLIENT: 'Client Script (trình duyệt)', USEREVENT: 'User Event Script (server)', ACTION: 'Workflow Action (server)', MASSUPDATE: 'Mass Update (server)', SCHEDULED: 'Scheduled', MAPREDUCE: 'Map/Reduce', SCRIPTLET: 'Suitelet', RESTLET: 'RESTlet' };
$('#loadDep').onclick = guard(async () => {
  const box = $('#depList'); box.replaceChildren('Đang truy vấn…');
  const r = await call('deployments');
  box.replaceChildren();
  if (r.error) return box.append(el('div', { className: 'warn', textContent: r.error }));
  if (!r.rows.length) box.append(el('div', { className: 'muted', textContent: `Không thấy deployment nào cho ${r.info.type}.` }));
  const groups = {};
  r.rows.forEach(x => (groups[x.scripttype] ||= []).push(x));
  const origin = new URL(r.info.url).origin;
  for (const [t, rows] of Object.entries(groups)) {
    box.append(el('h3', { textContent: `${DEP_TYPE[t] || t} (${rows.length})` }), ...rows.map(x =>
      el('div', { className: 'f' }, el('span'), el('div', {},
        el('a', { href: `${origin}/app/common/scripting/script.nl?id=${encodeURIComponent(x.id)}`, target: '_blank', textContent: x.name }),
        el('div', { className: 'muted', textContent: `${x.scriptid} · ${x.deployid} · API ${x.apiversion || '?'} · ${x.status}${x.deployed === 'F' ? ' · chưa deploy' : ''}${x.inactive === 'T' ? ' · inactive' : ''}` })), el('span'))));
  }
  box.append(el('div', { className: 'muted', textContent: 'Không gồm client script gắn trực tiếp vào form hoặc gắn bằng form.clientScriptModulePath.' }));
});
$('#analyze').onclick = guard(async () => {
  const r = await api('analyze', { src: $('#src').value });
  $('#anaOut').replaceChildren(
    el('p', {}, el('b', { textContent: r.type ? `${r.type}${r.guessed ? ' (đoán theo entry point)' : ''} — chạy ở ${r.side}` : 'Không nhận ra loại script' })),
    el('div', { textContent: 'Entry point: ' + (r.entries.join(', ') || '(không thấy)') }),
    ...r.warnings.map(w => el('div', { className: 'warn', textContent: w })));
});

/* ---------- context ---------- */
function fillSelect(sel, items) { sel.replaceChildren(...items.map(v => el('option', { value: v, textContent: v }))); }
function bindPair(t, e, after) {
  fillSelect(t, Object.keys(BOOT.types));
  t.onchange = () => { fillSelect(e, BOOT.types[t.value]); after(); };
  e.onchange = after; t.onchange();
}

function sampleRecord(rec) {
  const val = $('#showval').checked;
  const obj = f => ({ label: shown('', f), value: val ? f.value : '…', ...(val && f.text !== f.value && f.text ? { text: f.text } : {}) });
  const out = { type: data.info.type, id: data.info.id, 'getValue(fieldId)': Object.fromEntries(data.fields.filter(f => f.onScreen).map(f => [f.id, obj(f)])) };
  out['getSublistValue(sublistId, fieldId, line:0)'] = Object.fromEntries(data.sublists.map(s => [s.id, {
    lineCount: s.lineCount,
    columns: Object.fromEntries(s.columns.map(c => [c.id, { label: shown(s.id, c), value: val ? c.value : '…' }]))
  }]));
  return `// ${rec}: xem như "bản đồ dữ liệu" của object này (không phải object JSON thật)\n` + JSON.stringify(out, null, 2);
}

const ctxCache = new Map();
const renderCtx = guard(async () => {
  const type = $('#cType').value, entry = $('#cEntry').value, k = type + '|' + entry;
  if (!ctxCache.has(k)) ctxCache.set(k, await api('context', { type, entry }));
  if ($('#cType').value !== type || $('#cEntry').value !== entry) return; // đã chọn mục khác trong lúc chờ
  const T = ctxCache.get(k), E = T.entry;
  const box = $('#ctxOut');
  const rows = E.params.map(([n, t, d]) => el('tr', {}, el('td', {}, el('code', { textContent: T.direct ? n : 'context.' + n })), el('td', { textContent: t }), el('td', { textContent: d })));
  box.replaceChildren(
    el('p', {}, el('b', { textContent: `${entry}(${T.direct ? E.params[0][0] : 'context'}) → ${E.ret}` })),
    el('div', { textContent: `Chạy ở: ${T.side} · Governance: ${T.units} units · Khi nào: ${E.when}` }),
    E.tip ? el('div', { className: 'warn', textContent: E.tip }) : null,
    el('table', {}, el('tr', {}, el('th', { textContent: 'Thuộc tính' }), el('th', { textContent: 'Kiểu' }), el('th', { textContent: 'Ý nghĩa' })), ...rows));
  if (type === 'UserEventScript') box.append(el('details', {}, el('summary', { textContent: 'context.UserEventType' }), el('div', { textContent: T.ueTypes.join(', ') })));
  const rec = E.params.find(p => /Record$/.test(p[0]));
  if (rec && data) {
    if (type === 'UserEventScript' || type === 'ClientScript') {
      const m = data.info.mode;
      box.append(el('p', { textContent: type === 'ClientScript'
        ? (m === 'view' ? 'Đang ở chế độ xem: Client Script pageInit/fieldChanged không chạy.' : `Với màn hình này: mode = '${m}'`)
        : `Với màn hình này: context.type = '${m}'${entry === 'beforeLoad' ? '' : ' (chỉ chạy khi có thao tác ghi)'}` }));
    }
    box.append(el('h3', { textContent: `Dữ liệu trong context.${rec[0]} theo màn hình đang mở` }), el('pre', { textContent: sampleRecord('context.' + rec[0]) }));
  } else if (rec) box.append(el('div', { className: 'muted', textContent: 'Bấm “Quét màn hình” để xem dữ liệu thật ứng với từng field.' }));
});

/* ---------- Sinh code ---------- */
function showPicked() {
  $('#picked').textContent = picked.size
    ? 'Field đã chọn: ' + [...picked.values()].map(f => (f.sublistId ? f.sublistId + '.' : '') + f.id).join(', ')
    : 'Tích chọn field ở tab “Trường” để đưa vào code.';
}
$('#gen').onclick = guard(async () => {
  const all = [...picked.values()];
  $('#codeOut').textContent = await api('generate', { type: $('#gType').value, entry: $('#gEntry').value, fields: all.filter(f => !f.sublistId), lines: all.filter(f => f.sublistId) });
  if (restored) saveUi().catch(() => {});
});
$('#copyCode').onclick = () => copy($('#codeOut').textContent);

/* ---------- Gợi ý ---------- */
$('#guide').append(el('h3', { textContent: 'Tôi muốn…' }), ...BOOT.recipes.map(([need, where, how, unit]) =>
  el('details', {}, el('summary', { textContent: need }),
    el('div', { textContent: 'Dùng: ' + where }), el('div', {}, 'Cách làm: ', el('code', { textContent: how })),
    el('div', { className: 'muted', textContent: 'Governance: ' + unit }))),
  el('h3', { textContent: 'Client Script hay User Event?' }),
  el('table', {}, ...[['', 'Client Script', 'User Event'], ['Chạy ở', 'Trình duyệt', 'Server'], ['Lấy record', 'context.currentRecord', 'context.newRecord / oldRecord'],
    ['Chạy khi CSV import / API', 'Không', 'Có (tùy thao tác)'], ['Popup cho người dùng', 'Được (N/ui/dialog)', 'Không'], ['Phản ứng khi đổi field', 'Được', 'Không']]
    .map((r, i) => el('tr', {}, ...r.map(c => el(i ? 'td' : 'th', { textContent: c }))))));

/* ---------- Khởi tạo ---------- */
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main section').forEach(s => s.hidden = s.id !== b.dataset.tab);
});
$('#scan').onclick = doScan;
$('#q').oninput = renderFields;
$('#onscreen').onchange = renderFields;
$('#showval').onchange = () => { renderFields(); renderCtx(); };
$('#inspect').onchange = guard(async e => { await call('inspect', e.target.checked); });
bindPair($('#cType'), $('#cEntry'), renderCtx);
bindPair($('#gType'), $('#gEntry'), () => { $('#codeOut').textContent = ''; });
showPicked();
