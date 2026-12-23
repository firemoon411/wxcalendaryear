const { todayKey, shiftKey, formatKey } = require('../../utils/date');
const store = require('../../utils/diary-store');

const PICK_COUNT = 9;
const MAX_VIDEO_SECONDS = 60;

function formatDuration(seconds) {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function forDisplay(item) {
  return {
    ...item,
    id: item.file || item.src,
    durationText: item.type === 'video' && item.duration ? formatDuration(item.duration) : '',
  };
}

function toMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(1);
}

function confirm(content, confirmText) {
  return new Promise((resolve) => {
    wx.showModal({
      content,
      confirmText,
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false),
    });
  });
}

Page({
  data: {
    date: '',
    title: {},
    exists: false,
    editing: false,
    dirty: false,
    text: '',
    media: [],
    usage: '',
    maxLength: 20000,
  },

  onLoad(query) {
    this.showDay(query.date || todayKey());
  },

  onShow() {
    this.inBackground = false;
  },

  // 选图片时也会触发 onHide，多存一次草稿没有影响。
  onHide() {
    this.inBackground = true;
    if (this.inputText !== this.data.text) store.setDraft(this.data.date, this.inputText);
  },

  // 用户自己返回说明已确认放弃修改；在后台被回收时要留住草稿。
  onUnload() {
    if (!this.inBackground) store.clearDraft(this.data.date);
  },

  showDay(date) {
    const entry = store.get(date);
    const draft = store.getDraft(date);
    const text = draft || (entry ? entry.text : '');
    this.inputText = text;
    this.setData({
      date,
      title: formatKey(date),
      exists: Boolean(entry),
      editing: !entry || Boolean(draft),
      text,
      media: entry ? entry.media.map(forDisplay) : [],
      usage: `${toMB(store.usedBytes())} / ${toMB(store.QUOTA_BYTES)} MB`,
    });
    this.setDirty(Boolean(draft));
    if (draft) wx.showToast({ title: '已恢复没保存的文字', icon: 'none' });
  },

  setDirty(dirty) {
    if (dirty === this.data.dirty) return;
    this.setData({ dirty });
    if (dirty) {
      wx.enableAlertBeforeUnload({ message: '修改还没保存，确定离开吗？' });
    } else {
      wx.disableAlertBeforeUnload();
    }
  },

  onPrevDay() {
    this.showDay(shiftKey(this.data.date, -1));
  },

  onNextDay() {
    this.showDay(shiftKey(this.data.date, 1));
  },

  onEdit() {
    this.setData({ editing: true });
  },

  // 输入时不回写 data.text，避免 setData 干扰光标和输入法。
  onInput(e) {
    this.inputText = e.detail.value;
    this.setDirty(true);
  },

  onAddMedia() {
    wx.chooseMedia({
      count: PICK_COUNT,
      mediaType: ['image', 'video'],
      sizeType: ['compressed'],
      maxDuration: MAX_VIDEO_SECONDS,
      success: (res) => {
        const picked = res.tempFiles.map((file) =>
          forDisplay({
            type: file.fileType || res.type,
            src: file.tempFilePath,
            poster: file.thumbTempFilePath || '',
            size: file.size,
            duration: file.duration || 0,
          })
        );
        this.setData({ media: this.data.media.concat(picked) });
        this.setDirty(true);
      },
      fail: (err) => {
        if (/cancel/.test(err.errMsg)) return;
        console.error('选择图片或视频失败', err);
        wx.showModal({
          title: '没能打开相册',
          content: /privacy/.test(err.errMsg)
            ? '需要先同意隐私保护指引，才能添加图片和视频。'
            : '请检查微信的相册和相机权限后再试。',
          showCancel: false,
        });
      },
    });
  },

  onRemoveMedia(e) {
    const { index } = e.currentTarget.dataset;
    this.setData({ media: this.data.media.filter((_, i) => i !== index) });
    this.setDirty(true);
  },

  onPreview(e) {
    wx.previewMedia({
      current: e.currentTarget.dataset.index,
      sources: this.data.media.map((item) => ({
        url: item.src,
        type: item.type,
        poster: item.poster,
      })),
      fail: (err) => {
        console.error('预览失败', err);
        wx.showToast({ title: '打不开这个文件', icon: 'none' });
      },
    });
  },

  async onSave() {
    if (this.saving) return;
    const { date, media } = this.data;
    const text = this.inputText;
    if (!text.trim() && media.length === 0) {
      wx.showToast({ title: '先写点内容再保存', icon: 'none' });
      return;
    }

    this.saving = true;
    wx.showLoading({ title: '保存中', mask: true });
    let failure = null;
    try {
      await store.save(date, { text, media });
    } catch (err) {
      failure = err;
    }
    wx.hideLoading();
    this.saving = false;

    if (failure) {
      console.error('保存日记失败', failure);
      wx.showModal({
        title: '没有保存成功',
        content:
          failure instanceof store.QuotaError
            ? `图片和视频在本机最多存 ${toMB(store.QUOTA_BYTES)} MB，空间不够了。请去掉一些再保存。`
            : '内容还在这一页，请稍后再试。',
        showCancel: false,
      });
      return;
    }
    store.clearDraft(date);
    this.showDay(date);
    wx.showToast({ title: '已保存' });
  },

  async onCancel() {
    if (this.data.dirty && !(await confirm('放弃这次的修改？', '放弃'))) return;
    store.clearDraft(this.data.date);
    this.showDay(this.data.date);
  },

  async onDelete() {
    if (!(await confirm('删除后无法恢复，图片和视频也会一起删除。', '删除'))) return;
    await store.remove(this.data.date);
    store.clearDraft(this.data.date);
    this.setDirty(false);
    wx.navigateBack();
  },
});
