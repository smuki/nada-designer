/** 引用请求守卫：同 key 去重、同 key 复用、旧响应丢弃、可取消 */
export interface RefRequestGuard {
  /** 取消当前请求（切依赖 / 卸载时调用） */
  cancel: () => void;
  /**
   * 执行一次请求
   * @param key 去重键（实体 + 依赖快照 + 范围等）
   * @param task 请求函数（拿取消信号）
   * @returns 结果；过期请求返回 undefined
   */
  run: <T>(
    key: string,
    task: (signal: AbortSignal) => Promise<T>,
  ) => Promise<T | undefined>;
}

/**
 * 创建请求守卫
 * @description 对应 specs/ref-field.md §8.4：同 key 并发复用、旧回包按序号丢弃、依赖变化中止上一次
 */
export function createRefRequestGuard(): RefRequestGuard {
  let sequence = 0;
  let controller: AbortController | null = null;
  let runningKey = '';
  let runningTask: null | Promise<unknown> = null;

  function cancel(): void {
    sequence += 1;
    controller?.abort();
    controller = null;
    runningKey = '';
    runningTask = null;
  }

  function run<T>(
    key: string,
    task: (signal: AbortSignal) => Promise<T>,
  ): Promise<T | undefined> {
    if (runningKey === key && runningTask) {
      return runningTask as Promise<T | undefined>;
    }

    const current = (sequence += 1);
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    runningKey = key;

    const promise = (async (): Promise<T | undefined> => {
      try {
        const result = await task(signal);
        return current === sequence ? result : undefined;
      } catch (error) {
        if (current !== sequence || signal.aborted) return undefined;
        throw error;
      } finally {
        if (current === sequence) {
          runningKey = '';
          runningTask = null;
        }
      }
    })();

    runningTask = promise as Promise<unknown>;
    return promise;
  }

  return { cancel, run };
}
