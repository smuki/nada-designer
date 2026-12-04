import type { ComponentConfigModel } from '@nada-designer/types';

export default {
  component: () => import('./remark.vue'),
  config: {
    action: [
      {
        description: '使备注框获取焦点',
        type: 'focus',
      },
      {
        description: '使备注框失去焦点',
        type: 'blur',
      },
      {
        description: '清除备注框内容',
        type: 'clear',
      },
      {
        description: '选中备注框中的文字',
        type: 'select',
      },
    ],
    attribute: [
      {
        field: 'field',
        label: '数据字段',
        type: 'EpField',
      },
      {
        field: 'label',
        label: '标题',
        type: 'input',
      },
      {
        field: 'props.defaultValue',
        label: '默认值',
        type: 'textarea',
      },
      {
        field: 'props.placeholder',
        label: '占位内容',
        type: 'input',
      },
      {
        field: 'props.autosize',
        label: '自动高度',
        type: 'switch',
      },
      {
        field: 'props.minRows',
        label: '最小行数',
        props: { min: 1 },
        show: ({ values }) => values.props.autosize !== false,
        type: 'number',
      },
      {
        field: 'props.maxRows',
        label: '最大行数',
        props: { min: 1 },
        show: ({ values }) => values.props.autosize !== false,
        type: 'number',
      },
      {
        field: 'props.maxlength',
        label: '最大输入长度',
        props: { min: 0 },
        type: 'number',
      },
      {
        field: 'props.showCount',
        label: '统计字数',
        type: 'switch',
      },
      {
        field: 'props.readonly',
        label: '只读',
        type: 'switch',
      },
      {
        field: 'props.disabled',
        label: '禁用',
        type: 'switch',
      },
      {
        field: 'props.hidden',
        label: '隐藏',
        type: 'switch',
      },
      {
        description: '校验规则需要配合表单使用',
        field: 'rules',
        label: '表单校验',
        layout: 'vertical',
        type: 'ERuleEditor',
      },
    ],
    event: [
      {
        description: '输入值时',
        type: 'input',
      },
      {
        description: '值修改时',
        type: 'change',
      },
      {
        description: '获取焦点时',
        type: 'focus',
      },
      {
        description: '失去焦点时',
        type: 'blur',
      },
      {
        description: '点击清空按钮时',
        type: 'clear',
      },
    ],
  },
  defaultSchema: {
    field: 'remark',
    input: true,
    label: '备注',
    props: {
      autosize: true,
      maxRows: 10,
      minRows: 2,
      placeholder: '请输入备注',
      showCount: false,
    },
    type: 'remark',
  },
  groupName: '表单',
  icon: 'icon--nada--event-note-rounded',
  sort: 706,
} as ComponentConfigModel;
