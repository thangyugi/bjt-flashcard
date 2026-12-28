import { TYPES } from "./data";

// Sinh code và phân tích code (hàm thuần, không phụ thuộc trang)
  const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\r\n]+/g, ' ') + "'";
  const cm = s => String(s || '').replace(/[\r\n]+/g, ' ');
  const vn = (id, used) => {
    let n = String(id).replace(/[^A-Za-z0-9_$]/g, '_');
    if (/^\d/.test(n) || ['class','new','default','delete','case','return','this','function','const','let','var','if','for','in','switch','export','import','context','record','rec'].includes(n)) n = 'v_' + n;
    while (used.has(n)) n += '_';
    used.add(n); return n;
  };

  // fields: [{id,label}], lines: [{sublistId, id, label}]
  function generate(type, entry, fields, lines) {
    if (type === 'MapReduceScript') return mapReduce();
    const T = TYPES[type]; const E = T.entries[entry];
    const used = new Set(); const body = [];
    const isCS = type === 'ClientScript', isUE = type === 'UserEventScript';
    const hasRec = isCS || isUE || type === 'WorkflowActionScript';
    const mods = [];
    const rec = isCS ? 'context.currentRecord' : 'context.newRecord';

    if (isUE) {
      const t = entry === 'beforeLoad' ? ['CREATE', 'COPY', 'EDIT', 'VIEW'] : ['CREATE', 'EDIT'];
      body.push(`const { UserEventType } = context;`, `if (![${t.map(x => 'UserEventType.' + x).join(', ')}].includes(context.type)) return;`);
    }
    if (isCS && entry === 'pageInit') body.push("if (context.mode !== 'create') return;");
    if (isCS && ['fieldChanged', 'validateField', 'postSourcing'].includes(entry)) {
      const ids = [...new Set([...fields.map(f => f.id), ...lines.map(l => l.id)])];
      if (ids.length) body.push(`if (![${ids.map(q).join(', ')}].includes(context.fieldId)) return${entry === 'validateField' ? ' true' : ''};`);
    }
    if (hasRec) {
      body.push(`const rec = ${rec};`);
      for (const f of fields) body.push(`const ${vn(f.id, used)} = rec.getValue({ fieldId: ${q(f.id)} }); // ${cm(f.label)}`);
      if (isUE && entry !== 'beforeLoad' && fields.length) {
        body.push('', '// So sánh với giá trị cũ (create thì oldRecord không có)');
        for (const f of fields) body.push(`const ${vn('old_' + f.id, used)} = context.oldRecord?.getValue({ fieldId: ${q(f.id)} });`);
      }
      const current = isCS && ['lineInit', 'validateLine', 'validateInsert', 'validateDelete', 'fieldChanged', 'validateField', 'postSourcing'].includes(entry);
      for (const sid of [...new Set(lines.map(l => l.sublistId))]) {
        const cols = lines.filter(l => l.sublistId === sid);
        body.push('');
        if (current) {
          body.push(`if (context.sublistId === ${q(sid)}) {`);
          for (const l of cols) body.push(`  const ${vn(l.id, used)} = rec.getCurrentSublistValue({ sublistId: ${q(sid)}, fieldId: ${q(l.id)} }); // ${cm(l.label)}`);
        } else {
          const c = vn('count_' + sid, used);
          body.push(`const ${c} = rec.getLineCount({ sublistId: ${q(sid)} });`, `for (let i = 0; i < ${c}; i++) {`);
          const inner = new Set(used);
          for (const l of cols) body.push(`  const ${vn(l.id, inner)} = rec.getSublistValue({ sublistId: ${q(sid)}, fieldId: ${q(l.id)}, line: i }); // ${cm(l.label)}`);
        }
        body.push('}');
      }
      if (entry === 'afterSubmit') {
        mods.push('N/record');
        body.push('', '// Muốn cập nhật lại chính record này:', `// record.submitFields({ type: rec.type, id: rec.id, values: { /* fieldId: value */ } });`);
      }
    } else {
      body.push(T.direct ? `log.debug({ title: '${entry}', details: JSON.stringify(${E.params[0][0]}) });` : `// context: ${E.params.map(p => p[0]).join(', ')}`);
    }
    if (E.ret === 'boolean') body.push('', 'return true;');
    if (T.direct) body.push('', 'return { success: true };');

    const arg = T.direct ? E.params[0][0] : 'context';
    const names = mods.map(m => m.split('/')[1]);
    const fn = entry === 'delete' ? 'doDelete' : entry;
    return `/**
 * @NApiVersion 2.1
 * @NScriptType ${type}
 */
define([${mods.map(q).join(', ')}], (${names.join(', ')}) => {

  const ${fn} = (${arg}) => {
    try {
${body.map(l => l ? '      ' + l : '').join('\n')}
    } catch (e) {
      log.error({ title: '${entry}', details: e });
      throw e;
    }
  };

  return { ${fn === entry ? entry : entry + ': ' + fn} };
});
`;
  }

  // Map/Reduce cần nhiều stage nên luôn sinh cả bộ khung
  const mapReduce = () => `/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */
define(['N/search'], (search) => {

  const getInputData = () => search.create({ type: 'salesorder', filters: [['mainline', 'is', 'T']], columns: ['tranid', 'entity'] });

  const map = (context) => {
    const result = JSON.parse(context.value);
    context.write({ key: result.values.entity.value, value: result.id });
  };

  const reduce = (context) => {
    log.debug({ title: context.key, details: context.values });
  };

  const summarize = (context) => {
    if (context.inputSummary.error) log.error({ title: 'input', details: context.inputSummary.error });
    [context.mapSummary, context.reduceSummary].forEach(stage => stage.errors.iterator().each((key, error) => {
      log.error({ title: key, details: error });
      return true;
    }));
  };

  return { getInputData, map, reduce, summarize };
});
`;

  function analyze(src) {
    // Bỏ comment trước khi tìm, trừ tag @NScriptType
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
    const tag = (src.match(/@NScriptType\s+(\w+)/i) || [])[1];
    const ret = (code.match(/return\s*\{([^{}]*)\}\s*;?\s*\}\s*\)\s*;?\s*$/) || [])[1];
    const all = [...new Set(Object.values(TYPES).flatMap(t => Object.keys(t.entries)))];
    const entries = ret
      ? ret.split(',').map(s => s.split(':')[0].trim()).filter(s => all.includes(s))
      : all.filter(n => !['get', 'post', 'put', 'delete', 'each', 'map'].includes(n) && new RegExp('\\b' + n + '\\b').test(code));
    let type = tag && Object.keys(TYPES).find(k => k.toLowerCase() === tag.toLowerCase());
    let guessed = false;
    if (!type) {
      type = Object.keys(TYPES).find(k => entries.some(e => e in TYPES[k].entries));
      guessed = !!type;
    }
    const warn = [];
    const has = r => r.test(code);
    if (!tag) warn.push('Thiếu @NScriptType trong JSDoc.');
    if (type) entries.filter(e => !(e in TYPES[type].entries)).forEach(e => warn.push(`Entry point "${e}" không thuộc ${type}.`));
    if (type === 'UserEventScript') {
      if (has(/context\.currentRecord|scriptContext\.currentRecord/)) warn.push('User Event không có context.currentRecord. Dùng context.newRecord.');
      if (has(/N\/currentRecord|N\/ui\/dialog/)) warn.push('N/currentRecord và N/ui/dialog chỉ dùng phía client.');
      if (!has(/\.type\b/)) warn.push('Chưa kiểm tra context.type: script sẽ chạy cho mọi thao tác.');
      if (entries.includes('afterSubmit') && has(/afterSubmit[\s\S]*?newRecord\.setValue/)) warn.push('setValue trên newRecord ở afterSubmit không được lưu. Dùng record.submitFields.');
    }
    if (type === 'ClientScript' && has(/context\.newRecord|context\.oldRecord/)) warn.push('Client Script không có newRecord/oldRecord. Dùng context.currentRecord.');
    if (type === 'ClientScript' && has(/N\/file|N\/task|N\/ui\/serverWidget/)) warn.push('Có module chỉ chạy phía server trong Client Script.');
    if (has(/(for|while)\s*\([^)]*\)\s*\{[^}]*(record\.load|record\.save|\.save\(|submitFields|lookupFields)/)) warn.push('Có thao tác tốn governance trong vòng lặp. Cân nhắc search/SuiteQL hoặc Map/Reduce.');
    if (has(/nlapi[A-Z]\w+/)) warn.push('Còn API SuiteScript 1.0 (nlapi...).');
    return { type: type || null, guessed, side: type ? TYPES[type].side : null, entries, warnings: warn };
  }

export { generate, analyze };
