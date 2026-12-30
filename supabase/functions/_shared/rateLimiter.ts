// Compartido entre Edge Functions (la carpeta _shared se publica junto a cada función).

/** Fixed-window counter per key (best effort: each function worker keeps its own count). */
export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const windows = new Map<string, { startedAt: number; count: number }>();
  return (key: string): boolean => {
    const time = now();
    const current = windows.get(key);
    if (!current || time - current.startedAt >= windowMs) {
      windows.set(key, { startedAt: time, count: 1 });
      return true;
    }
    current.count += 1;
    return current.count <= limit;
  };
}
