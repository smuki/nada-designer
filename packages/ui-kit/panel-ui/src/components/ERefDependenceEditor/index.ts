import type { ComponentConfigModel } from '@nada-designer/types';

/**
 * 引用字段依赖编辑器（属性面板内嵌控件）
 *
 * @description 仅按 type 引用，不设置 groupName，因此不会出现在组件面板。
 */
export default {
  component: async () => await import('./index.vue'),
  config: {},
  defaultSchema: {
    input: false,
    label: '依赖字段',
    type: 'ERefDependenceEditor',
  },
} as ComponentConfigModel;
