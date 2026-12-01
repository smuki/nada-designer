/**
 * 字体一致性回归采集脚本
 *
 * 前置：
 *   1. dev server 运行在 http://127.0.0.1:9980（example 应用）
 *   2. headless Edge 以 --remote-debugging-port=9223 启动
 *
 * 用法：
 *   node scripts/font-regression.mjs
 *
 * 产出：
 *   specs/font-regression/font-metrics.json  —— 四套库 × 设计态/展示态的计算字体样式
 *   specs/font-regression/shots/*.png        —— 对应截图
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT_DIR = join(ROOT, 'specs', 'font-regression');
const SHOT_DIR = join(OUT_DIR, 'shots');
const CDP_PORT = 9223;
const BASE_URL = 'http://127.0.0.1:9980';

const UIS = [
  { key: 'antd', prefix: 'ant-designe-vue' },
  { key: 'element-plus', prefix: 'element-plus' },
  { key: 'naive-ui', prefix: 'naive-ui' },
  { key: 'tdesign', prefix: 'tdesign' },
];

const PAGES = [
  { key: 'designer', path: 'designer/readonly' },
  { key: 'builder', path: 'builder/basic' },
];

/** 采集计算样式：根容器 / 表单标签 / 表单控件 / 面板文字 */
function collectMetrics() {
  const pick = (el, props) => {
    if (!el) return null;
    const style = getComputedStyle(el);
    const out = {};
    for (const prop of props) out[prop] = style[prop];
    return out;
  };
  const rootSelector = '.ep-designer-main, .ep-builder-main';
  const root = document.querySelector(rootSelector);
  const label = document.querySelector(
    '.ant-form-item-label label, .el-form-item__label, .n-form-item-label .n-form-item-label__text, .t-form__label',
  );
  const control = document.querySelector(
    '.ant-input, .el-input__inner, .n-input__input-el, .t-input__inner',
  );
  const panelText = document.querySelector(
    '.ep-inspector-tab, .ep-attribute-view .ep-attr-label, .ep-inspector-content',
  );
  const fontProps = ['fontFamily', 'fontSize', 'lineHeight', 'fontWeight'];
  return {
    body: pick(document.body, fontProps),
    control: control
      ? {
          ...pick(control, fontProps),
          height: getComputedStyle(control).height,
          tag: control.tagName,
        }
      : null,
    label,
    labelFound: Boolean(label),
    labelStyle: label
      ? {
          ...pick(label, fontProps),
          height: getComputedStyle(label).height,
          paddingRight: getComputedStyle(label).paddingRight,
        }
      : null,
    panel: pick(panelText, fontProps),
    root: pick(root, fontProps),
    rootFound: Boolean(root),
    url: location.href,
  };
}

/** 极简 CDP 客户端（Node 内置 WebSocket） */
async function connectCdp(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('没有可用的 page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('CDP WebSocket 连接失败'));
  });

  let id = 0;
  const pending = new Map();
  const handlers = new Map();

  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
      return;
    }
    const list = handlers.get(msg.method);
    if (list) list.forEach((fn) => fn(msg.params));
  };

  const send = (method, params = {}) => {
    const msgId = ++id;
    return new Promise((resolve, reject) => {
      pending.set(msgId, { reject, resolve });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  };

  const once = (method) => {
    return new Promise((resolve) => {
      const list = handlers.get(method) ?? [];
      const fn = (params) => {
        const index = list.indexOf(fn);
        if (index >= 0) list.splice(index, 1);
        resolve(params);
      };
      list.push(fn);
      handlers.set(method, list);
    });
  };

  return { once, send, ws };
}

/** 等待页面 body 中出现目标根节点（异步渲染） */
async function waitForRoot(cdp, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await cdp.send('Runtime.evaluate', {
      expression:
        "Boolean(document.querySelector('.ep-designer-main, .ep-builder-main'))",
      returnByValue: true,
    });
    if (result.result?.value) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function main() {
  mkdirSync(SHOT_DIR, { recursive: true });
  const cdp = await connectCdp(CDP_PORT);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    deviceScaleFactor: 1,
    height: 1000,
    mobile: false,
    width: 1600,
  });

  const results = [];
  for (const ui of UIS) {
    for (const page of PAGES) {
      const url = `${BASE_URL}/${ui.prefix}/${page.path}`;
      const loaded = cdp.once('Page.loadEventFired');
      await cdp.send('Page.navigate', { url });
      await loaded.catch(() => undefined);
      const hasRoot = await waitForRoot(cdp);
      // 等待字体/异步字段渲染稳定
      await new Promise((r) => setTimeout(r, 1200));

      const evaluated = await cdp.send('Runtime.evaluate', {
        expression: `(${collectMetrics.toString()})()`,
        returnByValue: true,
      });
      const metrics = evaluated.result?.value ?? {};
      metrics.hasRoot = hasRoot;

      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
      });
      const shotPath = join(SHOT_DIR, `${ui.key}-${page.key}.png`);
      writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));

      results.push({ page: page.key, screenshot: shotPath, ui: ui.key, ...metrics });
      console.log(
        `[shot] ${ui.key}/${page.key} root=${hasRoot} label=${Boolean(metrics.labelStyle)}`,
      );
    }
  }

  writeFileSync(
    join(OUT_DIR, 'font-metrics.json'),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  cdp.ws.close();
  console.log(`\n采集完成：${results.length} 个页面`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
