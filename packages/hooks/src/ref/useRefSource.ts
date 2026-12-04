import type { RefSourceRegistry } from '@nada-designer/types';

import type { InjectionKey } from 'vue';

import { inject, provide } from 'vue';

import { defaultRefSourceRegistry } from '@nada-designer/utils';

/** 引用数据源注册表注入键 */
export const REF_SOURCE_KEY: InjectionKey<RefSourceRegistry> =
  Symbol('refSourceRegistry');

/**
 * 向下提供引用数据源注册表（EDesigner / EBuilder 实例级）
 * @param registry 实例注册表
 */
export function provideRefSourceRegistry(registry: RefSourceRegistry): void {
  provide(REF_SOURCE_KEY, registry);
}

/**
 * 读取引用数据源注册表
 * @description 未通过 props 注入时回退全局注册表（registerRefSource 注册的适配器）
 */
export function useRefSourceRegistry(): RefSourceRegistry {
  return inject(REF_SOURCE_KEY, defaultRefSourceRegistry);
}
