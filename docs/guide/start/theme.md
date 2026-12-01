# 自定义主题<span style="font-size:16px">v0.9.11</span>

:::tip 国际化
`nadaDesigner` 默认提供一套CSS 变量，方便使用者覆盖样式。

注：本部分文档仅定制设计器主题，不包含UI，UI组件主题定制请自行参照UI文档

:::

## 通过 CSS 变量设置

CSS 变量是一个非常有用的功能，几乎所有浏览器都支持。

你可以直接在全局样式中直接覆盖默认变量名称，比如：

像这样，新建一个 `styles/common-vars.css`文件:

```css
:root {
  --ep-primary: #98f;
}
```

在 Nada Designer 的样式之后导入它

```tsx
// main.ts
import "nada-designer/dist/style.css";
import './styles/common-vars.css'
```

 ![](/theme.jpg)

## 字体统一（字号 / 字体族 / 行高 / 图标）

设计器自身文字、行高与图标大小都已收敛到 CSS 变量，调用端覆盖即可统一：

```css
.ep-designer-container {
  --ep-font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
  --ep-text-sm: 12px;
  --ep-text-md: 14px;
  --ep-text-lg: 16px;
  --ep-line-height: 22px;
  --ep-line-height-lg: 24px;
  --ep-icon-sm: calc(var(--ep-text-sm) + 0px);  /* 12px */
  --ep-icon-md: calc(var(--ep-text-md) + 2px);  /* 16px */
  --ep-icon-lg: calc(var(--ep-text-lg) + 4px);  /* 20px */
}
```

注意：

- 字体族：`--ep-font-family` 控制设计器与 Builder 根节点（图标字体除外），可整体覆盖；
- 行高：`--ep-line-height`（正文/控件）与 `--ep-line-height-lg`（标题）；
- 图标：`--ep-icon-sm/md/lg` 基于文字变量计算，会随字号等比缩放；
- 画布内的表单控件属于 UI 组件库，字号/字体/行高需在对应 UI 库主题中设置（见下方「UI组件主题定制」）。

### 画布内表单控件（跨 UI 库）

设计器外壳与画布控件要完全一致，需要让对应 UI 库也使用同一套字体 token：

| UI 库 | 方式 |
| --- | --- |
| element-plus / tdesign | 适配包已内置容器级变量覆盖（跟随 `--ep-font-family` / `--ep-text-md` / `--ep-line-height`），无需额外配置 |
| ant-design-vue | `<ConfigProvider :theme="createDesignerFontTheme()">` |
| naive-ui | `<n-config-provider :theme-overrides="createDesignerFontTheme()">` |

```ts
// antd
import { createDesignerFontTheme } from 'nada-designer-antd';
// naive-ui
import { createDesignerFontTheme } from 'nada-designer-naive-ui';

// 可传入覆盖（默认读取 --ep-* 变量，读不到时用默认值）
const theme = createDesignerFontTheme({ fontSize: 13 });
```

> 组件库 Provider 只作用于其包裹的组件；`html/body` 的字体族与基础字号仍需宿主自行设置。
## UI组件主题定制

> 参照上面方案，仅完成nadaDesigner 设计器主题定制，UI组件主题还需要参照UI官方文档完成主题

### Element Plus
[主题 | Element Plus (element-plus.org)](https://element-plus.org/zh-CN/guide/theming.html)

### Ant Design Vue

[定制主题 - Ant Design Vue (antdv.com)](https://www.antdv.com/docs/vue/customize-theme-cn)

### Naive UI

[调整主题 - Naive UI](https://www.naiveui.com/zh-CN/os-theme/docs/customize-theme)

### TDesign Vue Next

> 通过 CSS 变量定制，覆盖 --td-* 设计令牌即可

[主题定制 | TDesign Vue Next (tdesign.tencent.com)](https://tdesign.tencent.com/vue-next/customize-theme)

## css变量

```
  // 字体
  --ep-font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
  // 字体大小
  --ep-text-sm: 12px;
  --ep-text-md: 14px;
  --ep-text-lg: 16px;
  // 行高
  --ep-line-height: 22px;
  --ep-line-height-lg: 24px;
  // 图标大小（随文字变量缩放）
  --ep-icon-sm: calc(var(--ep-text-sm) + 0px);
  --ep-icon-md: calc(var(--ep-text-md) + 2px);
  --ep-icon-lg: calc(var(--ep-text-lg) + 4px);
  // 等宽字体（Monaco 源码 / 脚本编辑器）
  --ep-font-family-mono: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  --ep-editor-font-size: 13px;
  // 圆角
  --ep-radius: 6px;
  /* 背景与前景色 */
  --ep-background: oklch(1 0 0);
  --ep-foreground: oklch(0.141 0.005 285.823);
  /* 主色调 */
  --ep-primary: oklch(0.623 0.214 259.815);
  /* 浅紫色前景 */
  --ep-primary-foreground: oklch(0.97 0.014 254.604);
  /* 辅助色调 */
  --ep-secondary: oklch(0.967 0.001 286.375);
  --ep-secondary-foreground: oklch(0.21 0.006 285.885);
  /* 柔和色调 */
  --ep-muted: oklch(0.967 0.001 286.375);
  /* 柔和色调前景 */
  --ep-muted-foreground: oklch(0.552 0.016 285.938);
  /* 警示色调 */
  --ep-destructive: oklch(0.577 0.245 27.325);
  /* 边框与分隔线 */
  --ep-border: oklch(0.92 0.004 286.32);
  /* 侧边栏背景 */
  --ep-sidebar: oklch(0.985 0 0);
```

