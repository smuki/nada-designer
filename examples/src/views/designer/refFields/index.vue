<script lang="ts" setup>
import type { PageManager } from '@nada-designer/manager';
import type { ComponentSchema, PageSchema } from '@nada-designer/types';

import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';

import { EDesigner } from '@nada-designer/core';
import { pluginManager } from '@nada-designer/manager';
import { findSchemas } from '@nada-designer/utils';
import { Button } from 'ant-design-vue';

import { businessFieldLoader, DEMO_MODEL_ID } from './property';
import { refSources, resetRefSources } from './refSources';

const designerRef = ref<InstanceType<typeof EDesigner>>();

/** 只读开关：只读态下引用字段只做回填展示、不请求候选 */
const readonly = ref(false);

/**
 * 当前 UI 库使用的引用组件 type
 * @description 本轮只有 tdesign 适配包实现 `ref-select`；其它库按降级链回落 `select`
 * （见 specs/ref-field.md §5.1 / §5.2）。examples 切换 UI 库时会重建页面，这里按当次注册结果取。
 */
const refWidgetType = pluginManager.component.getComponentConfigByType(
  'ref-select',
)
  ? 'ref-select'
  : 'select';

/** 默认页面数据：受控模式表单 + 4 类引用字段 + 2 个对照字段 */
const pageSchema = createDefaultSchema(refWidgetType);

/**
 * 设计画布内的表单数据（与设计器内部是同一个 reactive 对象）
 * @description 通过 EDesigner 的 ready 事件拿到 pageManager 后取表单数据实例
 */
const canvasFormData = shallowRef<null | Record<string, any>>(null);

/** 设计态字段名后缀：设计画布会把 field 改写为 `${field}-design-mode` */
const DESIGN_MODE_SUFFIX = /-design-mode$/;

/** 当前表单数据 JSON（去掉设计态后缀，便于对照提交口径的裸 id） */
const formDataJson = computed(() => {
  const data = canvasFormData.value;
  if (!data) return '{}';

  const normalized: Record<string, any> = {};
  Object.keys(data).forEach((key) => {
    normalized[key.replace(DESIGN_MODE_SUFFIX, '')] = data[key];
  });
  return JSON.stringify(normalized, null, 2);
});

/**
 * 构造引用字段节点
 * @param type 引用组件 type（ref-select / select）
 * @param field 字段名（formData key）
 * @param label 显示名
 * @param props 引用配置（entity / multiple / dependence…）
 * @param defaultValue 初始值（演示「历史数据只存 id」）
 */
function createRefNode(
  type: string,
  field: string,
  label: string,
  props: Record<string, any>,
  defaultValue?: unknown,
): ComponentSchema {
  return {
    field,
    id: `${type}_${field}`,
    input: true,
    label,
    props: {
      ...props,
      ...(defaultValue === undefined ? {} : { defaultValue }),
    },
    type,
  };
}

/**
 * 构造默认页面数据
 * @param refType 引用字段使用的组件 type
 */
function createDefaultSchema(refType: string): PageSchema {
  return {
    canvas: {
      mode: 'desktop',
    },
    modelId: DEMO_MODEL_ID,
    schemas: [
      {
        id: 'root',
        label: '表单',
        props: {
          labelAlign: 'right',
          labelLayout: 'fixed',
          labelWidth: '110px',
          layout: 'horizontal',
          name: 'default',
        },
        type: 'form',
        children: [
          createRefNode(
            refType,
            'u_部门',
            '部门',
            {
              entity: 'organization.Department',
              placeholder: '请选择部门',
            },
            'dept-100',
          ),
          createRefNode(
            refType,
            'u_人员',
            '人员',
            {
              dependence: [{ field: 'u_部门' }],
              entity: 'organization.Staff',
              multiple: true,
              // 演示分页「加载更多」：每页 5 条（节点级配置，缺省 20）
              pageSize: 5,
              placeholder: '请选择人员（可多选，按部门过滤）',
            },
            ['staff-1001', 'staff-1004'],
          ),
          createRefNode(
            refType,
            'u_成本中心',
            '成本中心',
            {
              entity: 'basedata.Dimension.成本中心',
              placeholder: '请选择成本中心',
            },
            'cc-2001',
          ),
          createRefNode(
            refType,
            'u_税率',
            '税率',
            {
              entity: 'basedata.Enum.税率',
              placeholder: '请选择税率',
            },
            'tax-13',
          ),
          {
            field: 'u_销售金额',
            id: 'number_u_销售金额',
            input: true,
            label: '销售金额',
            props: {
              defaultValue: 1234.56,
              precision: 2,
              style: { width: '100%' },
            },
            type: 'number',
          },
          {
            field: 'u_备注',
            id: 'input_u_备注',
            input: true,
            label: '备注',
            props: {
              defaultValue: '引用字段演示：表单数据里只存 id',
              placeholder: '请输入备注',
            },
            type: 'input',
          },
        ],
      },
    ],
    script: '',
  };
}

/**
 * 设计器就绪：取画布表单数据（与表单组件内部同一个 reactive 对象，随输入实时更新）
 * @param pageManager 设计器内部页面管理器
 */
function handleReady(pageManager: PageManager) {
  const forms = findSchemas(
    pageManager.pageSchema.schemas,
    (node) => node.type === 'form' && Boolean(node.props?.name),
  ) as ComponentSchema[];
  const formName = (forms[0]?.props?.name as string) ?? 'default';

  // setFormData 对已存在的表单名会返回同一个响应式对象（不会重置）
  canvasFormData.value = pageManager.setFormData({}, formName);
}

/**
 * 切换只读 / 可编辑
 */
function toggleReadonly() {
  readonly.value = !readonly.value;
}

/**
 * 清空引用缓存（演示 resetRefSources：候选缓存 + 值对象缓存）
 */
function handleResetCache() {
  resetRefSources();
  console.info('[引用字段示例] 已清空引用缓存与 mock 请求计数');
}

onBeforeUnmount(() => {
  // 离开页面时清理 demo 数据源状态，避免影响其它示例（测试隔离）
  resetRefSources();
});
</script>
<template>
  <div class="ref-fields-demo">
    <div class="ref-fields-demo__designer">
      <EDesigner
        ref="designerRef"
        :business-field-loader="businessFieldLoader"
        :default-schema="pageSchema"
        :model-id="DEMO_MODEL_ID"
        :readonly="readonly"
        :ref-sources="refSources"
        title="引用型字段示例（受控模式）"
        @ready="handleReady"
      >
        <template #header-prefix>
          <div>
            引用字段来自业务对象元数据（type: 'ref' + entity），表单数据只存裸
            id
          </div>
        </template>
        <template #header-right-suffix>
          <Button size="small" style="margin-left: 8px" @click="toggleReadonly">
            {{ readonly ? '切换为可编辑' : '切换为只读' }}
          </Button>
        </template>
      </EDesigner>
    </div>
    <aside class="ref-fields-demo__panel">
      <div class="ref-fields-demo__panel-header">
        <span>当前表单数据（formData）</span>
        <span class="ref-fields-demo__tag">存裸 id</span>
      </div>
      <pre class="ref-fields-demo__json">{{ formDataJson }}</pre>
      <div
        v-if="refWidgetType !== 'ref-select'"
        class="ref-fields-demo__warning"
      >
        当前 UI 库没有 ref-select，引用字段已降级为 select；请在顶部切换到
        TDesign Vue Next 查看完整引用交互。
      </div>
      <ul class="ref-fields-demo__notes">
        <li>
          u_部门：全量平铺（organization.Department），下拉含「已停用 /
          已删除」样本
        </li>
        <li>
          u_人员：远程搜索 + 分页（organization.Staff），多选；依赖 u_部门
          刷新候选
        </li>
        <li>
          u_成本中心 / u_税率：自定义档案 / 枚举，适配器仅提供候选（税率无
          resolve）
        </li>
        <li>u_销售金额 / u_备注：对照字段，不触发任何引用请求</li>
        <li>
          设计画布内字段名带 -design-mode
          后缀（设计态隔离），此处展示时已去掉；点击设计器「预览」可操作引用字段，再用预览弹窗「表单数据」查看提交口径
        </li>
      </ul>
      <Button size="small" @click="handleResetCache">清空引用缓存</Button>
    </aside>
  </div>
</template>
<style scoped>
.ref-fields-demo {
  display: flex;
  gap: 8px;
  height: 100%;
  min-height: 0;
}

.ref-fields-demo__designer {
  flex: 1;
  min-width: 0;
  height: 100%;
}

.ref-fields-demo__panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 360px;
  height: 100%;
  padding: 12px;
  overflow: auto;
  background: var(--ep-canvas-container-background, #fff);
  border: 1px solid var(--ep-border, #e5e7eb);
  border-radius: var(--ep-radius, 6px);
}

.ref-fields-demo__panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
}

.ref-fields-demo__tag {
  padding: 0 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--ep-text-helper, #6b7280);
  border: 1px solid var(--ep-border, #e5e7eb);
  border-radius: 4px;
}

.ref-fields-demo__json {
  flex: 1;
  min-height: 160px;
  padding: 8px;
  margin: 0;
  overflow: auto;
  font-family: var(--ep-font-family-mono, monospace);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  background: var(--ep-fill-light, #f7f8fa);
  border-radius: var(--ep-radius, 6px);
}

.ref-fields-demo__warning {
  padding: 6px 8px;
  font-size: 12px;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: var(--ep-radius, 6px);
}

.ref-fields-demo__notes {
  padding-left: 16px;
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ep-text-helper, #6b7280);
}

.ref-fields-demo__notes code {
  font-family: var(--ep-font-family-mono, monospace);
  color: var(--ep-text-main, #111827);
}
</style>
