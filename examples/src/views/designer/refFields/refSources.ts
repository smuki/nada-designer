import type {
  RefAdapter,
  RefOptionNode,
  RefPageResult,
  RefQueryContext,
  RefValue,
} from '@nada-designer/types';

import { clearRefCache } from '@nada-designer/utils';

/**
 * 引用型字段 demo 的 mock 数据源
 *
 * @description 见 specs/ref-field.md §4.6.2。demo 不发起任何网络请求：
 * 这里用适配器函数模拟宿主接入的 `list / search / resolve` 三类接口，
 * 换成真实后端时只需要替换本文件里的适配器实现，页面 schema 与设计器不动。
 */

/** 模拟网络延迟范围（毫秒） */
const MOCK_LATENCY = { max: 400, min: 200 };

/** 人员分页每页条数（演示下拉底部「加载更多」） */
const STAFF_PAGE_SIZE = 10;

/** 本次会话 mock 请求次数（演示 / 测试断言用） */
let mockRequestCount = 0;

/**
 * 模拟一次异步接口请求
 * @description 200~400ms 随机延迟；支持 `ctx.signal` 取消（依赖变化时的竞态处理）
 * @param ctx 取数上下文
 * @param resolver 延迟结束后生成返回值
 */
function mockRequest<T>(ctx: RefQueryContext, resolver: () => T): Promise<T> {
  mockRequestCount += 1;

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => {
        cleanup();
        resolve(resolver());
      },
      MOCK_LATENCY.min +
        Math.round(Math.random() * (MOCK_LATENCY.max - MOCK_LATENCY.min)),
    );

    /**
     * 清理定时器与取消监听
     */
    function cleanup() {
      clearTimeout(timer);
      ctx.signal?.removeEventListener('abort', handleAbort);
    }

    /**
     * 请求被取消（依赖字段变化 → 丢弃旧响应）
     */
    function handleAbort() {
      cleanup();
      reject(new Error('引用请求已取消'));
    }

    if (ctx.signal?.aborted) {
      handleAbort();
      return;
    }
    ctx.signal?.addEventListener('abort', handleAbort);
  });
}

/** 部门 mock 数据 */
interface MockDepartment {
  /** 是否启用；false 表示已停用 */
  active?: boolean;
  /** 编码 */
  code: string;
  /** 已删除标记（resolve 不返回时也会被推断为已删除） */
  deleted?: boolean;
  id: string;
  name: string;
}

/** 部门：全量平铺（`organization.Department`），含已停用 / 已删除样本 */
const DEPARTMENT_SEED: MockDepartment[] = [
  { code: 'D100', id: 'dept-100', name: '财务部' },
  { code: 'D101', id: 'dept-101', name: '市场部' },
  { code: 'D102', id: 'dept-102', name: '销售部' },
  { code: 'D103', id: 'dept-103', name: '研发部' },
  { code: 'D104', id: 'dept-104', name: '行政部' },
  { active: false, code: 'D200', id: 'dept-200', name: '历史部门' },
  { code: 'D999', deleted: true, id: 'dept-999', name: '归档部门' },
];

/** 人员 mock 数据 */
interface MockStaff {
  /** 是否启用；false 表示已停用 */
  active?: boolean;
  /** 工号 */
  code: string;
  /** 所属部门 id（供依赖过滤使用） */
  departmentId: string;
  id: string;
  name: string;
}

/** 人员姓名（固定种子，保证 demo 数据稳定） */
const STAFF_NAMES = [
  '张伟',
  '王芳',
  '李娜',
  '刘洋',
  '陈静',
  '杨帆',
  '赵磊',
  '黄敏',
  '周涛',
  '吴倩',
  '徐强',
  '孙丽',
  '马超',
  '朱琳',
  '胡军',
  '郭静',
  '林峰',
  '何平',
  '高翔',
  '罗娟',
  '梁晨',
  '宋佳',
  '郑浩',
  '谢婷',
  '韩雪',
  '唐磊',
  '冯静',
  '董亮',
  '萧然',
  '程成',
];

/** 人员可选的部门池 */
const STAFF_DEPARTMENT_POOL = [
  'dept-100',
  'dept-101',
  'dept-102',
  'dept-103',
  'dept-104',
];

/** 已停用人员 id（用于演示「（已停用）」展示与置灰） */
const INACTIVE_STAFF_IDS = new Set(['staff-1004', 'staff-1012', 'staff-1021']);

/** 人员：远程搜索 + 分页（`organization.Staff`） */
const STAFF_SEED: MockStaff[] = STAFF_NAMES.map((name, index) => {
  const id = `staff-${1001 + index}`;
  return {
    active: !INACTIVE_STAFF_IDS.has(id),
    code: `EMP${String(index + 1).padStart(3, '0')}`,
    departmentId: STAFF_DEPARTMENT_POOL[
      index % STAFF_DEPARTMENT_POOL.length
    ] as string,
    id,
    name,
  };
});

/** 成本中心 mock 数据（自定义档案） */
const COST_CENTER_SEED = [
  { code: 'CC2001', id: 'cc-2001', name: '研发中心' },
  { code: 'CC2002', id: 'cc-2002', name: '销售中心' },
  { code: 'CC2003', id: 'cc-2003', name: '市场推广中心' },
  { code: 'CC2004', id: 'cc-2004', name: '客户服务中心' },
  { active: false, code: 'CC2005', id: 'cc-2005', name: '已撤销成本中心' },
  { code: 'CC2006', id: 'cc-2006', name: '行政后勤中心' },
];

/** 税率 mock 数据（枚举；无 `resolve`，名称来自候选） */
const TAX_RATE_SEED = [
  { code: 'TAX0', id: 'tax-0', name: '0%' },
  { code: 'TAX6', id: 'tax-6', name: '6%' },
  { code: 'TAX13', id: 'tax-13', name: '13%' },
  { code: 'TAX16', id: 'tax-16', name: '16%' },
];

/**
 * 人员记录 → 引用候选 / 值对象
 * @param staff 人员 mock 记录
 */
function toStaffNode(staff: MockStaff): RefOptionNode {
  return {
    active: staff.active,
    code: staff.code,
    id: staff.id,
    name: staff.name,
  };
}

/**
 * 部门记录 → 引用候选 / 值对象
 * @param department 部门 mock 记录
 */
function toDepartmentNode(department: MockDepartment): RefOptionNode {
  return {
    active: department.active,
    code: department.code,
    deleted: department.deleted,
    id: department.id,
    name: department.name,
  };
}

/**
 * 人员适配器：远程搜索 + 分页 + 批量回填
 * @description 依赖 `u_部门` 当前值过滤候选；`resolve` 返回 `[{ id, name, code, active }]`
 */
export const staffRefAdapter: RefAdapter = {
  entity: 'organization.Staff',
  async resolve(ctx, ids) {
    return mockRequest<RefValue[]>(ctx, () => {
      const idSet = new Set(ids);
      return STAFF_SEED.filter((staff) => idSet.has(staff.id)).map(toStaffNode);
    });
  },
  async search(ctx) {
    return mockRequest<RefPageResult>(ctx, () => {
      const keyword = (ctx.keyword ?? '').trim().toLowerCase();
      // 依赖快照的 key 是 formData 字段名（人员字段依赖部门字段 u_部门）
      const departmentId = ctx.dependence?.['u_部门'];

      const matched = STAFF_SEED.filter((staff) => {
        if (departmentId && staff.departmentId !== departmentId) return false;
        if (!keyword) return true;
        return (
          staff.name.toLowerCase().includes(keyword) ||
          staff.code.toLowerCase().includes(keyword)
        );
      });

      const page = Math.max(1, ctx.page ?? 1);
      const pageSize = Math.max(1, ctx.pageSize ?? STAFF_PAGE_SIZE);
      const start = (page - 1) * pageSize;

      return {
        page,
        total: matched.length,
        // 不返回 hasMore，前端按 total 推算（D14）
        items: matched.slice(start, start + pageSize).map(toStaffNode),
      };
    });
  },
  strategies: ['remote'],
};

/**
 * 部门适配器：全量平铺 + 批量回填
 * @description `loadAll` 含已停用 / 已删除样本，用于演示四态；`resolve` 不返回的 id 视为已删除
 */
export const departmentRefAdapter: RefAdapter = {
  entity: 'organization.Department',
  async loadAll(ctx) {
    return mockRequest<RefOptionNode[]>(ctx, () =>
      DEPARTMENT_SEED.map(toDepartmentNode),
    );
  },
  async resolve(ctx, ids) {
    return mockRequest<RefValue[]>(ctx, () => {
      const idSet = new Set(ids);
      return DEPARTMENT_SEED.filter(
        (department) => idSet.has(department.id) && !department.deleted,
      ).map(toDepartmentNode);
    });
  },
  strategies: ['all'],
};

/**
 * 成本中心适配器：全量平铺 + 批量回填（自定义档案族）
 */
export const costCenterRefAdapter: RefAdapter = {
  entity: 'basedata.Dimension.成本中心',
  async loadAll(ctx) {
    return mockRequest<RefOptionNode[]>(ctx, () =>
      COST_CENTER_SEED.map((item) => ({
        active: item.active,
        code: item.code,
        id: item.id,
        name: item.name,
      })),
    );
  },
  async resolve(ctx, ids) {
    return mockRequest<RefValue[]>(ctx, () => {
      const idSet = new Set(ids);
      return COST_CENTER_SEED.filter((item) => idSet.has(item.id)).map(
        (item) => ({
          active: item.active,
          code: item.code,
          id: item.id,
          name: item.name,
        }),
      );
    });
  },
  strategies: ['all'],
};

/**
 * 税率适配器：全量平铺，**不实现 resolve**
 * @description 枚举本身就是完整展示数据，名称直接从候选里取（specs §5.1「枚举」行）
 */
export const taxRateRefAdapter: RefAdapter = {
  entity: 'basedata.Enum.税率',
  async loadAll(ctx) {
    return mockRequest<RefOptionNode[]>(ctx, () =>
      TAX_RATE_SEED.map((item) => ({
        code: item.code,
        id: item.id,
        name: item.name,
      })),
    );
  },
  strategies: ['all'],
};

/** demo 使用的全部 mock 适配器（实例级注入 `EDesigner :ref-sources`） */
export const refSources: RefAdapter[] = [
  staffRefAdapter,
  departmentRefAdapter,
  costCenterRefAdapter,
  taxRateRefAdapter,
];

/**
 * 重置 demo 引用数据源状态（测试隔离 / 离开页面时调用）
 * @description 重置 mock 请求计数并清空引用组件的候选 / 值对象缓存
 */
export function resetRefSources(): void {
  mockRequestCount = 0;
  clearRefCache();
}

/** 当前 mock 请求次数（统计引用字段实际发起了多少次取数 / 回填） */
export function getMockRequestCount(): number {
  return mockRequestCount;
}
