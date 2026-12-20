import { addAbortListener } from "node:events";

/**
 * Race an async operation against an AbortSignal. Late rejections after abort
 * are suppressed so they cannot trigger unhandledRejection, and the abort
 * listener is always disposed on settlement.
 */
export async function raceWithAbort<T>(
  signal: AbortSignal,
  start: () => Promise<T>,
  onAbort: () => Error,
): Promise<T> {
  signal.throwIfAborted();
  const operation = start();
  // Observe late failures even when cancellation wins. Race the original so early failures still propagate.
  void operation.catch(() => undefined);
  let listener: ReturnType<typeof addAbortListener> | undefined;
  const stopped = new Promise<never>((_, reject) => {
    listener = addAbortListener(signal, () => {
      reject(onAbort());
    });
  });
  try {
    const result = await Promise.race([stopped, operation]);
    signal.throwIfAborted();
    return result;
  } finally {
    listener?.[Symbol.dispose]();
  }
}
