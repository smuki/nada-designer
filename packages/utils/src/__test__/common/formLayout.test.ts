import {
  normalizeFormLayoutProps,
  resolveFormLabelPlacement,
} from '@nada-designer/utils';
import { describe, expect, it } from 'vitest';

const BASE = {
  labelAlign: 'left',
  labelLayout: 'fixed',
  labelWidth: 120,
  layout: 'vertical',
  'label-position': 'top',
  labelPlacement: 'top',
};

describe('resolveFormLabelPlacement', () => {
  it('优先读取 labelPlacement / label-position', () => {
    expect(resolveFormLabelPlacement(BASE)).toBe('top');
    expect(resolveFormLabelPlacement({ 'label-position': 'right' })).toBe(
      'right',
    );
    expect(resolveFormLabelPlacement({ labelAlign: 'top' })).toBeUndefined();
    expect(resolveFormLabelPlacement({})).toBeUndefined();
  });
});

describe('normalizeFormLayoutProps', () => {
  it('antd：top → layout vertical；left/right → layout horizontal + labelAlign', () => {
    const top = normalizeFormLayoutProps(BASE, 'antd');
    expect(top.layout).toBe('vertical');
    expect(top.labelAlign).toBe('left'); // top 时 antd 不需要 labelAlign
    expect(top.labelPlacement).toBeUndefined();
    expect(top['label-position']).toBeUndefined();

    const left = normalizeFormLayoutProps(
      { labelPlacement: 'left', layout: 'vertical' },
      'antd',
    );
    expect(left.layout).toBe('horizontal');
    expect(left.labelAlign).toBe('left');
  });

  it('element-plus：归一为 label-position', () => {
    const result = normalizeFormLayoutProps(BASE, 'element-plus');
    expect(result['label-position']).toBe('top');
    expect(result.labelPlacement).toBeUndefined();
  });

  it('naive-ui：归一为 labelPlacement', () => {
    const result = normalizeFormLayoutProps(
      { 'label-position': 'top' },
      'naive-ui',
    );
    expect(result.labelPlacement).toBe('top');
    expect(result['label-position']).toBeUndefined();
  });

  it('tdesign：labelPlacement 优先于其它库的 labelAlign', () => {
    const result = normalizeFormLayoutProps(BASE, 'tdesign');
    expect(result.labelAlign).toBe('top');
    expect(result.labelPlacement).toBeUndefined();
    expect(result['label-position']).toBeUndefined();

    // 没有跨库字段时保持原 labelAlign
    const leftOnly = normalizeFormLayoutProps({ labelAlign: 'left' }, 'tdesign');
    expect(leftOnly.labelAlign).toBe('left');
  });

  it('没有跨库字段时原样返回（不改变各库原生 props）', () => {
    const result = normalizeFormLayoutProps(
      { labelAlign: 'right', layout: 'inline' },
      'antd',
    );
    expect(result.labelAlign).toBe('right');
    expect(result.layout).toBe('inline');
  });
});
