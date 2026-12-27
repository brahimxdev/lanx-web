const STORAGE_KEY = "lanx-reloaded-at";
const RELOAD_WINDOW_MS = 60_000;

const claimReload = (now: number): boolean => {
  try {
    const last = Number(sessionStorage.getItem(STORAGE_KEY) ?? 0);
    if (now - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(STORAGE_KEY, String(now));
    return true;
  } catch {
    // Without storage a loop can't be detected, so don't start one.
    return false;
  }
};

/** Reloads once when a file from an older deploy is gone. A repeat shows the error page. */
export const reloadOnPreloadError = (reload: () => void): (() => void) => {
  const onError = () => {
    if (claimReload(Date.now())) reload();
  };
  window.addEventListener("vite:preloadError", onError);
  return () => window.removeEventListener("vite:preloadError", onError);
};
