# 金价看板 Android 1.1 试用版

基于 https://github.com/TQM2019/GoldPriceWidget-Win 2.1.2。包名 com.tqm.goldboard，minSdk 26，targetSdk 34。使用系统 WebView，建议更新至新版本。只声明网络权限。应用数据保存在本地，卸载将清除记录。银行报价为京东金融渠道，仅供参考。

在应用内点「设置 → 添加到桌面」，按提示确认。若无弹窗，从桌面安卓小部件列表添加「金价看板 · 国内金」。3×2 组件读取国内 Au99.99，显示月日及北京时间。点上方打开应用，点下方手动刷新。每 30 分钟请求系统调度一次，省电策略可能推迟更新。应用内提醒仅供前台使用。没有后台通知或 CSV 导出。

## 构建

在本目录使用 Python 3.9 或以上及 cryptography 库。无需联网下载 Android SDK。本项目采用自定义打包脚本，不是 Gradle 工程。app.py 定义 Android 入口、网络和组件，dex.py 写入字节码，resources.py 生成二进制清单及资源。page.py 将 assets 中的原始界面、mobile.js 与 mobile.css 合成为单页。package.py 使用本地签名生成 APK。

```sh
python3 -m pip install cryptography
python3 page.py
node --check full.js
node logic.cjs
python3 package.py GoldBoard.apk
python3 verify.py GoldBoard.apk
```

第一次构建会生成 signing.pem，请私下保管，之后使用同一密钥签名升级。源码包不含已交付 APK 的签名私钥。新生成的签名无法直接覆盖不同签名的安装包。不要为试装而卸载含有重要持仓记录的版本。

## 验证范围

logic.cjs 使用模拟数据测试价格、单位、持仓、提醒与断网缓存。verify.py 检查 APK v2 签名、摘要、资源对齐、XML 结构和部分 DEX 结构。test.cjs 是可选的 Chrome 页面测试，需 Playwright 及 Google Chrome。尚未在小米 18 上验证安装、联网、桌面布局与后台调度。
