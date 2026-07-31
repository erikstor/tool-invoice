import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalSessionStore } from "../src/http/session.js";

describe("LocalSessionStore", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("disconnects the PAT without invalidating CSRF state", () => {
    const store = new LocalSessionStore();
    const session = store.getOrCreate(undefined);
    session.pat = "temporary-pat";

    store.disconnect(session.id);
    const reused = store.getOrCreate(session.id);

    expect(reused.id).toBe(session.id);
    expect(reused.csrfToken).toBe(session.csrfToken);
    expect(reused.pat).toBeUndefined();
  });

  it("deletes the complete session when its one-hour timer expires", () => {
    vi.useFakeTimers();
    const store = new LocalSessionStore();
    const session = store.getOrCreate(undefined);
    session.pat = "temporary-pat";

    vi.advanceTimersByTime(60 * 60 * 1000);
    const replacement = store.getOrCreate(session.id);

    expect(replacement.id).not.toBe(session.id);
    expect(replacement.pat).toBeUndefined();
  });
});
