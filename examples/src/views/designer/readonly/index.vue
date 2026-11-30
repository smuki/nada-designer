<script lang="ts" setup>
import type { PageSchema } from '@nada-designer/types';

import { ref } from 'vue';

import { EDesigner } from '@nada-designer/core';
import { Button } from 'ant-design-vue';

import { businessFieldLoader, DEMO_MODEL_ID } from '../shared/propertyCatalog';

const designerRef = ref<InstanceType<typeof EDesigner>>();

/** 只读开关：用于对比只读 / 可编辑两种形态 */
const readonly = ref(true);

/**
 * 演示用受控页面：字段均来自业务对象元数据（DEMO_MODEL_ID）
 */
const pageSchema: PageSchema = {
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
        labelWidth: '100px',
        layout: 'horizontal',
        name: 'default',
      },
      type: 'form',
      children: [
        {
          field: 'u_姓名',
          id: 'input_u_姓名',
          input: true,
          label: '姓名',
          props: {
            placeholder: '请输入',
          },
          rules: [{ message: '必填项', required: true, trigger: ['change'] }],
          type: 'input',
        },
        {
          field: 'u_年龄',
          id: 'number_u_年龄',
          input: true,
          label: '年龄',
          props: {
            placeholder: '请输入',
            style: { width: '100%' },
          },
          type: 'number',
        },
        {
          field: 'u_性别',
          id: 'select_u_性别',
          input: true,
          label: '性别',
          props: {
            options: [
              { label: '男', value: '男' },
              { label: '女', value: '女' },
            ],
            placeholder: '请选择',
          },
          type: 'select',
        },
        {
          field: 'u_个人简介',
          id: 'textarea_u_个人简介',
          input: true,
          label: '个人简介',
          props: {
            placeholder: '请输入',
          },
          type: 'textarea',
        },
      ],
    },
  ],
  script: '',
};

/**
 * 保存（仅可编辑态可用；只读态保存按钮已隐藏）
 * @param e 页面 JSON
 */
function handleSubmit(e: PageSchema) {
  console.log('[只读模式示例] 保存的页面 JSON：', e);
}

/**
 * 切换只读 / 可编辑
 */
function toggleReadonly() {
  readonly.value = !readonly.value;
}
</script>
<template>
  <EDesigner
    ref="designerRef"
    :business-field-loader="businessFieldLoader"
    :default-schema="pageSchema"
    :model-id="DEMO_MODEL_ID"
    :readonly="readonly"
    title="只读模式示例（受控模式）"
    @save="handleSubmit"
  >
    <template #header-prefix>
      <div>
        只读时：可选中节点查看属性、可缩放与预览；不可拖拽 / 插入 / 删除 /
        修改属性 / 保存
      </div>
    </template>
    <template #header-right-suffix>
      <Button size="small" style="margin-left: 8px" @click="toggleReadonly">
        {{ readonly ? '切换为可编辑' : '切换为只读' }}
      </Button>
    </template>
  </EDesigner>
</template>
