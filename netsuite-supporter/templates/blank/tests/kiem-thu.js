test('Gửi form', async (t) => {
  await t.open('src/__KEY___sl.js');
  t.set('custpage_name', 'ABC');
  await t.click('送信');
  t.includes(t.screen(), 'ABC');
});
