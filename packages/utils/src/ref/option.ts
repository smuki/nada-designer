import type {
  RefOptionNode,
  RefOptionState,
  RefPageResult,
  RefValue,
} from '@nada-designer/types';

/** 四态标记选项 */
export interface RefMarkOptions {
  /** 是否允许保留已停用数据（允许则可选） */
  allowUseDeactivated?: boolean;
  /** 仅叶子可选（父节点置灰） */
  leafOnly?: boolean;
  /** 父节点可选；缺省 false */
  parentSelectable?: boolean;
  /** 已选 id 列表 */
  selectedIds?: string[];
}

/**
 * 标记候选四态（不可变；禁止删除不可见/不可选节点）
 * @param nodes 候选节点
 * @param options 标记选项
 */
export function markRefOptionStates(
  nodes: RefOptionNode[],
  options: RefMarkOptions = {},
): RefOptionNode[] {
  const mark = (node: RefOptionNode): RefOptionNode => {
    const children = node.children?.map(mark);
    const hasChildren = Boolean(children?.length);

    let state: RefOptionState = 'selectable';
    let disabled = Boolean(node.disabled);

    if (node.deleted) {
      state = 'deleted';
      disabled = true;
    } else if (node.active === false) {
      state = 'deactivated';
      disabled = !options.allowUseDeactivated;
    } else if (hasChildren && (!options.parentSelectable || options.leafOnly)) {
      state = 'unselectable';
      disabled = true;
    }

    return { ...node, disabled, state, children };
  };

  return nodes.map(mark);
}

/**
 * 已选置顶合并：候选按查询语义原样返回，已选但不在候选中的项置顶展示
 * @param nodes 当前候选
 * @param selectedValues 已选值对象（来自回填缓存）
 * @param options 合并选项
 * @param options.allowUseDeactivated 是否允许保留停用数据
 */
export function mergeSelectedOptions(
  nodes: RefOptionNode[],
  selectedValues: RefValue[],
  options: { allowUseDeactivated?: boolean } = {},
): RefOptionNode[] {
  if (selectedValues.length === 0) return nodes;

  const candidateIds = new Set(nodes.map((node) => node.id));
  const pinned: RefOptionNode[] = [];

  selectedValues.forEach((value) => {
    if (!value.id || candidateIds.has(value.id)) return;
    const deleted = value.deleted === true;
    const deactivated = value.active === false;
    pinned.push({
      ...value,
      disabled: deleted || (deactivated && !options.allowUseDeactivated),
      pinned: true,
      state: deleted ? 'deleted' : deactivated ? 'deactivated' : 'selectable',
    });
  });

  return pinned.length > 0 ? [...pinned, ...nodes] : nodes;
}

/** 扁平化候选（递归收集全部节点） */
export function flattenRefOptions(nodes: RefOptionNode[]): RefOptionNode[] {
  const result: RefOptionNode[] = [];
  const walk = (list: RefOptionNode[]) => {
    list.forEach((node) => {
      result.push(node);
      if (node.children?.length) walk(node.children);
    });
  };
  walk(nodes);
  return result;
}

/** 按 id 查找候选节点（递归） */
export function findRefOption(
  nodes: RefOptionNode[],
  id: string,
): RefOptionNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children?.length) {
      const matched = findRefOption(node.children, id);
      if (matched) return matched;
    }
  }
  return undefined;
}

/** 默认本地匹配：名称 / 编码 / 全路径 / id（大小写不敏感） */
export function defaultRefMatcher(
  node: RefOptionNode,
  keyword: string,
): boolean {
  const text = keyword.trim().toLowerCase();
  if (!text) return true;
  return [node.name, node.code, node.fullPath, node.id]
    .filter((item): item is string => typeof item === 'string')
    .some((item) => item.toLowerCase().includes(text));
}

/**
 * 本地搜索（保留命中节点的祖先路径；不可变）
 * @param nodes 候选节点
 * @param keyword 关键字
 * @param matcher 匹配函数
 */
export function filterRefOptions(
  nodes: RefOptionNode[],
  keyword: string,
  matcher: (
    node: RefOptionNode,
    keyword: string,
  ) => boolean = defaultRefMatcher,
): RefOptionNode[] {
  if (!keyword.trim()) return nodes;

  const filter = (list: RefOptionNode[]): RefOptionNode[] => {
    const result: RefOptionNode[] = [];
    list.forEach((node) => {
      const children = node.children ? filter(node.children) : undefined;
      if (matcher(node, keyword) || children?.length) {
        result.push({ ...node, children });
      }
    });
    return result;
  };

  return filter(nodes);
}

/**
 * 归一化分页返回（数组 / 分页对象统一）
 * @param result 适配器返回
 * @param page 请求页码
 * @param pageSize 每页条数
 */
export function normalizeRefPageResult(
  result: RefOptionNode[] | RefPageResult,
  page = 1,
  pageSize = 20,
): RefPageResult {
  if (Array.isArray(result)) {
    return {
      hasMore: result.length >= pageSize,
      page,
      items: result,
    };
  }

  const items = result.items ?? [];
  const total = result.total;
  return {
    hasMore:
      result.hasMore ??
      (total === null || total === undefined
        ? items.length >= pageSize
        : page * pageSize < total),
    page: result.page ?? page,
    total,
    items,
  };
}
