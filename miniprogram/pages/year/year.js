const { todayKey, buildYear } = require('../../utils/date');
const store = require('../../utils/diary-store');

// 滚动定位时给吸顶的年份栏留出的高度（px）。
const HEADER_SPACE = 90;

Page({
  data: {
    year: 0,
    today: '',
    months: [],
    written: {},
    writtenCount: 0,
  },

  onLoad() {
    this.showYear(Number(todayKey().slice(0, 4)));
  },

  // 打开时直接停在本月，不用从一月往下翻。
  onReady() {
    wx.pageScrollTo({
      selector: `#month-${Number(todayKey().slice(5, 7))}`,
      offsetTop: -HEADER_SPACE,
      duration: 0,
    });
  },

  // 从日记页返回、或隔天重新打开时，刷新标记和“今天”。
  onShow() {
    this.refreshMarks(this.data.year);
  },

  showYear(year) {
    this.setData({ year, months: buildYear(year) });
    this.refreshMarks(year);
  },

  refreshMarks(year) {
    const dates = store.writtenDates(year);
    const written = {};
    dates.forEach((date) => {
      written[date] = true;
    });
    this.setData({ today: todayKey(), written, writtenCount: dates.length });
  },

  onPrevYear() {
    this.showYear(this.data.year - 1);
  },

  onNextYear() {
    this.showYear(this.data.year + 1);
  },

  // 事件绑在月份容器上，避免给 365 个格子各绑一次。
  onTapDay(e) {
    const { date } = e.target.dataset;
    if (date) this.openDay(date);
  },

  onTapToday() {
    this.openDay(todayKey());
  },

  openDay(date) {
    wx.navigateTo({ url: `/pages/day/day?date=${date}` });
  },
});
