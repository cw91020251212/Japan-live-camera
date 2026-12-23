export type MountLifecycle = {
  readonly disposed: boolean;
  add(cleanup: () => void): void;
  dispose(): void;
};

export function createMountLifecycle(): MountLifecycle {
  let disposed = false;
  const cleanups = new Set<() => void>();
  return {
    get disposed() { return disposed; },
    add(cleanup) {
      if (disposed) { cleanup(); return; }
      cleanups.add(cleanup);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const cleanup of [...cleanups].reverse()) cleanup();
      cleanups.clear();
    },
  };
}
