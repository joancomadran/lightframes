type IdleHost = Pick<Window, 'requestIdleCallback' | 'cancelIdleCallback'>

function idleHost(): IdleHost | null {
  try {
    if (typeof window === 'undefined') return null
    const request = window.requestIdleCallback
    const cancel = window.cancelIdleCallback
    // Safari and iOS Safari have neither. A getter that throws must not escape.
    if (typeof request !== 'function' || typeof cancel !== 'function') return null
    return { requestIdleCallback: request, cancelIdleCallback: cancel }
  } catch {
    return null
  }
}

/**
 * Run `task` after the browser is idle, or on the next timer where idle
 * callbacks do not exist. The returned function cancels with the matching API.
 */
export function scheduleIdle(task: () => void, timeout = 200): () => void {
  const host = idleHost()
  if (host) {
    try {
      const id = host.requestIdleCallback(() => task(), { timeout })
      return () => {
        try {
          host.cancelIdleCallback(id)
        } catch {
          // Unmount must not throw if cancel disappears at runtime.
        }
      }
    } catch {
      // The feature detect passed and the call still threw. Use a timer.
    }
  }
  const timer = setTimeout(task, 0)
  return () => clearTimeout(timer)
}

/**
 * Effect body for the guided strip's deferred preview (`useDeferredSrc`).
 * Notifies once, unless cleanup runs first. Does not call idle APIs unguarded.
 */
export function armDeferredReady(notify: () => void): () => void {
  let cancelled = false
  const cancel = scheduleIdle(() => {
    if (!cancelled) notify()
  }, 700)
  return () => {
    cancelled = true
    cancel()
  }
}
