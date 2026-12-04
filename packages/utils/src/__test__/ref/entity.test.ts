import { describe, expect, it } from 'vitest';

import {
  getRefEntityFamily,
  getRefPresentation,
  getRefWidgetType,
  REF_WIDGET_FALLBACK,
  REF_WIDGET_SELECT,
  REF_WIDGET_STAFF,
  REF_WIDGET_TREE,
  resolveRefWidgetType,
  synthesizeRefType,
} from '../../';

describe('getRefEntityFamily', () => {
  it('按实体前缀识别族', () => {
    expect(getRefEntityFamily('organization.Staff')).toBe('staff');
    expect(getRefEntityFamily('organization.Department')).toBe('department');
    expect(getRefEntityFamily('basedata.Dimension.成本中心')).toBe('dimension');
    expect(getRefEntityFamily('basedata.Enum.currency')).toBe('enum');
    expect(getRefEntityFamily('basedata.city')).toBe('city');
    expect(getRefEntityFamily('pay.PayeeInfo')).toBe('payeeInfo');
    expect(getRefEntityFamily('datalink.DataLinkEntity.x')).toBe('datalink');
    expect(getRefEntityFamily('flow.FeeType')).toBe('unknown');
    expect(getRefEntityFamily(undefined)).toBe('unknown');
    expect(getRefEntityFamily('')).toBe('unknown');
  });

  it('大小写不敏感', () => {
    expect(getRefEntityFamily('ORGANIZATION.STAFF')).toBe('staff');
  });
});

describe('展示族与组件 type', () => {
  it('按族推断展示族', () => {
    expect(getRefPresentation('organization.Department')).toBe('tree');
    expect(getRefPresentation('basedata.Dimension.x')).toBe('tree');
    expect(getRefPresentation('organization.Staff')).toBe('staff');
    expect(getRefPresentation('basedata.Enum.x')).toBe('select');
  });

  it('适配器声明优先于族推断', () => {
    expect(getRefPresentation('basedata.Dimension.x', 'select')).toBe('select');
    expect(getRefWidgetType('basedata.Dimension.x', 'select')).toBe(
      REF_WIDGET_SELECT,
    );
  });

  it('族到组件 type 的默认映射', () => {
    expect(getRefWidgetType('organization.Staff')).toBe(REF_WIDGET_STAFF);
    expect(getRefWidgetType('basedata.Dimension.x')).toBe(REF_WIDGET_TREE);
    expect(getRefWidgetType('basedata.city')).toBe(REF_WIDGET_SELECT);
  });
});

describe('synthesizeRefType', () => {
  it('合成 ref / list 键', () => {
    expect(synthesizeRefType('organization.Staff')).toBe(
      'ref:organization.Staff',
    );
    expect(synthesizeRefType('organization.Staff', { list: true })).toBe(
      'list:ref:organization.Staff',
    );
  });

  it('自定义档案追加控件后缀', () => {
    expect(
      synthesizeRefType('basedata.Dimension.x', { control: 'select' }),
    ).toBe('ref:basedata.Dimension.x:select');
    expect(synthesizeRefType('organization.Staff', { control: 'select' })).toBe(
      'ref:organization.Staff',
    );
  });
});

describe('resolveRefWidgetType（降级链）', () => {
  it('不传 hasComponent 时返回首选组件', () => {
    expect(resolveRefWidgetType('organization.Staff')).toBe(REF_WIDGET_STAFF);
  });

  it('当前库没有族组件时降级到 ref-select', () => {
    const hasComponent = (type: string) => type === REF_WIDGET_SELECT;
    expect(resolveRefWidgetType('organization.Staff', { hasComponent })).toBe(
      REF_WIDGET_SELECT,
    );
  });

  it('引用组件全缺失时降级到旧 select', () => {
    expect(resolveRefWidgetType('organization.Staff', { hasComponent: () => false })).toBe(
      REF_WIDGET_FALLBACK,
    );
  });

  it('族组件存在时优先使用', () => {
    const hasComponent = (type: string) =>
      type === REF_WIDGET_TREE || type === REF_WIDGET_SELECT;
    expect(
      resolveRefWidgetType('basedata.Dimension.x', { hasComponent }),
    ).toBe(REF_WIDGET_TREE);
  });
});
