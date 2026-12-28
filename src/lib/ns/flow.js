// Logic nghiệp vụ thuần (không phụ thuộc trang, không gọi mạng) để kiểm thử được bằng Node.
/* Mã trạng thái giao dịch → nghĩa tiếng Việt. Chữ tiếng Nhật hiển thị lấy thẳng từ NetSuite (BUILTIN.DF). */
const STATUS = {
  SalesOrd: { A: 'Chờ duyệt', B: 'Chờ xuất hàng', C: 'Đã hủy', D: 'Đã xuất một phần', E: 'Đã xuất một phần, chờ hóa đơn', F: 'Chờ xuất hóa đơn', G: 'Đã xuất đủ hóa đơn', H: 'Đã đóng' },
  PurchOrd: { A: 'Chờ cấp trên duyệt', B: 'Chờ nhận hàng', C: 'Bị từ chối duyệt', D: 'Đã nhận một phần', E: 'Đã nhận một phần, chờ hóa đơn', F: 'Chờ hóa đơn', G: 'Đã đủ hóa đơn', H: 'Đã đóng' },
  WorkOrd: { A: 'Kế hoạch', B: 'Đã phát hành, chờ lắp ráp', C: 'Đã hủy', D: 'Lắp ráp một phần', G: 'Đã lắp ráp', H: 'Đã đóng' },
  ItemShip: { A: 'Đã lấy hàng (Picked)', B: 'Đã đóng gói (Packed)', C: 'Đã xuất (Shipped)' },
  CustInvc: { A: 'Chưa thu tiền', B: 'Đã thu đủ', D: 'Chờ duyệt', E: 'Bị từ chối', V: 'Đã void' },
  VendBill: { A: 'Chưa thanh toán', B: 'Đã thanh toán đủ', C: 'Đã hủy', D: 'Chờ duyệt', E: 'Bị từ chối', V: 'Đã void' }
};
const statusVi = (type, code) => (STATUS[type] || {})[code] || '';

/* Làm bước đó ở đâu. buttons = chữ trên nút (nhiều account, Nhật/Anh) */
const SALES = {
  item: { where: 'リスト > 会計 > アイテム > 新規' },
  order: { where: 'トランザクション > 営業 > 注文書を入力', path: '/app/accounting/transactions/salesord.nl' },
  approve: { where: 'Mở đơn > nút 承認 (Approve)', buttons: ['承認', 'Approve'] },
  ship: { where: 'Mở đơn > nút 配送 (Fulfill)', buttons: ['配送', 'Fulfill', '出荷'], tip: 'Trên màn hình 配送, kiểm tra từng dòng: dòng khác của đơn cũng có thể được xuất theo nếu không bỏ ra.' },
  bill: { where: 'Mở phiếu 配送 > nút Bill (請求)', buttons: ['Bill', '請求', '請求書', 'Invoice'], tip: 'Lập từ phiếu 配送 thì số lượng theo số đã xuất. 日付 mặc định là ngày thao tác: sửa thành 納品日 và kiểm tra 転記期間.' },
  pay: { where: 'Mở hóa đơn > nút Payment (入金)', buttons: ['Payment', 'Accept Payment', '支払', '入金', '支払の受領'] }
};
const PURCHASE = {
  item: SALES.item,
  order: { where: 'トランザクション > 購入 > 発注書の入力', path: '/app/accounting/transactions/purchord.nl' },
  approve: { where: 'Mở đơn > nút 承認 (Approve)', buttons: ['承認', 'Approve'] },
  ship: { where: 'Mở đơn > nút 受領 (Receive)', buttons: ['受領', 'Receive'] },
  bill: { where: 'Mở phiếu 受領書 > nút 支払請求書 (Bill)', buttons: ['支払請求書', 'Bill', '請求'], tip: 'Kiểm tra 日付 và 転記期間 trước khi lưu.' },
  pay: { where: 'Mở 支払請求書 > nút thanh toán (Make Payment)', buttons: ['Make Payment', 'Payment', '支払', '支払を行う'] }
};
const META = {
  sales: SALES, purchase: PURCHASE,
  outsourced: { ...PURCHASE,
    order: { ...PURCHASE.order, tip: 'Dùng カスタム・フォーム「外注された発注書」. Lưu xong ワーク・オーダー được tạo và có link ở dòng アイテム.' },
    parts: { where: 'トランザクション > 購入 > 注文アイテム (hoặc tạo 発注書 thường)', tip: 'Chỉ hiện ở 注文アイテム khi item có 再オーダー・ポイント / 適正在庫水準 tại đúng 場所.' },
    ship: { where: 'Mở ワーク・オーダー > nút 受領と構成', buttons: ['受領と構成', 'Receive and Build'], tip: 'Lưu xong hệ thống tạo アセンブリ構成 và trừ vật tư.' } }
};

// Cờ isfulfillable chỉ áp dụng cho bán hàng: PO phí gia công (その他の手数料) vẫn nhận bằng 受領書
const NOT_COUNTED = ['Discount', 'Subtotal', 'Description', 'Markup', 'Group', 'EndGroup', 'Payment', 'TaxItem'];
const PHYSICAL = ['InvtPart', 'Assembly', 'Kit'];

/* Trạng thái một dòng. null = không đọc được, KHÔNG coi là 0 */
function lineState(l, kind) {
  const sales = kind === 'sales';
  if (NOT_COUNTED.includes(l.itemType) || l.quantity === null) return { counted: false, cls: 'na', label: 'Không tính số lượng' };
  const moves = !!l.assembly || PHYSICAL.includes(l.itemType) || l.shipped > 0 || !sales || l.fulfillable !== false;
  const needShip = !moves ? 0 : l.closed ? l.shipped : l.quantity;
  const needBill = l.closed && moves ? l.shipped : l.closed ? l.billed : l.quantity;
  const s = { counted: true, moves, needShip, needBill, shipped: l.shipped, billed: l.billed };
  if (moves && l.shipped === null || l.billed === null) return { ...s, cls: 'unknown', label: 'Không đọc được số đã ' + (sales ? 'xuất' : 'nhận') + '/hóa đơn' };
  const shipDone = !moves || l.shipped >= needShip, billDone = l.billed >= needBill;
  const billable = Math.max((moves ? l.shipped : needBill) - l.billed, 0);
  let cls = 'todo', label;
  if (shipDone && billDone) { cls = l.closed ? 'na' : 'done'; label = l.closed ? 'Đã đóng (終了)' : sales ? 'Đã xuất và lập hóa đơn đủ' : 'Đã nhận và có hóa đơn đủ'; }
  else if (!shipDone && l.shipped > 0) { cls = 'part'; label = `${sales ? 'Đã xuất' : 'Đã nhận'} ${l.shipped}/${l.quantity}`; }
  else if (!shipDone) label = sales ? 'Chưa xuất' : 'Chưa nhận';
  else { cls = 'part'; label = 'Chờ hóa đơn'; }
  if (sales && !shipDone && l.backordered > 0) { cls = 'short'; label += ` · thiếu hàng ${l.backordered} (バック・オーダー)`; }
  if (billable > 0 && !(shipDone && !billDone)) label += ` · lập hóa đơn được ${billable}`;
  if (moves && l.billed > l.shipped) label += ` · ⚠ hóa đơn (${l.billed}) nhiều hơn số ${sales ? 'xuất' : 'nhận'} (${l.shipped})`;
  return { ...s, billable, shipDone, billDone, cls, label };
}

const sum = (rows, k) => rows.some(r => r[k] === null || r[k] === undefined) ? null : rows.reduce((a, r) => a + r[k], 0);
const BILL = { sales: ['CustInvc', 'CashSale'], purchase: ['VendBill'], outsourced: ['VendBill'] };
const MOVE = { sales: ['ItemShip'], purchase: ['ItemRcpt'], outsourced: ['ItemRcpt'] };
const deadDoc = d => d.status === 'V' || (d.type === 'VendBill' && ['C', 'E'].includes(d.status)) || (d.type === 'CustInvc' && d.status === 'E');
const paidDoc = d => d.type === 'CashSale' || d.status === 'B';

/* Chứng từ liên quan đến các dòng đang xem. Chứng từ không gắn được với dòng nào thì vẫn giữ. */
const docsFor = (o, lines, types) => {
  const ids = lines.map(l => String(l.id));
  return o.docs.filter(d => types.includes(d.type) && (!d.lines.length || ids.length === o.lines.length || d.lines.some(x => ids.includes(String(x)))));
};

/* Kết quả một bước: state = done | part | todo | stop | na | unknown */
function stepState(auto, kind, o, lines, item) {
  const r = (state, text = '', target = null, docs = []) => ({ state, text, target, docs });
  const doc = (d, type) => d && { id: d.id, type: type || d.type };
  if (auto === 'item') {
    const items = o ? lines.map(l => l.item).filter(Boolean) : item ? [item] : [];
    if (!items.length) return r('todo', o ? 'Không đọc được item' : '');
    const off = items.filter(i => i.inactive);
    const one = items.length === 1 ? { id: items[0].id, type: 'item' } : null;
    return off.length ? r('part', 'Đang inactive: ' + off.map(i => i.name).join(', '), { id: off[0].id, type: 'item' }) : r('done', `${items.length} item đang active`, one);
  }
  if (!o) return r('todo', 'Chưa có đơn');
  const self = { id: o.id, type: o.type };
  if (auto === 'order') return r('done', [o.tranid, o.trandate, o.entity].filter(Boolean).join(' · '), self);
  if (o.status === 'C') return r('stop', statusVi(o.type, 'C') + '. Các bước sau không làm được.', self);
  if (auto === 'approve') return !o.status ? r('unknown', 'Không đọc được trạng thái đơn', self) : o.status === 'A' ? r('todo', statusVi(o.type, 'A'), self) : r('done', '', self);
  const wait = o.status === 'A';
  const states = lines.map(l => lineState(l, kind)).filter(s => s.counted);
  const closed = o.status === 'H';
  const amount = (done, need, zero) => {
    if (done === null || need === null) return r('unknown', 'Không đọc được số lượng (có thể do quyền của role)', self);
    if (!need) return r('na', zero);
    if (done >= need) return r('done', `Đủ ${done}/${need}`);
    if (closed) return r('na', `${done}/${need}. Đơn đã đóng nên phần còn lại không xử lý nữa`);
    return r(done > 0 ? 'part' : 'todo', `${done > 0 ? 'Một phần' : 'Chưa'} ${done}/${need}${wait ? '. Phải duyệt đơn trước' : ''}`);
  };
  const wos = (o.workorders || []).filter(w => !lines.length || lines.length === o.lines.length || lines.some(l => String(l.woId) === String(w.id)) || !o.lines.some(l => l.woId));

  if (auto === 'parts') {
    if (!wos.length) return r('unknown', 'Chưa thấy ワーク・オーダー của đơn này', self);
    const target = doc(wos[0], 'WorkOrd');
    if (wos.every(w => ['G', 'H'].includes(w.status))) return r('done', 'Đã lắp ráp xong', target);
    if (wos.some(w => !w.components)) return r('unknown', 'Không đọc được vật tư của ワーク・オーダー', target);
    const lack = wos.flatMap(w => w.components.filter(c => c.backordered > 0).map(c => `${c.name}: thiếu ${c.backordered}`));
    const bad = wos.flatMap(w => w.components).some(c => c.backordered === null);
    return lack.length ? r('todo', lack.join(', '), target) : bad ? r('unknown', 'Không đọc được số バック・オーダー', target) : r('done', 'Không có vật tư bị バック・オーダー', target);
  }
  if (auto === 'ship') {
    const moved = states.filter(x => x.moves);
    const res = amount(sum(moved, 'shipped'), sum(moved, 'needShip'), 'Không có dòng cần xuất/nhận');
    const lack = kind === 'sales' ? lines.filter(l => l.backordered > 0).map(l => `${l.name}: thiếu ${l.backordered}`) : [];
    if (lack.length && ['todo', 'part'].includes(res.state)) res.text += '. ' + lack.join(', ');
    return { ...res, blocked: wait, target: kind === 'outsourced' && wos[0] ? doc(wos.find(w => !['G', 'H'].includes(w.status)) || wos[0], 'WorkOrd') : self, docs: docsFor(o, lines, MOVE[kind]) };
  }
  const bills = docsFor(o, lines, BILL[kind]), live = bills.filter(d => !deadDoc(d));
  if (auto === 'bill') {
    const res = amount(sum(states, 'billed'), sum(states, 'needBill'), 'Không có dòng cần hóa đơn');
    const now = states.reduce((a, s) => a + (s.billable || 0), 0);
    if (['todo', 'part'].includes(res.state)) res.text += now > 0 ? `. Lập hóa đơn được ngay: ${now}` : `. Chưa có số lượng đã ${kind === 'sales' ? 'xuất' : 'nhận'} để lập hóa đơn`;
    const moves = docsFor(o, lines, MOVE[kind]).filter(d => d.type !== 'ItemShip' || d.status === 'C' || !d.status);
    const last = moves.sort((a, b) => Number(b.id) - Number(a.id))[0];
    return { ...res, blocked: wait || !now, target: now > 0 && last ? doc(last) : self, docs: bills };
  }
  if (auto === 'pay') {
    if (!o.docsRead) return r('unknown', 'Không đọc được chứng từ liên quan', self);
    if (!live.length) return r('todo', bills.length ? 'Chỉ có hóa đơn đã hủy / bị từ chối' : 'Chưa có hóa đơn', null, bills);
    const open = live.filter(d => !paidDoc(d)), pending = open.filter(d => d.status === 'D');
    const billed = stepState('bill', kind, o, lines, item).state;
    const text = `Đã trả ${live.length - open.length}/${live.length} hóa đơn` + (pending.length ? `. Chờ duyệt: ${pending.map(d => d.tranid).join(', ')}` : '') + (!open.length && ['todo', 'part'].includes(billed) ? '. Vẫn còn phần chưa lập hóa đơn' : '');
    const state = open.length ? (open.length < live.length ? 'part' : 'todo') : ['done', 'na'].includes(billed) ? 'done' : billed === 'unknown' ? 'unknown' : 'part';
    return r(state, text, doc(open.find(d => d.status !== 'D') || open[0] || live[0]), bills);
  }
  return r('unknown', '');
}

/* Toàn bộ luồng tới mục tiêu goal (chỉ số bước cuối cùng cần đạt) */
function plan(flow, { order = null, item = null, lineIds = null, goal = null, isChecked = () => false } = {}) {
  const end = goal === null || goal === undefined || goal < 0 || goal >= flow.steps.length ? flow.steps.length - 1 : goal;
  const lines = order ? order.lines.filter(l => !lineIds || lineIds.includes(String(l.id))) : [];
  const meta = META[flow.kind] || {};
  const steps = flow.steps.map((s, i) => {
    const manual = !s.auto || !flow.kind;
    const r = manual ? { state: isChecked(s) ? 'done' : 'todo', text: '', target: null, docs: [] } : stepState(s.auto, flow.kind, order, lines, item);
    return { ...s, ...r, index: i, manual, inGoal: i <= end, meta: manual ? {} : meta[s.auto] || {} };
  });
  const remaining = steps.filter(s => s.inGoal && !['done', 'na'].includes(s.state));
  return { steps, end, remaining, next: remaining[0] || null, lines };
}

const S = (title, need, auto = '') => ({ title, need, auto });
const GL = 'Kiểm tra bút toán ・総勘定元帳 của hóa đơn';
const SAMPLE_FLOWS = [
  { group: 'Bán hàng・出荷', name: 'Bán hàng (受注 → 配送 → 請求 → 入金)', kind: 'sales', steps: [
    S('Đăng ký sản phẩm ・アイテム', '', 'item'), S('Nhận đơn ・注文書 (Sales Order)', 'Cần trước: item', 'order'),
    S('Duyệt đơn ・承認', '', 'approve'), S('Xuất hàng ・配送 (Item Fulfillment)', 'Cần trước: duyệt đơn, đủ tồn kho', 'ship'),
    S('Xuất hóa đơn ・請求書 (Invoice)', 'Cần trước: xuất hàng', 'bill'), S(GL, 'Doanh thu được ghi khi lập 請求書, theo 日付 của hóa đơn'),
    S('Nhận tiền ・入金 (Payment)', 'Cần trước: hóa đơn', 'pay')] },
  { group: 'Mua hàng・購買', name: 'Mua hàng (発注 → 受領 → 支払)', kind: 'purchase', steps: [
    S('Đăng ký sản phẩm ・アイテム', '', 'item'), S('Đặt hàng ・発注書 (Purchase Order)', 'Cần trước: item, 仕入先', 'order'),
    S('Duyệt đơn ・承認', '', 'approve'), S('Nhận hàng ・受領書 (Item Receipt)', 'Cần trước: duyệt đơn', 'ship'),
    S('Hóa đơn nhà cung cấp ・支払請求書 (Vendor Bill)', 'Cần trước: nhận hàng', 'bill'), S(GL, ''), S('Thanh toán ・支払', 'Cần trước: hóa đơn', 'pay')] },
  { group: 'Mua hàng・購買', name: 'Gia công ngoài (外注発注 → 受領と構成 → 支払)', kind: 'outsourced', steps: [
    S('Đăng ký アセンブリ và 部品表', '', 'item'), S('Đặt gia công ・外注された発注書', 'Cần trước: 部品表, 外注先', 'order'),
    S('Duyệt đơn ・承認', '', 'approve'), S('Đủ vật tư cho ワーク・オーダー', 'Thiếu thì đặt mua vật tư, nhận vào kho của OEM先', 'parts'),
    S('Nhận thành phẩm ・受領と構成', 'Cần trước: đủ vật tư', 'ship'), S('Hóa đơn phí gia công ・支払請求書', 'Cần trước: nhận thành phẩm', 'bill'), S(GL, ''),
    S('Thanh toán ・支払', 'Cần trước: hóa đơn', 'pay')] },
  { group: 'Kho・在庫', name: 'Kiểm kê mẫu (棚卸)', kind: '', steps: [S('Chốt thời điểm kiểm kê', 'Thông báo cho kho'), S('Đếm thực tế', 'Cần trước: bước 1'), S('So với tồn trên hệ thống', 'Cần trước: bước 2'), S('Điều chỉnh tồn ・在庫調整', 'Cần người có quyền duyệt')] },
  { group: 'Kế toán・会計', name: 'Đóng kỳ mẫu (月次締め)', kind: '', steps: [S('Kiểm tra chứng từ chưa duyệt', ''), S('Đối chiếu công nợ và kho', 'Cần trước: bước 1'), S('Đánh giá ngoại tệ ・為替評価', 'Cần trước: bước 2'), S('Khóa kỳ ・期間ロック', 'Cần trước: bước 3')] }
];

export { statusVi, lineState, plan, SAMPLE_FLOWS };
