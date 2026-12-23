import {describe,expect,it} from 'vitest';
import {createMountLifecycle} from '../src/mount-lifecycle';

describe('mount lifecycle', () => {
  it('runs registered cleanup once and in reverse order', () => {
    const lifecycle = createMountLifecycle();
    const calls: string[] = [];
    lifecycle.add(() => calls.push('first'));
    lifecycle.add(() => calls.push('second'));
    lifecycle.dispose();
    lifecycle.dispose();
    expect(calls).toEqual(['second', 'first']);
    expect(lifecycle.disposed).toBe(true);
  });

  it('runs cleanup immediately when registered after disposal', () => {
    const lifecycle = createMountLifecycle();
    lifecycle.dispose();
    let calls = 0;
    lifecycle.add(() => { calls += 1; });
    expect(calls).toBe(1);
  });

  it('allows async callbacks to reject DOM updates after disposal', async () => {
    const lifecycle = createMountLifecycle();
    let applied = false;
    const result = Promise.resolve('late result');
    lifecycle.dispose();
    const value = await result;
    if (!lifecycle.disposed) applied = value.length > 0;
    expect(applied).toBe(false);
  });
});
