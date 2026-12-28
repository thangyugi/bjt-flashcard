/**
 * __TITLE__ — Suitelet (chạy trên server): vẽ màn hình, tìm kiếm, nhận yêu cầu cập nhật.
 *
 * GET                    → hiện màn hình (và trạng thái job nếu vừa bấm 実行)
 * POST, action = search  → tìm kiếm
 * POST, action = update  → kiểm tra lại dữ liệu rồi giao việc cho Map/Reduce
 *
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 * @NModuleScope SameAccount
 */
define(['N/cache', 'N/format', 'N/log', 'N/redirect', 'N/runtime', 'N/search', 'N/task', 'N/ui/message', 'N/ui/serverWidget'],
  (cache, format, log, redirect, runtime, search, task, message, serverWidget) => {
    // ───── CÀI ĐẶT: đổi yêu cầu thì thường chỉ cần sửa phần này ─────
    const TITLE = '__TITLE__';
    const RECORD_TYPE = '__RECORD__';
    const MAX_ROWS = 100;
    const MR_SCRIPT = 'customscript___KEY___mr';
    const MR_DEPLOY = 'customdeploy___KEY___mr';
    const DEFAULT_VALUE = '__VALUE__';

    // Mỗi dòng là một ô điều kiện. Thêm ô mới = thêm một dòng.
    const FILTERS = [
__FILTERS__
    ];
    // Cột của danh sách kết quả
    const COLUMNS = [
__COLUMNS__
    ];

    /** @param {import('N/types').EntryPoints.Suitelet.onRequestContext} context */
    const onRequest = (context) => {
      const { request, response } = context;
      const params = request.parameters;
      const state = { params, rows: null, notices: [] };
      try {
        if (request.method === 'POST' && params.custpage_action === 'update') {
          startUpdate(params);
          return; // startUpdate đã chuyển về GET, nên F5 không gửi cập nhật lần nữa
        }
        if (request.method === 'POST') state.rows = findRows(params, state.notices);
        else if (params.custpage_task) state.notices.push(taskNotice(params.custpage_task));
      } catch (e) {
        log.error({ title: 'onRequest', details: e });
        state.notices.push({ type: message.Type.ERROR, title: 'エラー', message: e.message });
      }
      response.writePage(buildForm(state));
    };

    // ───── MÀN HÌNH ─────
    const buildForm = ({ params, rows, notices }) => {
      const form = serverWidget.createForm({ title: TITLE });
      form.clientScriptModulePath = './__KEY___cl.js';
      form.addButton({ id: 'custpage_btn_search', label: '検索', functionName: 'onSearch' });
      form.addButton({ id: 'custpage_btn_run', label: '実行', functionName: 'onExecute' });
      notices.forEach((n) => form.addPageInitMessage(n));

      form.addFieldGroup({ id: 'custpage_grp_filter', label: '検索条件' });
      FILTERS.forEach((f) => {
        const field = form.addField({ id: f.id, label: f.label, type: serverWidget.FieldType[f.type], source: f.source, container: 'custpage_grp_filter' });
        if (params[f.id]) field.defaultValue = params[f.id]; // giữ điều kiện sau khi tìm
      });

      form.addFieldGroup({ id: 'custpage_grp_update', label: '更新情報' });
      const value = form.addField({ id: 'custpage_value', label: '__FIELD_LABEL__', type: serverWidget.FieldType.TEXT, container: 'custpage_grp_update' });
      value.defaultValue = params.custpage_value || DEFAULT_VALUE;
      value.isMandatory = true;

      // Ô ẩn: Client Script ghi vào đây trước khi gửi
      addHidden(form, 'custpage_action', serverWidget.FieldType.TEXT, '');
      addHidden(form, 'custpage_ids', serverWidget.FieldType.LONGTEXT, '');
      addHidden(form, 'custpage_token', serverWidget.FieldType.TEXT, createToken());

      const list = form.addSublist({ id: 'custpage_list', label: '検索結果' + (rows ? ` (${rows.length}件)` : ''), type: serverWidget.SublistType.LIST });
      list.addField({ id: 'custpage_sel', label: '選択', type: serverWidget.FieldType.CHECKBOX });
      list.addField({ id: 'custpage_id', label: '内部ID', type: serverWidget.FieldType.TEXT });
      COLUMNS.forEach((c) => list.addField({ id: 'custpage_c_' + c.name, label: c.label, type: serverWidget.FieldType.TEXT }));
      if (rows && rows.length) list.addMarkAllButtons();
      (rows || []).forEach((row, line) => {
        list.setSublistValue({ id: 'custpage_id', line, value: row.id });
        COLUMNS.forEach((c) => {
          // setSublistValue báo lỗi nếu giá trị rỗng, nên phải kiểm tra trước
          if (row[c.name]) list.setSublistValue({ id: 'custpage_c_' + c.name, line, value: row[c.name] });
        });
      });
      return form;
    };

    const addHidden = (form, id, type, value) => {
      const field = form.addField({ id, label: id, type });
      field.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
      if (value) field.defaultValue = value;
    };

    // ───── TÌM KIẾM ─────
    const findRows = (params, notices) => {
      checkDates(params);
      /** @type {any[]} */
      const filters = [['isinactive', 'is', 'F']];
      FILTERS.forEach((f) => {
        const value = String(params[f.id] || '').trim();
        if (value) filters.push('AND', [f.field, f.operator, value]); // ô trống thì không lọc
      });
      const results = search.create({ type: RECORD_TYPE, filters, columns: COLUMNS.map((c) => c.name) })
        .run().getRange({ start: 0, end: MAX_ROWS + 1 }); // lấy dư 1 dòng để biết còn nữa không
      if (!results.length) notices.push({ type: message.Type.INFORMATION, title: '検索結果', message: '該当するデータがありません（0件）。' });
      if (results.length > MAX_ROWS) notices.push({ type: message.Type.WARNING, title: '検索結果', message: `${MAX_ROWS}件を超えています。先頭の${MAX_ROWS}件のみ表示します。条件を絞ってください。` });
      return results.slice(0, MAX_ROWS).map((r) => {
        const row = { id: String(r.id) };
        COLUMNS.forEach((c) => { row[c.name] = r.getText({ name: c.name }) || r.getValue({ name: c.name }); });
        return row;
      });
    };

    const checkDates = (params) => {
      const from = FILTERS.find((f) => f.operator === 'onorafter');
      const to = FILTERS.find((f) => f.operator === 'onorbefore');
      if (!from || !to || !params[from.id] || !params[to.id]) return;
      const toDate = (value) => format.parse({ value, type: format.Type.DATE });
      if (toDate(params[from.id]) > toDate(params[to.id])) throw new Error('作成日 From は 作成日 To 以前の日付を入力してください。');
    };

    // ───── CẬP NHẬT ─────
    const startUpdate = (params) => {
      const ids = checkIds(params.custpage_ids);
      const value = String(params.custpage_value || '').trim();
      if (!value || value.length > 300) throw new Error('更新情報を正しく入力してください。');
      useToken(params.custpage_token);
      const taskId = task.create({
        taskType: task.TaskType.MAP_REDUCE,
        scriptId: MR_SCRIPT,
        deploymentId: MR_DEPLOY,
        params: { custscript___KEY___ids: JSON.stringify(ids), custscript___KEY___value: value },
      }).submit();
      log.audit({ title: 'ジョブ受付', details: { taskId, count: ids.length, user: runtime.getCurrentUser().id } });
      const script = runtime.getCurrentScript();
      redirect.toSuitelet({ scriptId: script.id, deploymentId: script.deploymentId, parameters: { custpage_task: taskId } });
    };

    /** Không tin dữ liệu từ trình duyệt: kiểm tra định dạng, số lượng, và ID có thật hay không */
    const checkIds = (text) => {
      let ids;
      try { ids = JSON.parse(text || '[]'); } catch (e) { ids = null; }
      if (!Array.isArray(ids) || !ids.every((id) => /^\d+$/.test(String(id)))) throw new Error('選択データが正しくありません。');
      ids = [...new Set(ids.map(String))];
      if (!ids.length) throw new Error('顧客を選択してください');
      if (ids.length > MAX_ROWS) throw new Error(`一度に更新できるのは${MAX_ROWS}件までです。`);
      const found = search.create({ type: RECORD_TYPE, filters: [['internalid', 'anyof', ids], 'AND', ['isinactive', 'is', 'F']], columns: ['internalid'] })
        .run().getRange({ start: 0, end: MAX_ROWS });
      if (found.length !== ids.length) throw new Error('対象データが見つかりません。もう一度検索してください。');
      return ids;
    };

    // Chống bấm 実行 hai lần: mỗi màn hình có một mã, dùng xong là bỏ
    const tokens = () => cache.getCache({ name: '__KEY___token', scope: cache.Scope.PRIVATE });
    const createToken = () => {
      const token = [runtime.getCurrentUser().id, Date.now(), Math.random().toString(36).slice(2)].join('_');
      tokens().put({ key: token, value: '1', ttl: 3600 });
      return token;
    };
    const useToken = (token) => {
      if (!token || tokens().get({ key: token }) !== '1') throw new Error('この画面は実行済みか期限切れです。もう一度検索してください。');
      tokens().remove({ key: token });
    };

    /** Có taskId = job đã được NHẬN, chưa phải đã cập nhật xong */
    const taskNotice = (taskId) => {
      const { status } = task.checkStatus({ taskId });
      const done = status === task.TaskStatus.COMPLETE;
      const failed = status === task.TaskStatus.FAILED;
      return {
        type: failed ? message.Type.ERROR : done ? message.Type.CONFIRMATION : message.Type.INFORMATION,
        title: failed ? '更新に失敗しました' : done ? '処理が終了しました' : '更新ジョブを受け付けました（処理中）',
        message: `ステータス: ${status} / taskId: ${taskId} — 件数とエラーは Map/Reduce の実行ログで確認してください。画面を再読み込みすると状態が更新されます。`,
      };
    };

    return { onRequest };
  });
