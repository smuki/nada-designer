<script lang="ts" setup>
import { NadaIcon } from '@nada-designer/base-ui';
import { useDesignerContext } from '@nada-designer/hooks';
import { pluginManager } from '@nada-designer/manager';

const emits = defineEmits(['save', 'reset', 'preview']);
const Button = pluginManager.component.get('button');
const designerProps = useDesignerContext().props;

/**
 * 预览
 */
function handlePreview() {
  emits('preview');
}

/**
 * 触发保存操作
 */
function handleSave() {
  emits('save');
}
</script>
<template>
  <header class="ep-header relative">
    <div class="ep-header-item flex flex-1 items-center">
      <slot name="prefix">
        <a
          class="decoration-none flex items-center"
          href="https://github.com/Kchengz/nada-designer"
          target="_blank"
        >
          <img
            src="../../../../../static/logo.png"
            class="w-18px h-18px"
            alt=""
            srcset=""
          />
          <span class="ml-3">nadaDesigner</span>
        </a>
      </slot>
    </div>

    <div
      class="ep-header-item flex flex-1 justify-center text-[length:var(--ep-text-sm)]"
    >
      <slot name="title">
        {{ designerProps.title }}
      </slot>
    </div>
    <div class="ep-header-item flex flex-1 items-center justify-end">
      <slot name="right-prefix"></slot>
      <slot name="right-action">
        <div
          v-if="designerProps.readonly"
          class="text-$ep-text-helper mr-2 text-[length:var(--ep-text-sm)]"
        >
          只读
        </div>
        <div>
          <Button size="small" @click="handlePreview">
            <span class="flex! h-full items-center">
              <NadaIcon name="icon--nada--eye" class="mr-4px" />
              预览
            </span>
          </Button>
        </div>
        <div v-if="!designerProps.readonly" class="ml-2">
          <Button size="small" @click="handleSave">
            <span class="flex! h-full items-center">
              <NadaIcon
                name="icon--nada--save-outline-rounded"
                class="mr-4px"
              />
              保存
            </span>
          </Button>
        </div>
      </slot>
      <slot name="right-suffix"></slot>
    </div>
  </header>
</template>
