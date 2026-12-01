# 字体一致性审计（设计器 / 画布 / Builder）

> 状态：**P0 / P1 / P2 已实施；四套库 × 设计态/展示态截图回归已完成**
> 基线版本：`1.1.22` 之后（工作区含「文字字号变量化」未提交改动）
> 范围：设计器 UI、画布内表单控件（antd / element-plus / naive-ui / tdesign）、EBuilder、预览弹窗、Monaco、图标

## 0. 结论摘要

1. **设计器自身 UI** 的文字字号已收敛到 `--ep-text-sm/md/lg`（12/14/16px），但**字体族没有统一入口**（继承宿主），且**图标字号是独立硬编码**，不随文本变量缩放。
2. **画布内表单控件**完全使用各 UI 库的默认字体 token。四套库的 `font-family` / `line-height` / 控件高度 / 标签间距都不同，同一份 JSON 在四套库下**视觉不可能自然一致**。
3. **EBuilder / 预览**没有自身的字体设置，完全继承宿主 + UI 库，因此与设计器画布表现一致，但目前同样没有"一处配置、四处生效"的入口。
4. 可以说：**字号基准一致（14px）**，但**字形（字体族）、行高、图标比例、控件尺寸不一致**。

## 1. 字体来源盘点

| 层 | 来源文件 | font-family | font-size | line-height |
| --- | --- | --- | --- | --- |
| 设计器外壳 | `packages/core/src/theme/base.less` | **未设置**，继承宿主；仅图标字体强制 `nada-iconfont` | `--ep-text-sm:12px` / `--ep-text-md:14px` / `--ep-text-lg:16px`；根容器 `.ep-designer-main` = `var(--ep-text-md)` | 未显式设置 |
| 设计器图标 | `iconfont` / UnoCSS 任意值 | `nada-iconfont` | **16px**（面板/折叠区图标）、**12px**（折叠箭头）、**20px**（活动栏/工具栏图标）、`1em`（iconfont 基类） | — |
| Monaco 编辑器 | `packages/ui-kit/panel-ui/src/components/MonacoEditor/index.vue` | Monaco 默认等宽（Consolas / Courier New） | Monaco 默认 14px（未显式配置） | — |
| antd 表单 | `ant-design-vue` seed token | `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, …` | 14px | 约 22px（官方 token 1.5714） |
| element-plus | `element-plus/dist/index.css` | `"Helvetica Neue", Helvetica, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", …` | `--el-font-size-base: 14px` | `--el-font-line-height-primary: 24px` |
| naive-ui | `naive-ui` common theme | `v-sans, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", …` | `fontSize: 14px` | `1.6` |
| tdesign | `tdesign-vue-next/es/style/index.css` | `PingFang SC, Microsoft YaHei, Arial Regular` | `--td-font-size-body-medium: 14px` | `--td-line-height-body-medium: 22px` |
| EBuilder | `packages/core/src/components/builder/src/builder.vue` | 未设置，继承宿主 | 未设置，继承/UI 库 | 未设置 |
| 预览弹窗 | 复用 EBuilder / 表单组件 | 同上 | 同上 | 同上 |

## 2. 不一致清单

### P0（影响整体观感，建议先改）

1. **四套 UI 库的 font-family 不同**
   - antd 以系统字体（`-apple-system`/`Segoe UI`）优先；
   - element-plus 以 `Helvetica Neue` 优先；
   - naive-ui 是 `v-sans` + 系统字体栈；
   - tdesign 只有 `PingFang SC / Microsoft YaHei / Arial`。
   - 后果：同一份 JSON，在四套库下**字形、字宽、数字/英文观感不同**。

2. **四套库的 line-height 不同**
   - antd ≈22px、element-plus 24px、naive-ui 1.6（≈22.4px）、tdesign 22px；
   - 后果：标签与输入框的垂直居中、表单项高度、密集表单的行距不同。

3. **设计器外壳与画布控件的字体族不同**
   - 设计器外壳继承宿主 `body`（或宿主页面字体），画布控件强制各自 UI 库字体栈；
   - 后果：工具栏/面板文字与画布字段文字在同一屏内**字形不一致**（中文场景不明显，数字/英文明显）。

4. **图标字号固定，不跟随文本变量**
   - 图标 16px / 12px / 20px 写死；文字已经是 `--ep-text-sm/md/lg`；
   - 宿主调整字号后，图标与文字比例失衡（如 `--ep-text-md: 13px` 时，16px 图标显得偏大）。

### P1（控件尺寸/间距差异，字体相关）

5. 表单标签/控件尺寸与间距不一致（此前实测）：
   - 标签高度：antd/el/tdesign 32px，naive-ui 26px；
   - 控件高度：naive-ui 34px，其余 32px；
   - 表单项间距：antd 24px、el 18px、naive-ui 0（反馈区另加 24+4px）、tdesign 24px（设计器内"最后一个表单项"问题已用 CSS 修复）；
   - 冒号：antd / tdesign 有，element-plus / naive-ui 无；
   - 标签右内边距：antd 0、el/naive 12px、tdesign 24px（设计器内已 override 为 12px）。
6. tdesign 标签字号 14px 但行高 22px，与 element-plus 的 24px 不同 → 同字号下基线略有差异。
7. Monaco 源码/脚本编辑器字体（等宽 14px）与设计器 UI 字体族不同，且**不随 `--ep-text-*` 变化**（属功能面板，可接受，但应在文档说明）。
8. UnoCSS 任意值图标类（`text-16px`、`text-[20px]`）与 CSS 中 `font-size:16px` / `12px` 的 iconfont 仍为硬编码（图标族）。

### P2（接入成本）

9. EBuilder 没有字体/字号入口，宿主需要分别设置四套 UI 库主题才能对齐；跨库渲染同一页面成本高。
10. 主题变量目前只定义在 `:root`；若宿主在容器上覆盖 `--ep-text-*`，Teleport 出去的 Modal/Message 等弹层可能不受影响（需逐项验证）。

## 3. 统一方案建议

### 3.1 目标规范（canonical tokens）

| Token | 值 | 用途 |
| --- | --- | --- |
| `--ep-font-family` | `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "PingFang SC", "Microsoft YaHei", Arial, sans-serif` | 设计器外壳 + 画布控件 + Builder 统一字体族（宿主可覆盖） |
| `--ep-text-sm/md/lg` | 12 / 14 / 16px（保持现状） | 文本字号 |
| `--ep-line-height` | 22px | 正文/控件行高 |
| `--ep-line-height-lg` | 24px | 标题行高 |
| `--ep-icon-sm` | `calc(var(--ep-text-sm) + 0px)`（12px） | 小图标（箭头等） |
| `--ep-icon-md` | `calc(var(--ep-text-md) + 2px)`（16px） | 面板/折叠区图标 |
| `--ep-icon-lg` | `calc(var(--ep-text-lg) + 4px)`（20px） | 活动栏/工具栏大图标 |

图标映射：

| 现硬编码 | 替换为 |
| --- | --- |
| 12px（折叠箭头） | `var(--ep-icon-sm)` |
| 16px（面板/候选列表图标） | `var(--ep-icon-md)` |
| 20px（活动栏/工具栏图标） | `var(--ep-icon-lg)` |
| `1em`（iconfont 基类） | 保持 |

### 3.2 各层落地方式

1. **设计器外壳**：`base.less` 增加 `--ep-font-family` / 行高变量；`.ep-designer-main` 设置 `font-family: var(--ep-font-family); line-height: var(--ep-line-height)`；图标硬编码替换为 `--ep-icon-*`。
2. **EBuilder**：`.ep-builder-main` 同样应用 `font-family` / `line-height`（让"展示"与"设计"一致）。
3. **画布 UI 库控件**（按可实现性分两类）：
   - **CSS 变量可覆盖**：element-plus（`--el-font-family` / `--el-font-size-base` / `--el-font-line-height-primary`）、tdesign（`--td-font-family` / `--td-font-size-body-medium` / `--td-line-height-body-medium`）——在设计器/Builder 根容器上定义这些变量即可被组件继承；
   - **需要 Provider**：antd（CSS-in-JS token）、naive-ui（`NConfigProvider` themeOverrides）。建议在适配包导出帮助函数：
     ```ts
     createDesignerFontTheme({ fontSize: 14, lineHeight: 22, fontFamily })
     // antd: { token: { fontFamily, fontSize, lineHeight } }
     // naive: { common: { fontFamily, fontSize, lineHeight } }
     ```
     宿主用对应 `ConfigProvider` / `NConfigProvider` 包裹即可。
4. **Monaco**（可选）：把等宽字体 / 字号也纳入主题（通过 `props.config` 传入 `fontFamily`/`fontSize`），或在文档中说明"编辑器固定等宽字体"。

### 3.3 验收标准

- 同一份 schema 在四套库的设计态、展示态下：字体族一致、字号 14、行高 22；标签基线与控件垂直居中误差 ≤ 1px；
- 宿主覆盖 `--ep-text-md` / `--ep-font-family` 时：设计器 UI、画布控件、Builder 同步生效；图标按比例缩放；
- 提供截图对比：4 库 × 设计态 / 展示态（antd / element-plus / naive-ui / tdesign）。

## 4. 实施计划（建议）

| 阶段 | 内容 | 预估 |
| --- | --- | --- |
| P0 | `--ep-font-family` / 行高 / 图标变量 + 设计器 & Builder 根应用 + 图标硬编码替换 + 文档 | 约 0.5 天 |
| P1 | element-plus / tdesign 容器级变量覆盖；antd / naive-ui 提供 `createDesignerFontTheme` 帮助函数与文档；跨库视觉回归 | 约 1 天 |
| P2 | Teleport 弹层字体继承、Monaco 字体接入、截图回归脚本 | 约 0.5 天 |

> 风险：antd / naive-ui 无法纯 CSS 覆盖 token，必须由宿主 Provider 参与；若要做到"完全不改宿主"，只能在设计器内部再包一层 Provider（会让宿主主题覆盖变复杂）。建议采用"设计器提供变量 + 帮助函数 + 文档"的方式。

## 5. 现状记录

- 已完成（未提交）：设计器剩余文字字号硬编码收敛到 `--ep-text-sm/md/lg`（componentPicker / 折叠面板 / tooltip / header 等）。
- **P0 已实施**：新增 `--ep-font-family` / `--ep-line-height(-lg)` / `--ep-icon-sm/md/lg`；设计器与 Builder 根节点统一字体族与行高；图标硬编码（12/16/20px、UnoCSS 任意值）全部改为 `--ep-icon-*`。
- **P1 已实施**：element-plus / tdesign 适配包内置容器级字体变量覆盖；antd / naive-ui 导出 `createDesignerFontTheme()`（读取 `--ep-*`，支持覆盖）。
- **P2 已实施**：Teleport 弹层（Modal / Tooltip）字体继承、Monaco 等宽字体 token。
- **截图回归已完成**：四套库 × 设计态/展示态的字体族、字号、行高、标签右间距已一致（详见 specs/font-regression/README.md）；仅剩 antd 标签高度 32px、各库控件尺寸/冒号等非字体差异。
- 跨库表单布局 props 已归一化（`labelPlacement` / `label-position` 优先）：修复 tdesign 只读 `labelAlign: 'left'` 导致标签位置与其它库不一致。
