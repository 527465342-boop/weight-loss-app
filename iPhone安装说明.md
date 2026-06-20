# 苹果手机安装说明

## 重要说明

苹果手机不能把电脑里的本地 `index.html` 直接安装成真正的桌面 App。
正确做法是：把这个小程序上传成一个 HTTPS 网页，然后在 iPhone 的 Safari 里“添加到主屏幕”。

## 免费推荐方法：GitHub Pages

1. 打开 https://github.com 并登录/注册
2. 新建仓库，例如 `weight-loss-app`
3. 上传本文件夹内的所有文件：
   - index.html
   - app.js
   - styles.css
   - manifest.json
   - service-worker.js
   - icon-192.png
   - icon-512.png
   - apple-touch-icon.png
   - README.md
4. 进入仓库 Settings → Pages
5. Source 选择 `Deploy from a branch`
6. Branch 选择 `main`，目录选择 `/root`
7. 保存后等待 1-3 分钟
8. GitHub 会给你一个网址，类似：
   `https://你的用户名.github.io/weight-loss-app/`

## 在 iPhone 上添加到桌面

1. 用 iPhone 打开 Safari
2. 输入上面 GitHub Pages 网址
3. 点底部分享按钮
4. 选择“添加到主屏幕”
5. 名称可以写“减肥监督”
6. 如果看到“作为 Web App 打开 / Open as Web App”，保持开启
7. 点“添加”

以后你就可以像打开 App 一样打开它。

## 数据提醒

- 电脑浏览器里的数据不会自动同步到 iPhone。
- iPhone 上安装后，是新的本地数据。
- 你可以在电脑旧版本里“导出数据”，再在手机网页里“导入数据”。
- 如果以后清理 Safari 网站数据，记录可能会被删除，请定期导出备份。
