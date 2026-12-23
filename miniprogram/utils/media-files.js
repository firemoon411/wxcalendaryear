// 图片和视频存在小程序的“本地用户文件”目录。
// 日记里只记文件名：USER_DATA_PATH 的前缀在不同平台上不一样，不能写进数据。

// 微信对每个小程序的本地缓存文件与本地用户文件合计限制为 200MB。
const QUOTA_BYTES = 200 * 1024 * 1024;

let sequence = 0;

function dir() {
  return `${wx.env.USER_DATA_PATH}/media`;
}

function pathOf(fileName) {
  return `${dir()}/${fileName}`;
}

function ensureDir() {
  const fs = wx.getFileSystemManager();
  try {
    fs.accessSync(dir());
  } catch (err) {
    fs.mkdirSync(dir(), true);
  }
}

function newFileName(tempPath, fallbackExt) {
  const match = /\.([a-z0-9]+)$/i.exec(tempPath);
  sequence += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `${Date.now()}-${sequence}-${random}.${match ? match[1].toLowerCase() : fallbackExt}`;
}

// 用复制而不是移动：保存中途失败时，编辑页里的临时文件仍然可用，可以重试。
function copyIn(tempPath, fallbackExt) {
  const fileName = newFileName(tempPath, fallbackExt);
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().copyFile({
      srcPath: tempPath,
      destPath: pathOf(fileName),
      success: () => resolve(fileName),
      fail: reject,
    });
  });
}

function remove(fileNames) {
  const fs = wx.getFileSystemManager();
  return Promise.all(
    fileNames.map(
      (fileName) =>
        new Promise((resolve) => {
          fs.unlink({
            filePath: pathOf(fileName),
            success: resolve,
            fail: (err) => {
              console.warn('删除媒体文件失败', fileName, err);
              resolve();
            },
          });
        })
    )
  );
}

module.exports = { QUOTA_BYTES, pathOf, ensureDir, copyIn, remove };
