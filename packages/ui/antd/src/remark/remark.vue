<script setup lang="ts">
import type { ComponentSchema } from '@nada-designer/types';

import { computed, useAttrs } from 'vue';

import { Textarea } from 'ant-design-vue';

defineOptions({ inheritAttrs: false });

defineProps<{ componentSchema?: ComponentSchema }>();

const attrs = useAttrs();

/**
 * 备注组件：canonical props（autosize / minRows / maxRows / maxlength / showCount）
 * 转换为 antd Textarea 的 autoSize / maxlength / showCount。
 * @description 旧 schema 的 `maxLength` 一并兼容；其余属性透传（modelValue、disabled、placeholder…）
 */
const bindProps = computed<Record<string, unknown>>(() => {
  const rest = { ...(attrs as Record<string, unknown>) };

  const maxlength = rest.maxlength ?? rest.maxLength;
  const autosize = rest.autosize !== false;
  const minRows = Number(rest.minRows) || 2;
  const maxRows = Number(rest.maxRows) || 10;
  const showCount = rest.showCount;

  delete rest.autosize;
  delete rest.maxLength;
  delete rest.maxlength;
  delete rest.maxRows;
  delete rest.minRows;
  delete rest.showCount;

  const props: Record<string, unknown> = { ...rest };

  if (autosize) {
    props.autoSize = { maxRows, minRows };
  }
  if (maxlength !== undefined && maxlength !== null) {
    props.maxlength = maxlength;
  }
  if (showCount !== undefined) {
    props.showCount = Boolean(showCount);
  }

  return props;
});
</script>

<template>
  <Textarea v-bind="bindProps" />
</template>
