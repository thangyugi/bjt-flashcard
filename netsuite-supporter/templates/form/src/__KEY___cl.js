/**
 * __TITLE__ — Client Script: kiểm tra ngay trên form khi người dùng nhập và khi bấm 保存.
 * Lưu ý: chỉ chạy trên màn hình. CSV import, API không chạy qua đây; điều kiện bắt buộc phải kiểm tra thêm ở User Event.
 *
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 * @NModuleScope SameAccount
 */
define(['N/ui/dialog'], (dialog) => {
  const FIELD_ID = '__FIELD__';
  const MAX_LENGTH = 20;

  /** @param {import('N/types').EntryPoints.Client.pageInitContext} context */
  const pageInit = (context) => {
    const { currentRecord, mode } = context;
    // Tạo mới thì điền sẵn giá trị mặc định
    if (mode === 'create' && !currentRecord.getValue({ fieldId: FIELD_ID })) currentRecord.setValue({ fieldId: FIELD_ID, value: '__VALUE__' });
  };

  /** @param {import('N/types').EntryPoints.Client.fieldChangedContext} context */
  const fieldChanged = (context) => {
    if (context.fieldId !== FIELD_ID) return; // chỉ quan tâm field này
    const value = String(context.currentRecord.getValue({ fieldId: FIELD_ID }) || '');
    if (value.length > MAX_LENGTH) dialog.alert({ title: '入力エラー', message: `__FIELD_LABEL__は${MAX_LENGTH}文字以内で入力してください。` });
  };

  /**
   * Trả false thì NetSuite không lưu
   * @param {import('N/types').EntryPoints.Client.saveRecordContext} context
   */
  const saveRecord = (context) => {
    const value = String(context.currentRecord.getValue({ fieldId: FIELD_ID }) || '').trim();
    if (value && value.length <= MAX_LENGTH) return true;
    dialog.alert({ title: '入力エラー', message: value ? `__FIELD_LABEL__は${MAX_LENGTH}文字以内で入力してください。` : '__FIELD_LABEL__を入力してください。' });
    return false;
  };

  return { pageInit, fieldChanged, saveRecord };
});
