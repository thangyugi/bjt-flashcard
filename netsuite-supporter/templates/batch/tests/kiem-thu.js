const MR = 'src/__KEY___mr.js';
const done = (t) => t.records('__RECORD__').filter((r) => r['__FIELD__'] === '__VALUE__').length;

test('Cập nhật mọi bản ghi đang dùng', async (t) => {
  await t.run(MR);
  t.equal(done(t), t.records('__RECORD__').filter((r) => r.isinactive !== 'T').length);
});

test('Chạy lần hai không còn gì để làm', async (t) => {
  await t.run(MR);
  t.clearLogs();
  await t.run(MR);
  t.includes(t.logs(), '成功: 0件');
});
