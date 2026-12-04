# 引用型字段（ref-select）<span style="font-size:16px">未发布</span>

:::tip 引用型字段

引用型字段用于「字段值指向另一个业务实体」的场景，例如人员、部门、自定义档案、枚举等。页面只持久化 `entity`（如 `organization.Staff`），**不存后端地址**；候选与回填数据由宿主应用通过 `refSources`（entity → 接口配置表或适配器函数）提供。

本轮只实现 tdesign 适配包的一个通用引用组件 `ref-select`（平铺 + 搜索 + 多选 + 分页加载更多 + 只读展示）；antd / element-plus / naive-ui 自动按降级链回落 `select`，**不丢字段**。

:::

:::warning 值协议

`formData` 里引用字段**只存裸 id**（`string` / `string[]`，与提交口径一致）；名称 / 编码 / 停用 / 删除等展示信息由 `resolve` 回填 + 缓存还原，不落盘。

:::

## 快速开始

### 1. 元数据：`type: 'ref'` + `entity`

业务字段元数据（`Property`）里声明 `type: 'ref'` 与 `entity` 即可，设计器会按实体族自动映射到引用组件：

```ts
import type { Property } from '@nada-designer/types';

export const properties: Property[] = [
  {
    field: 'u_部门',
    label: '部门',
    type: 'ref',
    entity: 'organization.Department',
  },
  {
    field: 'u_人员',
    label: '人员',
    type: 'ref',
    entity: 'organization.Staff',
    multiple: true,
    // 人员候选随「部门」字段变化重新拉取
    dependence: [{ field: 'u_部门' }],
  },
  {
    field: 'u_成本中心',
    label: '成本中心',
    type: 'ref',
    entity: 'basedata.Dimension.成本中心',
  },
  { field: 'u_税率', label: '税率', type: 'ref', entity: 'basedata.Enum.税率' },
  { field: 'u_销售金额', label: '销售金额', type: 'money', scale: 2 },
];
```

`ref` 字段可选配置（属性面板可覆盖，缺省取元数据）：

| 字段 | 说明 |
| --- | --- |
| `entity` | 实体标识（如 `organization.Staff`），写入节点 `props.entity` |
| `multiple` | 是否多选 |
| `dependence` | 依赖字段列表（`{ field, condition? }[]`），上游字段值变化时重取本字段候选 |
| `dependenceCondition` | 依赖附加条件，原样透传给适配器 |
| `selectRange` | 服务端候选范围 |
| `hideCode` | 展示时隐藏编码 |
| `showFullPath` | 展示全路径（无 `fullPath` 时回退名称） |
| `onlyBelongDepartment` | 仅所属部门（部门专有，客户端剪枝） |
| `allowUseDeactivatedData` | 允许选择 / 保留已停用数据 |
| `resolveStrategy` | 回填策略：`auto`（默认）/ `always` / `never` |

### 2. 数据源：`refSources`

`EDesigner` / `EBuilder` 新增 `refSources` 属性，两种形态等价：

```vue
<template>
  <EDesigner
    model-id="1001"
    :business-field-loader="businessFieldLoader"
    :ref-sources="refSources"
    :default-schema="pageSchema"
  />
</template>
```

```ts
import type { RefAdapter } from '@nada-designer/types';

const staffAdapter: RefAdapter = {
  entity: 'organization.Staff',
  strategies: ['remote'],
  async search(ctx) {
    const { data } = await http.get('/ref/staff/search', {
      params: {
        keyword: ctx.keyword,
        departmentId: ctx.dependence?.u_部门,
        page: ctx.page,
        pageSize: ctx.pageSize,
      },
    });
    return { items: data.list, page: ctx.page, total: data.total };
  },
  // 批量按 id 回填（展示主链路）
  async resolve(ctx, ids) {
    const { data } = await http.post('/ref/staff/resolve', { ids });
    return data;
  },
};

const refSources: RefAdapter[] = [staffAdapter];
```

#### 配置表方式（推荐）

宿主维护一张 `entity → 接口` 的配置表，`refSources` 也可直接传配置对象（内部编译为适配器）：

```ts
export const refSourceConfig = {
  baseURL: 'https://api.example.com',
  entities: {
    'organization.Staff': {
      search: {
        url: '/ref/staff/search',
        pagination: {
          itemsPath: 'data.list',
          totalPath: 'data.total',
          size: 20,
        },
      },
      resolve: '/ref/staff/resolve',
      strategies: ['remote'],
    },
    'organization.Department': {
      list: '/ref/department/list',
      resolve: '/ref/department/resolve',
      strategies: ['all'],
    },
  },
};
```

```vue
<EDesigner :ref-sources="refSourceConfig" ... />
```

- `list` / `search` 返回 `[{ id, name, code, active }]` 或 `{ data: [...] }`（用 `dataPath` 指定深层路径）；
- `resolve` 返回 `[{ id, name, code, active }]`；默认 `POST`，请求体 `{ ids }`（端点配 `method: 'get'` 时改为 `ids=a,b` query）；
- 请求默认用 `fetch` + `baseURL`，可通过 `request` 注入宿主自己的 axios 封装（鉴权、签名等）；
- 后端结构不同时用 `dataPath` / `map` 覆盖，例如 `map(raw) => ({ id: raw.userId, name: raw.userName })`；
- `queryWithSelected: true` 时搜索会携带当前已选 id（后端支持「搜索包含已选」时打开，默认关闭，前端置顶合并）。

#### 全局注册方式

单实例 / 老代码可直接全局注册（`refSources` 未传时回退全局注册表）：

```ts
import { registerRefSource } from 'nada-designer';

registerRefSource(staffAdapter);
```

## 值协议

内部统一按 **id** 归一（比较、缓存、依赖快照都用 id），`formData` 落裸 id：

| 入口形态 | 内部归一 | 写回 `formData` |
| --- | --- | --- |
| `'123'` | `{ id: '123' }` | `'123'` |
| `'123:张三'`（历史数据） | `{ id: '123', name: '张三' }` | `'123'` |
| `123`（数字） | `{ id: '123' }` | `'123'` |
| `{ id, name, code, active, fullPath }` | 原样归一（属性作首帧展示 + 缓存种子） | `'123'`（用户下次交互即归一） |
| `['1', '2']` / `[{...}]` | 逐项归一 | `['1', '2']` |

- **读侧只归一化、不主动重写 formData**：宿主给对象就按对象展示，用户下一次交互才输出 id；
- **写侧固定 id**；多选为 id 数组，单选为 `string | undefined`；
- 展示格式化：名称优先，`showFullPath` 用全路径；`!hideCode && code` 追加「（编码）」；已删除追加「（已删除）」；`active === false` 追加「（已停用）」；多值用「、」分隔。

## 回填（id → 名称 / 编码 / 停用 / 删除）

`resolve(ctx, ids)` 一次回填当前值集合：

```ts
// 返回：数组，每项最多 4 个字段（额外字段忽略）
[{ id: '1001', name: '张三', code: 'EMP001', active: true }];
```

| 返回情况 | 处理 |
| --- | --- |
| `id` | 统一 `String()` 后按 id 匹配，**不依赖返回顺序** |
| 请求的 id 未出现在返回数组 | 视为**已删除**，展示「(已删除)」，保留 id、不清值 |
| `active === false` | 展示「(已停用)」；`active` 缺省视为启用 |
| 无 `fullPath` | `showFullPath` 自动回退展示名称 |
| 返回条数少于请求 id 数 | 正常情况（部分已删除 / 无权限），不视为错误 |

回填策略（字段级 `props.resolveStrategy`，缺省 `auto`）：

| 策略 | 行为 |
| --- | --- |
| `auto`（默认） | 值里 `id + name` 都有 → 视为完整对象，直接展示、**零请求**；只有「只给 id / 缺字段」的值才批量回填 |
| `always` | 每次刷新都回填最新状态（需要最新停用状态时用） |
| `never` | 完全信任宿主传入值（缺就显示 id） |

回填来源优先级：值对象缓存 → 入口对象自带属性 → 当前候选 → 批量 `resolve` → 裸 id。挂载、值变化、只读态都会触发回填；**回填只改展示数据，不改 formData**。

## 分页

`search` 可返回数组（不分页）或 `RefPageResult`：

```ts
interface RefPageResult {
  items: RefOptionNode[];
  total?: number; // 与 page/pageSize 推算 hasMore
  hasMore?: boolean; // 后端显式告知，优先于 total 推算
  page?: number;
}
```

- 下拉底部展示「加载更多 / 加载中 / 没有更多」，点击**追加**下一页；
- 关键字变化 → 页码复位 1、**覆盖**候选；依赖变化 → 同样覆盖并归零分页；
- `all` 策略（全量平铺）不分页，只做本地过滤；
- 每页条数由配置表 `pagination.size` / 适配器读取 `ctx.pageSize` 决定，节点 `props.pageSize` 可覆盖（缺省 20）；
- `hasMore` 规则：后端给 `hasMore` 优先；否则 `total != null ? page * pageSize < total : items.length === pageSize`。

## 已选值处理

**候选集合 ≠ 已选值集合**：候选随查询变化，已选值来自 formData，两者独立维护、渲染时合并。

- 已选但不在当前候选（搜索未命中 / 分页未加载 / 依赖范围外）→ **置顶合并**展示名称（编码），可移除；
- 候选刷新 / 搜索 / 依赖变化 **默认不清空已选值**；
- 已停用 → 名称（已停用），能否再选回由 `allowUseDeactivatedData` 决定；
- 已删除（`resolve` 未返回）→ id（已删除），保留 id、不可重选；
- 无适配器 / 回填失败 → 显示 id，不报错。

四态（不删除节点）：`selectable` / `unselectable`（置灰但可见）/ `deactivated` / `deleted`。

依赖变化后已选值默认保留（置顶标记「不在当前范围」），不做自动清值。

## 只读与设计态

| 场景 | 行为 |
| --- | --- |
| 只读态 | 不请求候选，只按回填策略回填并展示；展示格式与编辑态一致（同一格式化函数） |
| 设计态 | 不发起任何引用请求，画布用占位候选；已选 id 仍可展示 |

## 降级

| 场景 | 行为 |
| --- | --- |
| 当前 UI 库没有 `ref-select` | 降级链 `ref-select` → `select`，字段不丢（antd / element-plus / naive-ui 本轮即走此路径） |
| 实体未注册适配器 | 用静态 `props.options` 候选；仍无则空态「暂无数据」，已选 id 回退显示 id 文本 |
| `resolve` 缺失 / 返回空 | 有候选用候选 label；否则显示 id 或「（已删除）」，不报错、不丢 id |
| 接口报错 | 状态 `error` + 可重试，**保留旧候选、不清值** |

## 设计器 demo

examples 示例：**设计器 → 引用型字段**（`/tdesign/designer/refFields`）。

- 4 类实体：人员（远程搜索 + 分页，多选，依赖部门刷新）、部门（全量平铺，含已停用 / 已删除样本）、成本中心（自定义档案）、税率（枚举，无 `resolve`）；
- mock 适配器位于 `examples/src/views/designer/refFields/refSources.ts`（无网络、200~400ms 延迟），换成真实后端时只替换该文件，页面 schema 与设计器不动；
- 右侧面板实时展示 `formData` JSON，证明引用字段只存裸 id；
- 设计器「预览」打开真实表单后可选择引用值，再点击预览弹窗的「表单数据」查看提交口径。

## 后续（P5）

树形引用壳（`ref-tree-select`）、人员弹窗壳（`ref-staff`）、`payeeInfo` / `datalink` 专用组件、明细行、滚动自动加载、`valueMode: 'object'` 均为后续迭代，本轮不实现；后续新增展示壳由适配器 `presentation` 分流，已保存页面的 `ref-select` 节点仍按原样渲染。
