import type {
  RefDependenceItem,
  RefResolveStrategy,
  RefSourceInput,
} from './ref';

import { PageSchema } from '@nada-designer/types';

export interface TableColumn {
  columnName: string;
  columnRemark: string;
}
export interface TableMeta {
  primaryKey: string;
  tableColumn: TableColumn[];
  tableName: string;
  tableRemark: string;
  tableType: string;
}

/**
 * 业务字段数据类型（受控模式元数据协议）
 */
export type PropertyType =
  | 'boolean'
  | 'date'
  | 'list'
  | 'money'
  | 'number'
  | 'ref'
  | 'text';

/**
 * 业务对象字段元数据
 * @description 对应 specs/controlled-mode.md §6.3；ref 可选字段见 specs/ref-field.md §4.1
 */
export interface Property {
  /** 是否启用，缺省视为 true */
  active?: boolean;
  /** ref：是否允许保留已停用数据 */
  allowUseDeactivatedData?: boolean;
  /** ref：依赖字段列表（候选范围受其它字段当前值约束） */
  dependence?: RefDependenceItem[];
  /** ref：依赖的附加条件（原样透传适配器） */
  dependenceCondition?: string;
  /** ref 的数据源实体标识，如 organization.Staff */
  entity?: string;
  /** 业务字段唯一标识（业务对象内唯一），同时是 formData key */
  field: string;
  /** 面板分组；v1 不使用 */
  group?: string;
  /** ref：是否隐藏编码（展示规则） */
  hideCode?: boolean;
  /** 显示名称 */
  label: string;
  /** ref：是否多选 */
  multiple?: boolean;
  /** ref：是否仅可选提交人所属部门（部门专有） */
  onlyBelongDepartment?: boolean;
  /** ref：回填策略，缺省 auto */
  resolveStrategy?: RefResolveStrategy;
  /** 数值精度（小数位），number / money 使用 */
  scale?: number;
  /** ref：服务端候选范围（如全部 / 本部门） */
  selectRange?: string;
  /** ref：是否展示全路径（部门 / 档案） */
  showFullPath?: boolean;
  /** 数据类型 */
  type: PropertyType;
  /** 单位（%、张、元…）；v1 不写入节点 props */
  unit?: string;
}

export interface DesignerProps {
  /** 业务字段元数据 loader（受控模式使用；可直接返回静态数组，便于测试/离线） */
  businessFieldLoader?: (modelId: string) => Promise<Property[]> | Property[];
  canvasMode?: 'desktop' | 'mobile' | 'tablet';
  canvasPadding?: number | string;
  defaultSchema?: PageSchema;
  disabledZoom?: boolean;
  draggable?: boolean;
  formMode?: boolean;
  hiddenHeader?: boolean;
  hidePreviewConfirm?: boolean;
  lockDefaultSchemaEdit?: boolean;
  /** 业务对象模型 id（主键；字符串传递避免大整数精度丢失），受控模式必填 */
  modelId?: string;
  /** 只读模式：可选中节点查看属性、可缩放与预览，禁止拖拽/插入/删除/修改属性/保存 */
  readonly?: boolean;
  /** 引用型字段数据源（适配器数组 / 配置表）；不传时回退全局注册表 */
  refSources?: RefSourceInput;
  showHiddenItems?: boolean;
  sourceCodeReadOnly?: boolean;
  tableJson?: TableMeta[];
  title?: string;
}
