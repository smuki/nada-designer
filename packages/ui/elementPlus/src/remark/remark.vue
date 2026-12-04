<script setup lang="ts">
import type { ComponentSchema } from '@nada-designer/types';

import { computed, useAttrs } from 'vue';

import { ElInput } from 'element-plus';

defineOptions({ inheritAttrs: false });

defineProps<{ componentSchema?: ComponentSchema }>();

const attrs = useAttrs();

/**
 * 备注组件：canonical props（autosize / minRows / maxRows / maxlength / showCount）
 * 转换为 element-plus 多行输入（autosize 对象 / show-word-limit / resize=none）。
 * @description 旧 schema 的 `maxLength` 一并兼容；其余属性透传（modelValue、disabled、placeholder…）
 */
const bindProps = computed<Record<string, unknown>>(() => {
  const rest = { ...(attrs as Record<string, unknown>) };

  const maxlength = rest.maxlength ?? rest.maxLength;
  const autosize = rest.autosize !== false;
  const minRows = Number(rest.minRows) || 2;
  const maxRows = Number(rest.maxRows) || 10;
  const showCount = Boolean(rest.showCount);

  delete rest.autosize;
  delete rest.maxLength;
  delete rest.maxlength;
  delete rest.maxRows;
  delete rest.minRows;
  delete rest.showCount;

  return {
    ...rest,
    autosize: autosize ? { maxRows, minRows } : false,
    maxlength,
    resize: 'none',
    showWordLimit: showCount,
    type: 'textarea',
  };
});
</script>

<template>
  <ElInput v-bind="bindProps" />
</template>
