type Wait = (ms: number) => Promise<void>;
let wait: Wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export function setTestRetryWait(fn: Wait) {
  if (process.env.NODE_ENV !== 'test') throw new Error('Test-only retry clock.');
  wait = fn;
}
export async function withProviderRetry<T>(operation: () => Promise<T>, sleep: Wait = wait): Promise<T> {
  const delays = [3000, 8000];
  for (let attempt = 0; ; attempt++) {
    try { return await operation(); }
    catch (error) {
      // Only wrap provider transport calls: parsing/source validation happens outside.
      if (attempt === delays.length) throw error;
      await sleep(delays[attempt]);
    }
  }
}
