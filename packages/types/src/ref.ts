/**
 * 引用型字段（Reference Field）机制类型
 *
 * @description 见 specs/ref-field.md。设计器只负责「类型判定 → 组件映射 → 值协议 → 刷新/过滤语义」，
 * 候选数据由宿主按实体注册适配器或配置表提供（组件不直接调接口）。
 */

/** 数据源适配器：宿主按实体注册的取数单元 */
export interface RefAdapter {
  /** 实体标识（如 organization.Staff）；'*' 表示兜底适配器 */
  entity: string;
  /** 一次性取该实体的可见候选（全量平铺；树由适配器自行 flatten） */
  loadAll?: (ctx: RefQueryContext) => Promise<RefOptionNode[] | RefPageResult>;
  /** 父节点是否可被选中；缺省 false（父节点可见但不可选） */
  parentSelectable?: boolean;
  /** 覆盖默认展示族；缺省按 entity 前缀推断 */
  presentation?: RefPresentation;
  /** 按 id 批量回填值对象（展示主链路） */
  resolve?: (ctx: RefQueryContext, ids: string[]) => Promise<RefValue[]>;
  /** 依赖检索 / 远程搜索（覆盖式返回，可分页） */
  search?: (ctx: RefQueryContext) => Promise<RefOptionNode[] | RefPageResult>;
  /** 支持的取数通道；缺省 all + resolve */
  strategies?: RefLoadStrategy[];
}

/** 依赖声明：本字段的候选范围受其它字段当前值约束 */
export interface RefDependenceItem {
  /** 依赖附加条件（原样透传给适配器，不解释语义） */
  condition?: string;
  /** 上游字段名（formData key / schema.field） */
  field: string;
}

/** 配置表：单个端点的声明 */
export interface RefEndpointConfig {
  /** 列表数据在响应里的路径，默认兼容「裸数组 / .data」；深层用点路径 */
  dataPath?: string;
  /** 把后端原始结构映射成值协议字段（id/name/code/active/fullPath） */
  map?: (raw: any) => Record<string, any>;
  /** 请求方法，缺省 GET */
  method?: 'get' | 'post';
  /** 分页声明；不配则该端点不分页 */
  pagination?: RefPaginationConfig;
  /** 追加请求参数（静态值或函数） */
  params?:
    | ((ctx: RefQueryContext) => Record<string, any>)
    | Record<string, any>;
  /** 接口地址（相对 baseURL 或绝对地址） */
  url: string;
}

/** 配置表：单个实体的端点组 */
export interface RefEntityEndpointConfig {
  /** 全量平铺（策略 all） */
  list?: RefEndpointConfig | string;
  /** 搜索是否携带当前已选 id（后端支持"搜索包含已选"时打开） */
  queryWithSelected?: boolean;
  /** 批量回填（策略 resolve） */
  resolve?: RefEndpointConfig | string;
  /** 关键字 / 依赖检索（策略 remote，可分页） */
  search?: RefEndpointConfig | string;
  /** 支持的取数通道 */
  strategies?: RefLoadStrategy[];
}

/** 引用实体族：展示形态分族；准入条件是交互形态不同，而非实体不同 */
export type RefEntityFamily =
  | 'city'
  | 'datalink'
  | 'department'
  | 'dimension'
  | 'enum'
  | 'payeeInfo'
  | 'staff'
  | 'unknown';

/** 引用字段的节点级配置（落在 schema.props 上） */
export interface RefFieldProps {
  /** 是否允许保留已停用数据 */
  allowUseDeactivatedData?: boolean;
  /** 依赖字段列表 */
  dependence?: RefDependenceItem[];
  /** 依赖的附加条件 */
  dependenceCondition?: string;
  /** 引用实体标识（如 organization.Staff） */
  entity?: string;
  /** 是否隐藏编码（展示规则） */
  hideCode?: boolean;
  /** 是否多选 */
  multiple?: boolean;
  /** 是否仅可选提交人所属部门（部门专有，客户端剪枝） */
  onlyBelongDepartment?: boolean;
  /** 静态候选：设计态展示 / 枚举等同步数据源 */
  options?: RefOptionNode[];
  /** 父节点是否可选；缺省 false */
  parentSelectable?: boolean;
  /** 回填策略：auto 完整对象零请求 / always 总是刷新 / never 完全信任宿主 */
  resolveStrategy?: RefResolveStrategy;
  /** 服务端候选范围 */
  selectRange?: string;
  /** 是否展示全路径（部门 / 档案） */
  showFullPath?: boolean;
  /** 是否完全信任宿主传入的完整对象（等价于 resolveStrategy: 'never'） */
  trustEmbeddedValue?: boolean;
}

/** 引用字段加载状态（状态机） */
export type RefFieldStatus = 'empty' | 'error' | 'idle' | 'loading' | 'ready';

/** 展示格式化选项 */
export interface RefFormatOptions {
  /** 空值文案，缺省空字符串 */
  emptyText?: string;
  /** 是否隐藏编码 */
  hideCode?: boolean;
  /** 多值分隔符，缺省「、」 */
  separator?: string;
  /** 是否展示全路径 */
  showFullPath?: boolean;
}

/** 加载策略：v1 支持全量与远程搜索；懒加载 / 分页是扩展位 */
export type RefLoadStrategy = 'all' | 'remote';

/** 引用值对象：回填 / 候选 / 展示协议（formData 只存 id） */
export interface RefValue {
  /** 是否启用；false 表示已停用 */
  active?: boolean;
  /** 编码 */
  code?: string;
  /** 是否已删除（未回填到时由"请求 id 未返回"推断） */
  deleted?: boolean;
  /** 业务附加数据 */
  form?: Record<string, any>;
  /** 全路径（部门 / 档案） */
  fullPath?: string;
  /** 实体主键 */
  id: string;
  /** 显示名 */
  name?: string;
}

/** 候选节点（平铺列表 / 树） */
export interface RefOptionNode extends RefValue {
  /** 子节点（树形引用；ref-select 只消费平铺） */
  children?: RefOptionNode[];
  /** 是否可见但不可选（父节点 / 规则排除） */
  disabled?: boolean;
  /** 是否叶子节点 */
  leaf?: boolean;
  /** 是否为"已选但不在候选"的置顶合并项 */
  pinned?: boolean;
  /** 原始业务数据（透传，组件不解释） */
  raw?: any;
  /** 四态标记 */
  state?: RefOptionState;
}

/** 候选节点四态：可选 / 可见不可选 / 已停用 / 已删除 */
export type RefOptionState =
  | 'deactivated'
  | 'deleted'
  | 'selectable'
  | 'unselectable';

/** 分页返回（无分页时直接返回数组） */
export interface RefPageResult {
  /** 后端显式告知是否还有更多，优先于 total 推算 */
  hasMore?: boolean;
  /** 当前页数据 */
  items: RefOptionNode[];
  /** 当前页码（从 1 开始） */
  page?: number;
  /** 总数；与 page/pageSize 推算 hasMore */
  total?: number;
}

/** 配置表：分页声明 */
export interface RefPaginationConfig {
  /** 后端显式 hasMore 路径 */
  hasMorePath?: string;
  /** 列表数据路径，默认 'data.list'（兼容裸数组 / .data） */
  itemsPath?: string;
  /** 页码参数名，默认 'pageNo' */
  pageParam?: string;
  /** 每页条数，默认 20 */
  size?: number;
  /** 每页条数参数名，默认 'pageSize' */
  sizeParam?: string;
  /** 起始页码，默认 1 */
  startPage?: number;
  /** 总数路径，默认 'data.total' */
  totalPath?: string;
}

/** 展示族：决定用哪一类展示壳（下拉 / 人员弹窗 / 树） */
export type RefPresentation = 'select' | 'staff' | 'tree';

/** 取数上下文：全量 / 依赖检索 / 远程搜索 / 按 id 回填 四类语义的统一入参 */
export interface RefQueryContext {
  /** 依赖快照：{ 上游字段: 上游值 id } */
  dependence?: Record<string, string | undefined>;
  /** 实体标识 */
  entity: string;
  /** 是否包含停用数据 */
  includeDeactivated?: boolean;
  /** 关键字（远程搜索） */
  keyword?: string;
  /** 返回条数上限（远程搜索） */
  limit?: number;
  /** 是否多选 */
  multiple?: boolean;
  /** 页码（从 1 开始） */
  page?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 作用域标识（明细行场景隔离） */
  scope?: string;
  /** 当前已选 id（供后端"包含已选"模式使用） */
  selectedIds?: string[];
  /** 服务端候选范围 */
  selectRange?: string;
  /** 取消信号：依赖变化时中止上一次请求 */
  signal?: AbortSignal;
}

/** 宿主请求实现（配置表方式可注入 axios 封装） */
export type RefRequest = (config: RefRequestConfig) => Promise<any>;

/** 宿主请求参数 */
export interface RefRequestConfig {
  /** POST 请求体 */
  data?: any;
  /** 请求方法 */
  method?: 'get' | 'post';
  /** query 参数 */
  params?: Record<string, any>;
  /** 取消信号 */
  signal?: AbortSignal;
  /** 完整地址（已拼接 baseURL） */
  url: string;
}

/** 回填策略 */
export type RefResolveStrategy = 'always' | 'auto' | 'never';

/** 注册表入口可接受的形态：适配器数组 / 单个适配器 / REST 配置表 */
export type RefSourceInput =
  | RefAdapter
  | RefAdapter[]
  | RestRefSourceConfig
  | RestRefSourceConfig[];

/** 数据源注册表接口 */
export interface RefSourceRegistry {
  /** 取实体对应的适配器；无精确匹配时回退 '*' 兜底 */
  get: (entity?: string) => RefAdapter | undefined;
  /** 是否注册过该实体 */
  has: (entity?: string) => boolean;
  /** 注册适配器（同实体后者覆盖前者） */
  register: (adapter: RefAdapter) => void;
  /** 清空注册表（测试用） */
  reset: () => void;
  /** 已注册适配器数量 */
  size: () => number;
}

/** 配置表方式的宿主配置 */
export interface RestRefSourceConfig {
  /** 接口基础地址（相对路径时使用；内置 fetch 用） */
  baseURL?: string;
  /** 默认端点：后端提供统一「按 entity 查询」接口时配一次即可 */
  defaultEndpoint?: RefEndpointConfig;
  /** 按实体配置的端点 */
  entities: Record<string, RefEntityEndpointConfig>;
  /** 宿主注入的请求实现；不传时用内置 fetch + baseURL */
  request?: RefRequest;
}
