# wxcalendaryear

以年历为首页的微信日记小程序。点年历上的任意一天，就能写或查看当天的日记，支持文字、图片和视频。

## 运行

1. 安装[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。
2. 选择“导入项目”，目录选本仓库根目录。
3. `project.config.json` 里的 AppID 是测试号占位，真机预览和发布前请换成自己的 AppID。

基础库需要 2.12.0 或以上。没有第三方依赖，不用安装 npm 包。

数据层测试（需要 Node.js 22 或以上）：

```sh
npm test
```

## 发布前要做的事

在微信公众平台后台的“用户隐私保护指引”里声明“收集你选中的照片或视频信息”，这是 `wx.chooseMedia` 对应的信息类型（[官方说明](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/miniprogram-intro.html)）。

## 数据存在哪里

| 内容 | 位置 | 微信的上限 |
| --- | --- | --- |
| 日记文字和媒体清单 | 本地缓存，键为 `diary:YYYY-MM-DD` | 共 [10MB](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/storage.html) |
| 图片和视频文件 | 本地用户文件，`USER_DATA_PATH/media/` | 共 [200MB](https://developers.weixin.qq.com/miniprogram/en/dev/framework/ability/file-system.html) |

数据只在当前手机上，删除小程序或换手机后无法找回。页面只通过 `miniprogram/utils/diary-store.js` 读写日记，以后改用云存储时替换这一层。

## 目录

```
miniprogram/
  pages/year/   年历首页
  pages/day/    当天日记：查看、编辑、删除
  utils/        日期计算、日记读写、媒体文件
tests/          日期和数据层的测试
```
