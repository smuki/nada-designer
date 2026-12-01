/**
 * 跨 UI 库表单布局 props 归一化
 *
 * 同一份页面 JSON 可能同时携带多个库的布局字段（历史数据/跨库迁移）：
 * - naive-ui：`labelPlacement`（left / right / top）
 * - element-plus：`label-position`（left / right / top）
 * - ant-design-vue / tdesign：`labelAlign`（left / right / top）+ `layout`
 *
 * 如果各库只读自己认识的字段，同一份 JSON 在不同库下会渲染出不同布局。
 * 这里以 `labelPlacement` / `label-position` 作为跨库的"标签位置"语义（优先），
 * 统一转换成目标库的字段。
 */

export type FormLayoutLib = 'antd' | 'element-plus' | 'naive-ui' | 'tdesign';

export type FormLabelPlacement = 'left' | 'right' | 'top';

/**
 * 解析跨库的标签位置
 * @param props 表单 props
 */
export function resolveFormLabelPlacement(
  props: Record<string, any> = {},
): FormLabelPlacement | undefined {
  const candidate = props.labelPlacement ?? props['label-position'];
  if (candidate === 'left' || candidate === 'right' || candidate === 'top') {
    return candidate;
  }
  return undefined;
}

/**
 * 把表单布局 props 归一化为目标 UI 库
 * @param recordProps 原始表单 props（页面 JSON）
 * @param lib 目标 UI 库
 */
export function normalizeFormLayoutProps(
  recordProps: Record<string, any> = {},
  lib: FormLayoutLib,
): Record<string, any> {
  const props = { ...recordProps };
  const placement = resolveFormLabelPlacement(recordProps);

  // 跨库字段不直接透传，避免落到 DOM attr 或干扰目标库
  delete props['label-position'];
  delete props.labelPlacement;

  if (!placement) return props;

  switch (lib) {
    case 'antd': {
      // antd 用 layout + labelAlign 表达标签位置
      props.layout = placement === 'top' ? 'vertical' : 'horizontal';
      if (placement !== 'top') props.labelAlign = placement;
      break;
    }
    case 'element-plus': {
      props['label-position'] = placement;
      break;
    }
    case 'naive-ui': {
      props.labelPlacement = placement;
      break;
    }
    case 'tdesign': {
      // tdesign 只认 labelAlign（top 才是标签在上）
      props.labelAlign = placement;
      break;
    }
  }

  return props;
}
