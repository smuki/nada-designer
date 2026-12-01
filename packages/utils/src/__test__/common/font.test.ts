import {
  DESIGNER_EDITOR_FONT_SIZE,
  DESIGNER_FONT_FAMILY,
  DESIGNER_FONT_FAMILY_MONO,
  DESIGNER_FONT_SIZE,
  DESIGNER_LINE_HEIGHT,
  getDesignerFontTokens,
  getDesignerMonoFontTokens,
} from '@nada-designer/utils';
import { afterEach, describe, expect, it } from 'vitest';

const originalGetComputedStyle = window.getComputedStyle;

/** 用假的 CSS 变量表替换 getComputedStyle */
function mockCssVars(vars: Record<string, string>) {
  window.getComputedStyle = ((() =>
    ({
      getPropertyValue: (name: string) => vars[name] ?? '',
    }) as any)) as typeof window.getComputedStyle;
}

afterEach(() => {
  window.getComputedStyle = originalGetComputedStyle;
});

describe('getDesignerFontTokens', () => {
  it('读不到 CSS 变量时返回默认字体 token', () => {
    mockCssVars({});

    const tokens = getDesignerFontTokens();
    expect(tokens.fontFamily).toBe(DESIGNER_FONT_FAMILY);
    expect(tokens.fontSize).toBe(DESIGNER_FONT_SIZE);
    expect(tokens.lineHeight).toBe(DESIGNER_LINE_HEIGHT);
  });

  it('读取宿主覆盖的 --ep-* 变量', () => {
    mockCssVars({
      '--ep-font-family': 'CustomFont, sans-serif',
      '--ep-line-height': '20px',
      '--ep-text-md': '13px',
    });

    const tokens = getDesignerFontTokens();
    expect(tokens.fontFamily).toBe('CustomFont, sans-serif');
    expect(tokens.fontSize).toBe(13);
    expect(tokens.lineHeight).toBe(20);
  });
});

describe('getDesignerMonoFontTokens', () => {
  it('读不到 CSS 变量时返回默认等宽字体 token', () => {
    mockCssVars({});

    const tokens = getDesignerMonoFontTokens();
    expect(tokens.fontFamily).toBe(DESIGNER_FONT_FAMILY_MONO);
    expect(tokens.fontSize).toBe(DESIGNER_EDITOR_FONT_SIZE);
  });

  it('读取宿主覆盖的等宽字体变量', () => {
    mockCssVars({
      '--ep-editor-font-size': '12px',
      '--ep-font-family-mono': 'Fira Code, monospace',
    });

    const tokens = getDesignerMonoFontTokens();
    expect(tokens.fontFamily).toBe('Fira Code, monospace');
    expect(tokens.fontSize).toBe(12);
  });
});
