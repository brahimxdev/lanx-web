import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reloadOnPreloadError } from "../preload-error";

const reload = vi.fn<() => void>();
let stop: () => void;

const failToLoad = () => window.dispatchEvent(new Event("vite:preloadError", { cancelable: true }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  sessionStorage.clear();
  reload.mockClear();
  stop = reloadOnPreloadError(reload);
});

afterEach(() => {
  stop();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("reloads once, then lets a repeated failure reach the error page", () => {
  failToLoad();
  const wasNotCancelled = failToLoad();

  expect(reload).toHaveBeenCalledTimes(1);
  expect(wasNotCancelled).toBe(true);
});

it("reloads again for a later deploy", () => {
  failToLoad();
  vi.advanceTimersByTime(60_000);
  failToLoad();

  expect(reload).toHaveBeenCalledTimes(2);
});

it("never reloads when storage is blocked, since it couldn't stop a loop", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  failToLoad();

  expect(reload).not.toHaveBeenCalled();
});
