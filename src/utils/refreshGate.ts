// Coalesce focus/visibility events and never run concurrent archive refreshes.
export function createRefreshGate(intervalMs = 120_000, quotaCooldownMs = 900_000) {
  let running = false;
  let lastAttempt = 0;
  let retryAfter = 0;
  return {
    noteLoaded(now = Date.now()) { lastAttempt = now; },
    start(manual: boolean, visible: boolean, now = Date.now()): boolean {
      if (running || (!manual && (!visible || now < retryAfter || now - lastAttempt < intervalMs))) return false;
      running = true;
      lastAttempt = now;
      return true;
    },
    finish(quotaExceeded = false, now = Date.now()) {
      running = false;
      if (quotaExceeded) retryAfter = now + quotaCooldownMs;
      else retryAfter = 0;
    },
  };
}
