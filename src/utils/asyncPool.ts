/**
 * Runs independent cloud operations with a small fixed concurrency limit.
 * This is intentionally bounded so Drive/Firestore requests remain reliable
 * while a large album no longer waits for every photo one by one.
 */
export async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
  onProgress?: (completed: number, total: number) => void
): Promise<void> {
  if (items.length === 0) return;
  const workerCount = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
  let nextIndex = 0;
  let completed = 0;

  const worker = async () => {
    while (true) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      if (currentIndex >= items.length) return;
      await task(items[currentIndex]);
      completed += 1;
      onProgress?.(completed, items.length);
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
}
