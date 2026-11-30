# EBuilder 展示表单接入说明书

> 适用版本：`nada-designer@1.1.19` 及以上
> 目标读者：需要在**自有系统**中把设计器保存的页面 JSON 渲染成可填写 / 只读表单的开发者。

## 1. 它能做什么

`EBuilder` 是**运行时渲染器**：接收 `EDesigner` 产出的 `PageSchema`，渲染成真实的表单页面，并负责：

- 组件渲染（按节点 `type` / `props` / `children` 还原界面）；
- 数据绑定与回显（`field` ↔ 表单数据）；
- 表单校验（必填、规则、自定义校验）；
- 事件与页面脚本（按钮动作、自定义函数、公共方法）；
- 只读展示 / 禁用 / 按条件控制字段状态。

它不包含设计器 UI，适合放在业务系统的「详情页 / 填报页 / 审批页」里。

## 2. 安装与初始化（简版）

完整安装步骤（依赖清单、四套 UI 库安装命令、Monaco Worker 配置、内网/离线安装、安装验证）见 **[安装与初始化（完整指南）](./install)**。

EBuilder 与 EDesigner 共用同一套安装与 UI 适配包注册：

1. 安装 `nada-designer` + 对应 UI 适配包 + UI 组件库 + **`monaco-editor`（peer 依赖，必须安装）**；
2. `main.ts` 引入 UI 库样式 + `nada-designer/dist/style.css`，并调用一次 `setupXxx()`；
3. 渲染时使用的 UI 适配包必须与设计页面时一致。

```bash
npm i nada-designer@1.1.19 nada-designer-antd@1.1.19 ant-design-vue@^4.2.6 monaco-editor@^0.52.0
```


## 3. 最小可用示例

```vue
<template>
  <div class="form-page">
    <EBuilder
      v-if="schema"
      ref="builderRef"
      :page-schema="schema"
      :form-data="initialData"
      @ready="handleReady"
      @change="handleChange"
    />

    <div class="actions">
      <button :disabled="!schema" @click="handleSubmit">提交</button>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { FormDataModel, PageSchema } from 'nada-designer';

import { onMounted, ref } from 'vue';

import { EBuilder } from 'nada-designer';

const builderRef = ref<InstanceType<typeof EBuilder>>();
const schema = ref<PageSchema | null>(null);
const initialData = ref<FormDataModel>({});

onMounted(async () => {
  // 页面 JSON 来自你的后端（由 EDesigner 保存）
  const res = await fetch(`/api/page/get?id=${pageId}`);
  const page = await res.json();
  schema.value = page.schema;
  initialData.value = page.formData ?? {}; // 数据回显（可选）
});

/** 页面渲染完成（异步组件全部挂载后） */
function handleReady(pageManager: unknown) {
  console.log('builder ready', pageManager);
}

/** 任一输入组件值变化 */
function handleChange(ctx: { field: string; formData: FormDataModel; value: any }) {
  console.log('change', ctx.field, ctx.value);
}

/** 提交：validate 会先校验，失败抛错，不返回数据 */
async function handleSubmit() {
  try {
    const data = await builderRef.value!.validate();
    await fetch('/api/form/submit', {
      body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });
  } catch (error) {
    // 校验失败：error 由当前 UI 库抛出（antd 为 errorFields 结构）
    console.warn('表单校验失败', error);
  }
}
</script>
```

> 表单数据的 **key 就是节点上的 `field`**（如受控模式下为 `u_订单号`）。回显时 `formData` 的 key 必须与节点 `field` 一致。

## 4. Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `pageSchema` | `EDesigner` 保存的页面 JSON，**必填** | `PageSchema \| null` | — |
| `formData` | 表单数据（数据回显）；以表单 `name` 分组时仅作用于 `default` 表单，多表单请用 `setForms()` | `FormDataModel` | — |
| `disabled` | 整页禁用（控件灰显、不可编辑） | `boolean` | `false` |
| `readonly` | 整页只读（渲染只读态，视觉上接近查看页） | `boolean` | `false` |
| `fieldStates` | 按字段控制状态（禁用/隐藏/只读/可写、是否必填） | `FieldStates` | — |
| `tableView` | 表格视图模式（把页面重组为表格展示） | `boolean` | `false` |

### `fieldStates` 说明

```ts
type FieldStateType = 'DISABLED' | 'HIDE' | 'READ' | 'WRITE';

interface FieldState {
  field: string;                                   // 字段名，支持嵌套路径 user.email
  state: FieldStateType;                           // 字段状态
  required?: boolean;                              // 是否必填
  condition?: (formData: any) => boolean;          // 条件成立时才应用
}
```

示例：

```ts
import type { FieldStates } from 'nada-designer';

const fieldStates: FieldStates = [
  // 永远禁用
  { field: 'u_订单号', state: 'DISABLED' },
  // 当「类型」为「加急」时，把「加急原因」设为必填且可写
  {
    field: 'u_加急原因',
    state: 'WRITE',
    required: true,
    condition: (data) => data.u_类型 === '加急',
  },
];
```

| 状态 | 表现 |
| --- | --- |
| `WRITE` | 正常可写；配合 `required: true` 可动态必填 |
| `READ` | 只读展示（部分组件渲染为文本） |
| `DISABLED` | 控件禁用（灰显，仍展示值） |
| `HIDE` | 隐藏字段（值仍会提交） |

## 5. 事件

| 事件 | 说明 | 参数 |
| --- | --- | --- |
| `ready` | 页面渲染完成（所有异步组件挂载后） | `pageManager` |
| `change` | 任一输入组件值变化 | `{ field: string; value: any; formData: FormDataModel }` |

## 6. 实例方法（通过 `ref` 调用）

| 方法 | 说明 | 返回值 |
| --- | --- | --- |
| `validate(formName = 'default')` | 校验并返回表单数据；**校验失败会抛错** | `Promise<FormDataModel>` |
| `getData(formName = 'default')` | 跳过校验直接取数据 | `Promise<FormDataModel>` |
| `setData(data, formName = 'default')` | 设置表单数据（会清空校验状态） | `void` |
| `setForms(data)` | 设置所有表单数据，key 为表单 `name` | `void` |
| `getForms()` | 获取所有表单数据 | `Promise<Record<string, FormDataModel>>` |
| `validateAll()` | 校验所有表单并返回数据（任一失败即抛错） | `Promise<Record<string, FormDataModel>>` |
| `resetData()` | 重置所有表单到初始值并清除校验 | `void` |
| `getFormInstance(formName = 'default')` | 获取 UI 库原生的 form 实例（可调用 `resetFields` 等） | `Promise<Form>` |
| `pageManager` / `ready` / `formInstances` | 内部实例与状态（高级用法） | — |

> 页面只有一个 `form` 时，`getFormInstance()` 会自动返回它；多个 `form` 时通过节点的 `props.name` 区分，多表单场景请使用 `getForms` / `setForms` / `validateAll`。

数据回显两种方式：

```ts
// 方式一：prop（初始化时传入）
<EBuilder :page-schema="schema" :form-data="formData" />

// 方式二：实例方法（运行时更新）
builderRef.value?.setData({ u_订单号: 'SO-1001' });
```

## 7. 页面脚本与动作（script / on）

`PageSchema` 支持页面级脚本与节点事件绑定，渲染时由 `EBuilder` 执行（与设计器预览一致）。

### 7.1 节点事件

节点 `on` 上可绑定动作，例如按钮点击调用页面脚本里的函数：

```json
{
  "id": "button_1",
  "type": "button",
  "label": "拉取数据",
  "props": { "type": "primary" },
  "on": {
    "click": [{ "type": "custom", "methodName": "loadData" }]
  }
}
```

### 7.2 页面脚本

```js
// PageSchema.script
const { defineExpose, find } = nada;

async function loadData() {
  const data = await nada.publicMethods.fetchOrder();
  find('u_订单号', 'field').setValue(data.orderNo);
}

defineExpose({ loadData });
```

脚本中可用的沙箱对象 `nada`：

| 成员 | 说明 |
| --- | --- |
| `defineExpose(obj)` | 暴露函数/属性给节点动作调用 |
| `find(field, 'field')` / `find(id)` | 查找组件实例（可调用 `setValue` / `getValue` / `setAttr`） |
| `findAll` / `findInstance` / `findInstanceAll` | 批量/实例级查找 |
| `getComponent(type)` | 取组件配置 |
| `pluginManager` | 全局插件管理器 |
| `publicMethods` | 宿主注册的公共方法（见下） |
| `state` | 全局状态对象 |

### 7.3 注册公共方法（宿主提供数据）

```ts
import { pluginManager } from 'nada-designer';

pluginManager.publicMethods.add({
  name: 'fetchOrder',
  handler: async () => {
    const res = await fetch('/api/order/1001');
    return res.json();
  },
});
```

脚本里即可 `await nada.publicMethods.fetchOrder()`。

## 8. 自定义组件 / 自定义校验

只要组件在 `pluginManager.component` 注册过，就可以在 `PageSchema` 里通过 `type` 使用。

```ts
import { pluginManager } from 'nada-designer';
import MyWidget from './MyWidget.vue';

pluginManager.component.register({
  component: MyWidget,                 // 组件（或异步组件）
  defaultSchema: {
    type: 'my-widget',
    label: '自定义组件',
    props: { placeholder: '请输入' },
  },
  config: { attribute: [] },           // 属性面板配置（EBuilder 不需要）
  groupName: '自定义',                  // 不设置则只在 schema 中可用、不进入设计器面板
});
```

自定义校验：在节点 `rules` 里用 `validator` 指向页面脚本暴露的函数：

```json
{
  "field": "u_编码",
  "rules": [
    {
      "isValidator": true,
      "message": "编码必须全大写",
      "trigger": ["change", "blur"],
      "validator": "validateCode"
    }
  ]
}
```

```js
// script
function validateCode(_rule, value, callback) {
  if (/^[A-Z]+$/.test(value ?? '')) return callback?.();
  const error = new Error('编码必须全大写');
  callback?.(error);
  return Promise.reject(error);
}
nada.defineExpose({ validateCode });
```

## 9. 只读 / 禁用 / 字段状态怎么选

| 场景 | 推荐方式 |
| --- | --- |
| 详情页纯展示（不需要表单控件外观） | `readonly` |
| 表单可见但不可编辑（保留控件外观） | `disabled` |
| 按业务条件控制部分字段（隐藏/只读/必填） | `fieldStates` |
| 表格化展示页面内容 | `tableView` |

## 10. 与后端对接流程

```text
打开填写页：
  GET /api/page/get?id=xxx → { schema: PageSchema, formData?: {} }
  → <EBuilder :page-schema="schema" :form-data="formData" />

提交：
  validate() → 拿到 FormDataModel（key = 节点 field）
  → POST /api/form/submit

只读查看：
  <EBuilder :page-schema="schema" :form-data="data" readonly />
```

> `EBuilder` **不做**字段元数据校验（它只负责渲染）。字段是否合法 / 是否属于业务对象，由 `EDesigner` 设计阶段与后端约定负责；渲染阶段只按页面 JSON 执行。

## 11. 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 页面空白 / 一直加载 | 未调用 `setupXxx()`、未引入 `nada-designer/dist/style.css`，或 `pageSchema` 为空 / `schemas` 为空数组 |
| 提示找不到组件 | 页面 JSON 里的 `type` 未在当前 UI 适配包注册（例如设计时用 antd、渲染时注册的是 element-plus） |
| 回显无数据 | `formData` 的 key 必须等于节点 `field`；数据在挂载后才到请用 `setData()` / 重新赋值 `schema` |
| 校验失败没拿到数据 | `validate()` 校验失败会抛错，需要 `try/catch`；`getData()` 不校验 |
| 修改了 `pageSchema` 后页面重置 | 传入新的 `pageSchema` 会重建渲染树，重建后需要重新 `setData()` 回显 |
| 只读页仍有输入框 | 使用 `readonly`；部分组件只读态由对应 UI 适配包实现，若缺失请检查适配包版本 |
| 隐藏字段没提交 | 当前行为：`HIDE` 状态的字段值仍会参与数据提交 |
| 多表单数据错乱 | 用 `getForms` / `setForms`，并确保每个 `form` 节点 `props.name` 唯一 |

## 12. 性能与大型表单建议

- `pageSchema` 是**深度监听**的，频繁整体替换会触发整页重建（Suspense key 变化）；需要局部更新时优先用 `setData()`；
- 超大表单建议按业务分多个表单（不同 `form` 节点）或分页；
- 只读展示优先用 `readonly`，减少可交互组件开销。

## 13. 版本说明

- 与 `nada-designer` 同版本发布（当前 `1.1.19`）；
- `1.1.19` 起设计器只产出受控模式页面，`EBuilder` 渲染方式不变（仍按 `PageSchema` 渲染）；
- 旧自由模式页面只要 JSON 结构完整，`EBuilder` 仍可渲染，但建议在设计器中迁移为受控页面后再保存。
