<script lang="ts" setup>
import { computed } from 'vue';

import { useDesignerContext } from '@nada-designer/hooks';
import { pluginManager } from '@nada-designer/manager';
import { ComponentSchema } from '@nada-designer/types';

import EAttributeItem from '../attribute/modules/attributeItem.vue';

const designer = useDesignerContext();
const componentConfigs = pluginManager.component.getComponentConfigs();

const selectedNode = computed(() => {
  return designer.state.selectedNode;
});

/** 只读模式：样式面板只展示，不允许修改 */
const isReadonly = computed(() => Boolean(designer.props.readonly));

const defaultStyle = [
  {
    field: 'props.style.width',
    label: '宽度',
    type: 'EInputSize',
  },
  {
    field: 'props.style.height',
    label: '高度',
    type: 'EInputSize',
  },
  {
    field: 'props.style.padding',
    label: '内边距',
    type: 'EInputSize',
  },
  {
    field: 'props.style.margin',
    label: '外边距',
    type: 'EInputSize',
  },
  {
    field: 'props.style.backgroundColor',
    label: '背景色',
    props: {
      style: {
        // width: '60px'
      },
      type: 'color',
    },
    type: 'color-picker',
  },
  {
    field: 'props.style.color',
    label: '字体颜色',
    props: {
      style: {},
      type: 'color',
    },
    type: 'color-picker',
  },
];

// 获取组件样式配置
const componentStyles = computed<ComponentSchema[]>(() => {
  if (!selectedNode.value || !selectedNode.value.type) {
    return [];
  }
  const style = componentConfigs[selectedNode.value.type]?.config?.style ?? [];
  return [...defaultStyle, ...style];
});
</script>
<template>
  <div
    :key="selectedNode?.id"
    class="ep-style-view"
    :class="{ 'opacity-60': isReadonly }"
    :inert="isReadonly || undefined"
  >
    <div v-for="item in componentStyles" :key="item.field">
      <EAttributeItem :schema="item" />
    </div>
  </div>
</template>
