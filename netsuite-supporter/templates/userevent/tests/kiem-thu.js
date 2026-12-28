const FIELD = '__FIELD__';

test('Tạo mới: có giá trị mặc định', async (t) => {
  await t.openRecord('__RECORD__');
  t.equal(t.value(FIELD), '__VALUE__');
});

test('Để trống thì server chặn lưu', async (t) => {
  const id = t.records('__RECORD__')[0].id;
  await t.openRecord('__RECORD__', id);
  t.set(FIELD, '');
  await t.click('保存');
  t.includes(t.screen(), '入力してください');
});

test('Lưu thì đổi thành chữ hoa', async (t) => {
  const id = t.records('__RECORD__')[0].id;
  await t.openRecord('__RECORD__', id);
  t.set(FIELD, 'abc');
  await t.click('保存');
  t.equal(t.records('__RECORD__').find((r) => r.id === id)[FIELD], 'ABC');
});
