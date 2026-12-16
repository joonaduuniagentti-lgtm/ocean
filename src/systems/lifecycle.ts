/**
 * Phone page behaviour (DESIGN §3, §12): block browser gestures on the game, report page
 * visibility, and ask for fullscreen plus a landscape lock on the first jump.
 */

/** Stops scrolling, pull-to-refresh, pinch and double-tap zoom, long-press menus and selection. */
export function blockBrowserGestures(): void {
  const prevent = (e: Event): void => {
    if (e.cancelable) e.preventDefault();
  };
  const opts: AddEventListenerOptions = { passive: false };
  // Text inputs (the names) keep selection and their own menus.
  const preventOutsideInputs = (e: Event): void => {
    if (e.target instanceof HTMLInputElement) return;
    prevent(e);
  };
  document.addEventListener('contextmenu', preventOutsideInputs);
  document.addEventListener('selectstart', preventOutsideInputs);
  document.addEventListener('dblclick', prevent, opts);
  // iOS Safari pinch gestures.
  document.addEventListener('gesturestart', prevent, opts);
  document.addEventListener('gesturechange', prevent, opts);
  // Page panning and pull-to-refresh; the game handles every touch itself. Scrollable UI
  // (the fish book) marks itself with `data-scroll` and keeps its own touch scrolling.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.target instanceof Element && e.target.closest('[data-scroll]')) return;
      if (e.cancelable) e.preventDefault();
    },
    opts,
  );
  // Desktop trackpad pinch arrives as ctrl + wheel.
  document.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey && e.cancelable) e.preventDefault();
    },
    opts,
  );
}

export function onVisibilityChange(cb: (hidden: boolean) => void): void {
  document.addEventListener('visibilitychange', () => cb(document.visibilityState === 'hidden'));
}

let fullscreenAsked = false;

/**
 * Must run inside a user gesture (the first "Hyppää!" tap). Fails silently where the browser
 * has no fullscreen or orientation lock (iPhone Safari, desktop).
 */
export function requestFullscreenLandscape(): void {
  if (fullscreenAsked) return;
  fullscreenAsked = true;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const lock = (): void => {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    o?.lock?.('landscape').catch(() => undefined);
  };
  try {
    if (document.fullscreenElement) return;
    if (el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' }).then(lock, () => undefined);
    } else {
      el.webkitRequestFullscreen?.();
      lock();
    }
  } catch {
    // Not available: keep playing in the browser window.
  }
}
