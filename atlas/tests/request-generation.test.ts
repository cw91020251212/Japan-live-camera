import {describe,expect,it} from 'vitest';
import {createRequestGeneration} from '../src/request-generation';

describe('request generation', () => {
  it('makes only the latest token current', () => {
    const requests = createRequestGeneration();
    const first = requests.next();
    const second = requests.next();
    expect(requests.isCurrent(first.generation)).toBe(false);
    expect(first.signal.aborted).toBe(true);
    expect(requests.isCurrent(second.generation)).toBe(true);
    requests.dispose();
  });

  it('cancels the active request without retrying it', () => {
    const requests = createRequestGeneration();
    const token = requests.next();
    requests.cancel();
    expect(token.signal.aborted).toBe(true);
    expect(requests.isCurrent(token.generation)).toBe(false);
    requests.dispose();
  });

  it('rejects new work after disposal', () => {
    const requests = createRequestGeneration();
    requests.dispose();
    const token = requests.next();
    expect(token.signal.aborted).toBe(true);
    expect(requests.isCurrent(token.generation)).toBe(false);
  });
});
