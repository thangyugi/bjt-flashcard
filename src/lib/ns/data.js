// Dữ liệu tham chiếu SuiteScript 2.1. p = [tên, kiểu, giải thích]
const P = (n, t, d) => [n, t, d];
const cur = P('currentRecord', 'CurrentRecord', 'Record đang mở trên trình duyệt. getValue/setValue theo fieldId');
const sub = P('sublistId', 'string', "ID sublist, vd 'item', 'line', 'expense'. Không thuộc sublist thì rỗng");
const fid = P('fieldId', 'string', 'ID của field vừa thay đổi');
const line = P('line', 'number', 'Số dòng (từ 0) nếu field thuộc sublist/matrix');
const col = P('column', 'number', 'Số cột (từ 0) nếu là matrix');
const newR = P('newRecord', 'record.Record', 'Record với dữ liệu mới');
const oldR = P('oldRecord', 'record.Record', 'Record trước khi thay đổi. Không có khi create');
const utype = P('type', 'string', 'Loại thao tác: so sánh với context.UserEventType.*');
const E = (params, ret, when, tip) => ({ params, ret, when, tip });

const TYPES = {
  ClientScript: { side: 'Trình duyệt', units: 1000, entries: {
    pageInit: E([cur, P('mode', 'string', "'create' | 'edit' | 'copy'")], 'void', 'Form vừa tải xong (chỉ chế độ sửa/tạo)', 'Gán giá trị mặc định, khóa/mở field.'),
    fieldChanged: E([cur, sub, fid, line, col], 'void', 'Sau khi một field đổi giá trị', 'Luôn lọc context.fieldId ngay đầu hàm.'),
    postSourcing: E([cur, sub, fid], 'void', 'Sau khi NetSuite source xong các field phụ thuộc', 'Dùng khi cần giá trị được tự điền, vd sau khi chọn item.'),
    validateField: E([cur, sub, fid, line, col], 'boolean', 'Trước khi nhận giá trị field', 'return false để từ chối. Không chạy với list/box.'),
    saveRecord: E([cur], 'boolean', 'Khi bấm Lưu, trước khi gửi lên server', 'return false để chặn lưu. Không thay thế kiểm tra phía server.'),
    lineInit: E([cur, sub], 'void', 'Khi chọn một dòng sublist', 'Gán mặc định cho dòng.'),
    validateLine: E([cur, sub], 'boolean', 'Trước khi commit dòng (nút OK/Add)', 'Dùng getCurrentSublistValue.'),
    validateInsert: E([cur, sub], 'boolean', 'Trước khi chèn dòng', ''),
    validateDelete: E([cur, sub, P('lineCount', 'number', 'Số dòng bị xóa (chỉ có trong một số trường hợp)')], 'boolean', 'Trước khi xóa dòng', ''),
    sublistChanged: E([cur, sub], 'void', 'Sau khi thêm/xóa/sửa dòng', 'Tính lại tổng.')
  } },
  UserEventScript: { side: 'Server', units: 1000, entries: {
    beforeLoad: E([newR, utype, P('form', 'serverWidget.Form', 'Form đang hiển thị: thêm nút, ẩn field'), P('request', 'http.ServerRequest', 'Chỉ có khi trình duyệt gọi')], 'void', 'Trước khi record được trả về màn hình', 'Kiểm tra context.type. Dùng để sửa giao diện.'),
    beforeSubmit: E([newR, oldR, utype], 'void', 'Trước khi ghi vào database', 'setValue trên newRecord sẽ được lưu cùng. throw để chặn lưu. Với XEDIT, newRecord chỉ chứa field đã sửa.'),
    afterSubmit: E([newR, oldR, utype], 'void', 'Sau khi đã ghi vào database', 'Cập nhật record liên quan. Muốn sửa chính record này: record.submitFields hoặc record.load + save.')
  } },
  Suitelet: { side: 'Server', units: 1000, entries: { onRequest: E([P('request', 'http.ServerRequest', 'method, parameters, body, headers'), P('response', 'http.ServerResponse', 'write(), writePage()')], 'void', 'Khi gọi URL Suitelet', "Tách nhánh theo context.request.method ('GET' / 'POST').") } },
  Restlet: { side: 'Server', units: 5000, direct: true, entries: {
    get: E([P('requestParams', 'Object', 'Tham số URL, mọi giá trị là string')], 'string | Object', 'HTTP GET', 'Tham số là chính object dữ liệu, không bọc trong context.'),
    post: E([P('requestBody', 'Object | string', 'Body; Content-Type JSON thì là Object')], 'string | Object', 'HTTP POST', ''),
    put: E([P('requestBody', 'Object | string', 'Body')], 'string | Object', 'HTTP PUT', ''),
    delete: E([P('requestParams', 'Object', 'Tham số URL')], 'string | Object', 'HTTP DELETE', '')
  } },
  ScheduledScript: { side: 'Server', units: 10000, entries: { execute: E([P('type', 'string', 'Cách được kích hoạt, so với context.InvocationType')], 'void', 'Theo lịch hoặc N/task', 'Dữ liệu lớn nên dùng Map/Reduce.') } },
  MapReduceScript: { side: 'Server', units: 'theo stage', entries: {
    getInputData: E([P('isRestarted', 'boolean', 'Đang chạy lại?'), P('ObjectRef', 'Object', 'Tham chiếu đến input')], 'Array | Object | Search', 'Lấy dữ liệu đầu vào (10,000 units)', 'Trả về search object để tự phân trang.'),
    map: E([P('key', 'string', 'Khóa'), P('value', 'string', 'JSON string của một kết quả: JSON.parse(context.value)'), P('write()', 'function', 'context.write({key, value}) chuyển sang reduce'), P('isRestarted', 'boolean', ''), P('executionNo', 'number', '')], 'void', 'Mỗi phần tử input (1,000 units)', 'Nhóm theo key để reduce.'),
    reduce: E([P('key', 'string', 'Khóa nhóm'), P('values', 'string[]', 'Mảng JSON string cùng khóa'), P('write()', 'function', ''), P('isRestarted', 'boolean', ''), P('executionNo', 'number', '')], 'void', 'Mỗi key (5,000 units)', ''),
    summarize: E([P('inputSummary', 'Object', 'error, usage của getInputData'), P('mapSummary', 'Object', 'errors.iterator()'), P('reduceSummary', 'Object', 'errors.iterator()'), P('output', 'Iterator', 'Kết quả đã write'), P('usage', 'number', ''), P('seconds', 'number', ''), P('yields', 'number', ''), P('concurrency', 'number', ''), P('dateCreated', 'Date', ''), P('isRestarted', 'boolean', '')], 'void', 'Cuối cùng (10,000 units)', 'Bắt buộc nên log lỗi map/reduce ở đây.')
  } },
  MassUpdateScript: { side: 'Server', units: 1000, entries: { each: E([P('type', 'string', 'Record type'), P('id', 'number', 'Internal ID')], 'void', 'Mỗi record được chọn', 'Dùng record.submitFields.') } },
  WorkflowActionScript: { side: 'Server', units: 1000, entries: { onAction: E([newR, oldR, P('form', 'serverWidget.Form', ''), P('type', 'string', 'Loại sự kiện'), P('workflowId', 'number', '')], 'value | void', 'Được workflow gọi', 'Giá trị return có thể lưu vào field của workflow.') } }
};

const UE_TYPES = ['CREATE','EDIT','VIEW','COPY','DELETE','XEDIT','APPROVE','REJECT','CANCEL','PACK','SHIP','DROPSHIP','SPECIALORDER','ORDERITEMS','PAYBILLS','EDITFORECAST','REASSIGN','MARKCOMPLETE','TRANSFORM','PRINT','EMAIL','QUICKVIEW','CHANGEPASSWORD'];

// Từ điển field chuẩn phổ biến (tham khảo; nhãn thật phụ thuộc form của từng account)
const DICT = {
  entity: ['顧客/仕入先', 'Customer/Vendor'], trandate: ['日付', 'Date'], tranid: ['注文番号 / 発注書番号 / 請求書番号', 'Order # / PO # / Invoice #'],
  postingperiod: ['転記期間', 'Posting Period'], subsidiary: ['子会社', 'Subsidiary'], currency: ['通貨', 'Currency'],
  exchangerate: ['為替レート', 'Exchange Rate'], memo: ['メモ', 'Memo'], department: ['部門', 'Department'],
  class: ['クラス', 'Class'], location: ['場所', 'Location'], item: ['アイテム', 'Item'], quantity: ['数量', 'Quantity'],
  rate: ['単価', 'Rate'], amount: ['金額', 'Amount'], taxcode: ['税金コード', 'Tax Code'], total: ['合計', 'Total'],
  subtotal: ['小計', 'Subtotal'], status: ['ステータス', 'Status'], duedate: ['期日', 'Due Date'], terms: ['支払条件', 'Terms'],
  salesrep: ['営業担当者', 'Sales Rep'], account: ['勘定科目', 'Account'], debit: ['金額(借方)', 'Debit'], credit: ['金額(貸方)', 'Credit'],
  otherrefnum: ['発注書番号', 'PO #'], createdfrom: ['作成元', 'Created From'], supervisorapproval: ['監督者の承認', 'Supervisor Approval'],
  quantityfulfilled: ['配送完了', 'Fulfilled'], quantityreceived: ['受領済', 'Received'], quantitybilled: ['請求済', 'Billed'], quantitycommitted: ['確保済', 'Committed'],
  quantitybackordered: ['バック・オーダー', 'Back Ordered'], quantityavailable: ['利用可能', 'Available'], isclosed: ['終了', 'Closed'], price: ['価格水準', 'Price Level'],
  assembly: ['アセンブリ', 'Assembly'], billofmaterials: ['部品表', 'Bill of Materials'], billofmaterialsrevision: ['部品表リビジョン', 'BOM Revision'],
  externalid: ['外部ID', 'External ID'], email: ['Eメール', 'Email'], phone: ['電話番号', 'Phone'], companyname: ['会社名', 'Company Name']
};

// Gợi ý theo nhu cầu
const RECIPES = [
  ['Gán giá trị mặc định khi mở form tạo mới', 'ClientScript.pageInit (hoặc UserEvent.beforeLoad nếu cần cả khi không qua UI)', "if (context.mode !== 'create') return; currentRecord.setValue()", '0'],
  ['Field A đổi thì tự điền field B', 'ClientScript.fieldChanged', 'getValue → search.lookupFields.promise → setValue', 'lookupFields: 1'],
  ['Chờ NetSuite source xong rồi ghi đè', 'ClientScript.postSourcing', 'setCurrentSublistValue / setValue', '0'],
  ['Kiểm tra trước khi lưu, có popup cho người dùng', 'ClientScript.saveRecord', 'dialog.alert + return false', '0'],
  ['Kiểm tra bắt buộc cho cả CSV import / API', 'UserEvent.beforeSubmit', 'throw error.create()', '0'],
  ['Thêm nút, ẩn/khóa field trên màn hình', 'UserEvent.beforeLoad', 'context.form.addButton / getField().updateDisplayType', '0'],
  ['Tính lại field trước khi lưu', 'UserEvent.beforeSubmit', 'context.newRecord.setValue', '0'],
  ['Cập nhật record liên quan sau khi lưu', 'UserEvent.afterSubmit', 'record.submitFields', 'transaction 10 / custom 2 / khác 5'],
  ['Đọc vài field của record khác', 'Mọi loại', 'search.lookupFields', '1'],
  ['Truy vấn nhiều bảng (giống SQL)', 'Mọi loại', 'query.runSuiteQL', '10'],
  ['Xử lý hàng nghìn record', 'Map/Reduce', 'getInputData trả về search', 'theo stage'],
  ['Màn hình nhập/tra cứu riêng', 'Suitelet', 'serverWidget.createForm', '-'],
  ['Hệ thống ngoài đọc/ghi dữ liệu', 'RESTlet', 'get/post/put/delete trả JSON', '-']
];

export { TYPES, UE_TYPES, DICT, RECIPES };
