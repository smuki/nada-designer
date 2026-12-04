import { describe, expect, it, vi } from 'vitest';

import {
  createRefCache,
  createRefRequestGuard,
  createRefSourceRegistry,
  createRestRefAdapters,
  getCachedRefValues,
  refValueCache,
  seedRefValues,
  toRefAdapters,
} from '../../';

describe('createRefSourceRegistry', () => {
  const adapter = { entity: 'organization.Staff', resolve: async () => [] };

  it('注册 / 查询 / 兜底 / 清空', () => {
    const registry = createRefSourceRegistry([adapter, { entity: '*', resolve: async () => [] }]);

    expect(registry.has('organization.Staff')).toBe(true);
    expect(registry.get('organization.Staff')?.entity).toBe('organization.Staff');
    expect(registry.get('unknown.Entity')?.entity).toBe('*');
    expect(registry.size()).toBe(2);

    registry.reset();
    expect(registry.size()).toBe(0);
    expect(registry.get('organization.Staff')).toBe(undefined);
  });

  it('配置表形态初始化', () => {
    const registry = createRefSourceRegistry({
      entities: { 'organization.Staff': { resolve: '/staff/resolve' } },
      request: async () => [],
    });
    expect(registry.get('organization.Staff')?.entity).toBe('organization.Staff');
    expect(typeof registry.get('organization.Staff')?.resolve).toBe('function');
  });
});

describe('createRestRefAdapters（配置表 → 适配器）', () => {
  function makeRequest() {
    const calls: any[] = [];
    const request = vi.fn(async (config: any) => {
      calls.push(config);
      if (config.method === 'post') {
        return { data: [{ active: true, code: 'E1', id: '1', name: '张三' }] };
      }
      return { data: { list: [] as any[], total: 40 } };
    });
    return { calls, request };
  }

  it('按 entity 生成适配器与策略', () => {
    const { request } = makeRequest();
    const adapters = createRestRefAdapters({
      entities: {
        'organization.Department': { list: '/dept/list' },
        'organization.Staff': {
          resolve: '/staff/resolve',
          search: {
            pagination: {
              itemsPath: 'data.list',
              pageParam: 'pageNo',
              size: 20,
              sizeParam: 'pageSize',
              totalPath: 'data.total',
            },
            url: '/staff/search',
          },
        },
      },
      request,
    });

    expect(adapters.map((item) => item.entity).sort()).toEqual([
      'organization.Department',
      'organization.Staff',
    ]);
    const staff = adapters.find((item) => item.entity === 'organization.Staff')!;
    expect(staff.strategies).toEqual(['remote']);
    expect(typeof staff.resolve).toBe('function');

    const department = adapters.find(
      (item) => item.entity === 'organization.Department',
    )!;
    expect(department.strategies).toEqual(['all']);
  });

  it('分页 search 组装页码参数并用 total 推算 hasMore', async () => {
    const { calls, request } = makeRequest();
    const adapters = createRestRefAdapters({
      entities: {
        'organization.Staff': {
          search: {
            pagination: {
              itemsPath: 'data.list',
              pageParam: 'pageNo',
              size: 20,
              sizeParam: 'pageSize',
              totalPath: 'data.total',
            },
            url: '/staff/search',
          },
        },
      },
      request,
    });

    const result = await adapters[0]!.search!({
      entity: 'organization.Staff',
      keyword: '张',
      page: 1,
      pageSize: 20,
    });

    expect(result).toMatchObject({ hasMore: true, page: 1, total: 40 });
    expect(calls[0]?.params).toMatchObject({
      keyword: '张',
      pageNo: 1,
      pageSize: 20,
    });
  });

  it('resolve 默认 POST { ids } 并映射值对象', async () => {
    const { calls, request } = makeRequest();
    const adapters = createRestRefAdapters({
      entities: {
        'organization.Staff': { resolve: '/staff/resolve' },
      },
      request,
    });

    const values = await adapters[0]!.resolve!(
      { entity: 'organization.Staff' },
      ['1'],
    );

    expect(values).toEqual([
      { active: true, code: 'E1', id: '1', name: '张三' },
    ]);
    expect(calls[0]).toMatchObject({
      data: { ids: ['1'] },
      method: 'post',
      url: '/staff/resolve',
    });
  });

  it('queryWithSelected 时搜索参数带已选 id', async () => {
    const { calls, request } = makeRequest();
    const adapters = createRestRefAdapters({
      entities: {
        'organization.Staff': {
          queryWithSelected: true,
          search: '/staff/search',
        },
      },
      request,
    });

    await adapters[0]!.search!({
      entity: 'organization.Staff',
      selectedIds: ['1', '2'],
    });

    expect(calls[0]?.params).toMatchObject({ selectedIds: '1,2' });
  });

  it('只有 defaultEndpoint 时注册 * 兜底适配器', async () => {
    const { request } = makeRequest();
    const adapters = createRestRefAdapters({
      defaultEndpoint: { url: '/ref/query' },
      entities: {},
      request,
    });
    expect(adapters.map((item) => item.entity)).toEqual(['*']);
    expect(typeof adapters[0]?.search).toBe('function');
  });

  it('toRefAdapters 直通适配器、编译配置表', () => {
    const adapter = { entity: 'a', resolve: async () => [] };
    expect(toRefAdapters({ entities: { a: { resolve: '/a' } }, request: async () => [] })).toHaveLength(1);
    expect(toRefAdapters(adapter)).toEqual([adapter]);
    expect(toRefAdapters(undefined)).toEqual([]);
  });
});

describe('createRefRequestGuard（竞态）', () => {
  it('同 key 复用同一个请求', async () => {
    const guard = createRefRequestGuard();
    const task = vi.fn(async () => 'ok');

    const [first, second] = await Promise.all([
      guard.run('k', task),
      guard.run('k', task),
    ]);

    expect(task).toHaveBeenCalledTimes(1);
    expect(first).toBe('ok');
    expect(second).toBe('ok');
  });

  it('旧请求结果被丢弃', async () => {
    const guard = createRefRequestGuard();
    const slow = guard.run('a', async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return 'old';
    });
    const fast = await guard.run('b', async () => 'new');

    await expect(slow).resolves.toBe(undefined);
    expect(fast).toBe('new');
  });

  it('取消后结果被丢弃', async () => {
    const guard = createRefRequestGuard();
    const promise = guard.run('a', async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return 'x';
    });
    guard.cancel();
    await expect(promise).resolves.toBe(undefined);
  });
});

describe('引用缓存', () => {
  it('LRU 超容量淘汰最旧', () => {
    const cache = createRefCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBe(undefined);
    expect(cache.get('c')).toBe(3);
  });

  it('值对象缓存按 entity|id 读写', () => {
    refValueCache.clear();
    seedRefValues('organization.Staff', [
      { id: '1', name: '张三' },
      { id: '2', name: '李四' },
    ]);
    expect(getCachedRefValues('organization.Staff', ['1', '2', '3'])).toEqual({
      '1': { id: '1', name: '张三' },
      '2': { id: '2', name: '李四' },
    });
  });
});
