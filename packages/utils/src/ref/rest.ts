import type {
  RefAdapter,
  RefEndpointConfig,
  RefEntityEndpointConfig,
  RefLoadStrategy,
  RefOptionNode,
  RefPageResult,
  RefPaginationConfig,
  RefQueryContext,
  RefRequest,
  RefRequestConfig,
  RefSourceInput,
  RefValue,
  RestRefSourceConfig,
} from '@nada-designer/types';

/** 默认每页条数 */
const DEFAULT_PAGE_SIZE = 20;

/** 按点路径取深层值 */
function getByPath(source: any, path?: string): any {
  if (!path) return source;
  let current = source;
  for (const key of path.split('.')) {
    if (current === null || current === undefined) return current;
    current = current[key];
  }
  return current;
}

/** 端点声明归一（字符串 → { url }） */
function resolveEndpoint(
  endpoint?: RefEndpointConfig | string,
): RefEndpointConfig | undefined {
  if (!endpoint) return undefined;
  return typeof endpoint === 'string' ? { url: endpoint } : endpoint;
}

/** 是否 REST 配置表 */
function isRestConfig(
  item: RefAdapter | RestRefSourceConfig,
): item is RestRefSourceConfig {
  return 'entities' in item || 'defaultEndpoint' in item;
}

/** 拼接地址 */
function buildUrl(baseURL: string, url: string): string {
  if (/^https?:\/\//.test(url)) return url;
  const base = baseURL.replace(/\/$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${base}${path}`;
}

/** query 序列化（跳过空值） */
function buildQuery(params?: Record<string, any>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === null || value === undefined || value === '') return;
    search.append(
      key,
      typeof value === 'object' ? JSON.stringify(value) : String(value),
    );
  });
  return search.toString();
}

/** 清理空参数 */
function cleanParams(params?: Record<string, any>): Record<string, any> {
  if (!params) return {};
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    ),
  );
}

/**
 * 内置请求实现（fetch + baseURL）
 * @param baseURL 基础地址
 */
export function createDefaultRefRequest(baseURL = ''): RefRequest {
  return async (config: RefRequestConfig) => {
    const method = config.method ?? 'get';
    const url = buildUrl(baseURL, config.url);
    const query = buildQuery(config.params);
    const finalUrl = method === 'get' && query ? `${url}?${query}` : url;

    const response = await fetch(finalUrl, {
      body: method === 'post' ? JSON.stringify(config.data ?? {}) : undefined,
      headers:
        method === 'post' ? { 'Content-Type': 'application/json' } : undefined,
      method: method.toUpperCase(),
      signal: config.signal,
    });

    if (!response.ok) {
      throw new Error(`引用数据请求失败（${response.status}）`);
    }
    return response.json();
  };
}

/** 从响应中取列表数据（兼容裸数组 / .data / .data.list / items） */
function pickItems(response: any, endpoint: RefEndpointConfig): any[] {
  if (Array.isArray(response)) return response;

  const path = endpoint.pagination?.itemsPath ?? endpoint.dataPath;
  if (path) {
    const matched = getByPath(response, path);
    if (Array.isArray(matched)) return matched;
  }

  const fallbacks = [
    getByPath(response, 'data'),
    getByPath(response, 'data.list'),
    getByPath(response, 'data.data'),
    getByPath(response, 'items'),
    getByPath(response, 'list'),
  ];
  return fallbacks.find((item) => Array.isArray(item)) ?? [];
}

/** 原始行 → 候选节点 */
function mapNode(raw: any, endpoint: RefEndpointConfig): null | RefOptionNode {
  const mapped = endpoint.map ? endpoint.map(raw) : raw;
  const source = { ...raw, ...mapped };
  if (source?.id === null || source?.id === undefined || source.id === '') {
    return null;
  }
  return {
    active: source.active,
    code: source.code,
    deleted: source.deleted,
    fullPath: source.fullPath,
    id: String(source.id),
    name: source.name,
    raw,
    children: raw?.children,
  };
}

/** 原始行 → 值对象 */
function mapValue(raw: any, endpoint: RefEndpointConfig): null | RefValue {
  const mapped = endpoint.map ? endpoint.map(raw) : raw;
  const source = { ...raw, ...mapped };
  if (!source?.id) return null;
  return {
    active: source.active,
    code: source.code,
    deleted: source.deleted,
    fullPath: source.fullPath,
    id: String(source.id),
    name: source.name,
  };
}

/** 组装请求参数（默认携带 keyword / dependence / selectRange / 分页 / 已选 id） */
function buildParams(
  endpoint: RefEndpointConfig,
  ctx: RefQueryContext,
  pagination?: RefPaginationConfig,
  page?: number,
  pageSize?: number,
  queryWithSelected?: boolean,
): Record<string, any> {
  const custom =
    typeof endpoint.params === 'function'
      ? (endpoint.params(ctx) ?? {})
      : (endpoint.params ?? {});
  const params: Record<string, any> = { ...custom };

  if (ctx.keyword) params.keyword = ctx.keyword;
  if (ctx.selectRange) params.selectRange = ctx.selectRange;

  if (ctx.dependence) {
    const dependence = Object.fromEntries(
      Object.entries(ctx.dependence).filter(
        ([, value]) => value !== null && value !== undefined && value !== '',
      ),
    );
    if (Object.keys(dependence).length > 0) {
      params.dependence = JSON.stringify(dependence);
    }
  }

  if (queryWithSelected && ctx.selectedIds?.length) {
    params.selectedIds = ctx.selectedIds.join(',');
  }

  if (pagination) {
    params[pagination.pageParam ?? 'pageNo'] = page;
    params[pagination.sizeParam ?? 'pageSize'] = pageSize;
  }

  return cleanParams(params);
}

/** 发起请求（GET query / POST body） */
async function requestData(
  http: RefRequest,
  endpoint: RefEndpointConfig,
  ctx: RefQueryContext,
  params: Record<string, any>,
): Promise<any> {
  const method = endpoint.method ?? 'get';
  return http({
    data: method === 'post' ? params : undefined,
    method,
    params: method === 'get' ? params : undefined,
    signal: ctx.signal,
    url: endpoint.url,
  });
}

/** 全量（不分页） */
async function requestAll(
  http: RefRequest,
  endpoint: RefEndpointConfig,
  ctx: RefQueryContext,
  queryWithSelected?: boolean,
): Promise<RefOptionNode[]> {
  const params = buildParams(
    endpoint,
    ctx,
    undefined,
    undefined,
    undefined,
    queryWithSelected,
  );
  const response = await requestData(http, endpoint, ctx, params);
  return pickItems(response, endpoint)
    .map((raw) => mapNode(raw, endpoint))
    .filter(Boolean);
}

/** 分页（覆盖 / 追加由调用方决定） */
async function requestPage(
  http: RefRequest,
  endpoint: RefEndpointConfig,
  ctx: RefQueryContext,
  pagination: RefPaginationConfig,
  queryWithSelected?: boolean,
): Promise<RefPageResult> {
  const page = ctx.page ?? pagination.startPage ?? 1;
  const pageSize = ctx.pageSize ?? pagination.size ?? DEFAULT_PAGE_SIZE;
  const params = buildParams(
    endpoint,
    ctx,
    pagination,
    page,
    pageSize,
    queryWithSelected,
  );
  const response = await requestData(http, endpoint, ctx, params);

  const items = pickItems(response, endpoint)
    .map((raw) => mapNode(raw, endpoint))
    .filter(Boolean);

  const totalRaw = pagination.totalPath
    ? getByPath(response, pagination.totalPath)
    : Array.isArray(response)
      ? undefined
      : getByPath(response, 'data.total');
  const total =
    totalRaw === null || totalRaw === undefined ? undefined : Number(totalRaw);

  const hasMoreRaw = pagination.hasMorePath
    ? getByPath(response, pagination.hasMorePath)
    : undefined;

  return {
    hasMore:
      hasMoreRaw === null || hasMoreRaw === undefined
        ? total === undefined
          ? items.length >= pageSize
          : page * pageSize < total
        : Boolean(hasMoreRaw),
    page,
    total,
    items,
  };
}

/** 批量回填 */
async function requestResolve(
  http: RefRequest,
  endpoint: RefEndpointConfig,
  ctx: RefQueryContext,
  ids: string[],
  queryWithSelected?: boolean,
): Promise<RefValue[]> {
  const method = endpoint.method ?? 'post';
  const baseParams = buildParams(
    endpoint,
    ctx,
    undefined,
    undefined,
    undefined,
    queryWithSelected,
  );
  const response =
    method === 'post'
      ? await http({
          data: { ids, ...baseParams },
          method,
          signal: ctx.signal,
          url: endpoint.url,
        })
      : await http({
          method,
          params: { ...baseParams, ids: ids.join(',') },
          signal: ctx.signal,
          url: endpoint.url,
        });

  return pickItems(response, endpoint)
    .map((raw) => mapValue(raw, endpoint))
    .filter(Boolean);
}

/** 由端点组构造适配器 */
function buildAdapter(
  entity: string,
  entityConfig: RefEntityEndpointConfig | undefined,
  defaults: {
    defaultEndpoint?: RefEndpointConfig;
    http: RefRequest;
  },
): null | RefAdapter {
  const listEndpoint =
    resolveEndpoint(entityConfig?.list) ?? defaults.defaultEndpoint;
  const searchEndpoint =
    resolveEndpoint(entityConfig?.search) ?? defaults.defaultEndpoint;
  const resolveEndpointConfig =
    resolveEndpoint(entityConfig?.resolve) ?? defaults.defaultEndpoint;

  if (!listEndpoint && !searchEndpoint && !resolveEndpointConfig) return null;

  const queryWithSelected = entityConfig?.queryWithSelected ?? false;

  const adapter: RefAdapter = { entity };

  if (listEndpoint) {
    adapter.loadAll = (ctx: RefQueryContext) =>
      listEndpoint.pagination
        ? requestPage(
            defaults.http,
            listEndpoint,
            ctx,
            listEndpoint.pagination,
            queryWithSelected,
          )
        : requestAll(defaults.http, listEndpoint, ctx, queryWithSelected);
  }

  if (searchEndpoint) {
    adapter.search = (ctx: RefQueryContext) =>
      searchEndpoint.pagination
        ? requestPage(
            defaults.http,
            searchEndpoint,
            ctx,
            searchEndpoint.pagination,
            queryWithSelected,
          )
        : requestAll(defaults.http, searchEndpoint, ctx, queryWithSelected);
  }

  if (resolveEndpointConfig) {
    adapter.resolve = (ctx: RefQueryContext, ids: string[]) =>
      requestResolve(
        defaults.http,
        resolveEndpointConfig,
        ctx,
        ids,
        queryWithSelected,
      );
  }

  const strategies: RefLoadStrategy[] = entityConfig?.strategies ?? [
    ...(listEndpoint ? (['all'] as const) : []),
    ...(searchEndpoint ? (['remote'] as const) : []),
  ];
  adapter.strategies = [...strategies];

  return adapter;
}

/**
 * 配置表 → 适配器数组
 * @description entity → 接口 的映射；`defaultEndpoint` 用于后端提供统一「按 entity 查询」入口的场景
 * @param config 宿主配置
 */
export function createRestRefAdapters(
  config: RestRefSourceConfig,
): RefAdapter[] {
  const http = config.request ?? createDefaultRefRequest(config.baseURL);
  const entries = Object.entries(config.entities ?? {});

  if (entries.length === 0) {
    if (!config.defaultEndpoint) return [];
    const adapter = buildAdapter('*', undefined, {
      defaultEndpoint: config.defaultEndpoint,
      http,
    });
    return adapter ? [adapter] : [];
  }

  return entries
    .map(([entity, entityConfig]) =>
      buildAdapter(entity, entityConfig, {
        defaultEndpoint: config.defaultEndpoint,
        http,
      }),
    )
    .filter(Boolean);
}

/**
 * 把注册入口的任意形态归一成适配器数组
 * @param input 适配器 / 适配器数组 / 配置表 / 配置表数组
 */
export function toRefAdapters(input?: RefSourceInput): RefAdapter[] {
  if (!input) return [];
  const list = Array.isArray(input) ? input : [input];
  return list.flatMap((item) =>
    isRestConfig(item) ? createRestRefAdapters(item) : [item],
  );
}
