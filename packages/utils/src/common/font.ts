/**
 * 设计器统一字体 token
 *
 * 与 `packages/core/src/theme/base.less` 中的 `--ep-font-family` / `--ep-text-md` /
 * `--ep-line-height` 默认值保持一致；宿主覆盖 CSS 变量后，`getDesignerFontTokens()`
 * 会读取到生效值（无 DOM / SSR 时回退默认值）。
 */

/** 默认字体栈（与 --ep-font-family 默认值一致） */
export const DESIGNER_FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "PingFang SC", "Microsoft YaHei", Arial, sans-serif';

/** 默认正文字号（与 --ep-text-md 默认值一致） */
export const DESIGNER_FONT_SIZE = 14;

/** 默认行高（与 --ep-line-height 默认值一致） */
export const DESIGNER_LINE_HEIGHT = 22;

/** 默认等宽字体栈（与 --ep-font-family-mono 默认值一致，Monaco 源码/脚本编辑器使用） */
export const DESIGNER_FONT_FAMILY_MONO =
  '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace';

/** 默认编辑器字号（与 --ep-editor-font-size 默认值一致） */
export const DESIGNER_EDITOR_FONT_SIZE = 13;

/** 设计器字体 token */
export interface DesignerFontTokens {
  /** 字体族 */
  fontFamily: string;
  /** 正文字号（px） */
  fontSize: number;
  /** 正文行高（px） */
  lineHeight: number;
}

/**
 * 读取 CSS 变量（从 :root 读取，取不到返回空串）
 * @param name CSS 变量名
 */
function readCssVar(name: string): string {
  if (typeof document === 'undefined') return '';
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value;
}

/**
 * 解析 px 数值
 * @param value CSS 值（如 '14px'）
 * @param fallback 兜底值
 */
function parsePx(value: string, fallback: number): number {
  const num = Number.parseFloat(value);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * 获取当前页面生效的设计器字体 token
 * @description 设计器 / Builder 的 UI 库 Provider 可直接使用，保证画布内控件与设计器外壳字体一致
 */
export function getDesignerFontTokens(): DesignerFontTokens {
  return {
    fontFamily: readCssVar('--ep-font-family') || DESIGNER_FONT_FAMILY,
    fontSize: parsePx(readCssVar('--ep-text-md'), DESIGNER_FONT_SIZE),
    lineHeight: parsePx(readCssVar('--ep-line-height'), DESIGNER_LINE_HEIGHT),
  };
}

/** 等宽字体 token（Monaco 源码 / 脚本编辑器） */
export interface DesignerMonoFontTokens {
  /** 等宽字体族 */
  fontFamily: string;
  /** 编辑器字号（px） */
  fontSize: number;
}

/**
 * 获取当前页面生效的等宽字体 token
 * @description Monaco 编辑器初始化时使用，宿主覆盖 --ep-font-family-mono / --ep-editor-font-size 后生效
 */
export function getDesignerMonoFontTokens(): DesignerMonoFontTokens {
  return {
    fontFamily:
      readCssVar('--ep-font-family-mono') || DESIGNER_FONT_FAMILY_MONO,
    fontSize: parsePx(
      readCssVar('--ep-editor-font-size'),
      DESIGNER_EDITOR_FONT_SIZE,
    ),
  };
}
