/**
 * __TITLE__ — Client Script (chạy trong trình duyệt): kiểm tra dữ liệu và hiện popup.
 * Suitelet nạp file này bằng form.clientScriptModulePath, nên KHÔNG cần tạo Script record riêng.
 *
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 * @NModuleScope SameAccount
 */
define(['N/currentRecord', 'N/ui/dialog'], (currentRecord, dialog) => {
  const LIST = 'custpage_list';
  let running = false; // đang chờ popup hoặc đang gửi

  /** @param {import('N/types').EntryPoints.Client.pageInitContext} context */
  const pageInit = (context) => {
    running = false;
  };

  /** Nút 検索 */
  const onSearch = () => {
    if (running) return;
    const rec = currentRecord.get();
    if (!datesOk(rec)) {
      dialog.alert({ title: '入力エラー', message: '作成日 From は 作成日 To 以前の日付を入力してください。' });
      return;
    }
    running = true;
    send(rec, 'search');
  };

  /** Nút 実行 */
  const onExecute = () => {
    if (running) return; // chống bấm hai lần
    const rec = currentRecord.get();
    const ids = selectedIds(rec);
    if (!ids.length) {
      dialog.alert({ title: '確認', message: '顧客を選択してください' });
      return;
    }
    running = true;
    dialog.confirm({ title: '確認', message: '更新しますか？' }).then((ok) => {
      if (!ok) { // キャンセル: không gửi gì, không có gì thay đổi
        running = false;
        return;
      }
      rec.setValue({ fieldId: 'custpage_ids', value: JSON.stringify(ids) });
      send(rec, 'update');
    }).catch((e) => {
      running = false;
      console.error(e);
    });
  };

  const selectedIds = (rec) => {
    const ids = [];
    const count = rec.getLineCount({ sublistId: LIST });
    for (let line = 0; line < count; line++) {
      const checked = rec.getSublistValue({ sublistId: LIST, fieldId: 'custpage_sel', line });
      if (checked === true || checked === 'T') ids.push(rec.getSublistValue({ sublistId: LIST, fieldId: 'custpage_id', line }));
    }
    return ids;
  };

  const datesOk = (rec) => {
    const from = rec.getValue({ fieldId: 'custpage_from' });
    const to = rec.getValue({ fieldId: 'custpage_to' });
    return !from || !to || from <= to;
  };

  const send = (rec, action) => {
    rec.setValue({ fieldId: 'custpage_action', value: action });
    window.onbeforeunload = null; // không hỏi "rời trang?"
    document.forms['main_form'].submit();
  };

  return { pageInit, onSearch, onExecute };
});
