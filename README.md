# 2026 · 年度记忆

**本分支是齐一的年度记忆服务器版。** 原圣诞树网页继续由 main 分支维护。

[年度版功能、管理、部署说明 → ANNUAL.md](ANNUAL.md)

以下保留原项目说明与致谢，原 Pages 构建方式仅供圣诞树版本参考。

这是基于 [Octy-10/xmas](https://github.com/Octy-10/xmas) 的圣诞树改编项目。仅供本人在好友之间分享，不作任何商业用途。

## 致谢

- 特别感谢原项目作者 [十月（Octy-10）](https://github.com/Octy-10)，感谢其开源分享的 WebGL 粒子圣诞树、贺卡、动画、交互和八音盒音乐等实现。原项目采用 [MIT License](LICENSE)，完整保留其版权声明。
- [React Bits Pro · Celebration Cursor](https://pro.reactbits.dev/docs/components/celebration-cursor)：彩纸光标效果的设计灵感。此处光标动画为独立实现，未使用或再分发 Pro 组件代码。
- [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 及 Hand Landmarker 模型：Apache License 2.0（原项目随附）。
- 字体：[Long Cang](https://fonts.google.com/specimen/Long+Cang)、[Pinyon Script](https://fonts.google.com/specimen/Pinyon+Script)、[Archivo](https://fonts.google.com/specimen/Archivo)、[Noto Sans SC](https://fonts.google.com/specimen/Noto+Sans+SC)（原项目字体子集），沿用 SIL Open Font License 1.1。各第三方许可全文见 [licenses/](licenses/)。
- 烟花祝语的楷体后备字体：[霞鹜文楷屏幕阅读版](https://github.com/lxgw/LxgwWenKai-Screen)（SIL OFL 1.1），网页分包来自 [chawyehsu/lxgw-wenkai-webfont](https://github.com/chawyehsu/lxgw-wenkai-webfont)（MIT，固定 1.7.0 版）；许可随构建产物提供。
- 原项目自带的八音盒曲目及贺卡仍可作为备用素材；原项目说明其曲目为公有领域圣诞曲的现场合成编配。
- 当前背景音乐：HOYO-MiX《华灯星聚 Myriad of Lights》（用户提供的音频经 AAC 压缩），音乐及相关版权归权利人所有。

## 构建与部署

Node.js 22+、Git；无需安装第三方 npm 依赖。

```sh
npm run build
npm run dev
```

首次构建会从上游取得固定版本 `88eda728a331e36deafcd5948e81aeb0ee06e4bd`（也可通过 `UPSTREAM_DIR` 指定该版本本地源码），然后叠加本仓库的改动，产生自包含的 `public/` 静态目录。浏览时不需要访问原仓库或后端接口。

GitHub Pages：在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，然后在 **Actions → Deploy Christmas tree to Pages** 手动运行工作流。也可以将 `public/` 部署到其他静态托管。仓库所在账号需满足 Pages 的可用性条件。

默认地址：`https://chazjing.github.io/christmas-tree/`（若账号配置了其他域名，以实际 Pages 地址为准）。

## 替换素材

将照片、视频、音乐放入 `content/media/`，修改 `content/config.json` 后重新构建。空照片列表及 null 音乐保留原项目的默认贺卡和八音盒。访客通过页面临时添加的照片/音乐与偏好仅保存在自己的浏览器，不上传，也不会随网站链接分享给其他人。

请注意，部署到网页的照片与音乐属于对外可访问的站点资源，请只放入有权分享的内容。
