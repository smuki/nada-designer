# 安装与初始化（完整指南）

> 适用版本：`nada-designer@1.1.19` 及四个 UI 适配包
> 目标：把设计器（EDesigner）和表单渲染器（EBuilder）完整接入到一个**已有 Vue 3 项目**里，从安装到跑通第一个页面。

## 1. 前置环境

| 项 | 要求 | 实测版本 |
| --- | --- | --- |
| Node.js | ≥ 18（推荐 20 LTS） | v24 |
| 包管理器 | npm / pnpm / yarn 均可 | pnpm 9 |
| Vue | ≥ 3.1（推荐 3.5.x） | 3.5.22 |
| 构建工具 | Vite 5/6（也兼容 webpack，见 §8 Monaco worker） | Vite 6 |

> 设计器依赖 Vue 3 的 `Suspense` / 异步组件等能力，**不支持 Vue 2**。

## 2. 需要安装哪些包

| 包 | 是否必装 | 说明 |
| --- | --- | --- |
| `vue` | ✅ | 宿主已有即可 |
| `nada-designer` | ✅ | 设计器 + 渲染器 + 类型（`EDesigner` / `EBuilder` / `pluginManager` / 类型） |
| UI 适配包 | ✅ 四选一 | `nada-designer-antd` / `nada-designer-element-plus` / `nada-designer-naive-ui` / `nada-designer-tdesign` |
| 对应 UI 组件库 | ✅ | antd / element-plus / naive-ui / tdesign-vue-next，版本见下表 |
| `monaco-editor` | ✅（peer） | 源码面板、公式/脚本编辑使用；未安装会导致构建报 `Failed to resolve import "monaco-editor"` |
| `vite-plugin-monaco-editor` | 推荐（Vite 项目） | 配置 Monaco 的 Worker，避免编辑器加载失败 |

UI 组件库版本要求（来自适配包 `peerDependencies`）：

| 适配包 | UI 库 | 版本要求 |
| --- | --- | --- |
| `nada-designer-antd` | `ant-design-vue` | `>=4.2.6`（推荐 v4；v3 兼容性不保证） |
| `nada-designer-element-plus` | `element-plus` | `>=2.11.9` |
| `nada-designer-naive-ui` | `naive-ui` | `>=2.40.4` |
| `nada-designer-tdesign` | `tdesign-vue-next` | `>=1.0.0 <2` |

`nada-designer` 的 `peerDependencies`：`vue>=3.1.0`、`monaco-editor>=0.48.0`。
其运行时依赖（`@vueuse/core`、`jsep`、`vue-draggable-plus`）会随包自动安装，无需手动添加。

## 3. 安装命令（四选一）

以下命令里的版本号建议锁定，避免 `^1.1.x` 升级带来不预期变更。

### 3.1 ant-design-vue

```bash
npm i vue@^3.5.0 nada-designer@1.1.19 nada-designer-antd@1.1.19 ant-design-vue@^4.2.6 monaco-editor@^0.52.0
npm i -D vite-plugin-monaco-editor@^1.1.0
```

### 3.2 element-plus

```bash
npm i vue@^3.5.0 nada-designer@1.1.19 nada-designer-element-plus@1.1.19 element-plus@^2.11.9 monaco-editor@^0.52.0
npm i -D vite-plugin-monaco-editor@^1.1.0
```

### 3.3 naive-ui

```bash
npm i vue@^3.5.0 nada-designer@1.1.19 nada-designer-naive-ui@1.1.19 naive-ui@^2.40.4 monaco-editor@^0.52.0
npm i -D vite-plugin-monaco-editor@^1.1.0
```

### 3.4 tdesign-vue-next

```bash
npm i vue@^3.5.0 nada-designer@1.1.19 nada-designer-tdesign@1.1.19 tdesign-vue-next@^1.20.0 monaco-editor@^0.52.0
npm i -D vite-plugin-monaco-editor@^1.1.0
```

> 用 pnpm 时同理：`pnpm add ...`，构建插件放 `-D`。

## 4. 全局初始化（main.ts）

**样式引入顺序**：UI 库样式 → `nada-designer/dist/style.css` → 再注册 UI 适配包。

```ts
// main.ts
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';

// 1) UI 库样式（以 antd 为例）
import 'ant-design-vue/dist/reset.css';
// 2) 设计器样式（必须引入）
import 'nada-designer/dist/style.css';

// 3) 注册 UI 适配包（整个应用只调用一次）
import { setupAntd } from 'nada-designer-antd';

setupAntd();

createApp(App).use(router).mount('#app');
```

其他 UI 库的样式与注册：

```ts
// element-plus
import 'element-plus/dist/index.css';
import { setupElementPlus } from 'nada-designer-element-plus';
setupElementPlus();

// naive-ui（css-in-js，无需引入 css 文件）
import { setupNaiveUi } from 'nada-designer-naive-ui';
setupNaiveUi();

// tdesign-vue-next（适配包内部已引入 token 样式）
import { setupTDesign } from 'nada-designer-tdesign';
setupTDesign();
```

> `setupXxx()` 注册的是**全局单例**；一个应用只注册一套 UI 适配包。

## 5. 配置 Monaco Worker（Vite）

源码面板 / 公式编辑器依赖 Monaco，Monaco 需要 Worker 才能正常工作。`vite.config.ts` 加插件：

```ts
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import monacoEditorPlugin from 'vite-plugin-monaco-editor';

export default defineConfig({
  plugins: [
    vue(),
    (monacoEditorPlugin as any).default({
      // 设计器用到的语言服务
      languageWorkers: ['editorWorkerService', 'json', 'typescript'],
    }),
  ],
});
```

如果项目使用 webpack，对应使用 `monaco-editor-webpack-plugin`；不使用源码/公式面板的项目可以暂不配置，但至少要安装 `monaco-editor`（否则构建失败）。

## 6. 验证安装是否成功

新建一个页面直接放两个组件，能分别看到**设计器界面**和**渲染出的表单**即安装成功：

```vue
<template>
  <div>
    <!-- 设计器 -->
    <div class="designer-box">
      <EDesigner
        :model-id="'1001'"
        :business-field-loader="loader"
        @save="onSave"
      />
    </div>

    <!-- 用刚保存的页面 JSON 渲染表单 -->
    <EBuilder v-if="saved" :page-schema="saved" />
  </div>
</template>

<script lang="ts" setup>
import type { PageSchema, Property } from 'nada-designer';

import { ref } from 'vue';

import { EBuilder, EDesigner } from 'nada-designer';

const saved = ref<PageSchema | null>(null);

// 模拟后端字段元数据
const loader = (): Property[] => [
  { field: 'u_姓名', label: '姓名', type: 'text' },
  { field: 'u_年龄', label: '年龄', type: 'number' },
];

function onSave(schema: PageSchema) {
  saved.value = schema;
}
</script>

<style>
.designer-box {
  height: 800px;
  margin-bottom: 24px;
}
</style>
```

检查点：

1. 设计器能正常显示（不是一片空白或一直转圈）；
2. 左侧能看到「业务字段」（姓名 / 年龄）；
3. 保存后下方 EBuilder 能渲染出表单；
4. 浏览器控制台无 `Failed to resolve import "monaco-editor"`、无组件未注册报错。

## 7. 内网 / 离线安装

如果宿主环境无法访问 npm 公网，可以在本仓库构建出离线包再安装：

```bash
# 在本仓库根目录
pnpm install
pnpm --filter nada-designer build
pnpm --filter nada-designer-antd build        # 按需：element-plus / naive-ui / tdesign
pnpm --filter nada-designer pack              # 生成 nada-designer-1.1.19.tgz
pnpm --filter nada-designer-antd pack         # 生成对应适配包 tgz
```

把 `.tgz` 拷到目标机器后：

```bash
npm i ./nada-designer-1.1.19.tgz ./nada-designer-antd-1.1.19.tgz
```

也可以指向公司内部 registry：

```bash
npm config set registry https://your-registry.example.com
```

## 8. 常见安装问题

| 报错 / 现象 | 原因 | 处理 |
| --- | --- | --- |
| `Failed to resolve import "monaco-editor"` | 未安装 peer 依赖 | `npm i monaco-editor` |
| 设计器一直显示 loading | 未执行 `setupXxx()` 或未引入 `nada-designer/dist/style.css` | 检查 main.ts 初始化顺序 |
| 页面样式错乱 / 组件无样式 | UI 库样式未引入（antd `reset.css`、el `index.css`） | 按 §4 引入 |
| `The requested module 'vue' does not provide an export named ...` / 组件异常 | 项目里有**多个 Vue 实例**（node_modules 嵌套） | `npm ls vue` 检查，`pnpm dedupe` / 提升单一版本 |
| pnpm 下 peer 警告、找不到 UI 库 | pnpm 严格 peer 解析 | 显式安装 UI 库与 `monaco-editor`（见 §3） |
| 源码面板空白 / Monaco 报 Worker 错误 | 未配置 Monaco Worker | 按 §5 配 `vite-plugin-monaco-editor` |
| antd v3 下报错 | 适配包按 antd v4 开发 | 升级到 `ant-design-vue@4` |
| 构建时提示 `Could not resolve "vue-draggable-plus"` | 依赖未安装完整 | 重新 `npm i`（该包是 `nada-designer` 的 dependencies，正常会装上） |
| 同一应用想切换两套 UI 库 | UI 注册表是全局单例 | 一个应用只注册一套；切换需重新 `setupXxx()`，且需重新渲染页面 |

## 9. 安装完成之后

- 设计表单：见 [设计表单（EDesigner）接入说明书](./edesigner)
- 展示/填写表单：见 [展示表单（EBuilder）接入说明书](./ebuilder)
