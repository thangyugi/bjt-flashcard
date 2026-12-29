/* ---------- Script hiện có: danh sách, xem code, chuyển 2.1, tính năng nâng cao ----------
   Chỉ đọc NetSuite. Code gửi lên máy chủ LeoEdu để xử lý, không lưu, trừ khi người dùng bấm “Lưu vào LeoEdu”. */
const apiVer = v => (/(1|2)[._]?(0|1|x)/i.exec(String(v ?? '')) || []).slice(1).join('.').toLowerCase() || '?';
const typeName = t => DEP_TYPE[t] || ({ PORTLET: 'Portlet', BUNDLEINSTALLATION: 'Bundle Installation', SDFINSTALLATION: 'SDF Installation' })[t] || t || 'Không rõ loại';
const VER_NOTE = { '1.0': 'cũ, nên chuyển', '2.0': 'chạy được, nên lên 2.1', '2.x': 'NetSuite tự chọn bản 2.x' };
let allScripts = null, scView = null;

const verTag = v => el('span', { className: 'tag' + (v === '1.0' ? ' req' : v === '2.1' ? ' good' : ''), textContent: 'API ' + v });
const loadScripts = guard(async () => {
  const box = $('#scList'); box.replaceChildren('Đang đọc danh sách script…'); $('#depList').replaceChildren();
  const r = await call('scripts');
  if (r.error) { allScripts = null; $('#scTools').hidden = true; return box.replaceChildren(el('div', { className: 'warn', textContent: r.error })); }
  allScripts = r;
  allScripts.rows.forEach(x => { x.ver = apiVer(x.apiversion); });
  log('scripts', { count: r.rows.length });
  const pick = (sel, all, items) => { const old = sel.value; sel.replaceChildren(el('option', { value: '', textContent: all }), ...items); if ([...sel.options].some(o => o.value === old)) sel.value = old; };
  const count = f => Object.entries(Object.groupBy(r.rows, f)).sort(([a], [b]) => a.localeCompare(b));
  pick($('#scType'), `Mọi loại (${r.rows.length})`, count(x => String(x.scripttype)).map(([t, l]) => el('option', { value: t, textContent: `${typeName(t)} (${l.length})` })));
  pick($('#scVer'), 'Mọi phiên bản', count(x => x.ver).map(([v, l]) => el('option', { value: v, textContent: `API ${v} (${l.length})` })));
  $('#scTools').hidden = false;
  drawScripts();
});
function drawScripts() {
  if (!allScripts) return;
  const q = $('#scQ').value.trim().toLowerCase(), t = $('#scType').value, v = $('#scVer').value, off = $('#scOff').checked;
  const rows = allScripts.rows.filter(x => (!t || x.scripttype === t) && (!v || x.ver === v) && (off || x.inactive !== 'T') &&
    (!q || [x.name, x.scriptid, x.filename, ...x.deploys.map(d => d.recordtype)].join(' ').toLowerCase().includes(q)));
  const line = x => {
    const on = [...new Set(x.deploys.filter(d => d.deployed !== 'F').map(d => d.recordtype).filter(Boolean))];
    return el('div', { className: 'sc' }, el('button', { className: 'link', textContent: x.name || x.scriptid, title: 'Xem code', onclick: () => openScript(x) }), verTag(x.ver),
      el('div', { className: 'muted', textContent: [x.scriptid, x.filename, on.length ? 'trên ' + on.join(', ').toLowerCase() : x.deploys.length ? '' : 'chưa có deployment', x.inactive === 'T' ? 'inactive' : ''].filter(Boolean).join(' · ') }));
  };
  const groups = Object.entries(Object.groupBy(rows, x => String(x.scripttype))).sort(([a], [b]) => a.localeCompare(b));
  $('#scList').replaceChildren(
    el('p', { className: 'muted', textContent: `${rows.length}/${allScripts.rows.length} script` + (allScripts.notes.length ? '. ' + allScripts.notes.join(' ') : '') }),
    ...groups.map(([k, l]) => el('details', { open: groups.length < 3 || !!q || rows.length <= 30 }, el('summary', { textContent: `${typeName(k)} (${l.length})` }), ...l.map(line))));
}
$('#loadAll').onclick = loadScripts;
$('#scQ').oninput = drawScripts;
['scType', 'scVer', 'scOff'].forEach(id => { $('#' + id).onchange = drawScripts; });

const openScript = guard(async x => {
  $('#scOut').hidden = false; $('#scMain').hidden = true;
  $('#scOut').replaceChildren(el('p', { textContent: `Đang đọc code của ${x.name}…` }), button('← Danh sách', closeScript));
  scView = { opening: x.id };
  const r = await call('scriptCode', x.id, x.file);
  if (scView?.opening !== x.id) return; // đã quay lại danh sách
  if (r.error) return $('#scOut').replaceChildren(button('← Danh sách', closeScript), el('div', { className: 'warn', textContent: r.error }), scriptLink(x));
  await showSource(r.code, { name: x.name, scriptid: x.scriptid, type: x.scripttype, id: x.id, origin: x.origin || allScripts?.origin, file: r.name || x.filename || '' });
  log('view_script', { script: x.scripttype || '', entry: x.scriptid || '' });
});
async function showSource(src, meta) {
  const found = await api('detect', { src, scriptType: meta.type || '' });
  scView = { src, meta, found, tab: 'src', made: null, kind: 'explain', question: '', answer: '' };
  drawView(); scrollTo(0, 0);
}
function closeScript() { scView = null; $('#scOut').hidden = true; $('#scMain').hidden = false; }
const scriptLink = x => x.id && (x.origin || allScripts?.origin) ? el('a', { href: `${x.origin || allScripts.origin}/app/common/scripting/script.nl?id=${encodeURIComponent(x.id)}`, target: '_blank', rel: 'noopener', textContent: 'Mở trên NetSuite' }) : null;
$('#openSrc').onclick = guard(async () => {
  const src = $('#src').value;
  if (!src.trim()) return toast('Chưa dán code');
  $('#scOut').hidden = false; $('#scMain').hidden = true;
  await showSource(src, { name: 'Code đã dán' });
});

const convert = guard(async (again = {}) => {
  const v = scView, r = await api('convert', { src: v.src, scriptType: v.meta.type || '', name: v.meta.name, ...again });
  if (scView !== v) return;
  if (r.error) { v.fail = r.error; return drawView(); }
  v.made = r; v.fail = ''; v.tab = 'new'; drawView();
  log('convert', { script: r.type || '', entry: v.meta.scriptid || '' });
});
function codeBox(code) {
  const lines = code.replace(/\n$/, '').split('\n').length;
  const num = el('pre', { textContent: Array.from({ length: lines }, (_, i) => i + 1).join('\n'), ariaHidden: 'true' }); num.dataset.nofind = '';
  return el('div', { className: 'codebox', id: 'scCode' }, num, el('pre', { textContent: code }));
}
function jump(line) {
  if (scView.tab !== 'src') { scView.tab = 'src'; drawView(); }
  const b = $('#scCode'), h = parseFloat(getComputedStyle(b.firstChild).lineHeight);
  b.scrollTop = Math.max(0, (line - 4) * h); b.scrollIntoView({ block: 'nearest' });
}
const download = (name, text) => { const a = el('a', { download: name, href: URL.createObjectURL(new Blob([text], { type: 'text/javascript' })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

function drawView() {
  const v = scView, { meta, found, made } = v, old = found.version === '1.0' || found.version === '?';
  const shownCode = v.tab === 'new' && made ? made.code : v.src;
  const tabs = el('div', { className: 'row wrap' },
    button(`Bản gốc${found.version === '?' ? '' : ' ' + found.version}`, () => { v.tab = 'src'; drawView(); }, v.tab === 'src' ? 'chip on' : 'chip'),
    made && button(made.label || 'Bản 2.1', () => { v.tab = 'new'; drawView(); }, v.tab === 'new' ? 'chip on' : 'chip'),
    button('Copy', () => copy(shownCode)),
    v.tab === 'new' && made && button('Tải file .js', () => download((meta.file || meta.scriptid || 'script').replace(/\.js$/i, '').replace(/[^\w.-]+/g, '_') + '_v21.js', made.code)),
    v.tab === 'new' && made && button('Lưu vào LeoEdu', guard(async () => { await BRIDGE.save({ title: `${meta.name || 'Script'} (2.1)`.slice(0, 120), type: made.type || found.type || '', entry: '', code: made.code }); toast('Đã lưu vào LeoEdu'); })));
  const act = el('div', { className: 'row wrap' },
    !found.latest && button(made && !made.label ? 'Chuyển lại' : 'Chuyển sang 2.1 kèm chú thích', () => convert(), 'primary'),
    button('Chỉ thêm chú thích', guard(async () => {
      const r = await api('annotate', { src: v.src });
      if (scView !== v) return;
      if (r.error) v.fail = r.error;
      else { v.made = { code: r.code, notes: [], problems: [], entries: {}, functions: [], label: `Có chú thích (${r.count})`, type: found.type }; v.tab = 'new'; v.fail = ''; }
      drawView();
    })));
  $('#scOut').replaceChildren(
    el('div', { className: 'row' }, button('← Danh sách', closeScript), el('span', { className: 'grow' }), scriptLink(meta) || ''),
    el('h3', { textContent: meta.name || 'Script' }),
    el('div', { className: 'row wrap' }, verTag(found.version), el('span', { className: 'muted', textContent: [VER_NOTE[found.version], found.type || (meta.type && typeName(meta.type)), meta.scriptid, meta.file].filter(Boolean).join(' · ') })),
    found.note ? el('div', { className: 'warn', textContent: found.note }) : '',
    act, v.fail ? el('div', { className: 'warn', textContent: v.fail }) : '',
    made && !made.label && v.tab === 'new' ? convertInfo(v, old) : '',
    tabs, codeBox(shownCode), advanced(v));
}
function convertInfo(v, old) {
  const { made } = v, todo = made.notes.filter(n => n.level === 'todo'), rest = made.notes.filter(n => n.level !== 'todo');
  const item = n => el('li', {}, button(`Dòng ${n.line}`, () => jump(n.line), 'link'), ' ', n.text);
  const box = el('div', { className: 'order' }, el('b', { textContent: todo.length ? `Đã chuyển, còn ${todo.length} chỗ phải sửa tay` : 'Đã chuyển hết các lời gọi có quy tắc' }),
    el('div', { className: 'muted', textContent: 'Bản này chưa chạy trên NetSuite. Đọc lại và thử trên Sandbox trước khi thay file thật.' }));
  if (old) {
    const type = el('select', { ariaLabel: 'Loại script' }, ...Object.keys(made.choices).map(t => el('option', { value: t, textContent: t, selected: t === made.type })));
    type.onchange = () => convert({ type: type.value });
    const pairs = made.choices[made.type].map(e => {
      const s = el('select', { ariaLabel: 'Hàm cho ' + e }, el('option', { value: '', textContent: '(không dùng)' }), ...made.functions.map(f => el('option', { value: f, textContent: f, selected: made.entries[e] === f })));
      s.dataset.entry = e;
      s.onchange = () => convert({ type: made.type, entries: Object.fromEntries([...box.querySelectorAll('[data-entry]')].map(x => [x.dataset.entry, x.value])) });
      return el('label', { className: 'pair' }, el('code', { textContent: e }), s);
    });
    box.append(el('details', { open: !Object.keys(made.entries).length }, el('summary', { textContent: 'Loại script và hàm chạy: ' + (Object.entries(made.entries).map(([e, f]) => `${e} → ${f}`).join(', ') || 'chưa chọn') }),
      el('p', { className: 'muted', textContent: '1.0 khai báo hàm chạy trên trang Script của NetSuite, không ghi trong file. Hãy đối chiếu rồi sửa nếu đoán sai.' }), type, ...pairs));
  }
  if (todo.length) box.append(el('h3', { textContent: 'Phải sửa tay' }), el('ul', {}, ...todo.map(item)));
  if (rest.length) box.append(el('details', {}, el('summary', { textContent: `Nên xem lại (${rest.length})` }), el('ul', {}, ...rest.map(item))));
  const errs = made.problems.filter(p => p.level !== 'info');
  if (errs.length) box.append(el('details', {}, el('summary', { textContent: `Soát bản 2.1: ${errs.length} điểm` }), el('ul', {}, ...errs.map(p => el('li', {}, el('b', { textContent: p.text }), ' ', p.help)))));
  return box;
}

/* Tính năng nâng cao: soạn sẵn nội dung để người dùng tự dán vào trang hỗ trợ của họ, rồi dán câu trả lời về.
   Công cụ không tự gửi và không điều khiển trang đó. */
const KINDS = { explain: 'Giải thích code', ask: 'Hỏi về code này', bugs: 'Tìm lỗi và rủi ro', comment: 'Chú thích theo nghiệp vụ', review: 'Soát và hoàn thiện bản 2.1' };
let helpUrl = BOOT.prefs.help || '';
function advanced(v) {
  const kind = el('select', { ariaLabel: 'Việc cần làm' }, ...Object.entries(KINDS).filter(([k]) => k !== 'review' || (v.made && !v.made.label)).map(([k, t]) => el('option', { value: k, textContent: t, selected: k === v.kind })));
  const ask = el('textarea', { rows: 3, value: v.question, placeholder: 'Câu hỏi hoặc yêu cầu thêm (có thể để trống)', ariaLabel: 'Câu hỏi' });
  const link = el('a', { href: helpUrl || '#', target: '_blank', rel: 'noopener noreferrer', hidden: !helpUrl, textContent: 'Mở trang hỗ trợ' });
  const url = el('input', { type: 'url', value: helpUrl, placeholder: 'https://…', ariaLabel: 'Địa chỉ trang hỗ trợ' });
  const reply = el('textarea', { rows: 4, value: v.answer, placeholder: 'Dán câu trả lời vào đây', ariaLabel: 'Câu trả lời' }), out = el('div', {});
  kind.onchange = () => { v.kind = kind.value; };
  ask.oninput = () => { v.question = ask.value; };
  url.onchange = guard(async () => {
    const s = url.value.trim();
    if (s && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(s)) return toast('Địa chỉ phải bắt đầu bằng https://');
    await BRIDGE.prefs({ help: s }); helpUrl = s; link.href = s || '#'; link.hidden = !s; toast('Đã lưu');
  });
  const read = () => {
    v.answer = reply.value;
    let at = 0; const parts = [];
    for (const m of v.answer.matchAll(/```[ \t]*(\w*)[^\n]*\n([\s\S]*?)```/g)) { parts.push(v.answer.slice(at, m.index), { code: m[2] }); at = m.index + m[0].length; }
    parts.push(v.answer.slice(at));
    out.replaceChildren(...parts.filter(p => p.code || String(p).trim()).map(p => typeof p === 'string' ? el('div', { className: 'answer', textContent: p.trim() }) : el('div', {}, el('pre', { textContent: p.code }),
      el('div', { className: 'row wrap' }, button('Copy đoạn này', () => copy(p.code)), /\bdefine\s*\(/.test(p.code) && button('Dùng làm bản 2.1', guard(async () => {
        const problems = await api('check', { src: p.code });
        v.made = { ...(v.made && !v.made.label ? v.made : { entries: {}, functions: [], type: v.found.type }), code: p.code, notes: [], problems, label: 'Bản 2.1 (đã sửa)' };
        v.tab = 'new'; drawView();
        const bad = problems.filter(x => x.level === 'error');
        toast(bad.length ? `Soát thấy ${bad.length} lỗi: ${bad[0].text}` : 'Đã thay bản 2.1'); $('#scCode').scrollIntoView({ block: 'center' });
      }))))));
  };
  reply.oninput = read; if (v.answer) read();
  return el('div', { id: 'adv' }, el('h3', { textContent: 'Tính năng nâng cao' }),
    el('p', { className: 'muted', textContent: 'Copy yêu cầu (đã kèm code), dán vào trang hỗ trợ bạn đang mở ở tab bên cạnh, rồi dán câu trả lời về đây. Mật khẩu và khóa API trong code được che tự động, nhưng hãy tự kiểm tra thông tin khách hàng trước khi dán.' }),
    el('div', { className: 'row' }, kind), ask,
    el('div', { className: 'row wrap' }, button('Copy yêu cầu', guard(async () => {
      const r = await api('ask', { src: v.src, converted: v.made && !v.made.label || v.kind === 'review' ? v.made?.code || '' : '', name: v.meta.name, kind: kind.value, question: ask.value });
      copy(r.text); log('advanced', { script: v.found.type || '', button: KINDS[kind.value] });
    }), 'primary'), link),
    reply, out, el('details', { open: !helpUrl }, el('summary', { textContent: 'Trang hỗ trợ của tôi' }), el('div', { className: 'row' }, url), el('p', { className: 'muted', textContent: 'Chỉ mình bạn thấy địa chỉ này; lưu theo tài khoản.' })));
}
