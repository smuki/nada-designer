import type { RefFormatOptions, RefValue } from '@nada-designer/types';

/** 多值默认分隔符 */
const DEFAULT_SEPARATOR = '、';

/** 判断是否为引用值对象 */
export function isRefValue(value: unknown): value is RefValue {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'id' in value &&
      (typeof (value as RefValue).id === 'string' ||
        typeof (value as RefValue).id === 'number'),
  );
}

/**
 * 解析字符串形态的引用值（旧数据）
 * @param input 字符串（支持 `id` 与 `id:name`）
 */
export function parseRefString(input: string): RefValue | undefined {
  const text = input.trim();
  if (!text) return undefined;

  const index = text.indexOf(':');
  if (index === -1) return { id: text };

  const id = text.slice(0, index).trim();
  const name = text.slice(index + 1).trim();
  if (!id) return undefined;
  return name ? { id, name } : { id };
}

/**
 * 归一化单个引用值（入口统一归一处）
 * @description 接受对象 / 裸 id / `id:name` / 数字；只保留值协议字段
 * @param input 原始值
 */
export function toRefValue(input: unknown): RefValue | undefined {
  if (input === null || input === undefined || input === '') return undefined;

  if (isRefValue(input)) {
    const value = input as RefValue;
    const id = String(value.id);
    if (!id) return undefined;
    return {
      active: value.active,
      code: value.code,
      deleted: value.deleted,
      form: value.form,
      fullPath: value.fullPath,
      id,
      name: value.name,
    };
  }

  if (typeof input === 'number') return { id: String(input) };
  if (typeof input === 'string') return parseRefString(input);

  return undefined;
}

/**
 * 归一化为引用值数组（多值协议）
 * @param input 原始值（单值 / 数组 / 裸 id / 字符串）
 */
export function toRefValues(input: unknown): RefValue[] {
  if (Array.isArray(input)) {
    return input.map((item) => toRefValue(item)).filter(Boolean);
  }

  const single = toRefValue(input);
  return single ? [single] : [];
}

/** 取引用值的 id 列表（稳定顺序） */
export function getRefIds(input: unknown): string[] {
  return toRefValues(input).map((value) => value.id);
}

/** 取引用值的首个 id（依赖快照 / 单选场景） */
export function getRefId(input: unknown): string | undefined {
  return getRefIds(input)[0];
}

/**
 * 归一化组件 v-model 值（写侧固定裸 id，对应提交口径）
 * @param input 原始值
 * @param multiple 是否多选
 */
export function normalizeRefModelValue(
  input: unknown,
  multiple?: boolean,
): string | string[] | undefined {
  const ids = getRefIds(input);
  return multiple ? ids : ids[0];
}

/**
 * 值对象是否"完整"（默认回填策略 auto 的判定）
 * @description `id` + `name` 都有即视为完整；此时直接展示、不发回填请求
 * @param input 原始值
 */
export function isRefValueComplete(input: unknown): input is RefValue {
  const value = toRefValue(input);
  return Boolean(value?.id && value.name);
}

/**
 * 单个引用值的展示文案
 * @param value 引用值
 * @param options 格式化选项
 */
export function formatRefValuePath(
  value: RefValue,
  options: RefFormatOptions = {},
): string {
  const { hideCode = false, showFullPath = false } = options;
  const base =
    (showFullPath && value.fullPath) ||
    value.name ||
    value.code ||
    value.id ||
    '';

  const withCode =
    !hideCode && value.code && base !== value.code
      ? `${base}（${value.code}）`
      : base;

  if (value.deleted) return `${withCode}（已删除）`;
  if (value.active === false) return `${withCode}（已停用）`;
  return withCode;
}

/**
 * 引用值展示格式化（单值 / 多值统一入口）
 * @param input 原始值
 * @param options 格式化选项
 */
export function formatRefValue(
  input: unknown,
  options: RefFormatOptions = {},
): string {
  const values = toRefValues(input);
  if (values.length === 0) return options.emptyText ?? '';

  const { separator = DEFAULT_SEPARATOR, ...formatOptions } = options;
  return values
    .map((value) => formatRefValuePath(value, formatOptions))
    .join(separator);
}

/**
 * 比较两个引用值是否等价（按 id 序列，多值顺序敏感）
 * @param left 值 A
 * @param right 值 B
 */
export function refValuesEqual(left: unknown, right: unknown): boolean {
  const leftIds = getRefIds(left);
  const rightIds = getRefIds(right);
  if (leftIds.length !== rightIds.length) return false;
  return leftIds.every((id, index) => id === rightIds[index]);
}
