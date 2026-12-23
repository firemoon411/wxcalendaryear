// 每天一篇日记，存储键为 diary:YYYY-MM-DD。
// 页面只通过这个模块读写数据，以后换成云存储时改这里即可。
const files = require('./media-files');

const ENTRY_PREFIX = 'diary:';
const DRAFT_PREFIX = 'draft:';

class QuotaError extends Error {
  constructor() {
    super('本机空间不足');
    this.name = 'QuotaError';
  }
}

function read(date) {
  return wx.getStorageSync(ENTRY_PREFIX + date) || null;
}

function fileNamesOf(media) {
  return media.reduce(
    (names, item) => names.concat(item.file, item.thumb || []),
    []
  );
}

function entryDates() {
  return wx
    .getStorageInfoSync()
    .keys.filter((key) => key.startsWith(ENTRY_PREFIX))
    .map((key) => key.slice(ENTRY_PREFIX.length));
}

function writtenDates(year) {
  return entryDates().filter((date) => date.startsWith(`${year}-`));
}

function usedBytes() {
  return entryDates().reduce((total, date) => {
    const entry = read(date);
    return total + (entry ? entry.media.reduce((sum, item) => sum + item.size, 0) : 0);
  }, 0);
}

// 返回给页面的媒体带有可直接展示的 src 和 poster。
function get(date) {
  const entry = read(date);
  if (!entry) return null;
  return {
    text: entry.text,
    media: entry.media.map((item) => ({
      ...item,
      src: files.pathOf(item.file),
      poster: item.thumb ? files.pathOf(item.thumb) : '',
    })),
  };
}

function isQuotaFailure(err) {
  return /maximum size|storage limit|exceed/i.test((err && err.errMsg) || '');
}

// media 里已保存的项带有 file；新选的项只有临时路径 src / poster。
// 顺序很重要：先复制新文件，再写日记，最后才删旧文件，任何一步失败都不会丢已有内容。
async function save(date, { text, media }) {
  const previous = read(date);
  const added = media.filter((item) => !item.file);
  const addedBytes = added.reduce((sum, item) => sum + item.size, 0);
  if (addedBytes > 0 && usedBytes() + addedBytes > files.QUOTA_BYTES) {
    throw new QuotaError();
  }

  const copied = [];
  const stored = [];
  try {
    if (added.length > 0) files.ensureDir();
    for (const item of media) {
      let { file, thumb = '' } = item;
      if (!file) {
        file = await files.copyIn(item.src, item.type === 'video' ? 'mp4' : 'jpg');
        copied.push(file);
        if (item.poster) {
          thumb = await files.copyIn(item.poster, 'jpg');
          copied.push(thumb);
        }
      }
      stored.push({ type: item.type, file, thumb, size: item.size, duration: item.duration });
    }
    wx.setStorageSync(ENTRY_PREFIX + date, { text, media: stored, updatedAt: Date.now() });
  } catch (err) {
    await files.remove(copied);
    throw isQuotaFailure(err) ? new QuotaError() : err;
  }

  if (previous) {
    const kept = fileNamesOf(stored);
    await files.remove(fileNamesOf(previous.media).filter((name) => !kept.includes(name)));
  }
}

async function remove(date) {
  const entry = read(date);
  if (!entry) return;
  wx.removeStorageSync(ENTRY_PREFIX + date);
  await files.remove(fileNamesOf(entry.media));
}

// 草稿只保留文字，用于编辑途中切到后台后小程序被微信回收的情况。
function getDraft(date) {
  return wx.getStorageSync(DRAFT_PREFIX + date) || '';
}

function setDraft(date, text) {
  wx.setStorageSync(DRAFT_PREFIX + date, text);
}

function clearDraft(date) {
  wx.removeStorageSync(DRAFT_PREFIX + date);
}

module.exports = {
  QuotaError,
  QUOTA_BYTES: files.QUOTA_BYTES,
  get,
  save,
  remove,
  writtenDates,
  usedBytes,
  getDraft,
  setDraft,
  clearDraft,
};
