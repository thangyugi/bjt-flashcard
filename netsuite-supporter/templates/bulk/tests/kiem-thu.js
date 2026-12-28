// Kiểm thử tự động, chạy trong tab "Chạy thử". Mỗi bài bắt đầu lại từ dữ liệu mẫu (tests/du-lieu.json).
// Thêm yêu cầu mới thì thêm một test ở đây trước, rồi sửa code cho tới khi đạt.
const SL = 'src/__KEY___sl.js';
const FIELD = '__FIELD__';
const updated = (t) => t.records('__RECORD__').filter((r) => r[FIELD] === '__VALUE__').length;

test('Tìm ra 0件', async (t) => {
  await t.open(SL);
  t.set('custpage_id_filter', 'KHONG-CO-MA-NAY');
  await t.click('検索');
  t.equal(t.rows('custpage_list').length, 0, 'số dòng');
  t.includes(t.screen(), '0件');
});

test('Để trống điều kiện thì hiện tất cả bản ghi đang dùng', async (t) => {
  await t.open(SL);
  await t.click('検索');
  t.equal(t.rows('custpage_list').length, t.records('__RECORD__').filter((r) => r.isinactive !== 'T').length, 'số dòng');
});

test('Hiện tối đa 100 dòng', async (t) => {
  t.copies('__RECORD__', 150);
  await t.open(SL);
  await t.click('検索');
  t.equal(t.rows('custpage_list').length, 100, 'số dòng');
});

test('Chưa chọn khách nào', async (t) => {
  await t.open(SL);
  await t.click('検索');
  await t.click('実行');
  t.equal(t.dialog(), '顧客を選択してください', 'popup');
  await t.answer('OK');
  t.equal(t.jobs().length, 0, 'số job');
});

test('Bấm キャンセル thì không có gì thay đổi', async (t) => {
  await t.open(SL);
  await t.click('検索');
  t.tick('custpage_list', 0);
  await t.click('実行');
  t.equal(t.dialog(), '更新しますか？', 'popup');
  await t.answer('キャンセル');
  t.equal(t.jobs().length, 0, 'số job');
  t.equal(updated(t), 0, 'số bản ghi đã đổi');
});

test('Chọn 1件', async (t) => {
  await t.open(SL);
  await t.click('検索');
  t.tick('custpage_list', 1);
  const id = t.rows('custpage_list')[1].custpage_id;
  await t.click('実行');
  await t.answer('OK');
  await t.finishJobs();
  t.equal(updated(t), 1, 'số bản ghi đã đổi');
  t.equal(t.records('__RECORD__').find((r) => r.id === id)[FIELD], '__VALUE__');
});

test('Chọn nhiều khách, chỉ những khách đã chọn được cập nhật', async (t) => {
  await t.open(SL);
  await t.click('検索');
  [0, 2, 3].forEach((line) => t.tick('custpage_list', line));
  await t.click('実行');
  await t.answer('OK');
  await t.finishJobs();
  t.equal(updated(t), 3, 'số bản ghi đã đổi');
});

test('作成日 From sau To', async (t) => {
  await t.open(SL);
  t.set('custpage_from', '2026/12/31');
  t.set('custpage_to', '2026/01/01');
  await t.click('検索');
  t.includes(t.dialog(), '作成日 From');
  await t.answer('OK');
  // Server cũng phải tự chặn, kể cả khi bỏ qua Client Script
  await t.post(SL, { custpage_action: 'search', custpage_from: '2026/12/31', custpage_to: '2026/01/01' });
  t.includes(t.screen(), '作成日 From');
});

test('Bấm 実行 hai lần chỉ tạo một job', async (t) => {
  await t.open(SL);
  await t.click('検索');
  t.tick('custpage_list', 0);
  const token = t.value('custpage_token');
  const id = t.rows('custpage_list')[0].custpage_id;
  await t.click('実行');
  await t.answer('OK');
  await t.post(SL, { custpage_action: 'update', custpage_ids: JSON.stringify([id]), custpage_value: 'X', custpage_token: token });
  t.equal(t.jobs().length, 1, 'số job');
});

test('Server từ chối ID không có thật', async (t) => {
  await t.open(SL);
  await t.post(SL, { custpage_action: 'update', custpage_ids: '["999999"]', custpage_value: 'X', custpage_token: t.value('custpage_token') });
  t.equal(t.jobs().length, 0, 'số job');
  t.includes(t.screen(), '対象データが見つかりません');
});
