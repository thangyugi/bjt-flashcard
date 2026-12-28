/**
 * __TITLE__ — User Event (chạy trên server) khi mở và khi lưu bản ghi, kể cả khi lưu bằng CSV import hoặc script.
 *
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */
define(['N/error', 'N/log'], (error, log) => {
  const FIELD_ID = '__FIELD__';
  const DEFAULT_VALUE = '__VALUE__';

  /**
   * Trước khi hiện form: ẩn / khóa field, thêm nút…
   * @param {import('N/types').EntryPoints.UserEvent.beforeLoadContext} context
   */
  const beforeLoad = (context) => {
    if (context.type !== context.UserEventType.CREATE) return;
    context.newRecord.setValue({ fieldId: FIELD_ID, value: DEFAULT_VALUE });
  };

  /**
   * Trước khi ghi vào database: sửa giá trị, hoặc throw để chặn lưu. Sửa newRecord ở đây không cần gọi save().
   * @param {import('N/types').EntryPoints.UserEvent.beforeSubmitContext} context
   */
  const beforeSubmit = (context) => {
    const { type, UserEventType, newRecord } = context;
    if (type !== UserEventType.CREATE && type !== UserEventType.EDIT) return;
    const value = String(newRecord.getValue({ fieldId: FIELD_ID }) || '').trim();
    if (!value) throw error.create({ name: 'MISSING_VALUE', message: '__FIELD_LABEL__を入力してください。', notifyOff: true });
    newRecord.setValue({ fieldId: FIELD_ID, value: value.toUpperCase() });
  };

  /**
   * Sau khi đã ghi: tạo bản ghi liên quan, gửi mail, gọi hệ thống khác…
   * @param {import('N/types').EntryPoints.UserEvent.afterSubmitContext} context
   */
  const afterSubmit = (context) => {
    log.audit({ title: '保存済み', details: { type: context.type, id: context.newRecord.id } });
  };

  return { beforeLoad, beforeSubmit, afterSubmit };
});
