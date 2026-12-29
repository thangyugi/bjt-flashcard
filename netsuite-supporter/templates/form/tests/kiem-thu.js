const FIELD = '__FIELD__';

test('Tạo mới: điền sẵn giá trị mặc định', async (t) => {
  await t.openRecord('__RECORD__');
  t.equal(t.value(FIELD), '__VALUE__');
});

test('Để trống thì không lưu được', async (t) => {
  const before = t.records('__RECORD__').length;
  await t.openRecord('__RECORD__');
  t.set(FIELD, '');
  await t.click('保存');
  t.includes(t.dialog(), '入力してください');
  await t.answer('OK');
  t.equal(t.records('__RECORD__').length, before, 'số bản ghi');
});

test('Nhập đúng thì lưu được', async (t) => {
  const id = t.records('__RECORD__')[0].id;
  await t.openRecord('__RECORD__', id);
  t.set(FIELD, 'ABC');
  await t.click('保存');
  t.equal(t.records('__RECORD__').find((r) => r.id === id)[FIELD], 'ABC');
});
