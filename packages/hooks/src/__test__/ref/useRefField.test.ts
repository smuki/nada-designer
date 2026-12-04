// 先加载 manager，建立正确的模块加载顺序（否则 utils ↔ manager ↔ hooks 的
// 循环依赖会导致 hooks 内部模块初始化不完整）
import '@nada-designer/manager';

import type {
  UseRefFieldOptions,
  UseRefFieldReturn,
} from '@nada-designer/hooks';
import type {
  ComponentSchema,
  FormDataModel,
  RefAdapter,
  RefOptionNode,
  RefSourceRegistry,
} from '@nada-designer/types';

import type { VueWrapper } from '@vue/test-utils';

import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, provide, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearRefCache,
  createRefSourceRegistry,
  resetRefSources,
} from '@nada-designer/utils';

import {
  FORM_CONTEXT_KEY,
  provideRefSourceRegistry,
  useRefField,
} from '@nada-designer/hooks';

/**
 * useRefField 组合式测试
 *
 * 覆盖 specs/ref-field.md §4.7 / §5：取数、依赖刷新、竞态丢弃、回填策略、
 * 分页加载更多、设计态不发请求、无适配器降级、候选缓存。
 */

const STAFF = 'organization.Staff';

/** 组件卸载后清理，避免 watcher 跨用例泄漏 */
const wrappers: VueWrapper[] = [];

beforeEach(() => {
  clearRefCache();
  resetRefSources();
});

afterEach(() => {
  while (wrappers.length > 0) wrappers.pop()?.unmount();
});

/** 构造引用字段节点 schema */
function makeSchema(props: Record<string, any> = {}): ComponentSchema {
  return {
    field: 'refField',
    id: 'ref-1',
    input: true,
    label: '引用字段',
    props,
    type: 'ref-select',
  };
}

/** 构造适配器 */
function makeAdapter(overrides: Partial<RefAdapter> = {}): RefAdapter {
  return { entity: STAFF, ...overrides };
}

interface MountContext {
  /** 表单数据（提供 useFormItem 的注入上下文） */
  formData?: FormDataModel;
  /** 实例级注册表 */
  registry?: RefSourceRegistry;
}

/** 在组件上下文中挂载 useRefField（inject 需要 setup 上下文） */
function mountField(options: UseRefFieldOptions, context: MountContext = {}) {
  const formData = context.formData ?? reactive({});
  const registry = context.registry ?? createRefSourceRegistry();
  const holder: { field?: UseRefFieldReturn } = {};

  // provide 与消费必须分属不同组件：inject 看不到自身组件的 provides
  const Consumer = defineComponent({
    setup() {
      holder.field = useRefField(options);
      return () => h('div');
    },
  });

  const Wrapper = defineComponent({
    setup() {
      provide(FORM_CONTEXT_KEY, formData);
      provideRefSourceRegistry(registry);
      return () => h(Consumer);
    },
  });

  wrappers.push(mount(Wrapper));
  return { field: holder.field as UseRefFieldReturn, formData, registry };
}

describe('useRefField 取数与状态机', () => {
  it('全量策略：挂载后 loadAll 取候选并进入 ready', async () => {
    const loadAll = vi.fn().mockResolvedValue([
      { id: '1', name: '张三' },
      { id: '2', name: '李四' },
    ]);
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, strategies: ['all'] }),
    ]);

    const { field } = mountField(
      { componentSchema: makeSchema(), entity: STAFF },
      { registry },
    );
    await flushPromises();

    expect(loadAll).toHaveBeenCalledTimes(1);
    expect(field.options.value.map((node) => node.id)).toEqual(['1', '2']);
    expect(field.status.value).toBe('ready');
    expect(field.loading.value).toBe(false);
    expect(field.error.value).toBeNull();
  });

  it('候选请求失败：状态 error，旧候选保持不变', async () => {
    const loadAll = vi
      .fn()
      .mockResolvedValueOnce([{ id: '1', name: '张三' }])
      .mockRejectedValueOnce(new Error('网络错误'));
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, strategies: ['all'] }),
    ]);

    const { field } = mountField(
      { componentSchema: makeSchema(), entity: STAFF },
      { registry },
    );
    await flushPromises();
    expect(field.status.value).toBe('ready');

    await field.refresh({ force: true });
    expect(field.status.value).toBe('error');
    expect(field.error.value).toBe('网络错误');
    // 刷新不清空旧候选
    expect(field.options.value.map((node) => node.id)).toEqual(['1']);
  });
});

describe('useRefField 依赖刷新与竞态', () => {
  it('依赖字段变化：按新依赖快照重取候选', async () => {
    const formData = reactive<FormDataModel>({ dept: 'd1' });
    const loadAll = vi.fn(async (context: any) => [
      { id: String(context.dependence?.dept), name: '候选' },
    ]);
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, strategies: ['all'] }),
    ]);
    const schema = makeSchema({ dependence: [{ field: 'dept' }] });

    const { field } = mountField(
      { componentSchema: schema, entity: STAFF },
      { formData, registry },
    );
    await flushPromises();

    expect(loadAll).toHaveBeenCalledTimes(1);
    expect(field.dependenceKey.value).toBe('dept=d1');

    formData.dept = 'd2';
    await flushPromises();

    expect(loadAll).toHaveBeenCalledTimes(2);
    expect(loadAll.mock.calls[1][0].dependence).toEqual({ dept: 'd2' });
    expect(field.options.value[0].id).toBe('d2');
  });

  it('竞态：旧依赖的晚到响应被丢弃，只落地最后一次结果', async () => {
    const formData = reactive<FormDataModel>({ dept: 'd1' });
    let resolveFirst: (value: RefOptionNode[]) => void = () => {};
    const loadAll = vi.fn((context: any) => {
      if (context.dependence?.dept === 'd1') {
        return new Promise<RefOptionNode[]>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve([{ id: 'b', name: 'B' }]);
    });
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, strategies: ['all'] }),
    ]);
    const schema = makeSchema({ dependence: [{ field: 'dept' }] });

    const { field } = mountField(
      { componentSchema: schema, entity: STAFF },
      { formData, registry },
    );
    await flushPromises();

    formData.dept = 'd2';
    await flushPromises();
    expect(field.options.value.map((node) => node.id)).toEqual(['b']);

    // 旧请求晚到：必须被序号丢弃
    resolveFirst([{ id: 'a', name: 'A' }]);
    await flushPromises();
    expect(field.options.value.map((node) => node.id)).toEqual(['b']);
  });
});

describe('useRefField 回填策略', () => {
  it('auto：入口为完整对象时零请求，直接展示名称 / 编码', async () => {
    const resolve = vi.fn().mockResolvedValue([]);
    const registry = createRefSourceRegistry([makeAdapter({ resolve })]);
    const value = ref([{ code: 'EMP001', id: '1', name: '张三' }]);

    const { field } = mountField(
      { componentSchema: makeSchema({ multiple: true }), entity: STAFF, value },
      { registry },
    );
    await flushPromises();

    expect(resolve).not.toHaveBeenCalled();
    expect(field.selectedText.value).toBe('张三（EMP001）');
  });

  it('auto：只给裸 id 时批量 resolve 回填名称', async () => {
    const resolve = vi
      .fn()
      .mockResolvedValue([{ code: 'E9', id: '9', name: '李四' }]);
    const registry = createRefSourceRegistry([makeAdapter({ resolve })]);
    const value = ref(['9']);

    const { field } = mountField({ entity: STAFF, value }, { registry });
    await flushPromises();

    expect(resolve).toHaveBeenCalledTimes(1);
    expect(resolve.mock.calls[0][1]).toEqual(['9']);
    expect(field.selectedText.value).toBe('李四（E9）');
  });

  it('never：完全不发回填请求，缺名称时回退 id', async () => {
    const resolve = vi.fn().mockResolvedValue([{ id: '9', name: '李四' }]);
    const registry = createRefSourceRegistry([makeAdapter({ resolve })]);
    const schema = makeSchema({ resolveStrategy: 'never' });

    const { field } = mountField(
      { componentSchema: schema, entity: STAFF, value: ref(['9']) },
      { registry },
    );
    await flushPromises();

    expect(resolve).not.toHaveBeenCalled();
    expect(field.selectedText.value).toBe('9');
  });

  it('已选不在候选时置顶合并（pinned）', async () => {
    const loadAll = vi.fn().mockResolvedValue([{ id: '1', name: 'A' }]);
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, strategies: ['all'] }),
    ]);
    const schema = makeSchema({ multiple: true });

    const { field } = mountField(
      {
        componentSchema: schema,
        entity: STAFF,
        value: ref([{ id: '2', name: 'B' }]),
      },
      { registry },
    );
    await flushPromises();

    expect(field.options.value.map((node) => node.id)).toEqual(['1']);
    expect(field.displayOptions.value.map((node) => node.id)).toEqual([
      '2',
      '1',
    ]);
    expect(field.displayOptions.value[0].pinned).toBe(true);
  });
});

describe('useRefField 分页与远程搜索', () => {
  it('分页：首屏一页，loadMore 追加并去重', async () => {
    const search = vi.fn(async (context: any) => {
      if (context.page === 1) {
        return {
          hasMore: true,
          items: [
            { id: '1', name: 'A' },
            { id: '2', name: 'B' },
          ],
          total: 3,
        };
      }
      return {
        hasMore: false,
        items: [
          { id: '2', name: 'B' },
          { id: '3', name: 'C' },
        ],
        total: 3,
      };
    });
    const registry = createRefSourceRegistry([
      makeAdapter({ search, strategies: ['remote'] }),
    ]);
    const schema = makeSchema({ pageSize: 2 });

    const { field } = mountField(
      { componentSchema: schema, entity: STAFF },
      { registry },
    );
    await flushPromises();

    expect(field.options.value.map((node) => node.id)).toEqual(['1', '2']);
    expect(field.hasMore.value).toBe(true);
    expect(search.mock.calls[0][0].page).toBe(1);

    await field.loadMore();
    await flushPromises();

    expect(field.options.value.map((node) => node.id)).toEqual(['1', '2', '3']);
    expect(field.hasMore.value).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
  });

  it('远程搜索：换关键字覆盖候选并重置分页', async () => {
    const search = vi.fn(async (context: any) =>
      context.keyword === 'x'
        ? [{ id: '9', name: 'X' }]
        : [{ id: '1', name: 'A' }],
    );
    const registry = createRefSourceRegistry([
      makeAdapter({ search, strategies: ['remote'] }),
    ]);

    const { field } = mountField(
      { componentSchema: makeSchema(), entity: STAFF },
      { registry },
    );
    await flushPromises();
    expect(field.options.value.map((node) => node.id)).toEqual(['1']);

    await field.remoteSearch('x');
    await flushPromises();

    expect(field.options.value.map((node) => node.id)).toEqual(['9']);
    expect(search.mock.calls[1][0].keyword).toBe('x');
    expect(search.mock.calls[1][0].page).toBe(1);
  });
});

describe('useRefField 设计态与降级', () => {
  it('设计态：不发任何请求，使用静态候选', async () => {
    const loadAll = vi.fn();
    const search = vi.fn();
    const resolve = vi.fn();
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, resolve, search, strategies: ['all'] }),
    ]);
    const schema = makeSchema({ options: [{ id: '1', name: '静态候选' }] });

    const { field } = mountField(
      {
        componentSchema: schema,
        designMode: true,
        entity: STAFF,
        value: ref(['1']),
      },
      { registry },
    );
    await flushPromises();

    expect(loadAll).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
    expect(field.options.value.map((node) => node.id)).toEqual(['1']);
    expect(field.status.value).toBe('ready');
  });

  it('降级：未注册适配器时回退静态候选，不报错', async () => {
    const { field } = mountField({
      componentSchema: makeSchema({ options: [{ id: '1', name: 'A' }] }),
      entity: 'unknown.Entity',
    });
    await flushPromises();

    expect(field.status.value).toBe('ready');
    expect(field.error.value).toBeNull();
    expect(field.options.value.map((node) => node.id)).toEqual(['1']);
  });

  it('降级：无适配器且无静态候选时进入 empty', async () => {
    const { field } = mountField({ entity: 'unknown.Entity' });
    await flushPromises();

    expect(field.status.value).toBe('empty');
    expect(field.options.value).toEqual([]);
    expect(field.error.value).toBeNull();
  });

  it('只读态：不取候选，只按策略回填', async () => {
    const loadAll = vi.fn().mockResolvedValue([{ id: '1', name: '张三' }]);
    const resolve = vi.fn().mockResolvedValue([{ id: '1', name: '张三' }]);
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, resolve, strategies: ['all'] }),
    ]);

    const { field } = mountField(
      { entity: STAFF, readonly: true, value: ref(['1']) },
      { registry },
    );
    await flushPromises();

    expect(loadAll).not.toHaveBeenCalled();
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(field.selectedText.value).toBe('张三');
  });
});

describe('useRefField 候选缓存', () => {
  it('all 策略：相同缓存键的候选复用，不重复请求', async () => {
    const loadAll = vi.fn().mockResolvedValue([{ id: '1', name: 'A' }]);
    const registry = createRefSourceRegistry([
      makeAdapter({ loadAll, strategies: ['all'] }),
    ]);

    const first = mountField(
      { componentSchema: makeSchema(), entity: STAFF },
      { registry },
    );
    await flushPromises();
    expect(first.field.options.value).toHaveLength(1);
    expect(loadAll).toHaveBeenCalledTimes(1);

    const second = mountField(
      { componentSchema: makeSchema(), entity: STAFF },
      { registry },
    );
    await flushPromises();
    expect(second.field.options.value).toHaveLength(1);
    expect(loadAll).toHaveBeenCalledTimes(1);
  });
});
