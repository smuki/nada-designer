# 字体一致性截图回归（四套 UI 库 × 设计态/展示态）

> 基线时间：2026-12-01
> 采集方式：headless Edge + CDP 读取**实际计算样式**并截图（脚本：[scripts/font-regression.mjs](../../scripts/font-regression.mjs)）

## 1. 回归范围

| 维度 | 取值 |
| --- | --- |
| UI 库 | ant-design-vue / element-plus / naive-ui / tdesign-vue-next |
| 页面 | 设计态：`/<ui>/designer/readonly`；展示态：`/<ui>/builder/basic` |
| 采集元素 | 根容器（`.ep-designer-main` / `.ep-builder-main`）、表单标签、表单控件、属性面板文字 |
| 采集属性 | `font-family` / `font-size` / `line-height` / 标签高度 / 标签右内边距 |

## 2. 基线结果

统一目标：字体族 = `--ep-font-family`（系统字体栈）、字号 = 14px、行高 = 22px、标签右内边距 = 12px。

| UI 库 | 页面 | 根容器字体族 | 根字号/行高 | 标签字号/行高 | 标签右内边距 | 标签高度 |
| --- | --- | --- | --- | --- | --- | --- |
| antd | 设计态 | ✅ `--ep-font-family` | 14 / 22 | 14 / 22 | 12 | 32* |
| antd | 展示态 | ✅ | 14 / 22 | 14 / 22 | 12 | 32* |
| element-plus | 设计态 | ✅ | 14 / 22 | 14 / 22 | 12 | 22 |
| element-plus | 展示态 | ✅ | 14 / 22 | 14 / 22 | 12 | 22 |
| naive-ui | 设计态 | ✅ | 14 / 22 | 14 / 22 | 12 | 22 |
| naive-ui | 展示态 | ✅ | 14 / 22 | 14 / 22 | 12 | 22 |
| tdesign | 设计态 | ✅ | 14 / 22 | 14 / 22 | 12 | 22 |
| tdesign | 展示态 | ✅ | 14 / 22 | 14 / 22 | 12 | 22 |

结论：**四套库、两种形态下，设计器外壳与表单标签的字体族 / 字号 / 行高 / 标签右间距已一致**。

`*` antd 标签高度 32px 是 antd 表单行内对齐策略（`label` 高度 = 控件高度），字体本身（字号/行高/字体族）已对齐；如需像素级统一可再覆盖，但可能影响 antd label 与控件的垂直对齐，暂保留。

## 3. 仍存在的非字体差异（记录，不在字体统一范围）

| 项 | 现状 |
| --- | --- |
| 控件高度 | element-plus 内容区 30px、naive-ui 34px、antd / tdesign 32px（各库尺寸 token 决定） |
| 控件内 line-height | 由各库输入框尺寸 token 决定（antd/td 22、el 14、naive 34） |
| 冒号 | antd / tdesign 默认显示，element-plus / naive-ui 不显示（配置项差异） |
| `html/body` | 字体族与基础字号仍由宿主页面决定（示例页 body 为 `sans-serif 16px`） |

## 4. 如何复跑

```bash
# 1) 启动 examples dev server（默认 9980）
pnpm dev

# 2) 启动 headless Edge 并开启 CDP（9223）
msedge.exe --headless=new --remote-debugging-port=9223 \
  --user-data-dir=./.tmp-edge-profile --window-size=1600,1000 about:blank

# 3) 采集（脚本仅依赖 Node 内置 fetch / WebSocket，无额外依赖）
node scripts/font-regression.mjs
```

产物：

- `font-metrics.json`：8 个页面的计算样式明细
- `shots/<ui>-<designer|builder>.png`：对应截图
