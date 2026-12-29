// Mô phỏng NetSuite để chạy thử SuiteScript trong trình duyệt. Chạy trong iframe sandbox (không cùng nguồn với LeoEdu, không có mạng).
// Trang cha gửi {type:'init', files, scripts} rồi {type:'act', …}; ở đây trả về log, job, kết quả kiểm thử.
// Chỉ mô phỏng phần hay dùng. Gọi thứ chưa có thì báo rõ "Mô phỏng chưa có …" thay vì chạy sai âm thầm.
const root = document.getElementById('screen');
const post = m => parent.postMessage(m, '*');
let FILES = {}, SCRIPTS = [], DB = { records: {}, lists: {} }, jobs = [], cacheData = {}, page = null, current = null, dialogs = [], busy = 0, testing = false, logLines = [], seq = 1000;
const clone = v => structuredClone(v);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null && k !== false)); return n; };
const show = v => { if (v instanceof Error || (v && v.name && v.message)) return `${v.name}: ${v.message}`; if (typeof v === 'string') return v; try { return JSON.stringify(v) ?? String(v); } catch { return String(v); } };
const where = e => { const m = /suitescript\/([^\s():]+):(\d+)/.exec(e?.stack || ''); return m ? { file: m[1], line: Number(m[2]) } : {}; };
function emit(level, title, details, at = {}) {
  const line = { level, title: show(title ?? ''), details: details === undefined ? '' : show(details), script: current?.file || '', ...at };
  logLines.push(line); if (logLines.length > 3000) logLines.shift();
  if (!testing) post({ type: 'log', ...line });
}
class SuiteError extends Error { constructor(name, message) { super(message); this.name = name; this.id = ''; } }
const fail = (name, message) => { throw new SuiteError(name, message); };

/* ---------- Bọc module: gọi hàm chưa mô phỏng thì báo tên ---------- */
const strict = (name, obj) => new Proxy(obj, { get(t, k) { if (k in t || typeof k === 'symbol' || ['then', 'toJSON', '$$typeof', 'nodeType'].includes(k)) return t[k]; throw new SuiteError('SIM_NOT_SUPPORTED', `Mô phỏng chưa có ${name}.${k}. Phần này phải thử trên NetSuite Sandbox (hoặc kiểm tra lại chính tả).`); } });
const E = (s, f = x => x) => Object.fromEntries(s.split(' ').map(k => [k, f(k)]));
const names = f => new Proxy({}, { get: (_, k) => typeof k === 'string' ? f(k) : undefined });
const arg = (o, k) => o !== null && typeof o === 'object' && !Array.isArray(o) ? o[k] : o;
const need = (v, k, fn) => v === undefined || v === null || v === '' ? fail('SSS_MISSING_REQD_ARGUMENT', `${fn}: thiếu tham số bắt buộc ${k}`) : v;

/* ---------- Governance ---------- */
const LIMIT = { Suitelet: 1000, ClientScript: 1000, UserEventScript: 1000, ScheduledScript: 10000, Restlet: 5000 };
const isTran = t => /order|invoice|bill|payment|estimate|fulfillment|receipt|cashsale|journal|check|creditmemo/.test(t);
const cost = (type, tran, custom, other) => use(isTran(type) ? tran : /^customrecord/.test(type) ? custom : other);
function use(n) { if (!current) return; current.used += n; if (current.used > current.limit) fail('SSS_USAGE_LIMIT_EXCEEDED', `Script đã dùng quá ${current.limit} đơn vị governance`); }

/* ---------- Dữ liệu ---------- */
const val = v => v && typeof v === 'object' && !Array.isArray(v) && 'value' in v ? v.value : v ?? '';
const txt = v => v && typeof v === 'object' && 'text' in v ? v.text : '';
const table = type => type ? DB.records[type] ||= [] : [];
const known = (type, f) => ['internalid', 'id', 'isinactive', 'name'].includes(f) || table(type).some(r => f in r);
const parseDate = v => { if (v instanceof Date) return v; const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(String(v)); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
const fmtDate = d => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
const toStore = v => v === true ? 'T' : v === false ? 'F' : v instanceof Date ? fmtDate(v) : v == null ? '' : v;
/** Ghi giá trị: field dạng danh sách thì tìm lại nhãn từ danh sách / dữ liệu mẫu */
function keep(type, row, f, v) {
  v = toStore(v);
  const like = [row, ...table(type)].map(r => r[f]).filter(x => x && typeof x === 'object' && 'text' in x);
  if (!like.length || v === '') { row[f] = v; return; }
  const all = [...like, ...Object.values(DB.lists).flat().map(([value, text]) => ({ value, text }))];
  row[f] = clone(all.find(x => String(x.value) === String(v)) || { value: v, text: String(v) });
}
const find = (type, id) => table(type).find(r => String(r.id) === String(id)) || fail('RCRD_DSNT_EXIST', `Không có ${type} với ID ${id} trong dữ liệu mẫu`);

/* ---------- N/search ---------- */
const OPS = {
  is: (a, [b]) => a.toLowerCase() === String(b).toLowerCase(), isnot: (a, [b]) => a.toLowerCase() !== String(b).toLowerCase(),
  contains: (a, [b]) => a.toLowerCase().includes(String(b).toLowerCase()), doesnotcontain: (a, [b]) => !a.toLowerCase().includes(String(b).toLowerCase()),
  startswith: (a, [b]) => a.toLowerCase().startsWith(String(b).toLowerCase()), doesnotstartwith: (a, [b]) => !a.toLowerCase().startsWith(String(b).toLowerCase()),
  isempty: a => a === '', isnotempty: a => a !== '',
  anyof: (a, l) => l.flat().map(String).some(x => x === '@ALL@' || (x === '@NONE@' ? a === '' : x === a)), noneof: (a, l) => !OPS.anyof(a, l),
  equalto: (a, [b]) => a !== '' && +a === +b, notequalto: (a, [b]) => +a !== +b, greaterthan: (a, [b]) => a !== '' && +a > +b, lessthan: (a, [b]) => a !== '' && +a < +b,
  greaterthanorequalto: (a, [b]) => a !== '' && +a >= +b, lessthanorequalto: (a, [b]) => a !== '' && +a <= +b, between: (a, [b, c]) => a !== '' && +a >= +b && +a <= +c,
  on: (a, l) => day(a, l, (x, y) => +x === +y), after: (a, l) => day(a, l, (x, y) => x > y), before: (a, l) => day(a, l, (x, y) => x < y),
  onorafter: (a, l) => day(a, l, (x, y) => x >= y), onorbefore: (a, l) => day(a, l, (x, y) => x <= y),
  within: (a, l) => { const [b, c] = l.flat(); return day(a, [b], (x, y) => x >= y) && day(a, [c], (x, y) => x <= y); }
};
const day = (a, [b], f) => { const y = parseDate(b); if (!y) fail('SSS_INVALID_SRCH_FILTER', `Ngày không đúng định dạng: ${b} (dữ liệu mẫu dùng YYYY/MM/DD)`); const x = parseDate(a); return !!x && f(x, y); };
const cell = (row, f) => f === 'internalid' ? row.id : row[f];
function matcher(type, filters) {
  const one = (name, op, vals) => {
    name = String(name); op = String(op).toLowerCase();
    if (name.includes('.')) fail('SIM_NOT_SUPPORTED', `Mô phỏng chưa hỗ trợ điều kiện nối bảng: ${name}`);
    if (!OPS[op]) fail('SSS_INVALID_SRCH_OPERATOR', `Không có phép so sánh “${op}”`);
    if (!known(type, name)) emit('WARN', 'Kiểm tra field ID', `Dữ liệu mẫu của ${type} không có field “${name}”. Trên NetSuite, sai field ID sẽ báo SSS_INVALID_SRCH_FILTER.`);
    return row => OPS[op](String(val(cell(row, name)) || (name === 'isinactive' ? 'F' : '')), vals);
  };
  const expr = f => {
    if (!Array.isArray(f)) return one(f.name, f.operator, [].concat(f.values ?? []));
    if (typeof f[0] === 'string' && !/^not$/i.test(f[0])) return one(f[0], f[1], f.slice(2));
    let acc = null, op = 'AND', not = false;
    for (const x of f) {
      if (typeof x === 'string') { const w = x.toUpperCase(); if (w === 'NOT') not = !not; else if (w === 'AND' || w === 'OR') op = w; else fail('SSS_INVALID_SRCH_FILTER_EXPR', `Biểu thức lọc sai ở “${x}”`); continue; }
      const raw = expr(x), g = not ? r => !raw(r) : raw, prev = acc, o = op; not = false;
      acc = !prev ? g : o === 'OR' ? r => prev(r) || g(r) : r => prev(r) && g(r); op = 'AND';
    }
    return acc || (() => true);
  };
  return !filters || !filters.length ? () => true : expr(typeof filters[0] === 'string' ? [filters] : filters);
}
const colName = c => typeof c === 'string' ? c : c?.name;
function searchResult(type, row, columns) {
  const get = (c, f) => { const n = colName(c); need(n, 'name', 'Result.getValue'); const v = cell(row, n); return f(v); };
  return { id: String(row.id), recordType: type, columns, getValue: c => { const v = get(c, val); return v === undefined ? '' : v; }, getText: c => get(c, txt) || null, getAllValues: () => Object.fromEntries(columns.map(c => [colName(c), cell(row, colName(c)) ?? ''])),
    toJSON() { return { recordType: type, id: String(row.id), values: this.getAllValues() }; } };
}
function makeSearch({ type, filters = [], columns = [] }) {
  need(type, 'type', 'search.create');
  const run = () => {
    const ok = matcher(type, filters), rows = table(type).filter(ok);
    for (const c of columns) if (!known(type, colName(c))) emit('WARN', 'Kiểm tra field ID', `Dữ liệu mẫu của ${type} không có cột “${colName(c)}”. Trên NetSuite, sai field ID sẽ báo SSS_INVALID_SRCH_COL.`);
    const sort = columns.find(c => c.sort && c.sort !== 'NONE');
    if (sort) rows.sort((a, b) => String(val(cell(a, sort.name))).localeCompare(String(val(cell(b, sort.name))), 'ja', { numeric: true }) * (sort.sort === 'DESC' ? -1 : 1));
    return rows.map(r => searchResult(type, r, columns));
  };
  const s = { searchType: type, filters, columns, __search: run,
    run: () => ({ columns, getRange: (o, e) => { use(10); const [a, b] = typeof o === 'object' ? [o.start, o.end] : [o, e]; if (b - a > 1000) fail('SSS_SEARCH_RESULT_LIMIT_EXCEEDED', 'getRange chỉ lấy tối đa 1.000 dòng mỗi lần'); return run().slice(a, b); },
      each: f => { use(10); const rows = run(); if (rows.length > 4000) emit('WARN', 'ResultSet.each', 'NetSuite chỉ cho duyệt 4.000 dòng bằng each()'); for (const r of rows.slice(0, 4000)) if (f(r) !== true) break; } }),
    runPaged: (o = {}) => { use(5); const size = o.pageSize || 50, rows = run(), pageRanges = Array.from({ length: Math.ceil(rows.length / size) }, (_, index) => ({ index })); return { count: rows.length, pageSize: size, pageRanges, fetch: x => { use(5); const i = arg(x, 'index'); return { data: rows.slice(i * size, (i + 1) * size) }; } }; } };
  s.save = () => fail('SIM_NOT_SUPPORTED', 'Mô phỏng không lưu saved search');
  return strict('search.Search', s);
}

/* ---------- N/record ---------- */
function makeRecord(type, row, id) {
  const lists = row.sublists ||= {};
  const line = (s, l, make) => { const a = lists[s] ||= []; if (l < 0 || (!make && l >= a.length)) fail('SSS_INVALID_SUBLIST_OPERATION', `Sublist ${s} không có dòng ${l}`); return a[l] ||= {}; };
  let edit = null;
  const rec = {
    type, id: id ? Number(id) : null, isDynamic: false, __row: row,
    getValue: o => { const v = val(row[need(arg(o, 'fieldId'), 'fieldId', 'getValue')]); return v === 'T' ? true : v === 'F' ? false : v; },
    getText: o => txt(row[arg(o, 'fieldId')]) || String(val(row[arg(o, 'fieldId')])),
    setValue: (o, v) => { const f = typeof o === 'object' ? o.fieldId : o; need(f, 'fieldId', 'setValue'); keep(type, row, f, typeof o === 'object' ? o.value : v); rec.__changed?.(f); return rec; },
    setText: o => { row[o.fieldId] = o.text; return rec; }, getFields: () => Object.keys(row).filter(k => k !== 'sublists'),
    getLineCount: o => (lists[arg(o, 'sublistId')] || []).length,
    getSublistValue: o => val(line(o.sublistId, o.line)[o.fieldId]), getSublistText: o => txt(line(o.sublistId, o.line)[o.fieldId]) || String(val(line(o.sublistId, o.line)[o.fieldId])),
    setSublistValue: o => { line(o.sublistId, o.line, true)[o.fieldId] = toStore(o.value); return rec; },
    insertLine: o => { (lists[o.sublistId] ||= []).splice(o.line, 0, {}); return rec; }, removeLine: o => { (lists[o.sublistId] ||= []).splice(o.line, 1); return rec; },
    findSublistLineWithValue: o => (lists[o.sublistId] || []).findIndex(r => String(val(r[o.fieldId])) === String(o.value)),
    selectLine: o => { edit = { s: o.sublistId, l: o.line, v: clone(line(o.sublistId, o.line)) }; return rec; }, selectNewLine: o => { edit = { s: o.sublistId, l: (lists[o.sublistId] ||= []).length, v: {} }; return rec; },
    getCurrentSublistIndex: () => edit?.l ?? -1, getCurrentSublistValue: o => val(edit?.v[o.fieldId]), setCurrentSublistValue: o => { edit.v[o.fieldId] = toStore(o.value); return rec; },
    commitLine: () => { lists[edit.s][edit.l] = edit.v; edit = null; return rec; }, cancelLine: () => { edit = null; return rec; },
    getField: o => { const f = arg(o, 'fieldId'), d = page?.fields[f]; return d ? d.api : strict('Field', { id: f, isDisabled: false, isMandatory: false, isDisplay: true }); },
    save: () => { cost(type, 20, 4, 10); return saveRow(type, row, id); }
  };
  return strict('record.Record', rec);
}
function saveRow(type, row, id) {
  if (id) { Object.assign(find(type, id), row); return Number(id); }
  row.id = String(++seq); table(type).push(row); return Number(row.id);
}
const recordApi = {
  Type: names(k => k.toLowerCase().replace(/_/g, '')),
  load: o => { cost(o.type, 10, 2, 5); need(o.type, 'type', 'record.load'); return makeRecord(o.type, clone(find(o.type, need(o.id, 'id', 'record.load'))), o.id); },
  create: o => { cost(o.type, 10, 2, 5); return makeRecord(need(o.type, 'type', 'record.create'), { isinactive: 'F', ...o.defaultValues }); },
  copy: o => { const r = clone(find(o.type, o.id)); delete r.id; return makeRecord(o.type, r); },
  delete: o => { cost(o.type, 20, 4, 10); find(o.type, o.id); DB.records[o.type] = table(o.type).filter(r => String(r.id) !== String(o.id)); return Number(o.id); },
  submitFields: o => {
    cost(o.type, 10, 2, 5); const row = find(need(o.type, 'type', 'submitFields'), need(o.id, 'id', 'submitFields'));
    for (const [f, v] of Object.entries(need(o.values, 'values', 'submitFields'))) { if (!known(o.type, f)) emit('WARN', 'Kiểm tra field ID', `Dữ liệu mẫu của ${o.type} không có field “${f}”`); keep(o.type, row, f, v); }
    return Number(o.id);
  }
};

/* ---------- N/ui/serverWidget ---------- */
function makeForm(o) {
  const form = { title: need(arg(o, 'title'), 'title', 'createForm'), fields: [], buttons: [], groups: [], sublists: [], messages: [], client: null };
  const field = (id, label, type, extra) => {
    const f = { id, label, type, options: [], value: '', display: 'NORMAL', mandatory: false, ...extra };
    if (f.source) f.options = [['', ''], ...(DB.lists[f.source] || (emit('WARN', 'Danh sách mẫu', `tests/du-lieu.json chưa có danh sách “${f.source}”`), []))];
    f.api = strict('serverWidget.Field', { id, label, type,
      updateDisplayType: x => { f.display = arg(x, 'displayType'); return f.api; }, updateDisplaySize: () => f.api, updateLayoutType: () => f.api, updateBreakType: () => f.api, setHelpText: x => { f.help = arg(x, 'help'); return f.api; },
      addSelectOption: x => { f.options.push([String(x.value), x.text]); if (x.isSelected) f.value = String(x.value); }, getSelectOptions: () => f.options.map(([value, text]) => ({ value, text })),
      get defaultValue() { return f.value; }, set defaultValue(v) { f.value = toStore(v); }, get isMandatory() { return f.mandatory; }, set isMandatory(v) { f.mandatory = v; },
      get isDisabled() { return f.display === 'DISABLED'; }, set isDisabled(v) { f.display = v ? 'DISABLED' : 'NORMAL'; f.draw?.(); }, get isDisplay() { return f.display !== 'HIDDEN'; }, set isDisplay(v) { f.display = v ? 'NORMAL' : 'HIDDEN'; f.draw?.(); }, maxLength: 0, linkText: '', padding: 0 });
    return f;
  };
  const check = (id, fn) => { if (!/^custpage_/.test(id) && !form.record) emit('WARN', fn, `ID “${id}” nên bắt đầu bằng custpage_`); if (/[A-Z\s]/.test(id)) fail('SSS_INVALID_FIELD_ID', `${fn}: ID “${id}” chỉ được dùng chữ thường`); };
  form.api = strict('serverWidget.Form', {
    get title() { return form.title; }, set title(v) { form.title = v; }, get clientScriptModulePath() { return form.client; }, set clientScriptModulePath(v) { form.client = v; },
    addField: x => { check(need(x.id, 'id', 'addField'), 'addField'); if (!FT[x.type]) fail('SSS_INVALID_TYPE_ARG', `addField ${x.id}: type không hợp lệ (${x.type})`); if (form.fields.some(f => f.id === x.id)) fail('SSS_DUPLICATE_ID', `Trùng field ID ${x.id}`); const f = field(x.id, x.label, x.type, { source: x.source, group: x.container }); form.fields.push(f); return f.api; },
    addFieldGroup: x => { form.groups.push(x); return strict('FieldGroup', { id: x.id, label: x.label, isSingleColumn: false, isCollapsible: false, isCollapsed: false, isBorderHidden: false }); },
    addButton: x => { const b = { ...x }; form.buttons.push(b); return strict('Button', { get isDisabled() { return b.off; }, set isDisabled(v) { b.off = v; }, isHidden: false, label: x.label }); },
    addSubmitButton: x => { form.buttons.unshift({ id: 'submitter', label: arg(x, 'label') || 'Submit', submit: true }); return strict('Button', { isDisabled: false }); },
    addResetButton: x => { form.buttons.push({ label: arg(x, 'label') || 'Reset', reset: true }); return strict('Button', { isDisabled: false }); },
    addPageInitMessage: x => { form.messages.push(x.message && typeof x.message === 'object' ? x.message : x); }, addPageLink: () => {}, addTab: x => ({ ...x }), addSubtab: x => ({ ...x }),
    addSublist: x => {
      check(x.id, 'addSublist'); const s = { id: x.id, label: x.label, type: x.type, cols: [], rows: [], mark: false, buttons: [] }; form.sublists.push(s);
      const api = strict('serverWidget.Sublist', { id: x.id, label: x.label, type: x.type, helpText: '',
        addField: c => { const f = field(c.id, c.label, c.type, { source: c.source }); s.cols.push(f); return f.api; },
        setSublistValue: c => { if (!s.cols.some(k => k.id === c.id)) fail('SSS_INVALID_SUBLIST_FIELD', `Sublist ${s.id} không có cột ${c.id}`); need(c.value, 'value', 'setSublistValue'); (s.rows[c.line] ||= {})[c.id] = toStore(c.value); return api; },
        getSublistValue: c => s.rows[c.line]?.[c.id] ?? null, addMarkAllButtons: () => { s.mark = true; }, addRefreshButton: () => {}, addButton: b => { s.buttons.push(b); }, updateTotallingFieldId: () => api, updateUniqueFieldId: () => api, get lineCount() { return s.rows.length; } });
      return api;
    },
    getField: x => form.fields.find(f => f.id === arg(x, 'id'))?.api ?? null, getButton: x => form.buttons.find(b => b.id === arg(x, 'id')) ?? null, getSublist: () => null, removeButton: x => { form.buttons = form.buttons.filter(b => b.id !== arg(x, 'id')); }, insertField: () => {}, updateDefaultValues: v => { for (const f of form.fields) if (f.id in v) f.value = toStore(v[f.id]); }
  });
  form.makeField = field; form.api.__form = form; return form;
}
const FT = E('CHECKBOX CURRENCY DATE DATETIME DATETIMETZ EMAIL FILE FLOAT HELP INLINEHTML INTEGER IMAGE LABEL LONGTEXT MULTISELECT PASSPORT PERCENT PHONE SELECT RADIO RICHTEXT TEXT TEXTAREA TIMEOFDAY URL');
const MSG = E('CONFIRMATION INFORMATION WARNING ERROR');

/* ---------- Popup ---------- */
function openDialog({ title = '', message = '', buttons }) {
  return new Promise(ok => {
    const box = h('div', { className: 'dlg', role: 'alertdialog' }), d = { title, message: String(message), box };
    d.pick = label => { const b = buttons.find(x => x.label === label); if (!b) throw new Error(`Popup không có nút “${label}”, chỉ có: ${buttons.map(x => x.label).join(', ')}`); box.remove(); dialogs = dialogs.filter(x => x !== d); ok(b.value); };
    box.append(h('div', { className: 'dlgbox' }, h('b', { textContent: title }), h('p', { textContent: message }), h('div', { className: 'btns' }, ...buttons.map((b, i) => h('button', { type: 'button', className: i ? '' : 'primary', textContent: b.label, onclick: () => d.pick(b.label) })))));
    dialogs.push(d); document.body.append(box); box.querySelector('button').focus();
  });
}

/* ---------- Module N/… ---------- */
const params = () => current?.params || {};
const MODS = {
  'N/log': () => { const f = (level) => (a, b) => emit(level, arg(a, 'title'), a !== null && typeof a === 'object' && 'details' in a ? a.details : b); return { debug: f('DEBUG'), audit: f('AUDIT'), error: f('ERROR'), emergency: f('EMERGENCY') }; },
  'N/runtime': () => ({ ContextType: E('USER_INTERFACE CSV_IMPORT USEREVENT SUITELET RESTLET SCHEDULED MAP_REDUCE CLIENT WORKFLOW WEBSERVICES'), EnvType: E('SANDBOX PRODUCTION BETA INTERNAL'), envType: 'SANDBOX', accountId: 'SIMULATOR', executionContext: 'USER_INTERFACE', version: '2.1',
    getCurrentUser: () => ({ id: 7, name: '山田 太郎', email: 'yamada@example.com', role: 3, roleId: 'administrator', subsidiary: 1, department: 0, location: 0, getPreference: () => 'YYYY/MM/DD', getPermission: () => 4 }),
    getCurrentScript: () => ({ id: current.id, deploymentId: current.deploy, logLevel: 'DEBUG', percentComplete: 0, bundleIds: [], getRemainingUsage: () => current.limit - current.used, getParameter: o => { const n = arg(o, 'name'); if (!(n in params())) emit('WARN', 'Tham số', `Chưa truyền tham số ${n}`); return params()[n] ?? null; } }), getCurrentSession: () => ({ get: o => cacheData['s:' + o.name] ?? null, set: o => { cacheData['s:' + o.name] = o.value; } }), isFeatureInEffect: () => true }),
  'N/search': () => ({ Operator: names(k => k.toLowerCase().replace(/_/g, '')), Type: names(k => k.toLowerCase().replace(/_/g, '')), Sort: E('ASC DESC NONE'), Summary: E('GROUP COUNT SUM AVG MIN MAX'), create: makeSearch, createColumn: o => ({ ...o, name: need(arg(o, 'name'), 'name', 'createColumn') }), createFilter: o => ({ ...o }),
    lookupFields: o => { use(1); const row = find(o.type, o.id); return Object.fromEntries([].concat(o.columns).map(c => { const v = cell(row, c); return [c, v && typeof v === 'object' ? [clone(v)] : v === 'T' ? true : v === 'F' ? false : v ?? '']; })); },
    load: () => fail('SIM_NOT_SUPPORTED', 'Mô phỏng không có saved search. Viết search.create để thử ở đây.') }),
  'N/record': () => recordApi,
  'N/ui/serverWidget': () => ({ FieldType: FT, FieldDisplayType: E('DISABLED ENTRY HIDDEN INLINE NORMAL READONLY NODISPLAY'), FieldLayoutType: E('NORMAL OUTSIDE OUTSIDEBELOW OUTSIDEABOVE STARTROW MIDROW ENDROW'), FieldBreakType: E('NONE STARTCOL STARTROW'), SublistType: E('EDITOR INLINEEDITOR LIST STATICLIST'), SublistDisplayType: E('HIDDEN NORMAL'), FormPageLinkType: E('BREADCRUMB CROSSLINK'), createForm: o => makeForm(o).api }),
  'N/ui/message': () => ({ Type: MSG, create: o => { const m = { ...o, show: () => { page?.msgs?.append(messageBox(o)); }, hide: () => {} }; return m; } }),
  'N/ui/dialog': () => ({ alert: (o = {}) => openDialog({ ...o, buttons: [{ label: 'OK', value: true }] }), confirm: (o = {}) => openDialog({ ...o, buttons: [{ label: 'OK', value: true }, { label: 'キャンセル', value: false }] }), create: (o = {}) => openDialog({ ...o, buttons: o.buttons?.length ? o.buttons : [{ label: 'OK', value: true }] }) }),
  'N/currentRecord': () => ({ get: () => page?.record || fail('SIM_NO_PAGE', 'Không có trang nào đang mở') }),
  'N/cache': () => ({ Scope: E('PRIVATE PROTECTED PUBLIC'), getCache: o => { const k = x => `${o.name}|${arg(x, 'key')}`; return { name: o.name, scope: o.scope, get: x => { use(1); if (k(x) in cacheData) return cacheData[k(x)]; if (!x.loader) return null; use(1); const v = x.loader({ key: x.key }); return cacheData[k(x)] = typeof v === 'string' ? v : JSON.stringify(v); }, put: x => { use(1); if (x.ttl !== undefined && x.ttl < 300) fail('SSS_INVALID_CACHE_TTL', 'ttl phải từ 300 giây trở lên'); cacheData[k(x)] = typeof x.value === 'string' ? x.value : JSON.stringify(x.value); return x.key; }, remove: x => { use(1); delete cacheData[k(x)]; return arg(x, 'key'); } }; } }),
  'N/format': () => ({ Type: E('DATE DATETIME DATETIMETZ TIME TIMEOFDAY INTEGER POSINTEGER FLOAT POSFLOAT CURRENCY PERCENT CHECKBOX TEXT'), parse: o => /^DATE/.test(o.type) ? parseDate(o.value) || o.value : /INT|FLOAT|CURR/.test(o.type) ? Number(o.value) : o.value, format: o => o.value instanceof Date ? fmtDate(o.value) : String(o.value) }),
  'N/error': () => ({ create: o => Object.assign(new SuiteError(o.name, o.message), { notifyOff: !!o.notifyOff, cause: o.cause }), Type: names(k => k) }),
  'N/url': () => ({ HostType: E('APPLICATION RESTLET SUITELET FORM CUSTOMER_CENTER'), resolveScript: o => { const q = new URLSearchParams({ script: o.scriptId, deploy: o.deploymentId, ...o.params }); return 'sim:?' + q; }, resolveRecord: o => `sim:record?${new URLSearchParams({ type: o.recordType, id: o.recordId ?? '' })}`, resolveDomain: () => 'simulator.example', format: o => o.domain + '?' + new URLSearchParams(o.params) }),
  'N/redirect': () => ({ toSuitelet: o => { current.redirect = { ...o }; }, redirect: o => { current.redirect = { url: o.url, parameters: o.parameters }; }, toRecord: o => { current.redirect = { record: o }; }, toRecordTransform: () => fail('SIM_NOT_SUPPORTED', 'Mô phỏng chưa có toRecordTransform') }),
  'N/task': () => ({ TaskType: E('SCHEDULED_SCRIPT MAP_REDUCE CSV_IMPORT WORKFLOW_TRIGGER SEARCH QUERY SUITE_QL'), TaskStatus: E('PENDING PROCESSING COMPLETE FAILED'), MapReduceStage: E('GET_INPUT MAP SHUFFLE REDUCE SUMMARIZE'), create: o => { const t = { ...o, submit: () => submitTask(t) }; return t; },
    checkStatus: o => { const j = jobs.find(x => x.taskId === arg(o, 'taskId')); if (!j) fail('SSS_INVALID_TASK_ID', 'Không có taskId này'); return { status: j.status, stage: j.stage, taskId: j.taskId, scriptId: j.id, getPercentageCompleted: () => j.status === 'COMPLETE' ? 100 : 50 }; } }),
  'N/email': () => ({ send: o => { use(20); emit('AUDIT', 'N/email (chỉ ghi log, không gửi)', { author: o.author, recipients: o.recipients, subject: o.subject }); } }),
  'N/encode': () => ({ Encoding: E('UTF_8 BASE_64 HEX'), convert: o => /BASE_64/.test(o.outputEncoding) ? btoa(String.fromCharCode(...new TextEncoder().encode(o.string))) : new TextDecoder().decode(Uint8Array.from(atob(o.string), c => c.charCodeAt(0))) })
};
const UTIL = { each: (o, f) => { for (const k in o) f(o[k], k); return o; }, extend: Object.assign, isArray: Array.isArray, isObject: v => Object.prototype.toString.call(v) === '[object Object]', isFunction: v => typeof v === 'function', isString: v => typeof v === 'string', isNumber: v => typeof v === 'number', isBoolean: v => typeof v === 'boolean', isDate: v => v instanceof Date, nanoTime: () => performance.now() * 1e6 };

/* ---------- Nạp script ---------- */
const resolve = (from, p) => { const a = p.startsWith('.') ? from.split('/').slice(0, -1) : ['src']; for (const x of p.replace(/^.*SuiteScripts\/[^/]+\//, '').split('/')) if (x === '..') a.pop(); else if (x !== '.') a.push(x); const f = a.join('/'); return /\.js(on)?$/.test(f) ? f : f + '.js'; };
function load(file, seen = {}) {
  if (seen[file]) return seen[file].exports;
  if (!(file in FILES)) fail('MODULE_DOES_NOT_EXIST', `Không có file ${file} trong dự án`);
  const slot = seen[file] = { exports: undefined };
  const define = (...a) => {
    const deps = a.find(Array.isArray) || [], body = a.find(x => typeof x === 'function') ?? a.at(-1);
    slot.exports = typeof body === 'function' ? body(...deps.map(d => mod(d, file, seen))) : body;
  };
  const log = MODS['N/log']();
  // Giữ nguyên số dòng: phần bọc nằm cùng dòng đầu tiên
  const run = (0, eval)(`(function(define,require,log,util,__mark){${FILES[file]}\n})\n//# sourceURL=suitescript/${file}`);
  run(define, define, log, UTIL, mark);
  return slot.exports;
}
function mod(name, from, seen) {
  if (name.startsWith('.') || name.startsWith('/')) return load(resolve(from, name), seen);
  if (MODS[name]) return strict(name.slice(2), MODS[name]());
  return fail('SIM_NOT_SUPPORTED', `Mô phỏng chưa có module ${name}. Phần này phải thử trên NetSuite Sandbox.`);
}
/** Cờ debug: ghi giá trị các biến đang thấy được tại dòng đó */
function mark(file, line, vars) {
  const out = [];
  for (const [k, f] of Object.entries(vars)) { let v; try { v = f(); } catch { continue; } if (typeof v === 'function' || v === undefined && k.length > 30) continue; let s; try { s = show(v); } catch { continue; } if (s === '[object]') continue; /* module N/… không có gì để xem */ out.push(`${k} = ${s.length > 300 ? s.slice(0, 300) + '…' : s}`); }
  emit('FLAG', `Cờ dòng ${line}`, out.join('\n') || '(không có biến nào)', { file, line });
}
const scriptOf = f => SCRIPTS.find(s => s.file === f) || { file: f, id: f, deploy: '', type: '' };
/** Chạy một entry point trong ngữ cảnh của script đó */
async function call(file, entry, args, { params: p = {}, limit, exports } = {}) {
  const s = scriptOf(file), prev = current;
  current = { file, id: s.id, deploy: s.deploy, params: p, used: 0, limit: limit || LIMIT[s.type] || 10000, redirect: null };
  const me = current; busy++;
  try {
    const x = exports || load(file);
    if (typeof x?.[entry] !== 'function') return { me, exports: x, missing: true };
    const result = await x[entry](args);
    return { me, exports: x, result };
  } finally { current = prev; busy--; }
}
function report(e, title = 'Lỗi') { emit('ERROR', title, e, where(e)); }

/* ---------- Trang ---------- */
const messageBox = m => h('div', { className: 'msg ' + String(m.type || '').toLowerCase() }, h('b', { textContent: m.title || '' }), h('div', { textContent: String(m.message ?? '').replace(/<[^>]+>/g, '') }));
function drawError(e, title) { report(e, title); page = null; root.replaceChildren(messageBox({ type: 'error', title, message: show(e) })); }

/** Vẽ Form và nối với N/currentRecord. onSubmit nhận dữ liệu gửi đi. */
async function draw(form, { file, onSubmit, row, type, id, mode = 'create', clients = [] }) {
  const p = page = { fields: {}, form, clients: [], file };
  const msgs = p.msgs = h('div'), formEl = h('form', { name: 'main_form', id: 'main_form' });
  const input = (f, get, set) => {
    const ro = ['INLINE', 'READONLY', 'DISABLED'].includes(f.display);
    let n;
    if (f.type === 'CHECKBOX') n = h('input', { type: 'checkbox', checked: get() === 'T', disabled: ro, onchange: () => set(n.checked ? 'T' : 'F') });
    else if (f.options.length || f.type === 'SELECT') n = h('select', { disabled: ro, onchange: () => set(n.value) }, ...f.options.map(([value, textContent]) => h('option', { value, textContent, selected: String(get()) === String(value) })));
    else if (/LONGTEXT|TEXTAREA|RICHTEXT/.test(f.type)) n = h('textarea', { value: get(), rows: 3, readOnly: ro, onchange: () => set(n.value) });
    else n = h('input', { value: get(), readOnly: ro, placeholder: f.type === 'DATE' ? 'YYYY/MM/DD' : '', onchange: () => set(n.value) });
    n.name = f.id; n.ariaLabel = f.label; return n;
  };
  const data = row || {};
  for (const f of form.fields) { p.fields[f.id] = f; if (!row) data[f.id] = f.value; else if (f.value !== '' && !(f.id in data)) data[f.id] = f.value; }
  const sub = Object.fromEntries(form.sublists.map(s => [s.id, s.rows])); if (!row) data.sublists = sub;
  const rec = makeRecord(type || null, data, id); p.record = rec;
  // Kiểu trả về giống currentRecord: ngày là Date, checkbox là true/false
  const raw = rec.getValue; rec.getValue = o => { const f = p.fields[arg(o, 'fieldId')], v = raw(o); return f && /^DATE/.test(f.type) ? parseDate(v) || '' : v; };
  const changed = fieldId => fire('fieldChanged', { currentRecord: rec, fieldId, sublistId: null });
  const box = f => {
    const line = h('label', { className: 'fld' }, h('span', { textContent: f.label + (f.mandatory ? ' *' : '') }));
    f.draw = () => { line.hidden = ['HIDDEN', 'NODISPLAY'].includes(f.display); line.querySelector('input,select,textarea')?.remove(); f.input = input(f, () => String(val(data[f.id])), v => { keep(type, data, f.id, v); changed(f.id); }); line.append(f.input); };
    f.draw(); return line;
  };
  rec.__changed = id => { p.fields[id]?.draw?.(); if (p.ready) changed(id); };
  const bar = h('div', { className: 'btns' }, ...form.buttons.map(b => h('button', { type: 'button', textContent: b.label, disabled: !!b.off, className: b.submit ? 'primary' : '', onclick: () => press(b) })));
  const groups = [{ id: undefined }, ...form.groups].map(g => { const fs = form.fields.filter(f => (form.groups.some(x => x.id === f.group) ? f.group : undefined) === g.id); return fs.length && h('fieldset', { hidden: fs.every(f => ['HIDDEN', 'NODISPLAY'].includes(f.display)) }, g.label ? h('legend', { textContent: g.label }) : null, h('div', { className: 'grid' }, ...fs.map(box))); });
  const lists = form.sublists.map(s => {
    const cols = s.cols.filter(c => c.display !== 'HIDDEN'), body = h('tbody');
    const paint = () => body.replaceChildren(...s.rows.map(r => h('tr', {}, ...cols.map(c => h('td', {}, c.type === 'CHECKBOX' ? input(c, () => r[c.id], v => { r[c.id] = v; }) : String(r[c.id] ?? ''))))));
    s.paint = paint; paint();
    return h('section', {}, h('h2', { textContent: s.label }), s.mark ? h('div', { className: 'btns' }, ...[['すべてマーク', 'T'], ['すべてのマークを解除', 'F']].map(([textContent, v]) => h('button', { type: 'button', textContent, onclick: () => { const c = s.cols.find(x => x.type === 'CHECKBOX'); s.rows.forEach(r => { r[c.id] = v; }); paint(); } }))) : null,
      h('div', { className: 'tbl' }, h('table', {}, h('thead', {}, h('tr', {}, ...cols.map(c => h('th', { textContent: c.label })))), body)), s.rows.length ? null : h('p', { className: 'muted', textContent: '表示するレコードがありません。' }));
  });
  p.send = () => { const out = {}; for (const f of form.fields) out[f.id] = String(val(data[f.id])); p.sent = true; return onSubmit(out, sub, rec); };
  formEl.append(h('h1', { textContent: form.title }), msgs, bar, ...groups.filter(Boolean), ...lists);
  form.messages.forEach(m => msgs.append(messageBox(m)));
  formEl.onsubmit = e => { e.preventDefault(); trySubmit(); };
  formEl.submit = () => { track(() => p.send()); };
  root.replaceChildren(formEl);

  async function fire(entry, args) { let ok = true; for (const c of p.clients) { if (typeof c.x?.[entry] !== 'function') continue; const r = await call(c.file, entry, args, { exports: c.x }).catch(e => { report(e, `${c.file} ${entry}`); return { result: false }; }); if (r.result === false) ok = false; } return ok; }
  async function trySubmit() { if (await fire('saveRecord', { currentRecord: rec })) await p.send(); }
  async function press(b) {
    if (b.reset) return void draw(form, { file, onSubmit, row, type, id, mode, clients });
    if (b.submit) return track(trySubmit);
    const name = String(b.functionName || '').replace(/\(.*$/, ''), c = p.clients.find(x => typeof x.x?.[name] === 'function');
    if (!c) return report(new SuiteError('SIM_BUTTON', `Nút “${b.label}” gọi hàm ${name || '(trống)'} nhưng không Client Script nào trả về hàm đó`), 'Nút không chạy');
    await track(() => call(c.file, name, undefined, { exports: c.x }));
  }
  p.press = press;
  const files = form.client ? [resolve(file, form.client), ...clients] : clients;
  for (const f of files) { const prev = current; current = { file: f, id: scriptOf(f).id, params: {}, used: 0, limit: 1000 }; try { p.clients.push({ file: f, x: load(f) }); } catch (e) { report(e, 'Không nạp được Client Script ' + f); } finally { current = prev; } }
  await fire('pageInit', { currentRecord: rec, mode }); p.ready = true;
}
async function track(f) { busy++; try { return await f(); } catch (e) { report(e); } finally { busy--; } }

/* ---------- Suitelet ---------- */
async function request(file, method, parameters = {}, sublists = {}) {
  let out = null, form = null; const heads = {};
  const rows = g => sublists[g] || [];
  const context = {
    request: strict('ServerRequest', { method, parameters, headers: {}, body: '', url: 'sim:', files: {}, clientIpAddress: '127.0.0.1', getLineCount: o => rows(arg(o, 'group')).length || -1, getSublistValue: o => rows(o.group)[o.line]?.[o.name] ?? null }),
    response: strict('ServerResponse', { write: o => { out = (out ?? '') + String(arg(o, 'output')); }, writeLine: o => { out = (out ?? '') + String(arg(o, 'output')) + '\n'; }, writePage: o => { form = (o.__form || o.pageObject?.__form) ?? fail('SSS_INVALID_ARG', 'writePage cần một Form'); }, setHeader: o => { heads[o.name] = o.value; }, addHeader: () => {}, sendRedirect: o => { current.redirect = { scriptId: o.identifier, parameters: o.parameters }; }, writeFile: () => fail('SIM_NOT_SUPPORTED', 'Mô phỏng chưa có writeFile') })
  };
  emit('INFO', `${method} ${file}`, Object.fromEntries(Object.entries(parameters).filter(([, v]) => v !== '')));
  let r;
  try { r = await call(file, 'onRequest', context); if (r.missing) fail('SSS_MISSING_ENTRY', `${file} không trả về onRequest`); } catch (e) { return drawError(e, `Suitelet lỗi (${method})`); }
  emit('INFO', 'Governance', `Đã dùng ${r.me.used} / ${r.me.limit}`);
  if (r.me.redirect) return go(r.me.redirect);
  if (form) return draw(form, { file, onSubmit: (p, s) => request(file, 'POST', p, s) });
  page = null;
  root.replaceChildren(h('pre', { textContent: out ?? '(không trả về gì: thiếu response.writePage hoặc response.write)' }));
}
function go({ scriptId, parameters = {}, record: r, url }) {
  if (r) return openRecord(r.type, r.id, 'view');
  const s = SCRIPTS.find(x => x.id === scriptId);
  if (!s) return drawError(new SuiteError('SIM_REDIRECT', `Chuyển trang tới ${scriptId || url}, không thuộc dự án này`), 'Chuyển trang');
  return request(s.file, 'GET', Object.fromEntries(Object.entries(parameters).map(([k, v]) => [k, String(v)])));
}
document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (!a) return; e.preventDefault(); const u = a.getAttribute('href'); if (u.startsWith('sim:?')) { const q = Object.fromEntries(new URLSearchParams(u.slice(5))), { script, ...rest } = q; track(() => go({ scriptId: script, parameters: rest })); } });

/* ---------- Form của record: User Event + Client Script ---------- */
async function openRecord(type, id, mode) {
  const ues = SCRIPTS.filter(s => s.type === 'UserEventScript'), clients = SCRIPTS.filter(s => s.type === 'ClientScript' && !s.attached).map(s => s.file);
  const UET = E('CREATE EDIT VIEW COPY DELETE XEDIT PRINT EMAIL', k => k.toLowerCase());
  const ctype = mode === 'view' ? UET.VIEW : id ? UET.EDIT : UET.CREATE;
  const row = id ? clone(find(type, id)) : { isinactive: 'F' }, old = id ? makeRecord(type, clone(row), id) : null;
  const form = makeForm({ title: `${type} ${id ? '#' + id : '(mới)'}` }); form.record = true;
  for (const f of new Set(table(type).flatMap(Object.keys))) {
    if (f === 'id' || f === 'sublists') continue;
    const s = table(type).map(r => r[f]), opts = s.filter(x => x && typeof x === 'object' && 'text' in x);
    form.fields.push(form.makeField(f, f, f === 'isinactive' ? 'CHECKBOX' : 'TEXT', { options: opts.length ? [['', ''], ...new Map(opts.map(o => [String(o.value), o.text]))] : [] }));
  }
  const rec = makeRecord(type, row, id), base = { type: ctype, UserEventType: UET };
  for (const s of ues) { const r = await call(s.file, 'beforeLoad', { ...base, newRecord: rec, form: form.api, request: null }).catch(e => (report(e, 'beforeLoad'), { err: e })); if (r.err) return drawError(r.err, 'beforeLoad lỗi'); }
  if (mode === 'view') form.fields.forEach(f => { f.display = f.display === 'HIDDEN' ? 'HIDDEN' : 'READONLY'; }); else form.buttons.unshift({ id: 'submitter', label: '保存', submit: true });
  await draw(form, { row, type, id, clients: mode === 'view' ? [] : clients, mode: ctype, file: 'src/', onSubmit: async () => {
    const newRecord = makeRecord(type, row, id);
    try { for (const s of ues) await call(s.file, 'beforeSubmit', { ...base, newRecord, oldRecord: old }); } catch (e) { report(e, 'beforeSubmit chặn lưu'); page.msgs.replaceChildren(messageBox({ type: 'error', title: '保存できません', message: e.message })); return; }
    const newId = saveRow(type, row, id), saved = makeRecord(type, clone(find(type, newId)), newId);
    emit('INFO', 'Đã lưu', `${type} #${newId}`);
    for (const s of ues) await call(s.file, 'afterSubmit', { ...base, newRecord: saved, oldRecord: old }).catch(e => report(e, 'afterSubmit (bản ghi đã lưu rồi)'));
    await openRecord(type, newId, 'view');
  } });
}

/* ---------- Map/Reduce, Scheduled ---------- */
function submitTask(t) {
  use(20);
  if (!['MAP_REDUCE', 'SCHEDULED_SCRIPT'].includes(t.taskType)) fail('SIM_NOT_SUPPORTED', `Mô phỏng chưa chạy được task ${t.taskType}`);
  const s = SCRIPTS.find(x => x.id === t.scriptId) || fail('SSS_INVALID_SCRIPT_ID', `Không có script ${t.scriptId} trong dự án`);
  if (t.deploymentId && t.deploymentId !== s.deploy) fail('SSS_INVALID_DEPLOYMENT_ID', `Không có deployment ${t.deploymentId}, dự án này có ${s.deploy}`);
  if (jobs.some(j => j.file === s.file && ['PENDING', 'PROCESSING'].includes(j.status))) fail('MAP_REDUCE_ALREADY_RUNNING', 'Deployment này đang chạy, chờ xong rồi gửi lại');
  const j = { taskId: 'MAPREDUCETASK_' + (++seq), file: s.file, id: s.id, status: 'PENDING', stage: null, params: { ...t.params }, ok: 0, failed: 0 };
  jobs.push(j); tellJobs(); j.done = new Promise(ok => setTimeout(() => runJob(j).then(ok), testing ? 0 : 1500));
  return j.taskId;
}
const tellJobs = () => { if (!testing) post({ type: 'jobs', jobs: jobs.map(({ taskId, file, status, stage, ok, failed }) => ({ taskId, file, status, stage, ok, failed })) }); };
const iter = list => ({ iterator: () => ({ each: f => { for (const x of list) if (f(...x) !== true) break; } }) });
async function runJob(j) {
  j.status = 'PROCESSING'; const opt = limit => ({ params: j.params, limit }), errors = { map: [], reduce: [] }, output = [];
  const stage = s => { j.stage = s; tellJobs(); };
  try {
    if (scriptOf(j.file).type === 'ScheduledScript') { const r = await call(j.file, 'execute', { type: 'SCHEDULED', InvocationType: E('SCHEDULED ON_DEMAND USER_INTERFACE ABORTED SKIPPED') }, opt(10000)); if (r.missing) fail('SSS_MISSING_ENTRY', 'Không có hàm execute'); j.status = 'COMPLETE'; tellJobs(); return j; }
    stage('GET_INPUT'); let input = [], inputError = null, x;
    try { const r = await call(j.file, 'getInputData', { isRestarted: false }, opt(10000)); x = r.exports; input = r.result; } catch (e) { inputError = show(e); report(e, 'getInputData'); }
    let rows = !input ? [] : input.__search ? input.__search().map(r => [r.id, JSON.stringify(r)]) : Array.isArray(input) ? input.map((v, i) => [String(i), typeof v === 'string' ? v : JSON.stringify(v)]) : Object.entries(input).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]);
    const step = async (name, list, limit, make) => {
      const out = []; stage(name.toUpperCase());
      for (const [key, value] of list) {
        const mine = [];
        const write = (k, v) => { const o = k !== null && typeof k === 'object' ? k : { key: k, value: v }; mine.push([String(o.key), typeof o.value === 'string' ? o.value : JSON.stringify(o.value)]); };
        try { await call(j.file, name, { key, ...make(value), write, isRestarted: false, executionNo: 1, errors: iter([]) }, opt(limit)); out.push(...mine); j.ok++; } catch (e) { errors[name].push([key, JSON.stringify({ name: e.name, message: e.message })]); j.failed++; report(e, `${name} (key: ${key})`); }
      }
      return out;
    };
    x ||= load(j.file);
    if (typeof x.map === 'function') rows = await step('map', rows, 1000, value => ({ value }));
    if (typeof x.reduce === 'function') { const g = new Map(); for (const [k, v] of rows) g.set(k, [...(g.get(k) || []), v]); j.ok = 0; rows = await step('reduce', [...g], 5000, values => ({ values })); }
    output.push(...rows); stage('SUMMARIZE');
    const part = list => ({ errors: iter(list), keys: iter(list), usage: 0, concurrency: 1, yields: 0, seconds: 1, dateCreated: new Date() });
    await call(j.file, 'summarize', { isRestarted: false, inputSummary: { error: inputError, usage: 0, seconds: 1, dateCreated: new Date() }, mapSummary: part(errors.map), reduceSummary: part(errors.reduce), output: iter(output), usage: 0, concurrency: 1, yields: 0, seconds: 1, dateCreated: new Date() }, opt(10000));
    j.status = inputError ? 'FAILED' : 'COMPLETE';
  } catch (e) { report(e, 'Job lỗi'); j.status = 'FAILED'; }
  j.stage = null; tellJobs(); return j;
}
const startJob = (file, p) => { const s = scriptOf(file); submitTaskAs(s, p); return jobs.at(-1).done; };
const submitTaskAs = (s, p) => { const prev = current; current = { file: s.file, used: 0, limit: 1000 }; try { submitTask({ taskType: 'MAP_REDUCE', scriptId: s.id, params: p }); } finally { current = prev; } };

/* ---------- Kiểm thử ---------- */
const tick = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });
async function settle() { for (let calm = 0, n = 0; calm < 4; n++) { await tick(); calm = busy && !dialogs.length ? 0 : calm + 1; /* đang chờ người bấm popup thì coi như đã yên */ if (n > 20000) throw new Error('Chờ quá lâu, có thể script không kết thúc'); } }
function reset() { const seed = JSON.parse(FILES['tests/du-lieu.json'] || '{}'); DB = { records: {}, lists: {}, ...clone(seed) }; jobs = []; cacheData = {}; page = null; current = null; dialogs.forEach(d => d.box.remove()); dialogs = []; root.replaceChildren(); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const api = () => {
  const pg = () => page || (() => { throw new Error('Không có trang nào đang mở. Màn hình: ' + root.innerText.slice(0, 200)); })();
  const list = id => pg().form.sublists.find(s => s.id === id) || (() => { throw new Error('Không có danh sách ' + id); })();
  return {
    open: async (file, q = {}) => { await request(file, 'GET', q); await settle(); }, post: async (file, q = {}) => { await request(file, 'POST', q); await settle(); },
    openRecord: async (type, id) => { await openRecord(type, id); await settle(); },
    set: (id, v) => { const f = pg().fields[id]; if (!f) throw new Error('Không có field ' + id); pg().record.setValue({ fieldId: id, value: v }); },
    value: id => val(pg().record.__row[id]), text: () => root.innerText, screen: () => root.innerText,
    click: async label => { const b = pg().form.buttons.find(x => x.label === label); if (!b) throw new Error(`Không có nút “${label}”`); pg().press(b); await settle(); },
    tick: (id, line, on = true) => { const s = list(id), c = s.cols.find(x => x.type === 'CHECKBOX'); if (!s.rows[line]) throw new Error(`Danh sách ${id} không có dòng ${line}`); s.rows[line][c.id] = on ? 'T' : 'F'; s.paint(); },
    rows: id => list(id).rows, dialog: () => dialogs.at(-1)?.message ?? '(không có popup)', answer: async label => { const d = dialogs.at(-1); if (!d) throw new Error('Không có popup nào để trả lời'); d.pick(label); await settle(); },
    jobs: () => jobs, finishJobs: async () => { await Promise.all(jobs.map(j => j.done)); await settle(); }, run: async (file, p = {}) => { const j = await startJob(file, p); if (j.status === 'FAILED') throw new Error('Job FAILED: ' + logLines.filter(l => l.level === 'ERROR').at(-1)?.details); return j; },
    call: async (file, method, body) => (await call(file, method, body)).result, records: type => table(type).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, val(v)]))),
    copies: (type, n) => { const base = table(type)[0]; while (table(type).length < n) table(type).push({ ...clone(base), id: String(++seq) }); }, logs: () => logLines.map(l => `${l.title} ${l.details}`).join('\n'), clearLogs: () => { logLines = []; },
    equal: (a, b, what = 'giá trị') => { if (!same(a, b)) throw new Error(`${what}: mong đợi ${show(b)}, nhận được ${show(a)}`); }, includes: (a, b) => { if (!String(a).includes(b)) throw new Error(`Không thấy “${b}” trong: ${String(a).slice(0, 300)}`); }
  };
};
async function runTests(file) {
  const tests = []; testing = true; let total = [];
  try {
    (0, eval)(`(function(test){${FILES[file] || ''}\n})\n//# sourceURL=suitescript/${file}`)((name, fn) => tests.push([name, fn]));
    for (const [name, fn] of tests) {
      reset(); logLines = []; let error = '', at = {}; const t0 = performance.now();
      try { await Promise.race([fn(api()), new Promise((_, no) => setTimeout(() => no(new Error('Quá 20 giây')), 20000))]); } catch (e) { error = e.message || String(e); at = where(e); }
      total.push({ name, ok: !error, error, ...at, ms: Math.round(performance.now() - t0), logs: error ? logLines.filter(l => l.level !== 'INFO').slice(-12) : [] });
      post({ type: 'tests', running: true, count: tests.length, results: total });
    }
  } catch (e) { total.push({ name: file, ok: false, error: show(e), ...where(e), logs: [] }); }
  testing = false; reset(); post({ type: 'tests', running: false, count: total.length, results: total });
}

/* ---------- Lệnh từ trang cha ---------- */
const acts = {
  open: a => request(a.file, 'GET', a.params || {}), record: a => openRecord(a.record, a.id || undefined), job: a => { startJob(a.file, a.params || {}); root.replaceChildren(h('p', { className: 'muted', textContent: 'Job đang chạy nền, xem trạng thái và log ở bên cạnh.' })); },
  rest: async a => { const r = await call(a.file, a.method, a.body || {}); if (r.missing) fail('SSS_MISSING_ENTRY', `${a.file} không có hàm ${a.method}`); page = null; root.replaceChildren(h('pre', { textContent: typeof r.result === 'string' ? r.result : JSON.stringify(r.result, null, 2) })); },
  tests: a => runTests(a.file), reset: () => { reset(); logLines = []; tellJobs(); }
};
addEventListener('message', async e => {
  if (e.source !== parent) return;
  const m = e.data;
  if (m.type === 'files') { FILES = m.files; SCRIPTS = m.scripts; if (m.fresh) { try { reset(); } catch (x) { emit('ERROR', 'tests/du-lieu.json', x); } } }
  if (m.type === 'act') { await (m.name === 'tests' ? runTests(m.file) : track(() => acts[m.name](m))); post({ type: 'idle', records: DB.records }); }
});
addEventListener('unhandledrejection', e => { e.preventDefault(); report(e.reason, 'Promise bị lỗi mà không có catch'); });
addEventListener('error', e => report(e.error || new Error(e.message)));
post({ type: 'ready' });
