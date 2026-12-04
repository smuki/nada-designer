import { beforeEach, describe, expect, it } from 'vitest';

import { createPluginManager } from '@nada-designer/manager';

import { setupTDesign } from '../index';
import RefSelect from '../ref-select';

/**
 * ref-select L1 契约测试
 *
 * 覆盖：组件 type / input 标记 / 无分组（不进组件面板）/ bindModel 默认 /
 * 属性面板配置路径 / 事件声明 / 组件懒加载，以及 setup 后的注册与基础类型登记。
 * 视觉、交互与真实取数仍需浏览器手测（依赖宿主注册的 RefAdapter）。
 */

const config = RefSelect as any;

describe('ref-select 组件契约', () => {
  it('type / input / 无 groupName（只由元数据映射命中）', () => {
    expect(config.defaultSchema.type).toBe('ref-select');
    expect(config.defaultSchema.input).toBe(true);
    expect(config.groupName).toBeUndefined();
  });

  it('bindModel 未显式声明，渲染器默认使用 modelValue', () => {
    expect(config.bindModel).toBeUndefined();
  });

  it('设计态默认 props 齐全且候选使用值协议字段', () => {
    const props = config.defaultSchema.props ?? {};

    expect(props.entity).toBe('');
    expect(props.multiple).toBe(false);
    expect(props.placeholder).toBe('请选择');
    expect(props.clearable).toBe(true);

    expect(Array.isArray(props.options)).toBe(true);
    expect(props.options.length).toBeGreaterThan(0);
    expect(props.options[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
    });
  });

  it('属性面板包含引用字段专属配置项', () => {
    const fields = (config.config.attribute ?? []).map(
      (item: any) => item.field,
    );

    [
      'props.multiple',
      'props.placeholder',
      'props.clearable',
      'props.selectRange',
      'props.hideCode',
      'props.showFullPath',
      'props.onlyBelongDepartment',
      'props.allowUseDeactivatedData',
      'props.resolveStrategy',
      'props.dependence',
      'props.disabled',
      'props.hidden',
      'rules',
    ].forEach((field) => expect(fields).toContain(field));
  });

  it('依赖字段走 ERefDependenceEditor，回填策略为 auto/always/never', () => {
    const attributes: any[] = config.config.attribute ?? [];
    const dependence = attributes.find(
      (item) => item.field === 'props.dependence',
    );
    const resolveStrategy = attributes.find(
      (item) => item.field === 'props.resolveStrategy',
    );

    expect(dependence?.type).toBe('ERefDependenceEditor');
    expect(resolveStrategy?.type).toBe('select');
    expect(
      resolveStrategy?.props?.options?.map((item: any) => item.value),
    ).toEqual(['auto', 'always', 'never']);
  });

  it('事件声明覆盖 change / focus / blur / clear / search', () => {
    const eventTypes = (config.config.event ?? []).map(
      (item: any) => item.type,
    );

    ['change', 'focus', 'blur', 'clear', 'search'].forEach((type) =>
      expect(eventTypes).toContain(type),
    );
  });

  it('组件为懒加载（首次加载时才引入 refSelect.vue）', async () => {
    expect(typeof config.component).toBe('function');

    const loaded = await config.component();
    expect(loaded?.default ?? loaded).toBeTruthy();
  });
});

describe('setupTDesign 后 ref-select 注册', () => {
  let pluginManager: ReturnType<typeof createPluginManager>;

  beforeEach(() => {
    pluginManager = createPluginManager();
    setupTDesign(pluginManager);
  });

  it('get("ref-select") 可以取到组件与组件配置', () => {
    expect(pluginManager.component.get('ref-select')).toBeTruthy();

    const registered = pluginManager.component.getConfigByType('ref-select');
    expect(registered?.defaultSchema.type).toBe('ref-select');
    expect(registered?.defaultSchema.input).toBe(true);
  });

  it('登记为基础组件类型（切换 UI 时随 baseComponents 一并移除）', () => {
    expect(pluginManager.component.baseComponentTypes).toContain('ref-select');
  });

  it('不出现在组件面板分组中', () => {
    const groups = pluginManager.component.getComponentSchemaGroups().value;
    const types = groups.flatMap((group) =>
      group.list.map((item) => item.type),
    );

    expect(types).not.toContain('ref-select');
  });
});
