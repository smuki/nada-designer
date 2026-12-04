import type { ComponentConfigModel } from '@nada-designer/types';

/**
 * 引用型字段组件（通用下拉 / 多选 / 远程搜索）
 *
 * @description 见 specs/ref-field.md。仅由业务字段元数据（`ref` 类型）映射命中，
 * **不设置 groupName**，因此不会出现在组件面板；其余 UI 库没有该组件时由降级链回落 `select`。
 */
export default {
  component: () => import('./refSelect.vue'),
  config: {
    attribute: [
      { field: 'props.multiple', label: '可多选', type: 'switch' },
      { field: 'props.placeholder', label: '占位内容', type: 'input' },
      { field: 'props.clearable', label: '可清空', type: 'switch' },
      { field: 'props.selectRange', label: '候选范围', type: 'input' },
      { field: 'props.hideCode', label: '隐藏编码', type: 'switch' },
      { field: 'props.showFullPath', label: '展示全路径', type: 'switch' },
      {
        field: 'props.onlyBelongDepartment',
        label: '仅所属部门',
        type: 'switch',
      },
      {
        field: 'props.allowUseDeactivatedData',
        label: '允许停用数据',
        type: 'switch',
      },
      {
        field: 'props.resolveStrategy',
        label: '回填策略',
        props: {
          options: [
            { label: '自动（完整对象零请求）', value: 'auto' },
            { label: '总是回填最新状态', value: 'always' },
            { label: '完全信任宿主', value: 'never' },
          ],
          placeholder: '请选择',
        },
        type: 'select',
      },
      {
        description: '依赖字段变化时仅刷新本字段候选',
        field: 'props.dependence',
        label: '依赖字段',
        layout: 'vertical',
        type: 'ERefDependenceEditor',
      },
      { field: 'props.disabled', label: '禁用', type: 'switch' },
      { field: 'props.hidden', label: '隐藏', type: 'switch' },
      {
        description: '校验规则需要配合表单使用',
        field: 'rules',
        label: '表单校验',
        layout: 'vertical',
        type: 'ERuleEditor',
      },
    ],
    event: [
      { description: '值变化时', type: 'change' },
      { description: '获取焦点时', type: 'focus' },
      { description: '失去焦点时', type: 'blur' },
      { description: '点击清空按钮时', type: 'clear' },
      { description: '搜索关键字变化时', type: 'search' },
    ],
  },
  defaultSchema: {
    field: 'refSelect',
    input: true,
    label: '引用选择',
    props: {
      clearable: true,
      entity: '',
      multiple: false,
      // 设计态占位展示用：画布不发起任何引用请求
      options: [
        { id: '1', name: '示例选项1' },
        { id: '2', name: '示例选项2' },
      ],
      placeholder: '请选择',
    },
    type: 'ref-select',
  },
  icon: 'icon--nada--select',
  sort: 901,
} as ComponentConfigModel;
