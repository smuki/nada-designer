import { describe, expect, it } from 'vitest';

import {
  filterRefOptions,
  markRefOptionStates,
  mergeSelectedOptions,
  normalizeRefPageResult,
  resolveRefDependence,
} from '../../';

describe('markRefOptionStates（四态，不可变）', () => {
  it('正常 / 停用 / 删除 / 父节点不可选', () => {
    const source = [
      { id: '1', name: '正常' },
      { active: false, id: '2', name: '停用' },
      { deleted: true, id: '3', name: '删除' },
      {
        children: [{ id: '4-1', name: '子' }],
        id: '4',
        name: '父',
      },
    ];

    const marked = markRefOptionStates(source);

    expect(marked[0]?.state).toBe('selectable');
    expect(marked[0]?.disabled).toBe(false);
    expect(marked[1]?.state).toBe('deactivated');
    expect(marked[1]?.disabled).toBe(true);
    expect(marked[2]?.state).toBe('deleted');
    expect(marked[2]?.disabled).toBe(true);
    expect(marked[3]?.state).toBe('unselectable');
    expect(marked[3]?.disabled).toBe(true);

    // 不可变：原数据不被污染
    expect(source[0]).not.toHaveProperty('state');
    expect(source[1]).not.toHaveProperty('disabled');
  });

  it('允许停用数据可选 / 父节点可选时不禁用', () => {
    const [deactivated] = markRefOptionStates(
      [{ active: false, id: '2', name: '停用' }],
      { allowUseDeactivated: true },
    );
    expect(deactivated?.disabled).toBe(false);

    const [parent] = markRefOptionStates(
      [{ children: [{ id: '4-1' }], id: '4', name: '父' }],
      { parentSelectable: true },
    );
    expect(parent?.state).toBe('selectable');
    expect(parent?.disabled).toBe(false);
  });
});

describe('mergeSelectedOptions（已选置顶合并）', () => {
  it('不在候选中的已选置顶，已在候选中的不重复', () => {
    const options = [{ id: '1', name: '张三' }];
    const merged = mergeSelectedOptions(options, [
      { id: '1', name: '张三' },
      { id: '2', name: '李四' },
    ]);

    expect(merged.map((item) => item.id)).toEqual(['2', '1']);
    expect(merged[0]?.pinned).toBe(true);
    expect(merged[1]?.pinned).toBe(undefined);
  });

  it('已删除 / 已停用已选值带状态且不可选', () => {
    const merged = mergeSelectedOptions([], [
      { deleted: true, id: '1', name: '删' },
      { active: false, id: '2', name: '停' },
    ]);

    expect(merged[0]).toMatchObject({ id: '1', pinned: true, state: 'deleted' });
    expect(merged[0]?.disabled).toBe(true);
    expect(merged[1]).toMatchObject({ id: '2', pinned: true, state: 'deactivated' });
    expect(merged[1]?.disabled).toBe(true);
  });

  it('无已选时原样返回', () => {
    const options = [{ id: '1', name: '张三' }];
    expect(mergeSelectedOptions(options, [])).toBe(options);
  });
});

describe('filterRefOptions（本地搜索保留祖先）', () => {
  const tree = [
    {
      children: [
        { id: '1-1', name: '财务部' },
        { code: 'D02', id: '1-2', name: '人事部' },
      ],
      id: '1',
      name: '总部',
    },
    { id: '2', name: '分部' },
  ];

  it('命中名称 / 编码，保留祖先路径', () => {
    const byName = filterRefOptions(tree, '财务');
    expect(byName).toHaveLength(1);
    expect(byName[0]?.children?.map((item) => item.id)).toEqual(['1-1']);

    const byCode = filterRefOptions(tree, 'd02');
    expect(byCode[0]?.children?.map((item) => item.id)).toEqual(['1-2']);
  });

  it('关键字为空返回原数据', () => {
    expect(filterRefOptions(tree, '')).toBe(tree);
  });
});

describe('normalizeRefPageResult（分页归一）', () => {
  it('数组返回按 pageSize 推算 hasMore', () => {
    expect(normalizeRefPageResult([{ id: '1' }], 1, 1)).toMatchObject({
      hasMore: true,
    });
    expect(normalizeRefPageResult([{ id: '1' }], 1, 20)).toMatchObject({
      hasMore: false,
    });
  });

  it('total 推算 hasMore，显式 hasMore 优先', () => {
    expect(
      normalizeRefPageResult({ items: [{ id: '1' }], total: 40 }, 1, 20),
    ).toMatchObject({ hasMore: true });
    expect(
      normalizeRefPageResult({ items: [{ id: '1' }], total: 40 }, 2, 20),
    ).toMatchObject({ hasMore: false });
    expect(
      normalizeRefPageResult(
        { hasMore: true, items: [{ id: '1' }], total: 40 },
        2,
        20,
      ),
    ).toMatchObject({ hasMore: true });
  });
});

describe('resolveRefDependence（依赖快照）', () => {
  it('从 formData 取依赖值并归一成 id', () => {
    const snapshot = resolveRefDependence(
      { department: { id: 'd1', name: '财务部' }, keyword: 'x' },
      [{ field: 'department' }],
    );
    expect(snapshot.ids.department).toBe('d1');
    expect(snapshot.key).toBe('department=d1');
  });

  it('缺失依赖值为 undefined，key 稳定', () => {
    expect(resolveRefDependence({}, [{ field: 'department' }])).toEqual({
      ids: { department: undefined },
      key: 'department=',
    });
    expect(resolveRefDependence({}, undefined)).toEqual({ ids: {}, key: '' });
  });
});
