# 备注组件（remark）方案

> 状态：**已按 D 方案实现（仅组件层），受控映射未接入** · 2026-12-02
>
> 关联：`specs/controlled-mode.md` §17.2-5（同一 dataType 多控件）、`specs/ui-adapter-contract.md`（附录 A / TC-C02）

## 1. 背景与目标

- 现状：组件层只有通用的 `input` 与 `textarea`。业务字段里备注/描述类字段（`u_备注`、`u_内部备注`、`description`）在元数据中是 `text`，受控模式固定映射为 `input`（§6.3.1），无法表达"多行、自动高度、两行起步"这类备注语义。
- 目标：
  1. 四套适配器（antd / element-plus / naive-ui / tdesign）各新增一个 **备注** 组件，type 为 `remark`；
  2. 备注字段可以拥有**独立、收敛的配置面板**（不再依赖 input/textarea 通用属性）；
  3. 借备注的拆分让 `input` 保持"单行文本"定位，逐步去掉多行相关配置；
  4. 保留 `textarea` 不动（跨库硬契约，旧 schema 兼容）。

## 2. 关键判断

1. **remark 是组件层 type，不是业务元数据类型**。`PropertyType`（`text/number/money/date/boolean/ref/list`）不新增 `remark`，避免和 propertySet 协议脱节。
2. **`remark` 与 `textarea` 并存**：textarea 已在契约附录 A 中为硬契约（schema 迁移依赖），不改名、不删除；remark 是语义化专用件，二者都是纯文本，互转成本低。
3. **受控组件面板不会直接出现输入类组件**（白名单只放业务字段与布局件），所以 remark 的"能看到/能配置"依赖第 6 节的映射接入；只加组件不接入时，remark 仅能被显式 schema（静态表单/宿主生成）使用。
4. **行为用行数表达，不写死像素**：参考产品的 `54px / min-height / max-height` 是它自己行高、padding 下的魔数；四套库行高/内边距不一致，写死 px 会出现半截行。统一改用 `minRows / maxRows`。

## 3. 组件契约（四库一致）

| 项 | 值 |
| --- | --- |
| `type` | `remark`（kebab-case，满足 TC-C01） |
| `label` | 备注 |
| `groupName` | 表单 |
| `sort` | 706（紧跟 `textarea` 的 705） |
| `input` | `true`（走 FormItem、formData、校验、setValue/getValue） |
| `bindModel` | antd：`value`；其余库缺省 `modelValue` |
| 图标 | `icon--nada--event-note-rounded`（已存在）；或复用 textarea 的 `edit-square` |
| 组件实现 | 各库原生多行文本的薄封装，`index.ts` 零组件库依赖、`component` 懒加载 |
| 事件 | `input` / `change` / `focus` / `blur` |
| 动作 | `focus` / `blur` / `clear` / `select`（与 textarea 现有能力对齐） |

### 3.1 默认 schema

```jsonc
{
  "type": "remark",
  "label": "备注",
  "field": "remark",
  "input": true,
  "props": {
    "placeholder": "请输入备注",
    "autosize": true,
    "minRows": 2,
    "maxRows": 10,
    "showCount": false,
  },
}
```

### 3.2 属性面板（canonical props，四库尽量同一份）

| field | label | 编辑器 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `field` | 数据字段 | `EpField` | — | 业务字段只读 |
| `label` | 标题 | input | 备注 |  |
| `props.defaultValue` | 默认值 | textarea | — | node.vue 已统一处理默认值 |
| `props.placeholder` | 占位内容 | input | 请输入备注 |  |
| `props.autosize` | 自动高度 | switch | `true` | 关掉时按 `minRows` 固定行数 |
| `props.minRows` | 最小行数 | number | 2 | 自动高度的下限 |
| `props.maxRows` | 最大行数 | number | 10 | 到达后内部滚动，不裁切 |
| `props.maxlength` | 最大输入长度 | number | — | 统一小写；antd v4 接受，旧 `maxLength` 兼容读取 |
| `props.showCount` | 统计字数 | switch | `false` | tdesign 由库自动显示（见 §4） |
| `props.readonly` | 只读 | switch | — |  |
| `props.disabled` | 禁用 | switch | — |  |
| `props.hidden` | 隐藏 | switch | — |  |
| `rules` | 表单校验 | `ERuleEditor` | — |  |

### 3.3 行为规格

1. 初始高度 = `minRows` 行（默认 2 行，视觉约等于参考产品的"两行备注框"）。
2. 输入/粘贴后高度随内容增长，到达 `maxRows` 后**内部出现滚动条**（`overflow-y: auto`），绝不出现"内容被裁且无滚动条"。
3. 禁止手动拖拽 resize，避免与自动高度打架。
4. `maxlength` 生效，`showCount` 开启时显示字数；`defaultValue`/`placeholder`/`readonly`/`disabled`/`hidden`/校验与现有输入组件一致。
5. 设计态（字段后缀 `-design-mode`、只读、隐藏、必填提示）、预览、EBuilder、暗色、切库行为与 textarea 一致。
6. 不处理 `props.style.height` 覆盖：样式面板的"高度"会写 inline height，与 autosize 冲突，文档中注明"备注组件不要设固定高度"（若要强约束，可在样式面板按组件隐藏高度项，另案）。

## 4. 四库实现映射

| 库 | 实现 | 关键传参 | 备注 |
| --- | --- | --- | --- |
| antd | `<Textarea>` | `:autosize="autosize ? { minRows, maxRows } : false"`、`maxlength`、`showCount` | v4 同时支持 `autosize`/`autoSize`，适配层显式映射；`bindModel: 'value'` |
| element-plus | `<ElInput type="textarea">` | `:autosize="{minRows,maxRows}"`、`maxlength`、`:show-word-limit="showCount"`、`resize="none"` | autosize 到 maxRows 后由原生滚动条兜底 |
| naive-ui | `<NInput type="textarea">` | `:autosize="{minRows,maxRows}"`、`maxlength`、`show-count`、`:resizable="false"` |  |
| tdesign | `<TTextarea>` | `:autosize="{minRows,maxRows}"`、`maxlength` | 字数由库在 maxlength 时自动显示，无独立开关；沿用 `sanitizeAttrs`/`normalizeSize` 处理旧库 schema |

共性与注意：

- 四库的 `autosize` 都接受 `{ minRows, maxRows }`，到上限后原生支持滚动，**不需要手写 CSS/JS 自动高度**。
- `showCount` 名称不统一（antd/naive 原生，element 为 `show-word-limit`，tdesign 自动）：canonical 用 `showCount`，由各适配层映射；tdesign 面板保留该项但注明"随 maxlength 自动显示"。
- `maxlength` 统一小写；旧 schema 的 `maxLength`（antd textarea 旧写法）在 remark 里同时兼容读取。
- `remark.vue` 遵循现有范式：`defineOptions({ inheritAttrs: false })` + `useAttrs()` + 懒加载，`index.ts` 不 import 组件库。

## 5. 文件与改动清单

每个适配器（4 份，结构相同）：

- 新增 `packages/ui/<lib>/src/remark/index.ts`（配置）
- 新增 `packages/ui/<lib>/src/remark/remark.vue`（实现）
- 修改 `packages/ui/<lib>/src/index.ts`：import + 加入 `componentArray`
- `packages/ui/tdesign/src/__test__/setup.test.ts`：`EXPECTED_TYPES` 增加 `remark`（该用例同时会校验 elementPlus / naiveUi 的 type 被覆盖）
- `packages/ui/tdesign/src/__test__/controls.test.ts`：加 remark 渲染 / v-model 回流用例；`attributes.test.ts`：加 autosize 归一化用例
- 建议补一条"四库 type 集合一致"的契约测试（目前只有 tdesign 侧单向断言）

文档 / 示例：

- `specs/ui-adapter-contract.md`：附录 A「画布-表单」加入 `remark`；TC-C02 核心 type 集合同步
- `docs/updateLog.md`：Feat「四套组件库新增备注组件（remark）」
- 示例：`examples/src/views/builder/scenarios/fixtures/remark.ts`（新增「备注组件」场景：自动高度 / 最大长度 + 字数统计 / 关闭自动高度 三个对照，registry 自动收集，无需改路由）
- 受控映射相关（`widget` 提示 / 演示元数据）因选 D 未做
- 可选：`specs/mocks/gen_static_form_fixture.py` 把 label 含「备注」/`description` 的 textarea 生成 `remark`（未做，待确认示例是否要全量变化）

## 6. 受控模式接入（**需拍板**）

现状：受控设计器只从元数据 `dataType` 映射组件（`text → input`），且输入组件不允许从面板直接放置。若只加组件、不接入，remark 在受控设计器里无法被备注字段使用。

| 方案 | 做法 | 优点 | 代价 |
| --- | --- | --- | --- |
| **A（推荐）** | `Property` 增加可选 `widget?: string`（或 `control`）；`resolvePropertyComponentType` 优先使用，校验组件存在后回退原映射 | 改动小、向后兼容；宿主可从模板 `component.type` / 业务语义标 `widget: 'remark'`；同时为 §17.2-5「text 单行/多行」铺路 | 需改公共类型 + 文档 + 演示元数据 |
| B | 新增 `PropertyType: 'remark'` | 直观 | 与 propertySet `dataType` 协议不一致，易误用；文档需解释扩展类型；不推荐 |
| C | 属性面板给 text 字段加「控件类型（单行/文本域/备注）」下拉，切换时就地替换节点 type | 用户可自助切换 | 实现复杂：props 迁移、撤销、选中态、面板刷新；建议后续迭代 |
| D | 仅组件层，不改映射 | 最小改动，满足静态表单 / 宿主生成 schema | 受控设计器里备注仍是 input，达不到"针对备注做配置" |

推荐：**A + D**。组件先落；A 让受控备注字段真正用上 remark；B/C 明确排除或后续。

> **决策（2026-12-02）**：选 **D——仅组件层**。不新增 `Property.widget`、不改受控映射。理由：现有 `number` / `checkbox` 等组件同样只在组件层提供，备注先按同一口径落地；若后续要让受控模式里的备注字段用上 remark，再加方案 A（改动点已列在上表）。

## 7. input 配置简化（本次未做，待确认）

- 四库 input 中只有 **naive-ui** 明确带多行配置：`props.type` 的 `textarea` 选项、`props.rows`、`props.autosize`。
  - 建议：从属性面板移除这三项；**运行时保留**对旧 schema（`type: 'textarea'`）的渲染兼容，避免破坏已保存页面。
- antd / element-plus / tdesign 的 input 面板无多行配置，无需改动。
- 是否进一步收敛 input 的 `props.type`（仅保留 text，number 交给 input-number、password 另设组件）：不在本次范围，建议单独立项评估旧 schema 兼容。

## 8. 兼容性与风险

| 风险 | 说明 / 对策 |
| --- | --- |
| 跨版本 | schema 出现 `type: 'remark'` 时旧适配器无此组件 → 渲染降级。四包需同版本发布，更新日志注明 |
| 跨库迁移 | canonical props 经适配层归一化；`showCount`/`maxlength` 差异按 §4 处理 |
| 固定高度 | `props.style.height` 会覆盖 autosize，文档提示不要把 remark 设固定高度 |
| 视觉回归 | `scripts/font-regression.mjs` 只采集公共控件，remark 默认不出现；若加示例页需补基线 |
| 受控面板 | 输入组件不进面板，未接入映射前无法从面板放置，需在验收口径里写清 |
| 旧 schema | textarea/input 不动，全量旧页面不受影响 |

## 9. 验收清单

- [x] 四库均注册 `remark`，配置结构合法（type 唯一、kebab-case、input=true、懒加载、事件非空）；tdesign `setup.test` 通过，四库 `remark.vue` 冒烟挂载通过
- [x] v-model 双向（tdesign `controls.test` 覆盖 remark 渲染与绑定）
- [ ] 浏览器验收：2 行起步、输入多行自动增高、到 maxRows 出滚动条、无 resize 手柄（场景：examples → builder → 备注组件）
- [ ] 设计态 / 预览 / EBuilder / 只读 / 禁用 / 隐藏 行为与现有输入组件一致
- [ ] 切库（antd → element → naive → tdesign 来回）不残留、不白屏，remark 外观一致
- [x] 旧 schema（无 remark）回归通过；契约 / type 集合测试通过
- [x] 文档：updateLog、ui-adapter-contract 附录 A（方案 D 无需改映射文档）

## 10. 决策与待定

已定（2026-12-02）：

1. 组件 type = `remark`；
2. 受控接入 = **D（仅组件层）**。

本次按以下默认值实现（无异议即按此发布）：`maxRows` 默认 10、`maxlength` 默认不设、不含"展开编辑"、图标 `event-note-rounded`、input 瘦身不做。

仍待定：

- `maxRows` 默认值是否合适、是否需要"空 = 不限高"；
- input 瘦身（仅 naive-ui 移除 textarea 模式面板项）是否另行排期；
- 是否需要备注专属的"展开编辑 / 全屏弹窗"能力。

## 11. 工作量估算

| 项 | 估算 |
| --- | --- |
| 组件层 4 库（含注册、单元测试） | 1.5–2 人日 |
| 受控接入（方案 A：类型/映射/文档/demo） | 0.5–1 人日 |
| input 瘦身（naive-ui，含兼容回归） | 0.5 人日 |
| 跨库/暗色/切库/视觉回归 | 0.5 人日 |
| **合计** | **约 3–4 人日**（不含"展开编辑"与 C 方案） |

## 12. 实施记录（2026-12-02）

- 新增：`packages/ui/{antd,elementPlus,naiveUi,tdesign}/src/remark/{index.ts,remark.vue}`（每库 2 个文件）
- 注册：四个适配器 `src/index.ts`（import + `componentArray`）
- 测试：tdesign `setup.test.ts`（`EXPECTED_TYPES` 增加 remark）、`controls.test.ts`（remark 渲染 + v-model）、`attributes.test.ts`（autosize / minRows / maxRows / maxlength 归一化）；tdesign 适配包 94 个用例全部通过
- 冒烟：四库 `remark.vue` 用临时用例挂载并渲染出 `<textarea>`（临时文件已删除，未入库）
- 文档：`specs/ui-adapter-contract.md`（TC-C02 + 附录 A）、`docs/updateLog.md`（未发布 Feat）
- 示例：`examples/src/views/builder/scenarios/fixtures/remark.ts`（场景「备注组件」，registry 自动收集）
- 校验：ESLint 0 error；typecheck 仅剩 ref 字段未提交改动的既有报错（`packages/utils/src/ref/rest.ts`、`value.ts`），与本变更无关
- 未做：受控映射（D 方案）、input 瘦身、浏览器视觉验收（需 dev server 切库手工过 TC-M02 / M06 / M07）
