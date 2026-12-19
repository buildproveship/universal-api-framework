export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** Space requests at least 1000/maxRequestsPerSecond ms apart; callers await `acquire` before each request. */
export function createRateLimiter(
  maxRequestsPerSecond: number,
  clock: Clock = realClock,
): { acquire(signal?: AbortSignal): Promise<void> } {
  if (!Number.isInteger(maxRequestsPerSecond) || maxRequestsPerSecond <= 0) {
    throw new RangeError(
      "maxRequestsPerSecond must be a positive whole number.",
    );
  }
  const interval = 1000 / maxRequestsPerSecond;
  let nextSlot = 0;
  return {
    async acquire(signal?: AbortSignal) {
      signal?.throwIfAborted();
      const previousNextSlot = nextSlot;
      const slot = Math.max(nextSlot, clock.now());
      const reservedNextSlot = slot + interval;
      nextSlot = reservedNextSlot;
      const wait = slot - clock.now();
      if (wait <= 0) return;
      if (!signal) {
        await clock.sleep(wait);
        return;
      }
      const sleepPromise = clock.sleep(wait);
      // Suppress unhandled late rejection if abort settles the race first.
      void sleepPromise.catch(() => undefined);
      let onAbort: (() => void) | undefined;
      try {
        await Promise.race([
          sleepPromise,
          new Promise<never>((_, reject) => {
            onAbort = () => {
              if (nextSlot === reservedNextSlot) nextSlot = previousNextSlot;
              reject(
                signal.reason instanceof Error
                  ? signal.reason
                  : new DOMException(
                      "The operation was aborted.",
                      "AbortError",
                    ),
              );
            };
            signal.addEventListener("abort", onAbort, { once: true });
          }),
        ]);
      } finally {
        if (onAbort) signal.removeEventListener("abort", onAbort);
      }
    },
  };
}
