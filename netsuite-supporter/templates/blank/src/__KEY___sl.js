/**
 * __TITLE__
 *
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 * @NModuleScope SameAccount
 */
define(['N/log', 'N/ui/serverWidget'], (log, serverWidget) => {
  /** @param {import('N/types').EntryPoints.Suitelet.onRequestContext} context */
  const onRequest = (context) => {
    if (context.request.method === 'GET') {
      const form = serverWidget.createForm({ title: '__TITLE__' });
      form.addField({ id: 'custpage_name', label: '名前', type: serverWidget.FieldType.TEXT });
      form.addSubmitButton({ label: '送信' });
      context.response.writePage(form);
      return;
    }
    log.debug({ title: 'POST', details: context.request.parameters });
    context.response.write(`受信しました: ${context.request.parameters.custpage_name}`);
  };

  return { onRequest };
});
