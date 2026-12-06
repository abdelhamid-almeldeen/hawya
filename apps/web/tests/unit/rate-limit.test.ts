import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "../../src/server/security/rate-limit";

describe("InMemoryRateLimiter", () => {
  it("allows up to the limit within a window", () => {
    const limiter = new InMemoryRateLimiter(2, 1000);
    expect(limiter.check("key", 0).allowed).toBe(true);
    expect(limiter.check("key", 10).allowed).toBe(true);
    const third = limiter.check("key", 20);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterMs).toBeGreaterThan(0);
  });

  it("resets after the window elapses", () => {
    const limiter = new InMemoryRateLimiter(1, 1000);
    expect(limiter.check("key", 0).allowed).toBe(true);
    expect(limiter.check("key", 10).allowed).toBe(false);
    expect(limiter.check("key", 2000).allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    const limiter = new InMemoryRateLimiter(1, 1000);
    expect(limiter.check("a", 0).allowed).toBe(true);
    expect(limiter.check("b", 0).allowed).toBe(true);
  });
});
