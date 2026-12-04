import type { ScenarioFixture } from '../types';

/**
 * 场景：备注组件（remark）
 * 覆盖四套适配器新增的备注组件：默认两行、随内容自动增高、到最大行后内部滚动。
 */
const fixture: ScenarioFixture = {
  description:
    '备注组件：默认 2 行起、随内容自动增高，到最大行后内部滚动而不是裁掉文字；含最大长度 + 字数统计、关闭自动高度三个对照。',
  formData: {
    remark:
      '这是一段较长的备注，用来验证备注组件会从两行开始随内容自动增高；当内容超过最大行数时，备注框内部出现滚动条，而不是把文字裁掉。',
  },
  name: '备注组件',
  pageSchema: {
    canvas: { mode: 'desktop' },
    schemas: [
      {
        children: [
          {
            field: 'remark',
            id: 'remark',
            input: true,
            label: '备注',
            props: {
              autosize: true,
              maxRows: 6,
              minRows: 2,
              placeholder: '请输入备注',
            },
            type: 'remark',
          },
          {
            field: 'remarkShort',
            id: 'remarkShort',
            input: true,
            label: '备注（限制长度）',
            props: {
              autosize: true,
              maxRows: 4,
              maxlength: 50,
              minRows: 2,
              placeholder: '最多输入 50 字',
              showCount: true,
            },
            type: 'remark',
          },
          {
            field: 'remarkFixed',
            id: 'remarkFixed',
            input: true,
            label: '备注（关闭自动高度）',
            props: {
              autosize: false,
              placeholder: '关闭自动高度时的表现',
            },
            type: 'remark',
          },
        ],
        id: 'root',
        label: '表单',
        props: { labelLayout: 'fixed', labelWidth: 140, name: 'default' },
        type: 'form',
      },
    ],
    script: '',
  },
};

export default fixture;
