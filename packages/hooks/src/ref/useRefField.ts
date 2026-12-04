import type { PageManager } from '@nada-designer/manager';
import type {
  ComponentSchema,
  RefDependenceItem,
  RefFieldProps,
  RefFieldStatus,
  RefFormatOptions,
  RefLoadStrategy,
  RefOptionNode,
  RefPageResult,
  RefQueryContext,
  RefResolveStrategy,
  RefValue,
} from '@nada-designer/types';
import type { RefMarkOptions } from '@nada-designer/utils';

import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue';

import { computed, inject, ref, toValue, watch } from 'vue';

import {
  createRefRequestGuard,
  filterRefOptions,
  findRefOption,
  formatRefValue,
  getRefIds,
  getRefValueCacheKey,
  markRefOptionStates,
  mergeSelectedOptions,
  normalizeRefPageResult,
  refOptionCache,
  refValueCache,
  resolveRefDependence,
  seedRefValues,
  toRefValue,
  toRefValues,
} from '@nada-designer/utils';

import { injectBuilderReadonly } from '../designer/useBuiderReadonly';
import { PAGE_MANAGER_KEY } from '../designer/usePageManager';
import { useFormItem } from '../logic/useFormItem';
import { useRefSourceRegistry } from './useRefSource';

/** 默认每页条数 */
const DEFAULT_PAGE_SIZE = 20;

/** 默认批量回填上限 */
const DEFAULT_RESOLVE_BATCH_SIZE = 200;

/** useRefField 入参（供 tdesign ref-select 等展示壳消费） */
export interface UseRefFieldOptions {
  /** 节点 schema；`props` 上的引用配置（multiple / dependence / options…）从这里读取 */
  componentSchema?: MaybeRefOrGetter<ComponentSchema | undefined>;
  /** 设计态；不传时回退 pageManager.isDesignMode（无 pageManager 视为 false） */
  designMode?: MaybeRefOrGetter<boolean | undefined>;
  /** 引用实体标识；缺省回退 `componentSchema.props.entity` */
  entity: MaybeRefOrGetter<string | undefined>;
  /** 只读态；与 EBuilder 的只读注入取并集 */
  readonly?: MaybeRefOrGetter<boolean | undefined>;
  /** 当前值（裸 id / id[] / 对象 / `id:name`）；formData 存裸 id */
  value?: MaybeRefOrGetter<unknown>;
}

/** useRefField 返回值 */
export interface UseRefFieldReturn {
  /** 依赖快照键（依赖字段值变化即变） */
  dependenceKey: ComputedRef<string>;
  /** 下拉展示候选：已选置顶合并后的结果 */
  displayOptions: ComputedRef<RefOptionNode[]>;
  /** 候选取数错误信息；成功时清空 */
  error: Ref<null | string>;
  /** 是否还有下一页候选（仅 remote 策略有意义） */
  hasMore: Ref<boolean>;
  /** 首次加载中（无旧候选时） */
  loading: ComputedRef<boolean>;
  /** 分页追加中 */
  loadingMore: Ref<boolean>;
  /** 追加下一页候选（分页策略） */
  loadMore: () => Promise<void>;
  /** 当前候选 */
  options: Ref<RefOptionNode[]>;
  /** 重新取候选（force 时绕过 all 策略的候选缓存） */
  refresh: (options?: { force?: boolean }) => Promise<void>;
  /** 刷新中（保留旧候选，不置空） */
  refreshing: Ref<boolean>;
  /** 远程搜索（覆盖式搜索、分页归零；all 策略走本地过滤） */
  remoteSearch: (keyword: string) => Promise<void>;
  /** 按回填策略重新回填当前已选值（不重取候选、不重写 formData） */
  resolveSelected: () => Promise<void>;
  /** 回填中 */
  resolving: Ref<boolean>;
  /** 是否可搜索 */
  searchable: ComputedRef<boolean>;
  /** 已选值展示文案（名称/编码/全路径/停用/删除规则） */
  selectedText: ComputedRef<string>;
  /** 已选值对象（回填缓存 + 入口对象 + 候选兜底） */
  selectedValues: ComputedRef<RefValue[]>;
  /** 加载状态机 */
  status: Ref<RefFieldStatus>;
}

/**
 * 读取可选 ref 入参
 * @param source ref / getter / 原始值
 */
function readMaybe<T>(source?: MaybeRefOrGetter<T>): T | undefined {
  return source === undefined ? undefined : toValue(source);
}

/**
 * 尝试读取 pageManager
 * @description hooks 包不直接依赖 manager：仅通过注入键读取，未挂载在渲染器内时返回 undefined
 */
function useOptionalPageManager(): PageManager | undefined {
  return inject<PageManager | undefined>(PAGE_MANAGER_KEY, undefined);
}

/**
 * 提取错误信息
 * @param error 异常
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : '引用数据请求失败';
}

/**
 * 分页追加去重（分页内按 id 去重，不覆盖已有候选）
 * @param current 已有候选
 * @param incoming 新一页候选
 */
function appendOptions(
  current: RefOptionNode[],
  incoming: RefOptionNode[],
): RefOptionNode[] {
  const existing = new Set(current.map((node) => node.id));
  return [...current, ...incoming.filter((node) => !existing.has(node.id))];
}

/**
 * 引用字段组合式
 * @description 对应 specs/ref-field.md §4.7：取数（全量 / 远程 / 分页）+ 依赖刷新 + 竞态丢弃
 * + id → 值对象回填（auto / always / never）+ 已选置顶合并 + 设计态 / 只读态 + 缓存
 * @param options 入参
 */
export function useRefField(options: UseRefFieldOptions): UseRefFieldReturn {
  const registry = useRefSourceRegistry();
  const { formData } = useFormItem();
  const builderReadonly = injectBuilderReadonly();
  const pageManager = useOptionalPageManager();

  /** 节点 schema 上的引用配置 */
  const schemaProps = computed<RefFieldProps>(
    () => (readMaybe(options.componentSchema)?.props as RefFieldProps) ?? {},
  );

  const entityValue = computed<string | undefined>(
    () => toValue(options.entity) ?? schemaProps.value.entity,
  );
  const multiple = computed(() => schemaProps.value.multiple === true);
  const dependence = computed<RefDependenceItem[]>(
    () => schemaProps.value.dependence ?? [],
  );
  const selectRange = computed<string | undefined>(
    () => schemaProps.value.selectRange,
  );
  const allowUseDeactivated = computed(
    () => schemaProps.value.allowUseDeactivatedData === true,
  );
  const parentSelectable = computed(
    () => schemaProps.value.parentSelectable === true,
  );
  const staticOptions = computed<RefOptionNode[]>(
    () => schemaProps.value.options ?? [],
  );
  const resolveStrategy = computed<RefResolveStrategy>(() => {
    const props = schemaProps.value;
    if (props.trustEmbeddedValue) return 'never';
    return props.resolveStrategy ?? 'auto';
  });
  const designMode = computed(() => {
    const explicit = readMaybe(options.designMode);
    if (explicit !== undefined) return Boolean(explicit);
    return Boolean(pageManager?.isDesignMode.value);
  });
  const readonly = computed(
    () => Boolean(readMaybe(options.readonly)) || builderReadonly.value,
  );
  const valueInput = computed(() => readMaybe(options.value));
  const selectedIds = computed(() => getRefIds(valueInput.value));
  const dependenceSnapshot = computed(() =>
    resolveRefDependence(formData, dependence.value),
  );
  const dependenceKey = computed(() => dependenceSnapshot.value.key);

  /** 每页条数（节点 props.pageSize，缺省 20） */
  const pageSize = computed(() => {
    const size = Number((schemaProps.value as Record<string, any>).pageSize);
    return Number.isFinite(size) && size > 0 ? size : DEFAULT_PAGE_SIZE;
  });
  /** 批量回填上限（节点 props.resolveBatchSize，缺省 200） */
  const resolveBatchSize = computed(() => {
    const size = Number(
      (schemaProps.value as Record<string, any>).resolveBatchSize,
    );
    return Number.isFinite(size) && size > 0
      ? size
      : DEFAULT_RESOLVE_BATCH_SIZE;
  });
  /** 作用域（明细行预留，节点 props.scope） */
  const scope = computed<string | undefined>(() => {
    const schemaScope = (schemaProps.value as Record<string, any>).scope;
    return typeof schemaScope === 'string' ? schemaScope : undefined;
  });

  /** 适配器（按当前实体） */
  const adapter = computed(() => registry.get(entityValue.value));
  /** 适配器声明的取数通道（缺省按能力推断） */
  const strategies = computed<RefLoadStrategy[]>(() => {
    const adapterValue = adapter.value;
    if (!adapterValue) return [];
    if (adapterValue.strategies?.length) return adapterValue.strategies;
    return adapterValue.loadAll
      ? ['all']
      : adapterValue.search
        ? ['remote']
        : [];
  });
  /** 当前取数模式：remote 优先（可分页 / 远程搜索），否则全量平铺 */
  const candidateMode = computed<'all' | 'remote'>(() => {
    const adapterValue = adapter.value;
    if (strategies.value.includes('remote') && adapterValue?.search) {
      return 'remote';
    }
    return adapterValue?.loadAll ? 'all' : 'remote';
  });

  const status = ref<RefFieldStatus>('idle');
  const error = ref<null | string>(null);
  const optionNodes = ref<RefOptionNode[]>([]);
  /** 全量候选（all 策略本地过滤用；remote 策略为当前页集合） */
  const allOptions = ref<RefOptionNode[]>([]);
  const refreshing = ref(false);
  const resolving = ref(false);
  const hasMore = ref(false);
  const loadingMore = ref(false);
  const keywordRef = ref('');
  const pageRef = ref(1);
  /** 回填结果（id → 值对象；已删除的 id 也会记录，避免重复请求） */
  const resolvedMap = ref<Record<string, RefValue>>({});

  const loading = computed(() => status.value === 'loading');
  const searchable = computed(() => {
    if (designMode.value) return staticOptions.value.length > 0;
    const adapterValue = adapter.value;
    if (!adapterValue) return staticOptions.value.length > 0;
    return Boolean(adapterValue.loadAll || adapterValue.search);
  });

  /** 候选四态标记选项 */
  const markOptions = computed<RefMarkOptions>(() => ({
    allowUseDeactivated: allowUseDeactivated.value,
    parentSelectable: parentSelectable.value,
    selectedIds: selectedIds.value,
  }));

  /** 已选值对象：缓存 → 入口对象 → 候选 → 回填结果 → 裸 id */
  const selectedValues = computed<RefValue[]>(() => {
    const entity = entityValue.value;
    const entryValues = toRefValues(valueInput.value);
    const entryMap = new Map(entryValues.map((value) => [value.id, value]));

    return selectedIds.value.map((id) => {
      const cached = entity
        ? refValueCache.get(getRefValueCacheKey(entity, id))
        : undefined;
      const entry = entryMap.get(id);
      const resolved = resolvedMap.value[id];
      const option = findRefOption(optionNodes.value, id);
      const displayable =
        cached ??
        (entry && hasDisplayAttrs(entry) ? entry : undefined) ??
        (option ? toRefValue(option) : undefined) ??
        resolved;
      return displayable ?? entry ?? { id };
    });
  });

  const formatOptions = computed<RefFormatOptions>(() => ({
    hideCode: schemaProps.value.hideCode === true,
    showFullPath: schemaProps.value.showFullPath === true,
  }));

  const selectedText = computed(() =>
    formatRefValue(selectedValues.value, formatOptions.value),
  );

  const displayOptions = computed(() =>
    mergeSelectedOptions(optionNodes.value, selectedValues.value, {
      allowUseDeactivated: allowUseDeactivated.value,
    }),
  );

  /** 候选缓存键：entity | dependenceKey | selectRange | includeDeactivated */
  function getOptionCacheKey(): string {
    return [
      entityValue.value ?? '',
      dependenceKey.value,
      selectRange.value ?? '',
      allowUseDeactivated.value ? '1' : '0',
    ].join('|');
  }

  /**
   * 组装适配器上下文
   * @param extra 额外字段（分页 / 取消信号）
   */
  function buildContext(extra: Partial<RefQueryContext> = {}): RefQueryContext {
    const context: RefQueryContext = {
      dependence: dependenceSnapshot.value.ids,
      entity: entityValue.value ?? '',
      includeDeactivated: allowUseDeactivated.value,
      limit: pageSize.value,
      multiple: multiple.value,
      selectedIds: selectedIds.value,
      ...extra,
    };
    if (keywordRef.value) context.keyword = keywordRef.value;
    if (scope.value) context.scope = scope.value;
    if (selectRange.value) context.selectRange = selectRange.value;
    return context;
  }

  /** 设计态 / 降级：使用节点静态候选 */
  function applyStaticOptions(): void {
    const marked = markRefOptionStates(staticOptions.value, markOptions.value);
    optionNodes.value = marked;
    allOptions.value = marked;
    hasMore.value = false;
    status.value = marked.length > 0 ? 'ready' : 'empty';
    error.value = null;
  }

  /** 请求守卫：同 key 复用、旧响应丢弃、切换时中止上一次 */
  const candidateGuard = createRefRequestGuard();
  let candidateSeq = 0;

  /**
   * 请求候选（覆盖或追加）
   * @param targetPage 目标页码
   * @param append 是否追加（加载更多）
   */
  async function fetchPage(targetPage: number, append: boolean): Promise<void> {
    const entity = entityValue.value;
    const adapterValue = adapter.value;
    if (!entity || !adapterValue) return;

    const mode = candidateMode.value;
    const size = pageSize.value;
    const seq = (candidateSeq += 1);
    const cacheKey = mode === 'all' ? getOptionCacheKey() : '';

    if (append) {
      loadingMore.value = true;
    } else if (optionNodes.value.length > 0) {
      refreshing.value = true;
    } else {
      status.value = 'loading';
      error.value = null;
    }

    try {
      const result = await candidateGuard.run(
        `${entity}|${mode}|${getOptionCacheKey()}|${targetPage}`,
        (signal): Promise<RefOptionNode[] | RefPageResult> => {
          const context = buildContext({
            page: targetPage,
            pageSize: size,
            signal,
          });
          if (mode === 'remote' || !adapterValue.loadAll) {
            return adapterValue.search?.(context) ?? Promise.resolve([]);
          }
          return adapterValue.loadAll(context);
        },
      );

      if (seq !== candidateSeq || result === undefined) return;

      const pageResult = normalizeRefPageResult(result, targetPage, size);
      const marked = markRefOptionStates(pageResult.items, markOptions.value);
      optionNodes.value = append
        ? appendOptions(optionNodes.value, marked)
        : marked;
      allOptions.value = optionNodes.value;
      pageRef.value = targetPage;
      hasMore.value = mode === 'remote' && Boolean(pageResult.hasMore);
      status.value = optionNodes.value.length > 0 ? 'ready' : 'empty';
      error.value = null;

      if (cacheKey) refOptionCache.set(cacheKey, optionNodes.value);
    } catch (requestError) {
      if (seq !== candidateSeq) return;
      error.value = getErrorMessage(requestError);
      status.value = 'error';
    } finally {
      if (seq === candidateSeq) {
        refreshing.value = false;
        loadingMore.value = false;
      }
    }
  }

  /**
   * 重新取候选
   * @param refreshOptions 刷新选项
   * @param refreshOptions.force 是否绕过 all 策略的候选缓存
   */
  async function refresh(
    refreshOptions: { force?: boolean } = {},
  ): Promise<void> {
    keywordRef.value = '';
    pageRef.value = 1;
    hasMore.value = false;

    if (designMode.value) {
      applyStaticOptions();
      return;
    }
    if (readonly.value) return;
    if (!entityValue.value) {
      applyStaticOptions();
      return;
    }

    const adapterValue = adapter.value;
    if (!adapterValue || (!adapterValue.loadAll && !adapterValue.search)) {
      applyStaticOptions();
      return;
    }

    if (candidateMode.value === 'all' && !refreshOptions.force) {
      const cached = refOptionCache.get(getOptionCacheKey());
      if (cached) {
        optionNodes.value = cached;
        allOptions.value = cached;
        status.value = cached.length > 0 ? 'ready' : 'empty';
        error.value = null;
        return;
      }
    }

    await fetchPage(1, false);
  }

  /** 加载下一页候选（分页策略） */
  async function loadMore(): Promise<void> {
    if (
      !hasMore.value ||
      loadingMore.value ||
      designMode.value ||
      readonly.value ||
      candidateMode.value !== 'remote'
    ) {
      return;
    }
    await fetchPage(pageRef.value + 1, true);
  }

  /**
   * 远程搜索（覆盖式，分页归零）
   * @param keyword 搜索关键字
   */
  async function remoteSearch(keyword: string): Promise<void> {
    if (readonly.value) return;

    const adapterValue = adapter.value;
    if (designMode.value || !adapterValue || candidateMode.value === 'all') {
      const base =
        designMode.value || !adapterValue
          ? staticOptions.value
          : allOptions.value;
      optionNodes.value = filterRefOptions(base, keyword);
      status.value = optionNodes.value.length > 0 ? 'ready' : 'empty';
      error.value = null;
      return;
    }

    keywordRef.value = keyword;
    pageRef.value = 1;
    hasMore.value = false;
    await fetchPage(1, false);
  }

  /** 当前值是否已可展示（自动策略下不再请求回填） */
  function isValueKnown(entity: string, id: string): boolean {
    const cached = refValueCache.get(getRefValueCacheKey(entity, id));
    if (cached?.name || cached?.deleted) return true;

    const entry = toRefValues(valueInput.value).find(
      (value) => value.id === id,
    );
    if (entry?.name) return true;

    const option = findRefOption(optionNodes.value, id);
    if (option?.name) return true;

    return Boolean(resolvedMap.value[id]);
  }

  /** 执行一次回填（不处理并发去重） */
  async function resolveOnce(): Promise<void> {
    const entity = entityValue.value;
    const ids = selectedIds.value;
    if (!entity || ids.length === 0 || designMode.value) return;

    const entryValues = toRefValues(valueInput.value);
    seedRefValues(
      entity,
      entryValues.filter((value) => Boolean(value.name)),
    );

    if (resolveStrategy.value === 'never') return;

    const adapterValue = adapter.value;
    if (!adapterValue?.resolve) return;

    const pending =
      resolveStrategy.value === 'always'
        ? ids
        : ids.filter((id) => !isValueKnown(entity, id));
    if (pending.length === 0) return;

    const batchSize = resolveBatchSize.value;
    const values: RefValue[] = [];
    for (let index = 0; index < pending.length; index += batchSize) {
      const chunk = pending.slice(index, index + batchSize);
      const result = await adapterValue.resolve(buildContext(), chunk);
      // 请求期间切换实体 / 进入设计态：丢弃本次结果
      if (designMode.value || entityValue.value !== entity) return;
      values.push(...(result ?? []));
    }

    const returned = new Set(values.map((value) => value.id));
    seedRefValues(entity, values);

    const nextMap: Record<string, RefValue> = { ...resolvedMap.value };
    values.forEach((value) => {
      if (value?.id) nextMap[value.id] = value;
    });
    pending.forEach((id) => {
      if (returned.has(id)) return;
      // 请求的 id 未返回 = 已删除（保留 id、不清值）
      nextMap[id] = { ...nextMap[id], deleted: true, id };
    });
    resolvedMap.value = nextMap;
  }

  let queuedResolve = false;

  /** 按回填策略回填当前已选值（连续变化时排队补跑一次） */
  async function resolveSelected(): Promise<void> {
    if (resolving.value) {
      queuedResolve = true;
      return;
    }
    resolving.value = true;
    try {
      do {
        queuedResolve = false;
        try {
          await resolveOnce();
        } catch {
          // 回填失败：保留 id 展示，不改变候选状态
        }
      } while (queuedResolve);
    } finally {
      resolving.value = false;
    }
  }

  // 实体切换：清理上一实体的回填结果
  watch(entityValue, () => {
    resolvedMap.value = {};
  });

  // 依赖快照 / 实体 / 只读 / 设计态变化 → 重取候选（刷新不清空已选值）
  watch(
    [entityValue, dependenceKey, designMode, readonly],
    () => {
      void refresh();
    },
    { immediate: true },
  );

  // 值变化 → 按策略回填（不重取候选、不重写 formData）
  watch(
    [
      entityValue,
      () => selectedIds.value.join('|'),
      designMode,
      resolveStrategy,
    ],
    () => {
      void resolveSelected();
    },
    { immediate: true },
  );

  return {
    dependenceKey,
    displayOptions,
    error,
    hasMore,
    loading,
    loadingMore,
    loadMore,
    options: optionNodes,
    refresh,
    refreshing,
    remoteSearch,
    resolveSelected,
    resolving,
    searchable,
    selectedText,
    selectedValues,
    status,
  };
}

/** 入口对象是否自带可展示属性（名称 / 编码 / 全路径 / 停用 / 删除） */
function hasDisplayAttrs(value: RefValue): boolean {
  return Boolean(
    value.name ||
      value.code ||
      value.fullPath ||
      value.active !== undefined ||
      value.deleted !== undefined,
  );
}
