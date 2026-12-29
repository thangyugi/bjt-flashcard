const RL = 'src/__KEY___rl.js';

test('Cập nhật rồi đọc lại', async (t) => {
  const id = t.records('__RECORD__')[0].id;
  t.equal((await t.call(RL, 'post', { id, value: 'ABC' })).ok, true);
  t.equal((await t.call(RL, 'get', { id })).value, 'ABC');
});

test('Thiếu dữ liệu thì báo lỗi, không cập nhật', async (t) => {
  t.equal((await t.call(RL, 'post', { id: 'abc', value: 'X' })).ok, false);
  t.equal((await t.call(RL, 'post', { id: '1' })).ok, false);
});
