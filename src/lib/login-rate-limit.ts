interface LoginAttemptState {
  windowStartedAt: number;
  failures: number;
  blockedUntil: number;
}

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const attempts = new Map<string, LoginAttemptState>();

export interface LoginRateLimitState {
  blocked: boolean;
  retryAfterSeconds: number;
}

/** Process-local fallback. Production deployments must also rate-limit at the edge. */
export function getLoginRateLimit(
  key: string,
  now = Date.now()
): LoginRateLimitState {
  const state = attempts.get(key);
  if (!state) return { blocked: false, retryAfterSeconds: 0 };

  if (state.blockedUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((state.blockedUntil - now) / 1000)),
    };
  }

  if (state.blockedUntil > 0 || now - state.windowStartedAt > WINDOW_MS) {
    attempts.delete(key);
  }
  return { blocked: false, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string, now = Date.now()): LoginRateLimitState {
  let state = attempts.get(key);
  if (!state || now - state.windowStartedAt > WINDOW_MS) {
    state = { windowStartedAt: now, failures: 0, blockedUntil: 0 };
  }

  state.failures += 1;
  if (state.failures >= MAX_FAILURES) {
    state.blockedUntil = now + LOCKOUT_MS;
  }
  attempts.set(key, state);

  // Avoid unbounded growth in long-lived Node processes.
  if (attempts.size > 5000) {
    for (const [entryKey, entry] of attempts) {
      if (entry.blockedUntil <= now && now - entry.windowStartedAt > WINDOW_MS) {
        attempts.delete(entryKey);
      }
    }
  }

  return getLoginRateLimit(key, now);
}

export function clearLoginAttempts(key: string): void {
  attempts.delete(key);
}
