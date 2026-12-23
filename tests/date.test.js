const test = require('node:test');
const assert = require('node:assert/strict');
const { buildYear, formatKey, shiftKey } = require('../miniprogram/utils/date');

test('闰年二月有 29 天，全年 366 天', () => {
  const months = buildYear(2028);
  assert.equal(months[1].days.length, 29);
  assert.equal(months.reduce((sum, month) => sum + month.days.length, 0), 366);
});

test('每周从周一开始排列', () => {
  const months = buildYear(2026);
  assert.equal(months[0].blanks, 3); // 2026-01-01 是周四
  assert.equal(months[1].blanks, 6); // 2026-02-01 是周日
  assert.equal(months[5].blanks, 0); // 2026-06-01 是周一
  assert.equal(months[0].days[8].key, '2026-01-09');
});

test('前后一天可以跨年', () => {
  assert.equal(shiftKey('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftKey('2028-03-01', -1), '2028-02-29');
});

test('日期标题', () => {
  assert.deepEqual(formatKey('2026-12-23'), {
    year: '2026年',
    date: '12月23日',
    weekday: '星期三',
  });
});
