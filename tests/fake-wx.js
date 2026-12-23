// 只模拟数据层用到的 wx 接口：同步缓存和用户文件目录。
const clone = (value) => JSON.parse(JSON.stringify(value));

module.exports = function createFakeWx() {
  const storage = new Map();
  const files = new Set();
  const dirs = new Set();
  const fake = {
    storage,
    files,
    failCopyAt: 0,
    copyError: 'copyFile:fail',
    failSetStorage: false,
    env: { USER_DATA_PATH: 'wxfile://usr' },
    getStorageSync: (key) => (storage.has(key) ? clone(storage.get(key)) : ''),
    setStorageSync(key, value) {
      if (fake.failSetStorage) throw new Error('setStorageSync:fail');
      storage.set(key, clone(value));
    },
    removeStorageSync: (key) => storage.delete(key),
    getStorageInfoSync: () => ({ keys: [...storage.keys()] }),
    getFileSystemManager: () => ({
      accessSync(path) {
        if (!dirs.has(path)) throw new Error('no such directory');
      },
      mkdirSync: (path) => dirs.add(path),
      copyFile({ destPath, success, fail }) {
        fake.failCopyAt -= 1;
        if (fake.failCopyAt === 0) return fail({ errMsg: fake.copyError });
        files.add(destPath);
        return success();
      },
      unlink({ filePath, success, fail }) {
        return files.delete(filePath) ? success() : fail({ errMsg: 'unlink:fail' });
      },
    }),
  };
  return fake;
};
