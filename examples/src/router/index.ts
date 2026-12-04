import { createRouter, createWebHistory } from 'vue-router';

import BaseLayout from '@/layout/baseLayout.vue';
import BuilderLayout from '@/layout/builderLayout.vue';
import Layout from '@/layout/index.vue';
import { scenarioFixtures } from '@/views/builder/scenarios/registry';
import { staticFormExamples } from '@/views/examples/staticFieldForm/registry';

// 定义每个 UI 框架的子路由信息
export const frameworkRoutes = [
  {
    component: BaseLayout,
    meta: {
      title: '设计器',
    },
    name: 'designer',
    path: '/:ui/designer',
    children: [
      {
        path: 'basic',
        name: 'basic',
        component: () => import('@/views/designer/basic/index.vue'),
        meta: {
          title: '基础用法',
        },
      },
      {
        path: 'loadData',
        name: 'loadData',
        component: () => import('@/views/designer/loadData/index.vue'),
        meta: {
          title: '数据回显',
        },
      },
      {
        path: 'formMode',
        name: 'formMode',
        component: () => import('@/views/designer/formMode/index.vue'),
        meta: {
          title: '表单模式',
        },
      },
      {
        path: 'controlledMode',
        name: 'controlledMode',
        component: () => import('@/views/designer/controlledMode/index.vue'),
        meta: {
          title: '受控模式',
        },
      },
      {
        path: 'refFields',
        name: 'refFields',
        component: () => import('@/views/designer/refFields/index.vue'),
        meta: {
          title: '引用型字段',
        },
      },
      {
        path: 'readonly',
        name: 'readonly',
        component: () => import('@/views/designer/readonly/index.vue'),
        meta: {
          title: '只读模式',
        },
      },
      {
        path: 'undoHistory',
        name: 'undoHistory',
        component: () => import('@/views/designer/undoHistory/index.vue'),
        meta: {
          title: '历史操作管理',
        },
      },
      {
        path: 'publicMethod',
        name: 'publicMethod',
        component: () => import('@/views/designer/publicMethod/index.vue'),
        meta: {
          title: '公共方法',
        },
      },
      {
        path: 'customValidate',
        name: 'customValidate',
        component: () => import('@/views/designer/customValidate/index.vue'),
        meta: {
          title: '自定义校验组件',
        },
      },
    ],
  },
  {
    component: BuilderLayout,
    meta: {
      title: '生成器',
    },
    name: 'builder',
    path: '/:ui/builder',
    children: [
      {
        path: 'basic',
        name: 'builderBasic',
        component: () => import('@/views/builder/basic/index.vue'),
        meta: {
          title: '基础用法',
        },
      },
      {
        path: 'loadData',
        name: 'builderLoadData',
        component: () => import('@/views/builder/loadData/index.vue'),
        meta: {
          title: '数据回显',
        },
      },
      {
        path: 'loadFormData',
        name: 'builderLoadFormData',
        component: () => import('@/views/builder/loadFormData/index.vue'),
        meta: {
          title: '数据回显2',
        },
      },
      {
        path: 'disableDisplay',
        name: 'disableDisplay',
        component: () => import('@/views/builder/disableDisplay/index.vue'),
        meta: {
          title: '禁用隐藏',
        },
      },
      {
        path: 'sum',
        name: 'sum',
        component: () => import('@/views/builder/sum/index.vue'),
        meta: {
          title: '计算求和',
        },
      },
      {
        path: 'fieldStates',
        name: 'fieldStates',
        component: () => import('@/views/builder/fieldStates/index.vue'),
        meta: {
          title: '字段状态',
        },
      },
    ],
  },
  {
    // 场景验证：路由与菜单由 fixtures 目录自动生成
    component: BaseLayout,
    meta: {
      title: '场景验证',
    },
    name: 'scenarios',
    path: '/:ui/scenarios',
    children: scenarioFixtures.map((fixture) => ({
      component: () => import('@/views/builder/scenarios/index.vue'),
      meta: {
        scenarioKey: fixture.key,
        title: fixture.name,
      },
      name: `scenario-${fixture.key}`,
      path: fixture.key as string,
    })),
  },
  {
    // 例子：易快报业务模板转换出的静态字段表单（每个模板一个菜单项）
    component: BaseLayout,
    meta: {
      title: '例子',
    },
    name: 'examples',
    path: '/:ui/examples',
    children: staticFormExamples.map((example) => ({
      component: () => import('@/views/examples/staticFieldForm/index.vue'),
      meta: {
        exampleKey: example.key,
        title: example.active ? example.name : `${example.name}（停用）`,
      },
      name: `example-${example.key}`,
      path: example.key,
    })),
  },
];

const routes = [
  {
    component: Layout,
    name: 'uiFrameworks',
    path: '/',
    redirect: '/ant-designe-vue/designer/basic',
    children: frameworkRoutes,
  },
  // Resolve refresh page, route warnings
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

const router = createRouter({
  // 4. 内部提供了 history 模式的实现。为了简单起见，我们在这里使用 hash 模式。
  history: createWebHistory(),
  routes, // `routes: routes` 的缩写
});

export default router;
