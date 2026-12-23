const test = require('node:test');
const assert = require('node:assert/strict');
const createFakeWx = require('./fake-wx');
const store = require('../miniprogram/utils/diary-store');

const DATE = '2026-12-23';
const MB = 1024 * 1024;
const image = (size = MB) => ({ type: 'image', src: 'tmp/a.PNG', poster: '', size, duration: 0 });
const video = (size = MB) => ({ type: 'video', src: 'tmp/b.mp4', poster: 'tmp/b.jpg', size, duration: 12 });

test.beforeEach(() => {
  global.wx = createFakeWx();
});

test('保存后能读回文字、图片和视频', async () => {
  await store.save(DATE, { text: '你好', media: [image(), video()] });
  const entry = store.get(DATE);
  assert.equal(entry.text, '你好');
  assert.deepEqual(entry.media.map((item) => item.type), ['image', 'video']);
  assert.match(entry.media[0].src, /^wxfile:\/\/usr\/media\/.+\.png$/);
  for (const path of [entry.media[0].src, entry.media[1].src, entry.media[1].poster]) {
    assert.ok(wx.files.has(path));
  }
  assert.equal(store.usedBytes(), 2 * MB);
});

test('数据里不写入带平台前缀的路径', async () => {
  await store.save(DATE, { text: '', media: [video()] });
  assert.doesNotMatch(JSON.stringify(wx.storage.get(`diary:${DATE}`)), /wxfile|tmp\//);
});

test('再次保存时保留旧文件，只删掉被移除的', async () => {
  await store.save(DATE, { text: '', media: [image(), video()] });
  const [first, second] = store.get(DATE).media;
  await store.save(DATE, { text: '改', media: [first] });
  assert.deepEqual([...wx.files], [first.src]);
  assert.ok(!wx.files.has(second.src));
});

test('复制中途失败会回滚，原日记不变', async () => {
  await store.save(DATE, { text: '原文', media: [image()] });
  const before = store.get(DATE);
  wx.failCopyAt = 3;
  await assert.rejects(store.save(DATE, { text: '新', media: [image(), video()] }));
  assert.deepEqual(store.get(DATE), before);
  assert.deepEqual([...wx.files], [before.media[0].src]);
});

test('写入日记失败也会回滚新文件', async () => {
  wx.failSetStorage = true;
  await assert.rejects(store.save(DATE, { text: '新', media: [image()] }));
  assert.equal(wx.files.size, 0);
});

test('超过 200MB 时报空间不足，且不复制文件', async () => {
  await store.save('2026-12-22', { text: '', media: [video(150 * MB)] });
  const count = wx.files.size;
  await assert.rejects(store.save(DATE, { text: '', media: [video(51 * MB)] }), store.QuotaError);
  assert.equal(wx.files.size, count);
});

test('微信返回的容量错误也识别为空间不足', async () => {
  wx.failCopyAt = 1;
  wx.copyError = 'copyFile:fail the maximum size of the file storage limit is exceeded';
  await assert.rejects(store.save(DATE, { text: '', media: [image()] }), store.QuotaError);
});

test('删除日记会一起删除文件和年历标记', async () => {
  await store.save(DATE, { text: '', media: [video()] });
  await store.save('2025-01-01', { text: '去年', media: [] });
  assert.deepEqual(store.writtenDates(2026), [DATE]);
  await store.remove(DATE);
  assert.equal(store.get(DATE), null);
  assert.equal(wx.files.size, 0);
  assert.deepEqual(store.writtenDates(2026), []);
  assert.deepEqual(store.writtenDates(2025), ['2025-01-01']);
});

test('草稿不算作写过的日记', () => {
  store.setDraft(DATE, '写到一半');
  assert.equal(store.getDraft(DATE), '写到一半');
  assert.deepEqual(store.writtenDates(2026), []);
  store.clearDraft(DATE);
  assert.equal(store.getDraft(DATE), '');
});
