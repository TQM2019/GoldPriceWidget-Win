# GoldPriceWidget Windows - 黄金价格桌面小组件

Windows 平台黄金价格实时监控小组件，使用 Python + tkinter 构建，支持自定义无边框窗口。

## 功能特性

- 实时显示黄金价格（人民币/克）
- 自动获取美元兑人民币汇率
- 价格涨跌趋势箭头显示
- 60秒自动刷新
- 实时价格走势图
- 自定义无边框窗口（自动隐藏标题栏）
- 窗口置顶功能
- 最小化/最大化/关闭按钮

## 预览

深色主题 UI，包含价格卡片、走势图、状态栏等组件。

## 安装

### 方法一：直接运行

1. 安装 Python 3.7+
2. 安装依赖：
```bash
pip install -r requirements.txt
```
3. 运行：
```bash
python gold_price_widget.py
```

### 方法二：使用快捷脚本

双击 `run.bat` 或 `start.bat` 运行。

### 方法三：打包为 EXE

1. 安装依赖：
```bash
pip install -r requirements.txt
```
2. 执行打包：
```bash
build.bat
```
3. 生成的 `GoldPriceWidget.exe` 在 `dist/` 目录中

## 使用说明

- 鼠标悬停窗口顶部可显示标题栏
- 点击📌按钮可切换窗口置顶
- 点击🔄按钮可手动刷新价格
- 支持拖拽窗口移动

## 数据来源

- 黄金价格：金投网 API
- 汇率数据：Frankfurter API

## 系统要求

- Windows 10+
- Python 3.7+

## License

MIT License
