/**
 * __TITLE__ — RESTlet: hệ thống bên ngoài đọc (GET) và cập nhật (POST) dữ liệu.
 *
 * @NApiVersion 2.1
 * @NScriptType Restlet
 * @NModuleScope SameAccount
 */
define(['N/log', 'N/record', 'N/search'], (log, record, search) => {
  const RECORD_TYPE = '__RECORD__';
  const FIELD_ID = '__FIELD__';

  const checkId = (id) => {
    if (!/^\d+$/.test(String(id || ''))) throw new Error('id không hợp lệ');
    return Number(id);
  };

  /** GET ?id=123 */
  const get = (params) => {
    try {
      const id = checkId(params.id);
      const values = search.lookupFields({ type: RECORD_TYPE, id, columns: [FIELD_ID] });
      return { ok: true, id, value: values[FIELD_ID] };
    } catch (e) {
      log.error({ title: 'get', details: e });
      return { ok: false, error: e.message };
    }
  };

  /** POST { "id": 123, "value": "ABC" } */
  const post = (body) => {
    try {
      const id = checkId(body.id);
      if (typeof body.value !== 'string' || !body.value.trim()) throw new Error('value không được trống');
      record.submitFields({ type: RECORD_TYPE, id, values: { [FIELD_ID]: body.value.trim() } });
      return { ok: true, id };
    } catch (e) {
      log.error({ title: 'post', details: e });
      return { ok: false, error: e.message };
    }
  };

  return { get, post };
});
