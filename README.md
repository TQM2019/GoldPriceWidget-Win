# GoldPriceWidget Windows - 黄金价格桌面小组件

Windows 黄金价格实时监控桌面小组件，Python + tkinter 实现，支持打包为 EXE。

![Platform](https://img.shields.io/badge/Platform-Windows%2010%2B-blue)
![Language](https://img.shields.io/badge/Language-Python-3776AB)
![License](https://img.shields.io/badge/License-MIT-green)

## 功能

- 实时显示黄金价格（人民币/克）
- 自动获取美元兑人民币汇率（Frankfurter API）
- 价格涨跌趋势（▲ 涨 / ▼ 跌）
- 60秒自动刷新
- 实时价格走势图
- 自定义无边框窗口（鼠标悬停顶部显示标题栏）
- 窗口置顶、拖拽移动、最小化/最大化

## 截图

深色主题 UI，包含：
- 价格卡片：当前价格、最高/最低价、涨跌幅
- 走势图：实时价格曲线
- 状态栏：连接状态、更新时间

## 安装

### 方式一：直接运行

```bash
# 安装依赖
pip install -r requirements.txt

# 运行
python gold_price_widget.py
```

### 方式二：双击启动

双击 `run.bat` 或 `start.bat`。

### 方式三：打包为 EXE

```bash
pip install -r requirements.txt
build.bat
```

生成的 `GoldPriceWidget.exe` 位于 `dist/` 目录。

## 使用

| 操作 | 说明 |
|------|------|
| 鼠标悬停顶部 | 显示标题栏 |
| 点击 📌 | 切换窗口置顶 |
| 点击 🔄 | 手动刷新价格 |
| 拖拽标题栏 | 移动窗口 |
| 点击 — | 最小化 |
| 点击 □ | 最大化/还原 |
| 点击 ✕ | 关闭 |

## 数据来源

| 数据 | API |
|------|-----|
| 黄金价格 | 金投网 (jijinhao.com) |
| 汇率 | Frankfurter API |

## 系统要求

- Windows 10+
- Python 3.7+（直接运行时需要）

## 相关项目

| 平台 | 项目 | 说明 |
|------|------|------|
| macOS | [GoldPriceWidgetApp](https://github.com/TQM2019/GoldPriceWidgetApp) | WidgetKit 系统小组件 - 支持通知中心和单位切换 |
| macOS | [GoldPriceWidget](https://github.com/TQM2019/GoldPriceWidget) | 菜单栏版本 - 轻量状态栏监控 |
| Windows | [GoldPriceWidget-Win](https://github.com/TQM2019/GoldPriceWidget-Win) | 当前项目 - Python + tkinter |

## License

MIT License
