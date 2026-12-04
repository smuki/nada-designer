import type {
  RefAdapter,
  RefSourceInput,
  RefSourceRegistry,
} from '@nada-designer/types';

import { toRefAdapters } from './rest';

const FALLBACK_ENTITY = '*';

/**
 * 创建数据源注册表
 * @param initial 初始适配器 / 配置表
 */
export function createRefSourceRegistry(
  initial?: RefSourceInput,
): RefSourceRegistry {
  const adapters = new Map<string, RefAdapter>();

  function register(adapter: RefAdapter): void {
    if (!adapter?.entity) return;
    adapters.set(adapter.entity, { ...adapter });
  }

  const registry: RefSourceRegistry = {
    get: (entity?: string) => {
      if (!entity) return adapters.get(FALLBACK_ENTITY);
      return adapters.get(entity) ?? adapters.get(FALLBACK_ENTITY);
    },
    has: (entity?: string) => Boolean(entity && adapters.has(entity)),
    register,
    reset: () => adapters.clear(),
    size: () => adapters.size,
  };

  toRefAdapters(initial).forEach(register);
  return registry;
}

/** 默认全局注册表（未通过 props 注入时的兜底） */
export const defaultRefSourceRegistry = createRefSourceRegistry();

/**
 * 注册全局引用数据源
 * @param input 适配器 / 配置表
 */
export function registerRefSource(input: RefSourceInput): void {
  toRefAdapters(input).forEach((adapter) =>
    defaultRefSourceRegistry.register(adapter),
  );
}

/** 取全局注册表中的适配器 */
export function getRefSource(entity?: string): RefAdapter | undefined {
  return defaultRefSourceRegistry.get(entity);
}

/** 清空全局注册表（测试用） */
export function resetRefSources(): void {
  defaultRefSourceRegistry.reset();
}
