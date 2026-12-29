/**
 * __TITLE__ — Map/Reduce chạy theo lịch: tìm các bản ghi chưa xử lý rồi cập nhật từng bản ghi.
 *
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @NModuleScope SameAccount
 */
define(['N/log', 'N/record', 'N/search'], (log, record, search) => {
  const RECORD_TYPE = '__RECORD__';
  const FIELD_ID = '__FIELD__';
  const DONE = '__VALUE__';

  /** Trả về một search: NetSuite tự chia trang, không bị giới hạn 4.000 dòng */
  const getInputData = () => search.create({
    type: RECORD_TYPE,
    filters: [['isinactive', 'is', 'F'], 'AND', [FIELD_ID, 'isnot', DONE]],
    columns: ['internalid'],
  });

  /** @param {import('N/types').EntryPoints.MapReduce.mapContext} context */
  const map = (context) => {
    const row = JSON.parse(context.value); // một dòng kết quả search
    record.submitFields({ type: RECORD_TYPE, id: row.id, values: { [FIELD_ID]: DONE } });
    context.write({ key: String(row.id), value: 'OK' });
  };

  /** @param {import('N/types').EntryPoints.MapReduce.summarizeContext} summary */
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
