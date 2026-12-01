# 引用型字段（Reference Field）落地方案

> **状态**：方案 **v1.0 定稿**（2026-12-01 21:15，**未开工**）
> **日期**：2026-12-01
> **输入**：`D:\ref-field-mechanism-spec.md`（源系统机制说明） + 本仓库现状
> **范围**：nada-designer 设计器 + 四套 UI 适配包（antd / element-plus / naive-ui / tdesign）
> **本轮落地**：**只做 tdesign 适配包的 1 个通用引用组件 `ref-select`**；其余 3 库走降级链，零改动不丢字段
> **读者**：产品 / 前端评审

---

## 0. 结论摘要

### 0.1 本轮评审已确认的三条口径（2026-12-01）

| # | 决策 | 结论 |
|---|---|---|
| S1 | 首版范围 | **只做通用引用 1 个组件 `ref-select`**（tdesign）；部门/人员/档案先以「平铺 + 搜索」形态接入；树形与人员弹窗、payeeInfo/datalink 专用壳列为后续迭代 |
| S2 | 值协议 | **内部按 id 归一；formData 存裸 id**（`string` / `string[]`，提交口径）；**读侧兼容**对象 / `id:name` / 数字；写侧默认 `id`；名称/编码等靠 `resolve` 回填 + 缓存（对象形态的 name 只作首帧兜底） |
| S3 | 推进方式 | **先方案、后代码**；v0.2 评审通过后按 §7 分期开工 |
| S4 | 存量页面 | **不动存量页面**：这是「新增一个组件」，旧页面里 `ref` 字段仍是 `select`，不做迁移、不影响既有页面 |
| S5 | 配置来源 | **元数据 + 属性面板双通道**：`Property` 给默认值，属性面板可覆盖（含依赖字段编辑器） |
| S6 | 回填接口 | **支持批量按 id 查**：`resolve(ctx, ids)` 一次回填当前值集合 |
| S7 | 交付范围 | 代码 + examples demo + 文档（updateLog/guide）+ 测试 |
| S8 | 端点模型 | 选 **B**：每实体一组 REST 端点（`list` / `search` / `resolve`），并支持**分页、过滤、已选值展示**（§4.7） |

### 0.2 一句话方案

源系统（易快报）的引用机制核心是「字段元数据 + 模板控件 → 合成 type → 组件注册表 → 统一数据管道 → 三态展示」。本仓库是**业务单据设计器 + 渲染器 + 4 套 UI 适配包**，没有「模板/控件」这一层，元数据只有 `Property`，因此按本仓库分层落位为：

> **一套共享内核（types/utils/hooks）+ 一个通用展示壳（ref-select）+ 按实体注册的数据源适配器（业务应用提供）**；
> 控制器只消费「id 值 + 回填出的值对象」，四库共用同一套规则，后续加「树形 / 人员 / 专用壳」只增组件、不改调用方。

```
业务应用维护 entity→接口配置表（或 RefAdapter）
        │
        ▼
Property.entity ──(utils 纯规则)──▶ 组件 type：ref-select（降级链 ref-select → select）
        │
        ▼
NadaNode 渲染（已有 v-model / readonly / model 注入通道）
        │
        ▼
tdesign ref-select  ◀── useRefField（hooks：取数 / 依赖刷新 / 竞态 / id→值对象回填 / 设计态跳过）
        │
        ▼
formData 里只存 id；展示时经 resolve 缓存还原名称/编码/停用/删除
```

| 结论点 | 决策 |
|---|---|
| 共享层 | `types`（协议）+ `utils`（纯规则）+ `hooks`（组合式），四库共用，零复制 |
| 展示层 | 本轮只有 `ref-select`；**所有引用实体族先统一映射到它**（适配器决定候选是平铺还是搜索） |
| 数据来源 | 宿主维护 **entity → 接口配置表**（`createRestRefAdapters`）或适配器函数；设计器**不内置任何业务接口** |
| 值协议 | 节点值 = 裸 id（`string` / `string[]`，提交口径）；内部按 id 归一；读侧兼容对象 / `id:name` / 数字；名称靠回填缓存 |
| 回填 | `id → RefValue` 是独立链路：挂载、值变化、只读态都要回填；回填结果进进程内缓存 |
| 回填策略 | 默认 `auto`：**后端已填充完整对象 → 零请求直接展示**；只给 id 才批量回填（目的：减少前后端交互） |
| 依赖刷新 | **Vue 响应式 watch 依赖快照** + 序号丢弃 + 同 key 去重；不用源系统的 200ms 广播 |
| 只读/编辑 | 同一注册表、同一组件内分支（不搞三份「类型→组件」映射） |
| 过滤 | 服务端（适配器内）+ 客户端（四态标记、**不删节点**） |
| 降级 | 无适配器 / 无组件 / 回填失败 / 已停用 / 已删除 各有确定行为，绝不因新增引用类型让老库报错 |
| 首个落地 | tdesign `ref-select` + 注册 + 样式；其余 3 库自动回落 `select`（老组件），零改动 |

**本轮不做**：树形引用壳、人员弹窗壳、`payeeInfo`/`datalink` 专用组件、明细行（本仓库当前**没有**明细表格行组件）、懒加载与滚动自动加载（分页用「加载更多」按钮，见 §4.7.2）、服务端权限可见性（由适配器内部实现）、`valueMode='object'`（预留）、**存量页面迁移**（旧 `select` 节点保持原样）。

---

## 1. 现状盘点（方案的事实前提）

### 1.1 四套适配包的组织方式

| 事实 | 证据 |
|---|---|
| 四个包同构：`component` 懒加载 + `config.attribute` 属性表 + `defaultSchema` + `groupName` | `packages/ui/tdesign/src/index.ts:43-128`、`packages/ui/tdesign/src/select/index.ts:1-73` |
| 组件注册表支持优先级覆盖、切库时按 `baseComponentTypes` 移除 | `packages/hooks/src/plugin/useComponentManager.ts:93-111, 361-378` |
| 注册时自动给输入组件注入 `setValue/getValue` 动作，且只有 `props.*` 会进「修改属性」 | `packages/hooks/src/plugin/useComponentManager.ts:270-356` |
| 适配包可直接引用 `@nada-designer/hooks`/`utils`（构建已配 alias） | `packages/ui/tdesign/src/form/form.vue:8-9`、`packages/ui/tdesign/build.config.ts:37-56` |

**结论**：新增引用组件 = 新增 1 个 `ComponentConfigModel` + 一份共享实现；注册表基础设施零改动。

### 1.2 渲染器给组件的注入协议

| 事实 | 证据 |
|---|---|
| 组件拿到 `v-model:[bindModel]`、`:model="formData"`、`disabled/readonly/hidden/style` | `packages/ui-kit/base-ui/src/node/node.vue:288-331, 496-527` |
| 值从 `formData[field]` 读、写回 `setValueByPath` 并触发 `formChange` 钩子 | `packages/ui-kit/base-ui/src/node/node.vue:119-121, 450-469` |
| 只读通道：`injectBuilderReadonly()` + `props.readonly`，两路都要尊重 | `packages/hooks/src/designer/useBuiderReadonly.ts:9-19`、`node.vue:75, 317-327`、`builder.vue:41-53,127` |
| 设计态：`pageManager.isDesignMode`，`field` 追加 `-design-mode`，且不绑定 schema 事件 | `packages/manager/src/pageManager.ts:28,374`、`node.vue:132-144, 291` |
| 表单数据上下文：`useFormItem()` 取 `formData`，每个 form 独立 | `packages/hooks/src/logic/useForm.ts:17-29`、`useFormItem.ts:7-9` |
| 已存在事件总线（含最近事件缓存），但只在 EBuilder/EDesigner 根节点创建 | `packages/hooks/src/common/createEventBus.ts:8-168`、`builder.vue:124`、`designer.vue:164` |

**结论**：引用组件需要的「值 + 全表单数据 + 只读 + 设计态」四类上下文都现成，**不需要改渲染器**；依赖追踪直接用 Vue 响应式（`formData` 是 `reactive`）。

### 1.3 元数据与组件映射（当前唯一的「类型合成」入口）

| 事实 | 证据 |
|---|---|
| `Property` 只有 `field/label/type/scale/unit/entity/group/active` 8 项 | `packages/types/src/designer.ts:18-48` |
| `mapPropertyType`：`ref → select`，其余 6 类各自映射 | `packages/utils/src/common/businessFields.ts:19-41` |
| `ref` 的 `entity` 作为**白名单例外**写入 `node.props.entity` | `packages/utils/src/common/businessFields.ts:12, 48-60` |
| `buildFieldSchema` 按 `config.attribute` 白名单过滤预设 props | `packages/utils/src/common/businessFields.ts:124-162` |
| 元数据校验会检查映射后的组件在本库是否存在，不存在则**跳过字段 + 告警** | `packages/hooks/src/designer/useBusinessFields.ts:117-134` |
| 受控单轨：输入类组件只能由字段映射产生，不直接进面板 | `specs/controlled-only.md:31-41`、`packages/utils/src/common/controlledMode.ts:1-32` |

**结论**：`mapPropertyType` 是「类型合成」的天然落点；把 `ref` 从「固定 select」改成「按实体解析 + 降级链」即可，改动面极小；新组件带 `input: true` 后由受控面板自动使用。

### 1.4 真实数据的引用实体分布

`specs/mocks/property.mock.json` 361 个可用字段中，`ref` 实体分布（按族归并）：

| 族 | 典型 entity | 出现次数 | 源系统交互形态 | **本轮形态** |
|---|---|---|---|---|
| 人员 | `organization.Staff` | 11 | 多选 + 弹窗 | 平铺 + 搜索 + 多选 |
| 部门 | `organization.Department` | 4 | 树 + 仅所属部门 | 平铺 + 搜索（树形后续） |
| 自定义档案 | `basedata.Dimension.*` | 数十 | 树或搜索 | 平铺 + 搜索/本地过滤 |
| 枚举 | `basedata.Enum.*` | 4 | 本地选项 | 平铺 + 本地过滤 |
| 城市 | `basedata.city` | 7 | 远程搜索 | 平铺 + 远程搜索 |
| 收款信息 | `pay.PayeeInfo` | 2 | 配置弹窗 | 通用引用降级 |
| 业务对象 | `datalink.DataLinkEntity.*` | 数十 | 卡片/子表单 | 通用引用降级 |
| 其它 | `flow.FeeType`、`trip.TripType`、`requisition.*`… | 十余 | — | 通用引用降级 |

**结论**：1 个 `ref-select` 即可覆盖「平铺/可搜索」形态的全部引用族（约 3/4 字段）；树形与人员弹窗是**交互形态增强**，后续按同一注册表追加，不影响已落盘 schema。

### 1.5 tdesign 可用组件（已核对安装版本 1.20.11）

| 需求 | tdesign 组件 | 关键 API（已核对类型定义） |
|---|---|---|
| 下拉 / 多选 / 远程搜索 | `Select` | `filterable`、`onSearch(filterWords)`、`options`、`multiple`、`loading`、`max` |
| 分页「加载更多」 | `Select` | `panelBottomContent`（下拉底部插槽）、`onPopupScroll`（后续滚动加载） |
| 清空 / 禁用 / 尺寸 | `Select` | `clearable`、`disabled`、`size`（适配包已有 `normalizeSize`/`sanitizeAttrs`） |
| 只读展示 | 原生 `span`（统一 `.ep-ref-display` 样式） | 不依赖组件库，四库产物一致 |
| 后续（P5）：树 / 人员 | `TreeSelect` / `Dialog`+`Checkbox`+`Tag` | 该版本均已具备 |

---

## 2. 源系统机制 → 本仓库落点映射

| 源系统机制（spec 章节） | 本仓库处理 | 落点 / 差异说明 |
|---|---|---|
| 全局字段清单 propertySet（§2） | **采纳** | `Property`；差异：没有「模板控件类型」这一维，控件由字段类型 + 属性面板配置决定 |
| 单据模板 specification / 控件类型（§4） | **裁剪** | 本仓库无模板层；元数据可选的引用配置直接进 `Property`，再由属性面板暴露可改项 |
| 合成类型 type（§5） | **保留为纯函数** | `synthesizeRefType()` 产出 `ref:<entity>` / `list:ref:<entity>[:control]`，只用于注册表查找键、日志与调试；**落盘仍用组件 type**（`ref-select`），因为本仓库 `schema.type` 就是组件键，跨库迁移依赖同名 type |
| 组件注册表：精确 type / name / 谓词 / 兜底（§6.1） | **简化采纳** | 「实体族 → 展示族 → 组件 type」显式映射 + `resolveRefWidgetType()` 显式降级链；不做 name/谓词匹配，避免源系统「数组顺序 + 排除清单」的脆弱点 |
| 同一 type 三种场景（§6.2） | **收敛为两种** | 编辑 + 只读在同一组件内分支（同一注册表、同一格式化规则）；明细行当前无承载组件，仅保留 `scope` 字段预留 |
| 展示形态分族（§6.3） | **本轮收敛为 1 族** | 只实现 select 族；tree / staff 族为 P5，准入条件写成「交互形态不兼容才新增族」 |
| 四类取数通道（§7.1） | **采纳** | `RefAdapter.loadAll / search / resolve`（全量、依赖检索+远程搜索合一、按 id 回填）；返回值都用四态标记 |
| 通道与类型对应（§7.2） | **采纳并修正** | 平铺 = 全量 + 本地过滤；远程搜索 = 覆盖式；回填与候选是两条链路（**本方案因存裸 id，回填成为主链路**） |
| 数据刷新触发 / 作用域（§8.1-8.2） | **重构** | 依赖刷新用 Vue `watch` 依赖快照（`formData[dep]` 响应式），天然无初始化时序问题；作用域用 `scope` 字符串（表单名 / 未来行 id） |
| 初始化 200ms 广播缺陷（§8.3） | **不引入** | 值就绪即触发（`formData` 变化 → watch），无隐式时序 |
| 竞态与幂等（§8.4） | **采纳** | `RefRequestGuard`：同 key 复用、旧响应序号丢弃、AbortController 取消；刷新**不清空已选值** |
| 刷新粒度（§8.5） | **采纳** | 见 §5.3 表 |
| 两层过滤 + 规则清单（§9.1-9.2） | **采纳** | 服务端规则由适配器实现；客户端做「仅所属部门（平铺剪枝）/ 不可选节点置灰 / 本地搜索 / 常用分组（预留）」 |
| 四态输出、禁止删节点（§9.3） | **采纳** | 节点带 `state` + `disabled`，不可选置灰可解释 |
| 加载策略（§10） | **裁剪 + 补分页** | v1 做全量 + 远程搜索 + **远程分页（覆盖/追加）**；懒加载、滚动自动加载保留扩展位，组件不感知 |
| 值协议 / 回填 / 展示规则（§11） | **按 S2 调整** | **节点值 = 裸 id**；`RefValue` 只用于适配器出入参与回填缓存；展示统一走「id → 回填值对象 → 格式化」 |
| 状态机（§12） | **采纳** | `idle/loading/ready/empty/error` + `refreshing`（保留旧候选）+ `resolving`（回填中） |
| 三态映射单一来源（§14） | **采纳** | 单一注册表 + 组件内 readonly 分支；不存在「表单/只读/表格」三份映射 |
| 缓存（§10.2） | **采纳（进程内，两类缓存）** | 候选缓存 + **值对象缓存**（id → RefValue）；跨字段/跨行共享；失效点见 §5.4 |
| 未知 type 占位（§18） | **采纳** | 降级链 + `console.warn`，不白屏 |

---

## 3. 总体设计

### 3.1 分层与文件落点

```
packages/types/src/ref.ts           新增：RefValue / 候选四态 / RefAdapter / 注册表接口 / 配置表类型 / 展示格式化选项
packages/types/src/designer.ts      修改：Property 增引用可选字段；DesignerProps 增 refSources
packages/core/.../builder/src/builder.vue  修改：EBuilder props 增 refSources（内联 props 定义）

packages/utils/src/ref/
  entity.ts      实体族识别、展示族、组件 type 解析（含降级链）、type 合成纯函数
  value.ts       值归一化（id / id:name / number / object / array → id 或 RefValue）、展示格式化、等价比较
  option.ts      四态标记、平铺搜索、剪枝（仅所属部门）、扁平化、已选置顶合并（mergeSelectedOptions）、分页结果归一
  dependence.ts  依赖快照（读 formData → {ids, key}）
  registry.ts    RefSourceRegistry 实现 + 默认全局注册表 + registerRefSource()
  rest.ts        createRestRefAdapters：entity→接口配置表 → RefAdapter[]（默认 fetch / dataPath / map）
  request.ts     请求守卫（同 key 去重 / 序号丢弃 / AbortController）
  cache.ts       候选缓存 + 值对象缓存（LRU，key 见 §5.4）
  index.ts       统一导出

packages/utils/src/common/businessFields.ts
  修改：resolvePropertyComponentType（ref → ref-select + 降级链）；getFieldPresets 增加引用配置

packages/hooks/src/ref/
  useRefSource.ts   REF_SOURCE_KEY / provideRefSourceRegistry / useRefSourceRegistry
  useRefField.ts    组合式：状态机 + 取数（含分页/加载更多）+ 依赖刷新 + id→值对象回填 + 已选合并 + 设计态/只读 + 缓存
  index.ts

packages/core/src/components/builder/src/builder.vue    修改：refSources prop → provide 注册表
packages/core/src/components/designer/src/designer.vue  修改：refSources prop → provide 注册表

packages/ui/tdesign/src/
  ref-select/         index.ts + refSelect.vue（含组件内只读展示分支）
  ref-shared/         useRefSelectAttrs.ts（schema props ↔ 组件 attrs 胶水）、refDisplay.vue（只读展示）
  index.ts            修改：注册 ref-select（不设 groupName，不进组件面板）
  index.less          修改：引用字段展示/标签样式对齐

packages/ui-kit/panel-ui/src/components/ERefDependenceEditor/   新增：依赖字段编辑器
packages/ui-kit/panel-ui/src/components/index.ts                 修改：注册 ERefDependenceEditor

examples/src/views/designer/refFields/   新增：引用字段 demo（4 类字段 + mock 适配器 + 回填演示）
examples/src/router/index.ts              修改：新增路由

specs/ref-field.md                        本文档
docs/updateLog.md / docs/guide/components/refField.md  新增文档段落
```

### 3.2 运行时数据流（存裸 id 版）

```
EDesigner / EBuilder  props.refSources: RefAdapter[]
        │ provide(REF_SOURCE_KEY, registry)
        ▼
useRefField(props)
   ├─ useRefSourceRegistry().get(entity) ── 无适配器 → 降级（静态 options / 空态）
   ├─ 候选链：策略（all / remote / remote+分页）→ loadAll / search（覆盖 / 追加）→ 客户端四态 + 本地过滤（仅 all）→ options
   ├─ 值链：modelValue（裸 id）→ 查值对象缓存 → 缺失则 adapter.resolve(ids) → 写缓存
   │        （挂载、值变化、只读态都走这条；设计态跳过）
   ├─ 依赖链：watch(resolveRefDependence(formData, props.dependence).key) → 重取候选
   └─ 状态：idle/loading/ready/empty/error + refreshing + resolving
        │ options / resolvedValues / display / status
        ▼
tdesign ref-select
   ├─ 编辑态：TSelect（多选、filterable、远程 onSearch 防抖）+ 四态置灰
   ├─ 只读态：refDisplay（用回填值对象格式化，不请求候选）
   └─ 设计态：占位/示例选项，不发起任何请求
```

### 3.3 三条硬边界

1. **组件不直接调接口**：只消费适配器；适配器由宿主按实体注册，设计器包不发任何业务请求。
2. **映射单一来源**：`mapPropertyType → resolvePropertyComponentType` 是唯一「字段 → 组件」入口；只读态不另建映射。
3. **刷新不清值**：候选刷新只改候选，绝不清空已选 id（除非业务显式校验失败，v1 不做自动清值）。

---

## 4. 协议草案（评审重点）

### 4.1 元数据扩展（`Property`，全部可选，向后兼容）

| 字段 | 说明 | 写入 node.props |
|---|---|---|
| `entity` | 已有，实体标识 | `props.entity`（白名单例外，保持现状） |
| `multiple` | 是否多选 | `props.multiple` |
| `selectRange` | 服务端候选范围 | `props.selectRange` |
| `dependence` | 依赖字段列表 | `props.dependence`（§4.5 面板可编辑） |
| `dependenceCondition` | 依赖附加条件 | `props.dependenceCondition` |
| `hideCode` | 隐藏编码 | `props.hideCode` |
| `showFullPath` | 展示全路径 | `props.showFullPath` |
| `onlyBelongDepartment` | 仅所属部门（部门专有） | `props.onlyBelongDepartment` |
| `allowUseDeactivatedData` | 允许保留停用数据 | `props.allowUseDeactivatedData` |
| `resolveStrategy` | 回填策略：`auto`（默认，完整对象零请求）/ `always` / `never` | `props.resolveStrategy` |

> 白名单例外集合从 `{entity}` 扩为 `{entity, dependence, dependenceCondition}`：三项是宿主协议；`entity` 不出现在属性面板，`dependence`/`dependenceCondition` **提供属性面板编辑器**（见 §4.5），不受 `config.attribute` 过滤。其余按现有规则走白名单。
> **配置双通道**：元数据给默认值，属性面板可覆盖并落回 `node.props`（同名以节点值为准）。
> 本轮**不引入** `valueMode`（值固定为裸 id）；对象值作为 P5 可选扩展。

### 4.2 数据源适配器（业务应用实现）

```ts
interface RefAdapter {
  entity: string;                                        // 如 organization.Staff；'*' 为兜底
  strategies?: ('all' | 'remote')[];                     // 支持的取数通道，缺省 all + resolve
  loadAll?(ctx): Promise<RefOptionNode[]>;               // 全量平铺/树（ref-select 只消费平铺，树由适配器 flatten）
  search?(ctx): Promise<RefOptionNode[] | RefPageResult>;                  // 依赖检索 / 远程搜索（覆盖式；可分页）
  resolve?(ctx, ids: string[]): Promise<RefValue[]>;     // **批量**按 id 回填（主链路，宿主必须实现；不支持批量时在适配器内部聚合）
  presentation?: 'select' | 'staff' | 'tree';            // 预留：P5 树形/人员壳使用，本轮忽略
}

/** 分页返回（无分页时 search/loadAll 直接返回数组） */
interface RefPageResult {
  items: RefOptionNode[];
  total?: number;          // 总数；与 page/pageSize 推算 hasMore
  hasMore?: boolean;       // 后端显式告知是否还有更多，优先于 total 推算
  page?: number;           // 当前页码（从 1 开始）
}
```

`ctx` 统一携带：`entity / multiple / keyword / dependence（依赖快照 id 映射）/ selectRange / includeDeactivated / limit / scope / signal`，分页与已选场景另带 `page / pageSize / selectedIds（当前已选 id，供后端"包含已选"模式使用）`。**适配器自己负责服务端过滤与可见性**，组件只做客户端规则。
`RefPageResult.hasMore` 的计算规则：后端给 `hasMore` 优先；否则 `total != null ? page * pageSize < total : items.length === pageSize`。

> 配置表方式（§4.6.1）会由 `createRestRefAdapters()` 编译成上面的 `RefAdapter[]`，两者在运行时等价；口子只有「注册表」一个。

### 4.3 值协议（内部 id 归一，formData 存裸 id）

**结论（按最终确认）**：内部统一按 **id** 归一（比较、缓存、依赖快照都用 id）；formData 落**裸 id**（`string` / `string[]`），与提交口径一致；**读侧兼容**对象值 / `id:name` / 数字（历史数据、宿主直传均可）。`valueMode:'object'` 不做（P5 可选）。

| 入口形态 | 内部归一 | 写回 formData（默认 id） |
|---|---|---|
| `'123'` | `{ id: '123' }` | `'123'` |
| `'123:张三'` | `{ id: '123', name: '张三' }` | `'123'`（名称靠回填） |
| `123`（数字） | `{ id: '123' }` | `'123'` |
| `{ id, name, code, active, fullPath }`（对象值） | 原样归一（属性作首帧展示 + 缓存种子） | `'123'`（首次交互即归一） |
| `['1','2']` / `[{...}]` | 逐项 | `['1','2']` |

- 组件 emit / `setValue`：单选 `string | undefined`，多选 `string[]`。
- **回填（id → RefValue）与交互次数**：默认策略 `auto`——值里已带 `name`（展示需要的 `code` 也在）视为**完整对象，直接展示、不发请求**；只有"只给 id / 缺字段"的值才进批量 `resolve`。这样后端一次性填充对象时前端零交互，只给 id 时才回填。`always` 每次刷新（要最新停用状态时用）；`never` 完全信任宿主（缺就显示 id）。
- 读侧兼容对象 / `id:name` / 数字（历史数据、宿主直传均可），**不主动重写 formData**；用户下一次交互才输出 id。
- 展示格式化（四库统一纯函数）：名称优先，`showFullPath` 用全路径；`!hideCode && code` 追加「（编码）」；`deleted` 追加「（已删除）」；`active === false` 追加「（已停用）」；多值用「、」分隔；空值可配文案。

#### 4.3.1 兼容矩阵（读写两侧）

| 数据形态 | 读（挂载 / `setData` / 历史数据） | 写（用户选择后 emit） |
|---|---|---|
| 裸 id `'1001'` | ✅ 识别为 `{ id: '1001' }` | ✅ 输出 id |
| 旧字符串 `'1001:张三'` | ✅ 识别为 `{ id: '1001', name: '张三' }` | 输出 id |
| 数字 `1001` | ✅ 识别为 `{ id: '1001' }` | 输出 id |
| 对象 `{ id, name, code, active, fullPath }` | ✅ 识别；属性作首帧展示 + 缓存种子；**不重写 formData** | 输出 id |
| 数组（多选） | ✅ 逐项识别 | id 数组 |

- **读侧只归一化、不主动重写 formData**：宿主给对象就按对象展示，用户下一次交互才输出 id；
- **写侧固定 id**（最终确认，提交口径）；`valueMode:'object'` 不做（P5 可选）；
- 对象直传只是省掉首帧请求；如要"完全信任宿主对象、不再回填"，配 `trustEmbeddedValue: true`（否则仍会 fresh `resolve`，展示用新值）；
- 同一字段在不同行/不同页面出现两种形态互不影响：内部一律按 id 归一 + 缓存。

### 4.4 四态输出（不删节点）

| state | 触发 | UI |
|---|---|---|
| `selectable` | 正常 | 可点选 |
| `unselectable` | 规则排除（如仅所属部门剪枝外、配置不可选） | 置灰、可解释 |
| `deactivated` | `active === false` | 显示「（已停用）」；可选性由 `allowUseDeactivatedData` 决定 |
| `deleted` | 值已不存在（`resolve` 返回空） | 显示「（已删除）」，保留 id |

> 本轮平铺形态没有父子层级，「可见但不可选」主要用于规则排除与已有值的停用保留；树形父子规则随 P5 树壳启用。

### 4.5 属性面板编辑器（配置双通道的「面板」侧）

新增面板组件 `ERefDependenceEditor`（`packages/ui-kit/panel-ui/src/components/ERefDependenceEditor/`）：

- 读取当前表单作用域内其它字段（同一 `form` 下的 input 节点），多选生成 `props.dependence: { field, condition? }[]`；
- 支持为每个依赖项填写可选条件文本（原样透传适配器，设计器不解释语义）；
- 输出纯 JSON 可序列化数据，不持有运行时状态；
- 注册在 `setupPanel` 的组件表，`ref-select` 的 `config.attribute` 以 `type: 'ERefDependenceEditor'` 引用；
- 其余显隐/多选/编码/路径/范围等简单项复用适配包已有的 `switch` / `select` 编辑器，无需新组件。

### 4.6 后端地址在哪里配置（宿主接入，重点澄清）

**结论：设计器与页面 schema 里都没有"后端地址"这个概念。** 页面只持久化 `entity`（如 `organization.Staff`），地址与请求方式全部由**宿主应用**通过「entity → 接口」的配置表（或等价的适配器函数）提供。

三层职责：

| 层 | 有什么 | 没有什么 |
|---|---|---|
| 页面 schema（落盘 JSON） | `type: 'ref-select'`、`props.entity`、`props.multiple` 等 | ❌ 没有 URL、没有 baseURL、没有 token |
| 设计器 / 渲染器 | 按 `entity` 查表取适配器 | ❌ 不知道后端地址，不发业务请求 |
| 宿主应用 | `entity → 接口` 配置表（或适配器函数），用自己的 request/axios + baseURL | — |

这样做的好处：同一份页面 JSON 可以在 dev / staging / prod 之间迁移，换环境只换宿主配置，页面不用改。

#### 4.6.1 配置表方式（推荐；和上传的 action 地址同性质，只是键多一维）

本质就是 **entity → 接口** 的映射表：页面里有 `props.entity`，设计器查表就知道该调哪个接口。宿主只需要维护一张表：

```ts
// 宿主：src/ref-source.config.ts
export const refSourceConfig = {
  baseURL: 'https://api.example.com',
  entities: {
    // 键 = 元数据里的 entity，值 = 该实体的接口
    'organization.Staff': {
      search: '/ref/staff/search',   // GET ?keyword=&departmentId=（依赖快照自动带）
      resolve: '/ref/staff/resolve', // POST { ids } 批量回填
      strategies: ['remote'],
    },
    'organization.Department': {
      list: '/ref/department/list',  // GET
      resolve: '/ref/department/resolve',
      strategies: ['all'],
    },
  },
};

// 用法：配置表编译成适配器（也可直接传配置对象，内部自动编译）
<EDesigner :ref-sources="createRestRefAdapters(refSourceConfig)" ... />
```

> **最简形态（最像上传）**：如果后端提供**一个**通用「按 entity 查询」的接口，配置只需要一个默认端点，entity 作为参数传给后端——此时确实和上传一样是「一个地址」，只是 URL 上多带一个 entity 参数：
>
> ```ts
> export const refSourceConfig = {
>   baseURL: '/api',
>   // 后端统一入口：/api/base/ref/query?entity=organization.Staff&keyword=&ids=
>   defaultEndpoint: { url: '/base/ref/query', method: 'get' },
>   entities: {},            // 特例（结构/鉴权不同）才需要覆盖
> };
> ```
>
> 引用比上传多出的两个端点（`list` / `resolve`）不是机制要求，而是**后端接口能力**决定的：上传只有「写文件」一个动作；引用需要「取候选」「搜索/依赖过滤」「按 id 回填」三种查询。若后端一个接口就能用参数区分这几种查询（如 `ids` 非空即回填），配置表可以只写一个 `defaultEndpoint`。

约定（全部可覆盖）：

- `list` / `search` 返回 `[{ id, name, code, active }]`，或 `{ data: [...] }`；
- `resolve` 返回 `[{ id, name, code, active }]`（**已确认**）；未返回的 id = 已删除，`active` 缺省视为启用，无 `fullPath` 回退名称；`dataPath` 默认兼容裸数组与 `{ data: [...] }`；
- 请求默认用 `fetch` + `baseURL`，可注入宿主自己的 `request`（axios 封装），地址/鉴权都在宿主侧；
- 后端结构不同时用 `dataPath` / `map` 覆盖，例如 `dataPath: 'data.list'`、`map(raw) => ({ id: raw.userId, name: raw.userName })`。

配置表的类型草案：

```ts
interface RestRefSourceConfig {
  baseURL?: string;
  /** 宿主注入的请求实现（axios 包装 / fetch）；不传时用内置 fetch + baseURL */
  request?: (config: {
    url: string; method?: 'get' | 'post'; params?: any; data?: any; signal?: AbortSignal;
  }) => Promise<any>;
  /** 默认端点：后端若提供一个「按 entity 参数查询」的通用接口，这里配一次即可 */
  defaultEndpoint?: RefEndpointConfig;
  entities: Record<string, RefEntityEndpointConfig>;
}

interface RefEntityEndpointConfig {
  list?: RefEndpointConfig | string;      // 全量平铺（策略 all）
  search?: RefEndpointConfig | string;    // 关键字 / 依赖检索（策略 remote，可分页）
  resolve?: RefEndpointConfig | string;   // 批量按 id 回填
  strategies?: ('all' | 'remote')[];
  /** 请求是否携带当前已选 id（默认 false；后端支持"搜索包含已选"时打开） */
  queryWithSelected?: boolean;
}

interface RefEndpointConfig {
  url: string;
  method?: 'get' | 'post';
  /** 列表数据在响应里的路径，默认 'data'；resolve 支持数组或 {id: 对象} */
  dataPath?: string;
  /** 分页声明；不配则该端点不分页 */
  pagination?: RefPaginationConfig;
  /** 把后端原始结构映射成值协议字段（id/name/code/active/deleted/fullPath） */
  map?: (raw: any) => Record<string, any>;
  /** 追加请求参数（静态值或函数；默认已带 keyword / ids / dependence / selectRange / page） */
  params?: Record<string, any> | ((ctx: any) => Record<string, any>);
}

interface RefPaginationConfig {
  itemsPath?: string;     // 默认 'data.list'
  totalPath?: string;     // 默认 'data.total'
  hasMorePath?: string;   // 后端显式 hasMore 路径
  pageParam?: string;     // 默认 'pageNo'
  sizeParam?: string;     // 默认 'pageSize'
  size?: number;          // 默认 20
  startPage?: number;     // 默认 1
}
```

#### 4.6.2 适配器函数方式（逃生舱：非标准 REST / 特殊网关）

宿主接入示例（写在业务系统的启动/页面入口，不在设计器包里）：

```ts
// 宿主：src/ref-sources.ts（示例）
import type { RefAdapter } from 'nada-designer';
import { http } from './http'; // 宿主自己的 axios 实例，baseURL 在这里配

const staffAdapter: RefAdapter = {
  entity: 'organization.Staff',
  strategies: ['remote'],
  // 远程搜索 / 依赖检索：ctx 里带 keyword、依赖快照、范围等
  async search(ctx) {
    const { data } = await http.get('/ref/staff/search', {
      params: {
        keyword: ctx.keyword,
        departmentId: ctx.dependence?.departmentId,
        range: ctx.selectRange,
      },
    });
    return data.map((item: any) => ({
      id: String(item.id),
      name: item.name,
      code: item.code,
      active: item.active,
    }));
  },
  // 批量回填：裸 id 值协议下展示主链路
  async resolve(ctx, ids) {
    const { data } = await http.post('/ref/staff/resolve', { ids });
    return data;
  },
};

const departmentAdapter: RefAdapter = {
  entity: 'organization.Department',
  strategies: ['all'],
  async loadAll(ctx) {
    const { data } = await http.get('/ref/department/tree', {
      params: { scope: ctx.selectRange },
    });
    return flattenDepartmentTree(data); // ref-select 消费平铺
  },
  async resolve(ctx, ids) {
    const { data } = await http.post('/ref/department/resolve', { ids });
    return data;
  },
};
```

两种注册方式（择一）：

```vue
<!-- 方式 A：实例级（推荐；多实例隔离，demo/测试也不会串数据） -->
<EDesigner
  :model-id="modelId"
  :business-field-loader="loadBusinessFields"
  :ref-sources="[staffAdapter, departmentAdapter]"
/>
```

```ts
// 方式 B：全局注册（单实例/老代码简单接入）
import { registerRefSource } from 'nada-designer';
registerRefSource(staffAdapter);
registerRefSource(departmentAdapter);
```

> `ref-sources` 同时接受**配置对象**（`RestRefSourceConfig`），内部自动 `createRestRefAdapters`；即「配置表」和「适配器函数」同一个入口，可混用（配置表优先编译，函数原样使用）。

**与上传的异同（澄清）**：两者本质同构——都是宿主配置「能力 → 地址」的映射，也都可以「告诉它是什么，就查表调接口」。差异只在**键与端点数量**：上传是 1~2 个固定 URL（键 = 图片 / 文件）；引用是每个 entity 2~3 个端点（`list` / `search` / `resolve`），键 = 元数据里的 entity（不用逐字段配）。因此推荐配置表方式（§4.6.1）；适配器函数只是配置表覆盖不了的情况（签名、特殊响应结构、RPC 网关）的逃生舱——配置表内部就是编译成适配器，两者可混用。

**demo / 离线**：examples 里的 `refFields` demo 用 mock 适配器（返回假数据、无网络），换成真实后端时只需替换 `examples/.../refSources.ts` 里的 adapter 实现，设计器与页面 schema 不动。

### 4.7 分页、过滤与已选值展示（重点）

#### 4.7.1 一条原则：候选集合 ≠ 已选值集合

| 集合 | 来源 | 生命周期 | 作用 |
|---|---|---|---|
| 候选 options | `list` / `search` 查询结果（含分页、过滤、依赖） | 随查询变化，可能被覆盖/追加 | 决定"能选什么" |
| 已选 selectedNodes | formData 里的 id + `resolve` 回填的值对象缓存 | 随值变化，**候选刷新不清空** | 决定"已选怎么显示" |

二者独立维护、渲染时合并。**这是"列表里没有已选也能正确显示"的前提**（也对应源系统 §8.4「刷新不清值」）。

#### 4.7.2 分页协议

请求侧：`RefQueryContext` 增加 `page`（从 1 开始）、`pageSize`；配置表用 `pagination` 声明参数名与响应路径（见 §4.6.1 的 `RefPaginationConfig`）。

```ts
'organization.Staff': {
  search: {
    url: '/ref/staff/search',
    pagination: {
      itemsPath: 'data.list', totalPath: 'data.total',
      pageParam: 'pageNo', sizeParam: 'pageSize', size: 20,
    },
  },
  resolve: '/ref/staff/resolve',
  strategies: ['remote'],
}
```

- 响应：`search` 可返回数组（不分页）或 `RefPageResult`（分页）；`hasMore` 规则见 §4.2。
- 交互（v1）：下拉底部 `panelBottomContent` 显示「加载更多 / 加载中 / 没有更多」，点击加载下一页并**追加**；滚动自动加载留到后续迭代。
- 关键字变化 → page 复位 1、**覆盖**候选（"远程搜索覆盖式"）；依赖变化 → 同样覆盖并归零分页。
- `all` 策略（全量平铺）不做分页；本地过滤 + 本地分页不实现。

#### 4.7.3 已选值是否要出现在候选列表

**推荐：候选按查询语义原样返回（通常不含已选），前端把已选项「置顶合并」进下拉展示。**

理由：
1. 搜索语义下强行让后端包含已选，会污染结果、`total` 与分页计数；
2. 已选项本来就有值对象缓存，合并成本 O(n)；
3. 置顶后用户能看到并移除"已选但不在当前筛选范围"的项，避免"值看不见、删不掉"。

合并算法 `mergeSelectedOptions(options, selectedNodes)`：

1. 按 id 去重（候选优先，顺序按候选）；
2. 已选但不在候选中的项 → 置顶，标记 `pinned: true` + 对应 `state`（停用/删除/不可选）；
3. 只影响展示，**不写候选缓存**，不改变搜索/分页语义。

可选开关：`queryWithSelected: true` 时请求带 `selectedIds`（`ctx.selectedIds` 暴露给 `params`），后端把已选一并返回；前端仍去重合并（幂等）。开启后需后端保证 total/分页计数不含已选（或前端按搜索结果计数）。

**如果后端不返回已选项，名称/编码怎么显示？— 靠回填，不靠候选：**

1. 挂载 / `modelValue` 变化 → 批量 `resolve(ids)` → 写值对象缓存；
2. 标签 / 只读展示 → `formatRefValue(resolvedValue)`（名称/编码/全路径/停用/删除规则，与候选无关）；
3. `resolve` 缺失或失败 → 回退候选匹配 → 再回退显示 id；
4. 因此"候选不含已选"不影响展示正确性，只影响下拉里是否列出它（置顶合并解决）。

#### 4.7.4 已选值的状态与展示

| 已选值状态 | 展示 | 交互 |
|---|---|---|
| 在候选内且正常 | 名称（编码） | 正常 |
| 不在当前候选（搜索未命中 / 分页未加载 / 依赖范围外） | 置顶 + 名称（编码） | 可移除；默认**不清值**；可选 `clearInvalidOnDependenceChange` |
| 已停用 | 名称（已停用） | 可移除；`allowUseDeactivatedData` 决定能否再选回 |
| 已删除（`resolve` 返回空） | id（已删除） | 保留 id，不可重选 |
| 无适配器 / 回填失败 | id（可 hover 提示） | 保留 id，不报错 |

#### 4.7.5 过滤

- **服务端过滤（推荐）**：配置表 `params` 支持静态值或函数（拿 `ctx`：keyword / dependence / selectRange / page / selectedIds），随请求发送；
- **动态依赖过滤**：`props.dependence` 快照自动进 `ctx.dependence`，`params` 决定拼哪些查询参数；
- **客户端过滤**：仅 `all` 策略做（本地搜索 + 四态标记 + 仅所属部门剪枝）；`remote` / 分页策略**不做本地过滤**，否则会隐藏"未加载但命中"的项；
- 已选置顶属于展示合并，不参与过滤。

#### 4.7.7 已选值的名称/编码等属性从哪来（数据来源优先级）

formData 里只有 id；名称/编码/全路径/停用/删除标记都是**派生展示数据，不落盘**，运行时按以下优先级获取：

| 优先级 | 来源 | 场景 | 请求成本 |
|---|---|---|---|
| 1 | 值对象缓存（key = `entity \| id`） | 本次会话已回填过（同字段 / 其它字段 / 未来多行复用） | 0 |
| 2 | **入口对象自带的属性**（对象值 / `id:name`） | 宿主直传完整对象、迁移旧数据 | 0 |
| 3 | 当前候选 options（或静态 `props.options`） | 全量策略、搜索结果、已合并的置顶项 | 0 |
| 4 | **批量回填 `adapter.resolve(ctx, ids)`** | 有 id 但缓存/候选/对象都没有：刷新页面、只读页、复制单据、跨环境迁移 | 1 批请求 / 实体 |
| 5 | 裸 id | 以上都拿不到（无适配器 / resolve 失败） | 0 |

时机与去重（默认 `resolveStrategy: 'auto'`）：

- **完整性判定（auto）**：`id` + `name` 都有 → 视为完整，直接展示、**零请求**；`code` / `active` 缺失不触发回填（展示按缺省处理，需要最新状态用 `always`）。
- **挂载**（有值）：完整对象直接进缓存并展示；只对"只给 id / 缺 name"的值，收集同实体的 id **一次批量** `resolve`；
- **modelValue 变化**（用户选择 / `setData` / 联动赋值）：只补"新出现且不完整 / 未缓存"的 id，完整对象与已缓存直接复用；
- **只读态**：不请求候选，只按上述策略回填；
- **设计态**：不发请求，显示占位 / id；
- **共享**：同实体的多个引用字段（未来多行）共用值对象缓存，按 id 回写；批量按适配器上限分批（默认 200 个/批，可配）。
- **策略可配**：`auto`（默认，完整即跳过）/ `always`（总是刷新最新状态）/ `never`（完全信任宿主，缺就显示 id）；字段级 `props.resolveStrategy`，也可由元数据 / 配置表给默认。

`resolve` 返回契约（**已确认，2026-12-01**）：

```ts
// 返回：数组，每项最多 4 个字段
[{ id: '1001', name: '张三', code: 'EMP001', active: true }]
```

| 返回情况 | 处理 |
|---|---|
| `id` | 统一 `String()` 后按 id 匹配，**不依赖返回顺序** |
| 请求的 id 未出现在返回数组 | 视为**已删除**：展示「(已删除)」，保留 id、不清值 |
| `active === false` | 展示「(已停用)」；`active` 缺省 / `undefined` 视为**启用** |
| 无 `fullPath` | `showFullPath` 自动回退展示名称 |
| 无 `deleted` 字段 | 由"是否返回该 id"推断，不要求后端额外字段 |
| 额外字段 | 忽略（或收进 `value.form`），不参与格式化 |
| 返回 `{ data: [...] }` 包装 | `dataPath` 默认兼容"裸数组 / `.data`"两种；深层包装用 `dataPath` 指定 |

- 只回填展示字段，**不修改 formData 的值**（id 不变、不自动清值）；
- 返回条数少于请求 id 数是正常情况（部分已删除/无权限），不视为错误。

为什么名称不落盘：

1. 名称/编码可改名、停用状态会变，落盘即过期；
2. 权限/可见性可能随人变化；
3. 页面 JSON 跨环境迁移时只有 id 稳定；
4. 与表单提交口径一致：提交只交 id，名称属于"引用完整性"的展示派生数据。

```ts
// 运行时伪代码：整个表单一次批量回填
const idsByEntity = collectSelectedRefIds(pageSchema); // { 'organization.Staff': ['1','2','3'] }
for (const [entity, ids] of Object.entries(idsByEntity)) {
  const adapter = refSourceRegistry.get(entity);
  const values = await adapter?.resolve?.({ entity }, ids); // 后端批量接口
  values?.forEach((value) => refValueCache.set(`${entity}|${value.id}`, value));
}
// 渲染：formatRefValue(refValueCache.get(`${entity}|${id}`)) → 张三（EMP001）
```

> 因此「已选集合只有 id」和「列表不含已选」都不影响展示：名称来自**回填 + 缓存**，与候选是否包含它无关。若后端连批量回填都没有，则退化为：全量策略下从候选里匹配 → 仍无则显示 id（体验差，S6 已确认后端支持批量）。

---

## 5. 关键规则表

### 5.1 实体族 → 组件 → 取数（本轮）

| 实体族 | 判定规则 | 组件 type | 默认取数 | 搜索 | 回填 |
|---|---|---|---|---|---|
| 人员 staff | `organization.Staff*` | `ref-select` | `search`（分页） | 远程防抖（覆盖 + 追加） | 必须（展示姓名） |
| 部门 department | `organization.Department*` | `ref-select` | `loadAll`（适配器可 flatten 树） | 本地 | 必须（展示名称/路径） |
| 自定义档案 dimension | `basedata.Dimension*` | `ref-select` | `loadAll` 或 `search` | 本地或远程（适配器声明） | 必须 |
| 枚举 enum | `basedata.Enum*` | `ref-select` | 元数据 `options` 或 `loadAll` | 本地 | 可选（候选已带 label） |
| 城市 city | `basedata.city*` | `ref-select` | `search`（分页可选） | 远程防抖（覆盖 + 追加） | 必须 |
| 收款信息 / 业务对象 / 其它 | `pay.PayeeInfo*`、`datalink.*`、其余 | `ref-select` | `loadAll`/`search` | 本地 | 尽力 |

> 实体族本轮只影响默认策略与文案，不影响组件选择（统一 `ref-select`）；P5 引入树/人员壳时由 `presentation` 分流，调用方不改。

### 5.2 降级矩阵（保证「加类型不炸老库」）

| 场景 | 行为 |
|---|---|
| 当前 UI 库没有 `ref-select` | `resolvePropertyComponentType` 走降级链：`ref-select` → `select`（老组件，仍带 `props.entity`） |
| 实体未注册适配器 | 用 `props.options` 静态候选；仍无 → 空态「暂无数据」，设计态显示占位提示；已选 id 仍可展示（回退 id 文本） |
| `resolve` 缺失 / 返回空（实体已删） | 有 `options` 用 label；否则显示 id 或「（已删除）」，不报错、不丢 id |
| 值已停用 | 显示「（已停用）」，是否可选由 `allowUseDeactivatedData` 配置 |
| 接口报错 | 状态 `error` + 可重试；**保留旧候选**，不清值 |
| 只读态 | 不请求候选，仅回填 + 展示 |
| 设计态 | 不发起任何请求（画布用占位/示例选项） |

### 5.3 刷新触发与粒度

| 触发 | 动作 | 不应发生 |
|---|---|---|
| 挂载 / 依赖快照变化 | 按策略重取候选（序号丢弃旧响应） | 不清空已选 id |
| `modelValue` 变化 | 回填不完整的值（`auto`：完整对象零请求） | 不重拉候选、不重写 formData |
| 远程搜索输入 | 防抖后覆盖式搜索，分页归零 | 不改已选 id；不保留旧搜索结果 |
| 下拉「加载更多」 | 追加下一页候选（分页内去重） | 不覆盖已有候选、不动已选 |
| 手动刷新 | `force` 绕过候选缓存 | — |
| 只读 / 设计态 | 只回填 / 完全不请求 | — |
| 适配器重注册 / 缓存失效 | 下次取数走新数据 | — |

### 5.4 缓存（两类）

| 缓存 | key | 作用域 | 失效 |
|---|---|---|---|
| 候选缓存 | `entity \| dependenceKey \| selectRange \| includeDeactivated` | 模块级共享（多字段/未来多行复用） | 手动刷新、适配器重注册、`clearRefCache()` |
| 值对象缓存 | `entity \| id` | 模块级共享（列表/多字段复用同一个 id 的回填结果） | 适配器重注册、`clearRefCache()`、手动刷新当前值 |

容量：LRU（默认候选 50 个 key、值对象 500 条）。远程搜索词不入缓存；**分页结果不缓存**（候选缓存只服务 `all` 策略与首屏，已选合并每次渲染实时计算）。

### 5.5 三态一致性

| 维度 | 编辑态 | 只读态 | 明细行（未来） |
|---|---|---|---|
| 类型判定 | 同一 `resolvePropertyComponentType` | 同左 | 同左 |
| 值协议 | 裸 id（`string` / `string[]`，提交口径）；内部 id 归一 | 同左 | 同左 |
| 格式化 | `utils/ref/value.ts` | 同左 | 同左 |
| 过滤规则 | 完整 | 不需要 | 完整（预留 scope） |
| 候选来源 | 适配器 | 不请求 | 适配器 + 共享缓存 |
| 回填 | 适配器 `resolve` | 适配器 `resolve` | 同左 + 共享缓存 |
| 展示组件 | `ref-select` 控件 | `ref-select` 内 `refDisplay` 分支 | 未来 |

---

## 6. 对源系统「12 个规划问题」的回答（§16）

| # | 问题 | 本方案回答 |
|---|---|---|
| 1 | 注册表匹配优先级？是否保留谓词兜底？ | 不做通用谓词；用「实体族 → 展示族」显式映射 + 显式降级链（`ref-select` → `select`），禁止依赖数组顺序 |
| 2 | 刷新协议：总线 / 响应式 / 结合？作用域？ | **响应式为主**（`watch` 依赖快照）；不引入事件总线依赖；作用域用 `scope` 字符串预留（表单名 → 未来行 id） |
| 3 | 初始化顺序？ | 不需要拓扑排序：依赖值变化即重算快照；值就绪即取数，无 200ms 隐式时序 |
| 4 | 加载策略首版到哪一档？ | 全量 + 远程搜索（覆盖式）；懒加载/分页不实现，`strategies` 预留扩展位 |
| 5 | 是否采纳四态？原因是否文案化？ | 采纳；`state` 供 UI 置灰与标记，原因 v1 用固定文案（不可选/已停用/已删除），自定义文案 v2 |
| 6 | 缓存键与失效点？跨行共享？ | 见 §5.4；候选 + 值对象两类缓存，模块级共享；失效点：手动刷新 / 适配器重注册 / 宿主清理 |
| 7 | 三态一致性如何保证？ | 单一 `mapPropertyType → resolvePropertyComponentType` + 单一格式化函数 + 组件内只读分支；不建第二份映射 |
| 8 | 新增实体 / 新增展示族准入？ | 新增实体：注册 `RefAdapter`，前端零改动；新增展示族：必须交互形态不兼容 + 4 库同时提供同名组件 + 走 type 白名单 |
| 9 | 降级策略？ | 见 §5.2 矩阵；核心原则：设计器永不因引用类型缺失而白屏 |
| 10 | 规模假设？ | 按 mock 数据：人员千级、部门百级、档案百级、枚举 <50；万级实体由适配器声明 `remote` |
| 11 | 非功能指标？ | 首屏不因引用字段阻塞（异步 + 骨架）；搜索 300ms 防抖；同 key 请求去重 |
| 12 | 与源系统元数据契约的兼容层？ | `Property` 保持超集（新增字段全部可选）；源系统字段（`cnLabel`/`elemType` 等）在 loader 侧丢弃，设计器不做兼容层 |

---

## 7. 实施计划（本轮 5 期）

| 期 | 内容 | 交付物 | 验收 |
|---|---|---|---|
| **P0** | 方案评审（本文档） | 决策确认（§8） | 评审通过后再动代码 |
| **P1** | 共享内核：types + utils/ref + hooks/ref | 纯逻辑（含 `createRestRefAdapters` 配置表工厂）+ 组合式 + 单测 | `utils/ref` 单测全绿；hooks 覆盖取数/依赖/竞态/回填/降级 |
| **P2** | tdesign 单壳：`ref-select` + 依赖字段编辑器 | 1 个组件 + 注册 + 样式 + 只读展示 + 分页「加载更多」+ 已选置顶合并 + `ERefDependenceEditor` | L1 契约（type/input/attribute/bindModel）+ jsdom 渲染冒烟 + 编辑器可用 |
| **P3** | 接入：`EDesigner/EBuilder.refSources` + `businessFields` 映射与降级链 | core 改动 + 映射 + 降级 | 四库切换不报「组件未注册」；antd/element/naive 自动走 `select` |
| **P4** | demo + 文档 + 回归 | examples demo（4 类字段 + mock 适配器 + 回填）、updateLog、guide | 手测清单 + `vitest`/`typecheck`/`lint`/`tdesign build` |
| **P5**（后续迭代，非本轮） | 树形壳 `ref-tree-select`、人员壳 `ref-staff`、`payeeInfo`/`datalink`、明细行、`valueMode='object'` | 增量组件 | 同 §9 验收 |

**工作量粗略（本轮）**：P1 约 1.5 人日、P2 约 1.5 人日（含依赖字段编辑器）、P3 约 0.5 人日、P4 约 1 人日；P5 每个展示壳约 1 人日 + 四库各约 1 人日（内核零改动）。

**为什么先做 tdesign**：四包同构，tdesign 是仓库内已实测通过契约与集成测试的样板包（`specs/ui-adapter-contract.md:72`、`packages/ui/tdesign/src/__test__/integration.test.ts`），先做它验证内核与壳的边界，再复制到其它三库成本最低。

---

## 8. 决策清单（S1-S8 已确认；D4-D15 采纳建议值，可随时调整）

| # | 决策 | 结论 | 影响 |
|---|---|---|---|
| S1 | 首版范围 | ✅ **只做 `ref-select` 1 个组件** | P2 工作量收敛为 1 个壳 |
| S2 | 值协议 | ✅ **formData 存裸 id**（`string` / `string[]`，提交口径）；内部 id 归一；读侧兼容对象 / `id:name` / 数字 | 回填成为主链路；需值对象缓存与 `resolving` 状态 |
| S3 | 推进方式 | ✅ 先方案、后代码 | 方案定稿后才动代码 |
| S4 | 存量页面 | ✅ **不动存量页面**，仅新增组件 | 不做迁移逻辑；旧 `select` 节点原样渲染 |
| S5 | 配置来源 | ✅ **元数据 + 属性面板双通道** | `Property` 扩可选字段 + 新增 `ERefDependenceEditor` |
| S6 | 回填接口 | ✅ **支持批量按 id 查** | `resolve(ctx, ids)` 一次回填当前值集合 |
| S7 | 交付范围 | ✅ 代码 + demo + 文档 + 测试 | P4 含 examples / updateLog / guide / 单测 |
| D4 | 依赖刷新用响应式 watch，不接事件总线？ | ✅ **采纳：响应式 watch** | 去掉 200ms 时序缺陷；明细行场景需扩展 scope |
| D5 | 是否首版就做候选 + 值对象缓存？ | ✅ **采纳：做**（模块级 LRU） | 多字段/未来多行性能；裸 id 下回填缓存尤其重要 |
| D6 | 属性面板是否暴露 `dependence` 编辑？ | ✅ **采纳：暴露**（S5 双通道） | 新增 `ERefDependenceEditor` 面板组件 |
| D7 | 无适配器时是否允许手填 `props.options`（静态候选）兜底？ | ✅ **采纳：允许**（枚举/演示场景） | demo 与离线可用性 |
| D8 | 只读态回填失败（无 resolve / 返回空）显示什么？ | ✅ **采纳：显示 id + 「（已删除）」标记**；有旧对象值时先用旧 name 兜底 | 只读页观感 |
| D9 | 已选项在下拉里的位置 | ✅ 建议：**置顶合并**（`pinned`）；独立分组需组件库分组支持，P5 再说 | 候选排序与展示 |
| D10 | 依赖变化后已选值默认是否清空 | ✅ 建议：**不清空**，置顶标记"不在当前范围"，用户可主动移除；可选 `clearInvalidOnDependenceChange` | 避免丢数据；与源系统 §8.4 一致 |
| D11 | 分页交互：按钮 vs 滚动自动加载 | ✅ 建议：v1 底部「加载更多」按钮；滚动自动加载放 P5 | 跨库 UI 工作量 |
| D12 | 搜索请求是否带已选 id（`queryWithSelected`） | 取决于后端能力：默认 false（前端置顶合并）；后端支持"搜索包含已选"时开启 | 分页 / total 计数口径 |
| D13 | 写回形态：提交给后端的值是 id 还是对象 | ✅ **id**（最终确认：提交口径为 id）；**读侧仍兼容对象 / `id:name` / 数字**；`valueMode:'object'` 不做（P5 可选） | 提交只交 id；名称全靠回填展示 |
| D14 | 分页返回形态 | ✅ **返回 total**：`{ list, total }`，前端按 `page*pageSize < total` 推算 hasMore；`pagination.totalPath` 可配 | 分页交互与"没有更多"判定 |
| D15 | 回填策略：完整对象是否还发回填请求 | ✅ **默认 `auto`**：后端已填充 `id+name` → 零请求直接展示；只给 id / 缺字段才批量回填 | 目的：减少前后端交互；需要最新停用状态时用 `always` |

---

## 9. 验收标准（行为级，裁剪自源系统 A1-A16）

| # | 场景 | 期望 |
|---|---|---|
| A1 | 金额字段 | 不触发任何引用取数 |
| A2 | 人员字段 | 渲染 `ref-select`，`entity` 决定取数实体；多选/搜索可用 |
| A3 | 部门字段 | 渲染 `ref-select`，候选来自适配器（本轮平铺；树形 P5） |
| A4 | 未知 entity | 仍渲染 `ref-select`；无适配器时用静态 `options` 或空态，可回填/展示 |
| A5 | 依赖字段变化 | 仅本字段候选刷新，无关字段不请求 |
| A6 | 快速连续改依赖 | 只落地最后一次结果，无闪烁错值 |
| A8 | 只有 id 的历史数据 | 打开即回填并正确显示名称/编码/停用标记 |
| A9 | 值指向已删除实体 | 显示「（已删除）」，不报错不丢 id |
| A10 | 只读页 | 无候选请求，只有回填请求；展示与编辑态一致 |
| A11 | 新增引用实体 | 注册适配器即可，编辑/只读同时生效（同一套 type 映射） |
| A12 | 搜索型字段 | 防抖、取消、覆盖结果、无结果有提示 |
| A13 | 无可见数据 | 区分「真的没有」（空态）与「没有权限」（适配器返回空 + 状态） |
| A14 | 依赖为空且允许取消 | 可切全量数据并正常选（`allowCancelDependence` 预留，不实现则展示说明） |
| A15 | 不可选节点 | 置灰、可见、不删除（四态 `unselectable`） |
| A16 | 切到 antd/element/naive（未实现引用壳） | 自动降级 `select`，不报未注册、不丢字段 |
| A17 | 分页搜索 | 首屏一页；「加载更多」追加且去重；换关键字覆盖候选并归零分页 |
| A18 | 已选不在候选（搜索未命中 / 分页未加载 / 依赖范围外） | 已选仍置顶显示名称（编码）且可移除；默认不清值 |
| A19 | 已选已停用 / 已删除 | 分别显示「（已停用）」「id（已删除）」，保留 id、不报错 |

---

## 10. 风险与未决项

| 风险 / 未决 | 说明 | 缓解 |
|---|---|---|
| 裸 id 值协议下的展示成本 | 每个有值字段都要回填；列表场景放大请求 | 值对象缓存 + 批量 `resolve(ids)`（适配器一次性回填当前值集合）+ 骨架 |
| 部门/人员平铺体验 | 本轮无层级浏览、无弹窗 | 明确 P5 计划；先保证机制与数据链路正确 |
| 设计态占位 | 画布必须「看起来对」但不能请求 | 组件内 `isDesignMode` → 示例选项 + 禁用；P2 手测 |
| 跨库 schema 迁移 | 引用 type 必须四库同名 | 统一 `ref-select`；未实现的库降级 `select` |
| 表单校验拿 id | 必填/自定义校验拿到字符串 id（多选为 id 数组） | 校验统一按「取 id 判非空」；读侧对象先归一再校验 |
| 历史数据对象值名称过期 | 宿主旧数据里的 `name/code` 可能过期 | 表单值只存 id；展示用 fresh `resolve` 缓存，旧对象属性只作首帧兜底 |
| 回填时机与 `setData` | EBuilder 在 `onMounted` 后 `setData`，值晚到 | `modelValue` watch 触发回填；两段式天然成立 |
| `datalink`/`payeeInfo` 长尾 | 本轮降级体验不完整 | 文档标注 v2/P5 计划 |
| 明细行 | 仓库无明细行组件 | 只保留 scope 字段，随后续组件一并做 |

---

## 附录 A：上传地址机制（与引用字段对照）

上传组件（`upload-image` / `upload-file`）也是「宿主提供地址」，但只需固定 URL，因此用**三层地址 + 响应契约**，不需要适配器：

| 优先级 | 配置位置 | 说明 |
|---|---|---|
| 1（最高） | `pluginManager.global.uploadImage` / `uploadFile` | 运行时全局；设置后属性面板自动隐藏「请求地址」项（`tdesign/src/index.ts:100-111`、`antd/src/index.ts:127-140`） |
| 2 | `setupXxx(pluginManager, { uploadImage, uploadFile })` | 初始化时写入组件 `defaultSchema.props.action`（`tdesign/src/index.ts:83-97`） |
| 3（最低） | 节点 `props.action` | 属性面板「请求地址」，单组件覆盖（`tdesign/src/upload-image/index.ts:10`） |

请求实现（tdesign 为例）：`action: pluginManager.global.uploadImage ?? attrs.action`、`headers: pluginManager.global.axiosConfig?.headers`（`tdesign/src/upload-image/uploadImage.ts:104-121`）。上传方式 = 组件库原生 `POST multipart/form-data`，字段名取 `props.name`（默认 `file`），`accept` 白名单、`max` 数量、`multiple` 控制。

后端响应契约（`formatResponse`，`uploadImage.ts:85-98`）：`{ data: { url } }` 或 `{ data: 'url' }`，取不到 URL 视为失败；保存值为**逗号分隔的 URL 字符串**（多值 `join(',')`），只收上传成功的文件。

```ts
// 宿主入口示例
import { pluginManager } from 'nada-designer';
import { setupTDesign } from 'nada-designer-tdesign';

setupTDesign(pluginManager, {
  uploadImage: `${baseURL}/upload/image`,
  uploadFile: `${baseURL}/upload/file`,
});
// 或运行时（reactive，改完即生效）
pluginManager.global.uploadImage = `${baseURL}/upload/image`;
pluginManager.global.axiosConfig = { headers: { Authorization: `Bearer ${token}` } };
```

**与引用字段的对照**：

| 维度 | 上传 | 引用字段 |
|---|---|---|
| 需要几个地址 | 图片 1 个 + 文件 1 个 | 每个 entity 2~3 个端点（list / search / resolve） |
| 配置形态 | 固定 URL + headers | **entity→接口配置表**（推荐）/ 适配器函数（逃生舱） |
| 配置位置 | `setupXxx` config / `pluginManager.global` / 节点 `props.action` | `EDesigner/EBuilder.refSources` / `registerRefSource` |
| 落盘 | 全局优先时不落盘；否则 `props.action` 落盘 | 只落 `props.entity`（无地址） |
| 请求发起方 | 组件库原生上传 | 适配器内部 http |
| 响应契约 | `{data:{url}}` / `{data:'url'}` | `RefOptionNode[]` / `RefValue[]` |
| 扩展点 | 目前只有 URL；需要自定义签名/网关时指向网关或补 `uploadRequest` 钩子 | `RefAdapter` 四通道 |

> 注意：examples 里 `setupTDesign(pluginManager)` **没有**传上传地址，所以 demo 中上传组件需要在属性面板手填「请求地址」，或由宿主统一配置全局地址。
