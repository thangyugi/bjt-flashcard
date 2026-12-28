/**
 * __TITLE__ — Map/Reduce (chạy nền): cập nhật từng bản ghi đã chọn.
 *
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @NModuleScope SameAccount
 */
define(['N/log', 'N/record', 'N/runtime'], (log, record, runtime) => {
  const RECORD_TYPE = '__RECORD__';
  const FIELD_ID = '__FIELD__'; // chỉ ghi field này, không đụng field chuẩn

  const param = (name) => runtime.getCurrentScript().getParameter({ name });

  /** Bước 1: danh sách Internal ID nhận từ Suitelet */
  const getInputData = () => {
    const ids = JSON.parse(String(param('custscript___KEY___ids') || '[]'));
    log.audit({ title: '開始', details: `対象: ${ids.length}件` });
    return ids;
  };

  /**
   * Bước 2: mỗi ID chạy riêng một lần map, nên một bản ghi lỗi không làm hỏng các bản ghi khác
   * @param {import('N/types').EntryPoints.MapReduce.mapContext} context
   */
  const map = (context) => {
    const id = JSON.parse(context.value);
    record.submitFields({
      type: RECORD_TYPE,
      id,
      values: { [FIELD_ID]: param('custscript___KEY___value') },
      options: { enableSourcing: false, ignoreMandatoryFields: true },
    });
    context.write({ key: String(id), value: 'OK' });
  };

  /**
   * Bước 3: tổng kết ra 実行ログ
   * @param {import('N/types').EntryPoints.MapReduce.summarizeContext} summary
   */
  const summarize = (summary) => {
    let success = 0;
    let failed = 0;
    if (summary.inputSummary.error) log.error({ title: 'getInputData', details: summary.inputSummary.error });
    summary.output.iterator().each(() => { success++; return true; });
    summary.mapSummary.errors.iterator().each((key, error) => {
      failed++;
      log.error({ title: `更新エラー (key: ${key})`, details: error });
      return true;
    });
    log.audit({ title: '完了', details: `成功: ${success}件 / 失敗: ${failed}件` });
  };

  return { getInputData, map, summarize };
});
