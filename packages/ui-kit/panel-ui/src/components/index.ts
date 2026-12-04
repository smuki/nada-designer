import type { PluginManager } from '@nada-designer/manager';

import { NadaNode } from '@nada-designer/base-ui';

import EpField from './EpField';
import ERefDependenceEditor from './ERefDependenceEditor';
import MonacoEditor from './MonacoEditor';
import Page from './Page';

/**
 * 初始化页面组件
 * @param pluginManager
 * @returns {void}
 */
export function setupPage(pluginManager: PluginManager): void {
  pluginManager.component.register(Page);
}

/**
 * 初始化属性设置组件
 * @param pluginManager
 * @returns {void}
 */
export function setupComponent(pluginManager: PluginManager): void {
  pluginManager.component.add(
    'EInputSize',
    async () => await import('./EInputSize/index.vue'),
  );
  pluginManager.component.add(
    'EColEditor',
    async () => await import('./EColEditor/index.vue'),
  );
  pluginManager.component.add(
    'EActionEditor',
    async () => await import('./EActionEditor/index.vue'),
  );
  pluginManager.component.add(
    'epActionModal',
    async () => await import('./epActionModal/index.vue'),
  );
  pluginManager.component.add(
    'ERuleEditor',
    async () => await import('./ERuleEditor/index.vue'),
  );
  pluginManager.component.add(
    'ETabPaneEditor',
    async () => await import('./ETabPaneEditor/index.vue'),
  );
  pluginManager.component.add(
    'EOptionsEditor',
    async () => await import('./EOptionsEditor/index.vue'),
  );

  pluginManager.component.add('NadaNode', NadaNode);

  const componentArray = [MonacoEditor, EpField, ERefDependenceEditor];

  setupPage(pluginManager);

  componentArray.forEach((item) => {
    pluginManager.component.register(item);
  });
}
