import type { RefDependenceItem } from '@nada-designer/types';

import { getValueByPath } from '../common/data';
import { getRefIds } from './value';

/** 依赖快照：上游字段 → 值 id；key 用于请求去重 / 缓存键 */
export interface RefDependenceSnapshot {
  /** 上游字段 id 映射 */
  ids: Record<string, string | undefined>;
  /** 稳定快照键（声明顺序） */
  key: string;
}

/**
 * 解析依赖快照
 * @description 从当前表单数据读取依赖字段值并归一成 id；值变化由调用方 watch 触发重取
 * @param formData 表单数据
 * @param dependence 依赖声明
 */
export function resolveRefDependence(
  formData: Record<string, any> | undefined,
  dependence?: RefDependenceItem[],
): RefDependenceSnapshot {
  const ids: Record<string, string | undefined> = {};
  const parts: string[] = [];

  (dependence ?? []).forEach((item) => {
    const raw = formData ? getValueByPath(formData, item.field) : undefined;
    const id = getRefIds(raw)[0];
    ids[item.field] = id;
    parts.push(`${item.field}=${id ?? ''}`);
  });

  return { ids, key: parts.join('&') };
}
