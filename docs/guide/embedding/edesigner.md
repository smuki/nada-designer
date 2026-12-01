# EDesigner 设计表单接入说明书

> 适用版本：`nada-designer@1.1.19` 及以上
> 目标读者：需要在**自有系统**中嵌入表单设计器，让业务人员设计表单、并把页面 JSON 保存到后端的开发者。

## 1. 它能做什么

`EDesigner` 是一个可视化表单设计器组件：业务人员从左侧面板选择字段 / 版式组件，拖拽或点击放到画布上，在右侧属性面板配置后，通过「保存」拿到一份**页面 JSON（PageSchema）**，存到你的后端。

从 `1.1.19` 起，设计器**只支持受控模式**：

- 表单上的输入字段必须来自**业务对象字段元数据**（后端通过 `businessFieldLoader` 提供）；
- 只允许布局 / 展示 / 动作类组件（`card`/`form`/`row`/`tabs`/`text-block`/`divider`/`button`）；
- 自由模式与 `designMode` prop 已移除，旧自由模式页面会被拒绝导入。

## 2. 安装与初始化（简版）

完整安装说明（依赖清单、四套 UI 库的安装命令、Monaco Worker 配置、内网/离线安装、安装验证）见 **[安装与初始化（完整指南）](./install)**。

最简步骤：

1. 安装 `nada-designer` + 对应 UI 适配包 + UI 组件库 + **`monaco-editor`（peer 依赖，必须安装）**；
2. `main.ts` 引入 UI 库样式与 `nada-designer/dist/style.css`，并调用一次 `setupXxx()` 注册适配包；
3. Vite 项目建议配置 `vite-plugin-monaco-editor`（源码面板 / 公式编辑器需要 Monaco Worker）。

```bash
# 以 ant-design-vue 为例
npm i nada-designer@1.1.19 nada-designer-antd@1.1.19 ant-design-vue@^4.2.6 monaco-editor@^0.52.0
npm i -D vite-plugin-monaco-editor@^1.1.0
```


## 3. 初始化（整个应用只做一次）

在 `main.ts` / `main.js` 里引入样式并注册 UI 适配包：

```ts
import 'nada-designer/dist/style.css';

// 以 ant-design-vue 为例：先引 UI 库样式，再注册适配包
import 'ant-design-vue/dist/reset.css';
import { setupAntd } from 'nada-designer-antd';

setupAntd(); // 可选传入 pluginManager：setupAntd(pluginManager)
```

其他 UI 库：

```ts
// element-plus
import 'element-plus/dist/index.css';
import { setupElementPlus } from 'nada-designer-element-plus';
setupElementPlus();

// naive-ui（无需额外引入样式文件）
import { setupNaiveUi } from 'nada-designer-naive-ui';
setupNaiveUi();

// tdesign-vue-next
import { setupTDesign } from 'nada-designer-tdesign';
setupTDesign();
```

> 注意：UI 适配包注册的是**全局单例**注册表（`pluginManager.component`）。一个应用里只用一套 UI 适配包；运行时切换 UI 需重新调用对应 `setupXxx()`，否则会出现组件缺失。

## 4. 最小可用示例

```vue
<template>
  <div class="designer-page">
    <EDesigner
      ref="designerRef"
      :model-id="modelId"
      :business-field-loader="businessFieldLoader"
      title="订单表单设计"
      @save="handleSave"
      @ready="handleReady"
    >
      <template #header-prefix>
        <div>订单表单</div>
      </template>
    </EDesigner>
  </div>
</template>

<script lang="ts" setup>
import type { PageSchema, Property } from 'nada-designer';

import { ref } from 'vue';

import { EDesigner } from 'nada-designer';

const designerRef = ref<InstanceType<typeof EDesigner>>();
/** 业务对象模型主键（受控模式必填） */
const modelId = ref('1001');

/**
 * 业务字段元数据加载器（必填）
 * 返回后端 propertySet 的字段清单
 */
async function businessFieldLoader(id: string): Promise<Property[]> {
  const res = await fetch(`/api/form-property?modelId=${encodeURIComponent(id)}`);
  const json = await res.json();
  // 接口包了一层 { modelId, data: Property[] } 时在这里解包
  return json.data;
}

/** 点击保存：拿到页面 JSON，存到自己的后端 */
function handleSave(pageSchema: PageSchema) {
  console.log('modelId =', pageSchema.modelId);
  fetch('/api/page/save', {
    body: JSON.stringify(pageSchema),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });
}

/** 设计器（含异步组件）加载完成后触发；参数是 pageManager */
function handleReady(pageManager: unknown) {
  console.log('designer ready', pageManager);
}
</script>

<style>
/* 设计器高度依赖父容器：必须给一个确定高度 */
.designer-page {
  height: calc(100vh - 64px);
}
</style>
```

## 5. 数据协议

### 5.1 PageSchema（保存 / 加载的页面 JSON）

```jsonc
{
  "modelId": "1001",              // 业务对象模型主键，随页面保存
  "canvas": { "mode": "desktop" },// desktop / mobile / tablet
  "schemas": [                    // 页面节点树，根节点固定是 form
    {
      "id": "root",
      "type": "form",
      "label": "表单",
      "props": { "name": "default", "labelWidth": "100px", "layout": "horizontal" },
      "children": [
        {
          "id": "input_u_订单号",
          "type": "input",        // 组件类型
          "field": "u_订单号",     // 业务字段名（来自 Property）
          "input": true,          // 是否输入组件
          "label": "订单号",
          "props": { "placeholder": "请输入" },
          "rules": [{ "required": true, "message": "必填项" }]
        }
      ]
    }
  ],
  "script": ""                    // 页面脚本（可选，见 EBuilder 说明书）
}
```

### 5.2 Property（业务字段元数据，`businessFieldLoader` 的返回值）

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `field` | ✅ | 字段唯一标识，同时是表单数据的 key（如 `u_订单号`） |
| `label` | ✅ | 显示名称 |
| `type` | ✅ | 数据类型：`text` / `number` / `money` / `date` / `boolean` / `ref` / `list` |
| `entity` | — | `ref` 的数据源实体，如 `organization.Staff`、`basedata.Dimension.成本中心` |
| `scale` | — | 数值精度（`number` / `money`），会写入组件 `precision` |
| `unit` | — | 单位（仅展示，不写入节点 props） |
| `active` | — | 是否启用，`false` 的字段不进入面板（缺省为 `true`） |
| `group` | — | 面板分组（当前版本未使用） |

`field` / 节点 `id` 的字符集限制：**中文、字母、数字、下划线，首字符不能是数字**。不合法字段会在加载时被跳过并输出 warning。

### 5.3 字段类型 → 组件映射（当前实现）

| `Property.type` | 映射组件 | 说明 |
| --- | --- | --- |
| `text` | `input` | |
| `number` | `number` | `scale` → `precision` |
| `money` | `number` | `scale` → `precision` |
| `date` | `date` | |
| `boolean` | `switch` | |
| `ref` | `select` | `entity` 写入 `props.entity` |
| `list` | **暂不支持** | 会被跳过（后续版本再支持附件/明细） |

> 因此后端元数据里 `list` 类型字段当前不会出现在设计器面板中；如需附件上传等能力，请等版本支持或自行扩展组件注册。

### 5.4 跨库表单布局字段

页面 JSON 中可能同时存在多个 UI 库的布局字段（历史数据/跨库迁移）：

- `labelPlacement`（naive-ui）、`label-position`（element-plus）、`labelAlign`（antd / tdesign）、`layout`

适配包会统一归一化：**以 `labelPlacement` / `label-position` 作为跨库标签位置（优先）**，再转换成目标库字段：

| 目标库 | 转换结果 |
| --- | --- |
| ant-design-vue | `labelPlacement: top` → `layout: vertical`；`left/right` → `layout: horizontal` + `labelAlign` |
| element-plus | → `label-position` |
| naive-ui | → `labelPlacement` |
| tdesign | → `labelAlign`（`top` 才是标签在上） |

因此同一份 JSON 在四套库下标签位置一致（`top` 都在上方）。
## 6. Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelId` | 业务对象模型主键（字符串）；受控模式新建页面必填，打开已有页面以页面 JSON 为准 | `string` | — |
| `businessFieldLoader` | 业务字段元数据加载器；**必填**，未提供时会显示错误态 | `(modelId: string) => Property[] \| Promise<Property[]>` | — |
| `defaultSchema` | 初始页面 JSON（打开已保存页面时传）；不符合受控规范会被拒绝并提示 | `PageSchema` | — |
| `title` | 头部标题 | `string` | `nadaDesigner默认项目` |
| `canvasMode` | 默认画布模式 | `'desktop' \| 'mobile' \| 'tablet'` | `'desktop'` |
| `canvasPadding` | 画布内边距 | `number \| string` | `16` |
| `draggable` | 是否允许按住空格拖拽画布 | `boolean` | `true` |
| `disabledZoom` | 禁用画布缩放 | `boolean` | `false` |
| `hiddenHeader` | 隐藏设计器头部 | `boolean` | `false` |
| `hidePreviewConfirm` | 预览弹窗中隐藏「表单数据」按钮 | `boolean` | — |
| `lockDefaultSchemaEdit` | 锁定 `defaultSchema` 中组件，禁止复制/移除 | `boolean` | `false` |
| `showHiddenItems` | 画布中是否仍显示被隐藏的组件 | `boolean` | `true` |
| `sourceCodeReadOnly` | 源码面板只读（受控模式下源码面板恒只读） | `boolean` | — |
| `readonly` | 只读模式：可选中节点查看属性、可缩放与预览；禁止拖拽 / 插入 / 删除 / 修改属性 / 保存 | `boolean` | `false` |
| `formMode` / `tableJson` | 旧自由模式参数，受控模式下不生效，仅为兼容保留 | — | — |

> `designMode` 已在 `1.1.19` 移除，传入不会生效；设计器恒为受控模式。

## 7. 事件

| 事件 | 说明 | 参数 |
| --- | --- | --- |
| `save` | 点击头部「保存」 | `PageSchema` |
| `reset` | 点击「重置」恢复初始页面 | `PageSchema` |
| `imported` | 导入页面 JSON 成功后 | `PageSchema` |
| `toggleDeviceMode` | 切换设备模式 | `'desktop' \| 'mobile' \| 'tablet'` |
| `ready` | 组件（含异步组件）加载完成 | `pageManager` |

## 8. 实例方法（通过 `ref` 调用）

| 方法 | 说明 | 返回值 |
| --- | --- | --- |
| `getData()` | 获取当前页面 JSON | `PageSchema` |
| `setData(schema)` | 同步导入页面 JSON（先校验，失败拒绝并提示） | `void` |
| `setDataAsync(schema)` | 异步导入：先加载目标业务对象元数据，失败不应用 | `Promise<boolean>` |
| `reset()` | 恢复初始页面 | — |
| `save()` | 等价点击保存按钮 | — |
| `preview()` | 打开预览弹窗 | — |
| `exportHistory()` | 导出撤销历史 | `unknown` |
| `importHistory(history)` | 导入撤销历史 | `void` |
| `revoke` | 撤销栈对象（`undo` / `redo` 等） | `Revoke` |

示例：打开已保存页面

```ts
const res = await fetch(`/api/page/get?id=${pageId}`);
const { schema } = await res.json();

// 推荐 setDataAsync：先加载 modelId 对应的字段元数据，失败不会应用脏数据
const ok = await designerRef.value?.setDataAsync(schema);
if (!ok) {
  // 页面不符合受控规范 / 元数据加载失败，设计器内已有错误提示
}
```

## 9. 只读模式（readonly）

需要"给用户看设计结构、但不允许改"时，用 `readonly`（示例：`examples` 的「设计器 → 只读模式」页面，可切换只读 / 可编辑对比）：

```vue
<EDesigner
  readonly
  :model-id="modelId"
  :business-field-loader="businessFieldLoader"
  :default-schema="savedSchema"
/>
```

只读模式下的行为：

| 能力 | 只读模式 |
| --- | --- |
| 选中节点、查看属性面板 / 大纲 | ✅ 保留（属性面板为只读展示，不可编辑） |
| 画布缩放、拖动画布、切换设备模式 | ✅ 保留 |
| 预览（含预览弹窗、表单数据） | ✅ 保留 |
| 拖拽组件 / 拖拽排序 / 跨容器移动 | ❌ 禁用 |
| 插入字段 / 版式组件（活动栏入口 / 组件面板） | ❌ 入口隐藏，且插入接口（`insertProperty`）统一拦截 |
| 删除、复制、剪切、粘贴、重复（含快捷键） | ❌ 禁用 |
| 修改属性 / 样式 / 事件配置 | ❌ 禁用（属性 / 样式 / 事件三个面板均 `inert`） |
| 保存（头部按钮与 Ctrl+S） | ❌ 禁用 |

> 只读模式只适合"看设计画布"；如果只是给用户填写/查看表单，请用 `EBuilder` 的 `readonly` / `disabled`。
## 10. 插槽

| 插槽 | 说明 |
| --- | --- |
| `header-prefix` | 头部左侧（logo / 标题） |
| `header-title` | 头部标题 |
| `header-right-prefix` | 头部右侧按钮前置 |
| `header-right-suffix` | 头部右侧按钮后置 |

## 11. 与后端对接的建议流程

```text
新建表单：
  选业务对象 → 传 modelId → businessFieldLoader(modelId) 拉 Property[]
  → 设计 → save 事件拿到 PageSchema → POST /api/page/save（含 modelId）

编辑已有表单：
  GET /api/page/get → 拿到 PageSchema → setDataAsync(schema)
  （designer 会用 schema.modelId 加载对应 Property[]）

字段元数据接口建议：
  GET /api/form-property?modelId={modelId}
  返回 { modelId, data: Property[] }   // loader 内解包后返回 data
```

保存前设计器会做一次字段一致性检查：节点字段不在当前元数据中只输出 `console.warn`，**不阻止保存**（方便后端字段下线后仍能保存历史页面）。

## 12. 页面校验规则（导入 / 加载 / 重置都会校验）

| 校验项 | 规则 |
| --- | --- |
| 节点 `id` | 字符集合法（中文/字母/数字/下划线，首字符非数字）、全页唯一 |
| 输入节点 `field` | 字符集合法、同一 `form` 作用域内唯一 |
| 页面 `modelId` | 必须存在（加载已有页面时取自 JSON，否则取 `props.modelId`） |
| 不符合规则 | `setData` / `setDataAsync` / `importSchema` / `defaultSchema` 均**拒绝应用**并提示原因 |

## 13. 界面定制

- **隐藏/显示面板**：
  ```ts
  import { pluginManager } from 'nada-designer';
  pluginManager.panel.hideActivitybar('源码');
  pluginManager.panel.hideRightSidebar('样式');
  // 之后可 showActivitybar / showRightSidebar
  ```
- **主题**：设计器样式基于 CSS 变量（`--ep-*`），可在宿主全局覆盖；暗黑模式参考文档「暗黑模式」。
- **字体**：设计器自身文字统一走 `--ep-font-family` / `--ep-text-sm/md/lg` / `--ep-line-height`，图标走 `--ep-icon-sm/md/lg`（随文字变量缩放）；画布内控件字体：element-plus / tdesign 适配包已内置跟随，antd / naive-ui 用 `createDesignerFontTheme()` 包一层 Provider（详见「自定义主题」文档）。
- 头部只保留自己的按钮时，可用 `hiddenHeader` + 自定义外部工具栏，通过 ref 调 `save()` / `getData()`。

## 14. 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 一直显示加载中 | ① 未调用 `setupXxx()` 或未引入 `nada-designer/dist/style.css`；② `businessFieldLoader` 卡住/未返回 |
| 显示「业务字段元数据未就绪 / 重试」 | loader 报错或返回空；检查接口与返回结构（需要 `Property[]`） |
| 左侧没有字段 | loader 返回空；或字段 `field` 字符集非法被跳过（控制台有 warning） |
| 拖入字段后没有组件 | 字段类型暂不支持（如 `list`），控制台会提示 |
| 导入页面被拒绝 | 页面不是受控结构（自由模式旧数据）、`id`/`field` 非法或重复；按提示修正或重新设计 |
| 设计器高度为 0 / 只有一条线 | 父容器没有确定高度；给容器 `height: 100%` 或固定高度 |
| 多个设计器实例互相影响 | UI 适配包是全局注册；多实例可用，但请勿同时注册两套不同 UI 库 |

## 15. 版本说明（1.1.19 重要变更）

- 移除自由模式与 `designMode` prop；
- 非受控页面拒绝导入（`setData` / `setDataAsync` / `importSchema` / `defaultSchema`）；
- 新增展示组件 `text-block`（说明文字）、`divider`（分隔线）；
- 受控模式白名单集中在 `@nada-designer/utils` 的 `CONTROLLED_COMPONENT_TYPES`（布局 / 展示 / 动作）；
- 复制 / 粘贴 / 剪切 / 重复、大纲拖拽、源码编辑在设计器中恒为禁用。

> 由于本次包含破坏性变更但以修订号发布（`1.1.19`），依赖 `^1.1.x` 的宿主升级时请先确认页面均为受控模式。
