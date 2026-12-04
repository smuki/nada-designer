import type { RefOptionNode, RefValue } from '@nada-designer/types';

/** 简化 LRU 缓存（按插入顺序淘汰最旧） */
export interface RefCacheStore<T> {
  /** 清空 */
  clear: () => void;
  /** 删除单项 */
  delete: (key: string) => void;
  /** 读取 */
  get: (key: string) => T | undefined;
  /** 是否存在 */
  has: (key: string) => boolean;
  /** 写入（超容量淘汰最旧） */
  set: (key: string, value: T) => void;
}

/**
 * 创建引用缓存
 * @param maxSize 最大条数
 */
export function createRefCache<T>(maxSize = 500): RefCacheStore<T> {
  const store = new Map<string, T>();

  function set(key: string, value: T): void {
    store.delete(key);
    store.set(key, value);
    while (store.size > maxSize) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
  }

  return {
    clear: () => store.clear(),
    delete: (key: string) => store.delete(key),
    get: (key: string) => store.get(key),
    has: (key: string) => store.has(key),
    set,
  };
}

/** 候选缓存（模块级共享） */
export const refOptionCache = createRefCache<RefOptionNode[]>(50);
/** 值对象缓存（id → RefValue，模块级共享） */
export const refValueCache = createRefCache<RefValue>(500);

/** 清空全部引用缓存（适配器重注册 / 手动刷新时调用） */
export function clearRefCache(): void {
  refOptionCache.clear();
  refValueCache.clear();
}

/**
 * 值对象缓存键
 * @param entity 实体标识
 * @param id 值 id
 */
export function getRefValueCacheKey(entity: string, id: string): string {
  return `${entity}|${id}`;
}

/**
 * 批量读取缓存中的值对象
 * @param entity 实体标识
 * @param ids 值 id 列表
 */
export function getCachedRefValues(
  entity: string,
  ids: string[],
): Record<string, RefValue> {
  const result: Record<string, RefValue> = {};
  ids.forEach((id) => {
    const value = refValueCache.get(getRefValueCacheKey(entity, id));
    if (value) result[id] = value;
  });
  return result;
}

/**
 * 写入值对象缓存（回填结果 / 宿主完整对象）
 * @param entity 实体标识
 * @param values 值对象列表
 */
export function seedRefValues(entity: string, values: RefValue[]): void {
  values.forEach((value) => {
    if (!value?.id) return;
    refValueCache.set(getRefValueCacheKey(entity, value.id), value);
  });
}
