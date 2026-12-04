import type { Property } from '@nada-designer/types';

/**
 * 引用型字段 demo 的业务对象模型 id
 * @description 对应 examples 里的「引用字段演示单据」
 */
export const DEMO_MODEL_ID = 'ref-field-demo';

/**
 * 引用字段 demo 的业务字段元数据
 *
 * @description 模拟宿主后端返回的 `Property[]`：`type: 'ref'` + `entity` 即可，
 * 设计器会按实体族自动把字段映射到 `ref-select` 组件（当前只有 tdesign 适配包实现，
 * 其它 UI 库按降级链回落 `select`，见 specs/ref-field.md §5.1 / §5.2）。
 *
 * - `u_部门`：全量平铺（`organization.Department`），演示已停用 / 已删除样本；
 * - `u_人员`：远程搜索 + 分页（`organization.Staff`）多选，依赖 `u_部门` 刷新候选；
 * - `u_成本中心`：自定义档案（`basedata.Dimension.*`）；
 * - `u_税率`：枚举（`basedata.Enum.*`），适配器无 `resolve`，名称来自候选；
 * - `u_销售金额` / `u_备注`：非引用字段对照（不会触发任何引用取数）。
 */
export const refFieldProperties: Property[] = [
  {
    entity: 'organization.Department',
    field: 'u_部门',
    label: '部门',
    type: 'ref',
  },
  {
    dependence: [{ field: 'u_部门' }],
    entity: 'organization.Staff',
    field: 'u_人员',
    label: '人员',
    multiple: true,
    type: 'ref',
  },
  {
    entity: 'basedata.Dimension.成本中心',
    field: 'u_成本中心',
    label: '成本中心',
    type: 'ref',
  },
  {
    entity: 'basedata.Enum.税率',
    field: 'u_税率',
    label: '税率',
    type: 'ref',
  },
  {
    field: 'u_销售金额',
    label: '销售金额',
    scale: 2,
    type: 'money',
    unit: '元',
  },
  {
    field: 'u_备注',
    label: '备注',
    type: 'text',
  },
];

/**
 * 模拟后端加载业务字段元数据
 * @description 异步返回，贴近真实宿主的元数据加载时序
 * @param modelId 业务对象模型 id
 */
export function businessFieldLoader(modelId: string): Promise<Property[]> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(modelId === DEMO_MODEL_ID ? refFieldProperties : []);
    }, 300);
  });
}
