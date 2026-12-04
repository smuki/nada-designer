import type {
  RefAdapter,
  RefEntityFamily,
  RefPresentation,
} from '@nada-designer/types';

/** 通用引用组件 type（下拉 / 远程搜索） */
export const REF_WIDGET_SELECT = 'ref-select';
/** 人员引用组件 type（P5） */
export const REF_WIDGET_STAFF = 'ref-staff';
/** 树形引用组件 type（P5） */
export const REF_WIDGET_TREE = 'ref-tree-select';
/** 通用引用兜底组件 type（各适配包都存在的旧组件） */
export const REF_WIDGET_FALLBACK = 'select';

/** 引用组件 type 清单（受控面板不展示，仅由元数据映射命中） */
export const REF_WIDGET_TYPES = [
  REF_WIDGET_SELECT,
  REF_WIDGET_STAFF,
  REF_WIDGET_TREE,
] as const;

/** 展示族 → 组件 type */
const PRESENTATION_WIDGETS: Record<RefPresentation, string> = {
  select: REF_WIDGET_SELECT,
  staff: REF_WIDGET_STAFF,
  tree: REF_WIDGET_TREE,
};

/** 实体前缀 → 展示族（准入条件是交互形态不同，而不是实体不同） */
const FAMILY_RULES: { family: RefEntityFamily; keyword: string }[] = [
  { family: 'department', keyword: 'organization.department' },
  { family: 'staff', keyword: 'organization.staff' },
  { family: 'dimension', keyword: 'basedata.dimension' },
  { family: 'enum', keyword: 'basedata.enum' },
  { family: 'city', keyword: 'basedata.city' },
  { family: 'payeeInfo', keyword: 'pay.payeeinfo' },
  { family: 'datalink', keyword: 'datalink' },
];

/**
 * 解析引用实体所属族
 * @param entity 实体标识，如 organization.Staff
 */
export function getRefEntityFamily(entity?: string): RefEntityFamily {
  if (!entity) return 'unknown';

  const normalized = entity.trim().toLowerCase();
  if (!normalized) return 'unknown';

  const matched = FAMILY_RULES.find(
    ({ keyword }) =>
      normalized === keyword || normalized.startsWith(`${keyword}.`),
  );
  return matched?.family ?? 'unknown';
}

/**
 * 解析展示族：适配器声明优先，否则按实体族推断
 * @param entity 实体标识
 * @param presentation 适配器声明的展示族
 */
export function getRefPresentation(
  entity?: string,
  presentation?: RefPresentation,
): RefPresentation {
  if (presentation) return presentation;

  switch (getRefEntityFamily(entity)) {
    case 'department':
    case 'dimension': {
      return 'tree';
    }
    case 'staff': {
      return 'staff';
    }
    default: {
      return 'select';
    }
  }
}

/**
 * 由实体得到首选引用组件 type（不含降级）
 * @param entity 实体标识
 * @param presentation 适配器声明的展示族
 */
export function getRefWidgetType(
  entity?: string,
  presentation?: RefPresentation,
): string {
  return PRESENTATION_WIDGETS[getRefPresentation(entity, presentation)];
}

/**
 * 类型合成：把「数据结构 + 模板控件类型」合成唯一键
 * @description 对应 specs/ref-field.md §5；用于注册表查找键与日志，落盘仍用组件 type
 * @param entity 实体标识
 * @param options 合成选项
 * @param options.control 模板控件类型（自定义档案追加后缀）
 * @param options.list 是否为列表（多值）
 */
export function synthesizeRefType(
  entity?: string,
  options: { control?: string; list?: boolean } = {},
): string {
  const base = `ref:${entity ?? ''}`;
  const typed = options.list ? `list:${base}` : base;
  if (options.control && getRefEntityFamily(entity) === 'dimension') {
    return `${typed}:${options.control}`;
  }
  return typed;
}

/** 引用组件解析选项 */
export interface ResolveRefWidgetOptions {
  /** 实体适配器（用于覆盖展示族） */
  adapter?: Pick<RefAdapter, 'presentation'>;
  /** 当前 UI 库是否存在该组件；不传时不做降级校验 */
  hasComponent?: (type: string) => boolean;
}

/**
 * 解析引用字段最终使用的组件 type
 * @description 降级链：首选族组件 → 通用引用组件 → 旧 select（未实现的 UI 库不丢字段）
 * @param entity 实体标识
 * @param options 解析选项
 */
export function resolveRefWidgetType(
  entity?: string,
  options: ResolveRefWidgetOptions = {},
): string {
  const preferred = getRefWidgetType(entity, options.adapter?.presentation);
  if (!options.hasComponent) return preferred;

  const chain = [preferred, REF_WIDGET_SELECT, REF_WIDGET_FALLBACK];
  return (
    chain.find((type) => options.hasComponent?.(type)) ?? REF_WIDGET_FALLBACK
  );
}
