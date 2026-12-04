<script lang="ts" setup>
import type { ComponentSchema, RefOptionNode } from '@nada-designer/types';

import { computed, onBeforeUnmount, ref, useAttrs, watch } from 'vue';

import { usePageManager, useRefField } from '@nada-designer/hooks';
import {
  filterRefOptions,
  flattenRefOptions,
  formatRefValue,
  getRefIds,
  normalizeRefModelValue,
} from '@nada-designer/utils';
import { Select as TSelect } from 'tdesign-vue-next';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    componentSchema?: ComponentSchema;
    disabled?: boolean;
    modelValue?: unknown;
    readonly?: boolean;
  }>(),
  {
    componentSchema: undefined,
    disabled: false,
    modelValue: undefined,
    readonly: false,
  },
);

const emit = defineEmits([
  'blur',
  'change',
  'clear',
  'focus',
  'search',
  'update:modelValue',
]);

/** 远程搜索防抖时长（ms） */
const SEARCH_DEBOUNCE = 300;

/** 空态文案 */
const EMPTY_TEXT = '暂无数据';

/** 只读态空值占位 */
const READONLY_EMPTY_TEXT = '-';

const attrs = useAttrs();
const pageManager = usePageManager();

/** 合并 schema props 与渲染器透传的 attrs（schema 优先） */
const schemaProps = computed<Record<string, any>>(() => ({
  ...(attrs as Record<string, any>),
  ...props.componentSchema?.props,
}));

const isDesignMode = computed(() => pageManager.isDesignMode.value === true);
const isReadonly = computed(() => props.readonly === true);
const entity = computed(() => (schemaProps.value.entity as string) ?? '');
const multiple = computed(() => schemaProps.value.multiple === true);
const placeholder = computed(() =>
  String(schemaProps.value.placeholder ?? '请选择'),
);
const clearable = computed(() => schemaProps.value.clearable !== false);
const hideCode = computed(() => schemaProps.value.hideCode === true);
const showFullPath = computed(() => schemaProps.value.showFullPath === true);

const {
  dependenceKey,
  displayOptions,
  error,
  hasMore,
  loading,
  loadingMore,
  loadMore,
  options,
  refresh,
  refreshing,
  remoteSearch,
  resolving,
  searchable,
  selectedValues,
  status,
} = useRefField({
  componentSchema: computed(() => props.componentSchema),
  designMode: isDesignMode,
  entity,
  readonly: isReadonly,
  value: computed(() => props.modelValue),
});

/** 本地过滤关键字（无候选能力时的兜底；有适配器时统一交给 remoteSearch） */
const localKeyword = ref('');

/** 是否已经出现过"还有更多"（用于分页底部展示"没有更多"） */
const paged = ref(false);

watch(hasMore, (value) => {
  if (value) paged.value = true;
});

// 依赖变化后本地关键字失效，重置分页展示状态（候选由 composable 重新拉取）
watch(dependenceKey, () => {
  localKeyword.value = '';
  paged.value = false;
});

/** 候选集合：优先已选置顶合并后的展示选项 */
const sourceOptions = computed<RefOptionNode[]>(() => {
  const display = displayOptions.value ?? [];
  return display.length > 0 ? display : (options.value ?? []);
});

/** 实际参与渲染的候选（有候选能力时不做组件侧本地过滤，避免隐藏"未加载但命中"的项） */
const visibleOptions = computed<RefOptionNode[]>(() => {
  const list = sourceOptions.value;
  if (searchable.value || !localKeyword.value.trim()) return list;
  return filterRefOptions(list, localKeyword.value);
});

/** TDesign 候选项：label 走统一格式化函数，值固定为裸 id */
const selectOptions = computed(() =>
  flattenRefOptions(visibleOptions.value).map((node) => ({
    disabled: node.disabled === true,
    label: formatRefValue(node, {
      hideCode: hideCode.value,
      showFullPath: showFullPath.value,
    }),
    value: node.id,
  })),
);

/** 当前选中值（写侧固定裸 id，多选为 id 数组） */
const selectValue = computed<string | string[] | undefined>(() => {
  const ids = getRefIds(props.modelValue);
  if (ids.length === 0) return multiple.value ? [] : undefined;
  return multiple.value ? ids : ids[0];
});

/** 只读态展示文案（与编辑态共用 formatRefValue，保证格式化一致） */
const readonlyText = computed(() =>
  formatRefValue(selectedValues.value, {
    hideCode: hideCode.value,
    showFullPath: showFullPath.value,
  }),
);

const readonlyTitle = computed(() => readonlyText.value || undefined);

/** 分页底部是否展示 */
const showFooter = computed(() => paged.value || loadingMore.value);

/**
 * 禁用 TDesign 内置过滤：候选已由 composable（remote）或 filterRefOptions（all）处理，
 * 内置过滤只按 label 匹配，会把「编码命中」的候选项误隐藏。
 */
function keepAllOptions(): boolean {
  return true;
}

/** 值变化：写回裸 id */
function handleChange(value: unknown): void {
  const normalized = normalizeRefModelValue(value, multiple.value);
  emit('update:modelValue', normalized);
  emit('change', normalized);
}

/** 清空 */
function handleClear(context: unknown): void {
  emit('clear', context);
}

/** 获取焦点 */
function handleFocus(context: unknown): void {
  emit('focus', context);
}

/** 失去焦点 */
function handleBlur(context: unknown): void {
  emit('blur', context);
}

let searchTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * 搜索
 * @description 有候选能力时统一走 composable 的 `remoteSearch`（其内部：remote 策略远程检索、
 * all 策略用 `filterRefOptions` 本地过滤），组件只负责 300ms 防抖；无候选能力时回落组件侧本地过滤。
 */
function handleSearch(keyword: string): void {
  emit('search', keyword);

  if (searchable.value) {
    paged.value = false;
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchTimer = undefined;
      void remoteSearch(keyword);
    }, SEARCH_DEBOUNCE);
    return;
  }

  localKeyword.value = keyword;
}

/** 加载下一页候选（追加） */
function handleLoadMore(): void {
  void loadMore();
}

/** 手动刷新（错误态重试；force 绕过候选缓存） */
function handleRefresh(): void {
  void refresh({ force: true });
}

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});
</script>
<template>
  <div class="ep-ref-select" :class="{ 'ep-ref-select--design': isDesignMode }">
    <!-- 只读态：统一展示 span，不渲染下拉、不请求候选 -->
    <div
      v-if="isReadonly"
      class="ep-ref-display"
      :class="{ 'ep-ref-display--empty': !readonlyText }"
      :title="readonlyTitle"
    >
      {{ readonlyText || READONLY_EMPTY_TEXT }}
    </div>
    <template v-else>
      <TSelect
        :clearable="clearable"
        :disabled="isDesignMode || props.disabled"
        :empty="EMPTY_TEXT"
        :filter="keepAllOptions"
        :filterable="true"
        :loading="loading || refreshing || resolving"
        :multiple="multiple"
        :options="selectOptions"
        :placeholder="placeholder"
        :reserve-keyword="searchable"
        :value="selectValue"
        @blur="handleBlur"
        @change="handleChange"
        @clear="handleClear"
        @focus="handleFocus"
        @search="handleSearch"
      >
        <template v-if="showFooter" #panelBottomContent>
          <div class="ep-ref-select__footer">
            <button
              v-if="hasMore && !loadingMore"
              type="button"
              class="ep-ref-select__more"
              @mousedown.prevent
              @click.stop="handleLoadMore"
            >
              加载更多
            </button>
            <span v-else>{{ loadingMore ? '加载中…' : '没有更多' }}</span>
          </div>
        </template>
      </TSelect>
      <div v-if="status === 'error'" class="ep-ref-select__error">
        <span>{{ error || '引用数据加载失败' }}</span>
        <button
          type="button"
          class="ep-ref-select__retry"
          @mousedown.prevent
          @click.stop="handleRefresh"
        >
          重试
        </button>
      </div>
    </template>
  </div>
</template>
