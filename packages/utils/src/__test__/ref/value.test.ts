import { describe, expect, it } from 'vitest';

import {
  formatRefValue,
  getRefIds,
  isRefValueComplete,
  normalizeRefModelValue,
  refValuesEqual,
  toRefValue,
  toRefValues,
} from '../../';

describe('toRefValue（读侧兼容）', () => {
  it('裸 id / 数字 / id:name 字符串', () => {
    expect(toRefValue('1001')).toEqual({ id: '1001' });
    expect(toRefValue(1001)).toEqual({ id: '1001' });
    expect(toRefValue('1001:张三')).toEqual({ id: '1001', name: '张三' });
  });

  it('对象值保留协议字段', () => {
    expect(
      toRefValue({
        active: true,
        code: 'EMP001',
        fullPath: null,
        id: '1001',
        name: '张三',
      }),
    ).toEqual({ active: true, code: 'EMP001', fullPath: null, id: '1001', name: '张三' });
  });

  it('空值与非法值返回 undefined', () => {
    expect(toRefValue(null)).toBe(undefined);
    expect(toRefValue('')).toBe(undefined);
    expect(toRefValue({})).toBe(undefined);
  });
});

describe('toRefValues / getRefIds', () => {
  it('数组逐项归一，顺序稳定', () => {
    expect(toRefValues(['1', { id: '2', name: 'B' }]).map((item) => item.id)).toEqual([
      '1',
      '2',
    ]);
    expect(getRefIds(['1', '2'])).toEqual(['1', '2']);
    expect(getRefIds(undefined)).toEqual([]);
  });
});

describe('normalizeRefModelValue（写侧固定 id）', () => {
  it('单选输出字符串 id，多选输出 id 数组', () => {
    expect(normalizeRefModelValue({ id: '1001', name: '张三' })).toBe('1001');
    expect(
      normalizeRefModelValue([{ id: '1001' }, { id: '1002' }], true),
    ).toEqual(['1001', '1002']);
    expect(normalizeRefModelValue(undefined)).toBe(undefined);
  });
});

describe('isRefValueComplete（auto 回填策略判定）', () => {
  it('id + name 视为完整', () => {
    expect(isRefValueComplete({ id: '1', name: '张三' })).toBe(true);
  });

  it('只有 id / 无 name 视为不完整', () => {
    expect(isRefValueComplete('1')).toBe(false);
    expect(isRefValueComplete({ id: '1' })).toBe(false);
  });
});

describe('formatRefValue（展示格式化）', () => {
  it('名称 + 编码', () => {
    expect(formatRefValue({ code: 'EMP001', id: '1001', name: '张三' })).toBe(
      '张三（EMP001）',
    );
  });

  it('hideCode / showFullPath', () => {
    expect(
      formatRefValue({ code: 'EMP001', id: '1001', name: '张三' }, { hideCode: true }),
    ).toBe('张三');
    expect(
      formatRefValue(
        { code: 'D01', fullPath: '总部/财务部', id: '1', name: '财务部' },
        { showFullPath: true },
      ),
    ).toBe('总部/财务部（D01）');
  });

  it('停用 / 删除 / 多值 / 空值', () => {
    expect(formatRefValue({ active: false, id: '1', name: '张三' })).toBe(
      '张三（已停用）',
    );
    expect(formatRefValue({ deleted: true, id: '1', name: '张三' })).toBe(
      '张三（已删除）',
    );
    expect(
      formatRefValue(
        [
          { id: '1', name: '张三' },
          { id: '2', name: '李四' },
        ],
        { hideCode: true },
      ),
    ).toBe('张三、李四');
    expect(formatRefValue(undefined, { emptyText: '无' })).toBe('无');
  });
});

describe('refValuesEqual', () => {
  it('按 id 序列比较', () => {
    expect(refValuesEqual(['1', '2'], [{ id: '1' }, { id: '2' }])).toBe(true);
    expect(refValuesEqual(['1', '2'], ['2', '1'])).toBe(false);
    expect(refValuesEqual('1', '1')).toBe(true);
    expect(refValuesEqual(undefined, undefined)).toBe(true);
  });
});
