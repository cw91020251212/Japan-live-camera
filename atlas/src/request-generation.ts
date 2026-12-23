export type RequestToken = {
  generation: number;
  signal: AbortSignal;
};

export type RequestGeneration = {
  next(): RequestToken;
  isCurrent(generation: number): boolean;
  cancel(): void;
  dispose(): void;
};

/**
 * Guards asynchronous page work against stale responses after a mode change or
 * unmount. It does not retry requests and does not own the request itself.
 */
export function createRequestGeneration(): RequestGeneration {
  let generation = 0;
  let controller: AbortController | undefined;
  let disposed = false;

  const cancel = () => {
    controller?.abort();
    controller = undefined;
    generation += 1;
  };

  return {
    next() {
      if (disposed) return {generation, signal: AbortSignal.abort()};
      cancel();
      controller = new AbortController();
      return {generation, signal: controller.signal};
    },
    isCurrent(candidate) {
      return !disposed && candidate === generation && !controller?.signal.aborted;
    },
    cancel,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancel();
    },
  };
}
