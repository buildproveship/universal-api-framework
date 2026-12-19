// One FIFO for both limits. Cancelled waiters neither consume a rate slot nor
// hold an in-flight permit. The caller releases after response parsing.
export function admission(max: number, rate: number) {
  if (
    !Number.isSafeInteger(max) ||
    max < 1 ||
    !Number.isSafeInteger(rate) ||
    rate < 1
  )
    throw new RangeError("Invalid request limits");
  let active = 0,
    next = 0,
    timer: ReturnType<typeof setTimeout> | undefined;
  const queue = new Set<() => void>();
  function drain() {
    clearTimeout(timer);
    const first = queue.values().next().value;
    if (!first || active >= max) return;
    const delay = next - performance.now();
    if (delay > 0) {
      timer = setTimeout(drain, Math.ceil(delay));
      return;
    }
    queue.delete(first);
    active++;
    next = performance.now() + 1000 / rate;
    first();
    if (queue.size) drain();
  }
  return {
    acquire(signal: AbortSignal) {
      signal.throwIfAborted();
      if (queue.size >= 256) throw new Error("Request queue full");
      return new Promise<void>((resolve, reject) => {
        function start() {
          signal.removeEventListener("abort", abort);
          resolve();
        }
        function abort() {
          queue.delete(start);
          reject(new Error("Request cancelled or timed out"));
          drain();
        }
        signal.addEventListener("abort", abort, { once: true });
        queue.add(start);
        drain();
      });
    },
    release() {
      if (active <= 0) return;
      active--;
      drain();
    },
  };
}
