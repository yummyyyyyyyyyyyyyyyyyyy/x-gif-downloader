# X 动图下载

在 X 帖子的动图上右键，选择 **下载 X 动图（GIF）**。扩展在浏览器本地把 X 用来播放动图的 MP4 转成可循环播放的 GIF，保存到浏览器的默认下载位置。普通照片和视频会跳过。

## 安装

1. 在 Chrome 或 Ego Lite 打开 `chrome://extensions`，在 Edge 打开 `edge://extensions`。
2. 启用 **开发者模式**，点击 **加载已解压的扩展程序**。
3. 选择包含 `manifest.json` 的 `x-gif-downloader` 文件夹。
4. 刷新已打开的 X 页面，再在 GIF 的画面上右键。

使用 Manifest V3，需要 Chromium 116 或更新版本。扩展的菜单项显示在 X 和 Twitter 页面，选择后才会识别本次右键点击的媒体。GIF 转换最长边为 640 像素，最多每秒 15 帧。较长的动图会降低帧率以保留完整时长。下载文件名为 `x-gif-媒体编号.gif`。

项目内含 MIT 许可的 [gifenc 1.0.3](https://github.com/mattdesl/gifenc)，可直接加载，无需构建或安装依赖。
