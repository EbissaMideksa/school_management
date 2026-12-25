type Attempt = { count: number; resetAt: number };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, Attempt>();

export function isRateLimited(key: string): boolean {
  const attempt = attempts.get(key);
  if (!attempt) return false;
  if (attempt.resetAt <= Date.now()) {
    attempts.delete(key);
    return false;
  }
  return attempt.count >= MAX_ATTEMPTS;
}

export function retryAfterSeconds(key: string): number {
  const attempt = attempts.get(key);
  if (!attempt) return 0;
  return Math.max(0, Math.ceil((attempt.resetAt - Date.now()) / 1000));
}

export function registerFailedAttempt(key: string): void {
  const attempt = attempts.get(key);
  if (!attempt || attempt.resetAt <= Date.now()) {
    attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
    return;
  }
  attempt.count += 1;
}

export function resetRateLimit(key: string): void {
  attempts.delete(key);
}

export function clearRateLimits(): void {
  attempts.clear();
}