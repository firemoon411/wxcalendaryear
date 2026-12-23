const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function pad(n) {
  return String(n).padStart(2, '0');
}

// 日期统一用本地时区的 YYYY-MM-DD 字符串表示，避免 UTC 换算差一天。
function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function todayKey() {
  return toKey(new Date());
}

function shiftKey(key, days) {
  const date = parseKey(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

function formatKey(key) {
  const date = parseKey(key);
  return {
    year: `${date.getFullYear()}年`,
    date: `${date.getMonth() + 1}月${date.getDate()}日`,
    weekday: `星期${WEEKDAYS[date.getDay()]}`,
  };
}

// 每周从周一开始；blanks 是每月 1 日之前要空出的格子数。
function buildYear(year) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const dayCount = new Date(year, month, 0).getDate();
    return {
      month,
      blanks: (new Date(year, index, 1).getDay() + 6) % 7,
      days: Array.from({ length: dayCount }, (__, i) => ({
        day: i + 1,
        key: `${year}-${pad(month)}-${pad(i + 1)}`,
      })),
    };
  });
}

module.exports = { todayKey, toKey, shiftKey, formatKey, buildYear };
