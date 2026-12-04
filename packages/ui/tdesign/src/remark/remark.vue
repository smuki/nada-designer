<script setup lang="ts">
import type { ComponentSchema } from '@nada-designer/types';

import { computed, useAttrs } from 'vue';

import { Textarea as TTextarea } from 'tdesign-vue-next';

import { normalizeSize, sanitizeAttrs } from '../utils/attrs';

defineOptions({ inheritAttrs: false });

defineProps<{ componentSchema?: ComponentSchema }>();

const attrs = useAttrs();

/**
 * 备注组件：canonical props（autosize / minRows / maxRows / maxlength / showCount）
 * 转换为 TDesign 多行输入（autosize 对象 / maxlength）。
 * @description TDesign 在设置 maxlength 时自动显示字数；其余属性经 sanitizeAttrs 归一化后透传
 */
const bindProps = computed<Record<string, unknown>>(() => {
  const rest = normalizeSize({ ...(attrs as Record<string, unknown>) });

  const maxlength = rest.maxlength ?? rest.maxLength;
  const autosize = rest.autosize !== false;
  const minRows = Number(rest.minRows) || 2;
  const maxRows = Number(rest.maxRows) || 10;

  delete rest.autosize;
  delete rest.maxLength;
  delete rest.maxlength;
  delete rest.maxRows;
  delete rest.minRows;
  delete rest.showCount;

  return sanitizeAttrs(TTextarea, {
    ...rest,
    autosize: autosize ? { maxRows, minRows } : false,
    maxlength,
  });
});
</script>

<template>
  <TTextarea v-bind="bindProps" />
</template>
