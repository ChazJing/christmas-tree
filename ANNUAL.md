# 2026 · 年度记忆

此分支为齐一的个人年度记忆网站，独立于 `main` 圣诞树版。原版 Pages 不需要修改。现在仅实现网站及服务端；域名切换另行安排。

## 使用方式

- 访问根地址查看3D记忆树。鼠标拖动、滚轮缩放，触屏拖动及双指缩放，也可使用底部的 ± 控制。
- 远景优先显示精选，逐级放大展示更多照片和信笺。电脑同时最多24张卡片，手机最多18张；如有更多，放大到最近级别用组间箭头继续浏览。点击照片或信笺可看高清图片及描述或完整文字。
- 按原有方式散开、聚合、全屏、隐藏界面、开启音乐及摄像头手势。没有访客上传、主题、留言、音乐替换入口。烟花文字由管理端维护。
- 左下角「管理」进入 /admin。仅管理员可写。管理端分图片（描述、精选、上传、删除）及文字（烟花祝语、信笺摘抄）。没有分类、出处、长文或外部投稿功能。
- 初次运行时自动导入原树17张照片，可自行删除或编辑；不会在重启或更新时重新导入。祝语、信笺初始为空，等作者填写。
- 源码内原17张图片、背景音乐及原项目许可已存在；服务器新增照片与文字只存在数据卷，不进入 Git 仓库。公开访问的站点内容并非私密相册，请只上传允许分享的素材。

## 本地运行（Node.js 24）

```sh
npm install --prefix annual
node scripts/build-annual.mjs
# 本地 HTTP 测试（上线必须使用 HTTPS 和 Secure cookie）
ADMIN_PASSWORD='自己设置至少12个字符的密码' COOKIE_SECURE=false node annual/server.mjs
```

访问 http://127.0.0.1:8082 。构建继续固定使用上游 Octy-10/xmas 的原版本；若已经有该版本源码，可使用 `UPSTREAM_DIR=/path/to/xmas node scripts/build-annual.mjs`。不要把密码写进源码或提交历史。

## Docker（供后续服务器部署）

```sh
cp .env.annual.example .env
# 编辑 .env，设置自己的 ADMIN_PASSWORD（至少12字符）
chmod 600 .env
docker compose -f compose.annual.yaml up -d --build
curl http://127.0.0.1:8082/api/health
```

此服务仅绑定 127.0.0.1:8082，与现有 8080 服务隔离；若端口已有占用，另行选择。数据存放在独立命名卷 annual2026_annual-data。不要 `down -v`，它会删除数据库及上传内容。备份请停新容器后备份完整数据卷，或使用 SQLite 一致性备份并连同媒体目录保存。服务器网络无法构建时可从 Actions 下载 annual2026-server-image，解压镜像并 `docker load`，再以 `up -d --no-build` 启动。

Nginx 以后仅调整目标域名对应的 vhost，将请求反代到此端口，转发原 Host 和 HTTPS 请求，client_max_body_size 至少 8m。验证旧网站备份、预览和 HTTPS 后再切换，暂不修改原目录、DNS 或证书。管理 cookie 默认 Secure、HttpOnly、SameSite=Strict；本地 HTTP 测试才临时禁用 Secure。

## 数据与性能

- 管理上传前在支持的浏览器里转 WebP，服务器以 sharp 验证并生成最长边 480px 的缩略图与 1600px 的高清 WebP，去除元数据。已压缩的原始图片不作为后台新增文件保存。单次上传限制 8 MiB；支持的格式由解码器确定。
- 照片描述最长160字符，烟花祝语60字符，信笺600字符；各自可管理多条，照片及全部文字各限制2000条，3D实际渲染数量受控。
- 烟花使用原第二页的发射、粒子扩散及衰减设计，并绘制进 WebGL 背景；小屏降低密度。
- 管理凭证只从服务器环境变量读取；登录令牌仅保存在服务进程内，8小时后过期，服务重启也会退出登录；登录失败有频率限制。
- 单元/集成验证：`node --test tests/annual-api.test.mjs`。浏览器检查见 `tests/annual-browser.py` 及 Actions。

## 致谢

沿用主仓库 [README.md](README.md) 的所有既有致谢及许可；烟花和管理界面参考 [ChazJing/yn2606-template](https://github.com/ChazJing/yn2606-template)。立体星星采用程序化圆角曲面建模，不引入第三方星星模型。音乐保持 HOYO-MiX《华灯星聚 Myriad of Lights》。仅在好友之间分享，不作商业用途。
