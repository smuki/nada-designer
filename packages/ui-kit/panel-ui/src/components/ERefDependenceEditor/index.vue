<script lang="ts" setup>
import type { ComponentSchema, RefDependenceItem } from '@nada-designer/types';

import type { PropType } from 'vue';

import { computed, ref, watch } from 'vue';

import { useDesignerContext } from '@nada-designer/hooks';
import { pluginManager } from '@nada-designer/manager';
import { deepEqual } from '@nada-designer/utils';

/**
 * 引用字段依赖编辑器（属性面板）
 *
 * @description 读取「当前选中节点最近 form 祖先」作用域内的其它输入字段，
 * 多选生成 `props.dependence: { field, condition? }[]`；输出纯 JSON 可序列化数据，
 * 不持有任何运行时状态。条件文本原样透传给适配器，设计器不解释语义。
 */
defineOptions({ inheritAttrs: false });

const props = defineProps({
  componentSchema: {
    default: undefined,
    type: Object as PropType<ComponentSchema | undefined>,
  },
  modelValue: {
    default: undefined,
    type: Array as PropType<RefDependenceItem[] | undefined>,
  },
});

const emit = defineEmits(['update:modelValue']);

const Input = pluginManager.component.get('input');
const Select = pluginManager.component.get('select');

const designer = useDesignerContext();
const pageSchema = designer.pageSchema;
const selectedNode = computed<ComponentSchema | null>(
  () => designer.state.selectedNode,
);

/**
 * 查找从根到目标节点的路径（含目标节点本身），同时遍历 children 与插槽
 * @param nodes 待查找的节点列表
 * @param id 目标节点 id
 * @param path 已走过的祖先路径
 */
function findNodePath(
  nodes: ComponentSchema[],
  id: string,
  path: ComponentSchema[] = [],
): ComponentSchema[] | undefined {
  for (const node of nodes) {
    const currentPath = [...path, node];
    if (node.id === id) return currentPath;

    const children = [
      ...(node.children ?? []),
      ...Object.values(node.slots ?? {}).flat(),
    ];
    const matched = findNodePath(children, id, currentPath);
    if (matched) return matched;
  }

  return undefined;
}

/** 当前节点最近 form 祖先（依赖字段的查找范围） */
const formAncestor = computed<ComponentSchema | undefined>(() => {
  const selected = selectedNode.value;
  if (!selected?.id) return undefined;

  const path = findNodePath(pageSchema.schemas, selected.id);
  if (!path) return undefined;

  return [...path].reverse().find((node) => node.type === 'form');
});

/**
 * 按文档顺序收集表单作用域内的输入字段（排除自身与子表单）
 * @param nodes 节点列表
 * @param selfId 当前选中节点 id
 */
function collectDependencyFields(
  nodes: ComponentSchema[],
  selfId?: string,
): ComponentSchema[] {
  const result: ComponentSchema[] = [];

  const walk = (list: ComponentSchema[]) => {
    list.forEach((node) => {
      // 子表单是独立作用域，不作为当前表单的依赖候选
      if (node.type === 'subform') return;

      if (
        Boolean(node.input) &&
        typeof node.field === 'string' &&
        node.field.length > 0 &&
        node.id !== selfId
      ) {
        result.push(node);
      }

      if (node.children?.length) walk(node.children);
      Object.values(node.slots ?? {}).forEach((slotNodes) => walk(slotNodes));
    });
  };

  walk(nodes);
  return result;
}

/** 作用域内可依赖的字段（同表单内其它输入字段，排除自身，保持文档顺序） */
const fieldOptions = computed(() => {
  const form = formAncestor.value;
  const selected = selectedNode.value;
  if (!form || !selected?.id) return [];

  const inputs = collectDependencyFields(form.children ?? [], selected.id);

  return inputs.map((node) => ({
    label: node.label || (node.field as string),
    value: node.field as string,
  }));
});

/** 依赖项本地副本：与 props.modelValue 双向同步（输出为纯 JSON） */
const innerItems = ref<RefDependenceItem[]>([]);

/** 最近一次已同步 / 已回写的值（避免属性回填时重复 emit 产生多余撤销记录） */
let lastCommitted: RefDependenceItem[] = [];

/** 把依赖项归一化为可序列化 JSON（空条件不落字段） */
function normalizeItems(items?: RefDependenceItem[]): RefDependenceItem[] {
  return (items ?? []).map(({ condition, field }) =>
    condition ? { condition, field } : { field },
  );
}

// 外部值（选中节点切换 / 属性面板回填）→ 本地副本
watch(
  () => props.modelValue,
  (value) => {
    const next = normalizeItems(value).map((item) => ({ ...item }));
    lastCommitted = next;
    if (deepEqual(next, innerItems.value)) return;
    innerItems.value = next;
  },
  { deep: true, immediate: true },
);

// 本地副本变化 → 回写属性（纯 JSON；空数组时清空属性）
watch(
  innerItems,
  (items) => {
    const payload = normalizeItems(items);
    if (deepEqual(payload, lastCommitted)) return;
    lastCommitted = payload;
    emit('update:modelValue', payload.length > 0 ? payload : undefined);
  },
  { deep: true },
);

/** 多选依赖字段（可与任意 UI 库的 select 编辑器配合） */
const selectedFields = computed<string[]>({
  get: () => innerItems.value.map((item) => item.field),
  set: (fields) => {
    const previous = new Map(
      innerItems.value.map((item) => [item.field, item.condition]),
    );
    innerItems.value = (fields ?? []).map((field) => {
      const condition = previous.get(field);
      return condition ? { condition, field } : { field };
    });
  },
});

/** 取字段显示名 */
function getFieldLabel(field: string): string {
  return (
    fieldOptions.value.find((item) => item.value === field)?.label ?? field
  );
}
</script>
<template>
  <div class="ep-ref-dependence-editor">
    <div
      v-if="fieldOptions.length === 0"
      class="my-2 py-4 text-center text-gray-400"
    >
      当前表单暂无可依赖字段
    </div>
    <template v-else>
      <Select
        v-model="selectedFields"
        v-model:value="selectedFields"
        :multiple="true"
        :options="fieldOptions"
        clearable
        filterable
        placeholder="选择依赖字段"
        style="width: 100%"
      />
      <div
        v-for="item in innerItems"
        :key="item.field"
        class="m-t-2 flex items-center gap-2"
      >
        <span class="ep-attr-label shrink-0">{{
          getFieldLabel(item.field)
        }}</span>
        <div class="flex-1">
          <Input
            v-model="item.condition"
            v-model:value="item.condition"
            placeholder="依赖条件（可选，原样透传适配器）"
          />
        </div>
      </div>
      <div class="m-t-2 text-sm text-gray-400">
        依赖字段变化时，仅刷新当前引用字段的候选；条件文本原样透传适配器，设计器不解释语义。
      </div>
    </template>
  </div>
</template>
