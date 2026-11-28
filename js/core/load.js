// Run one load with the same failure rule everywhere: say why in a dialog and offer Try again.
import { ApiError } from "./api.js";
import { askRetry } from "./dialog.js";

/**
 * @template T
 * @param {() => Promise<T>} task
 * @param {AbortSignal} signal
 * @returns {Promise<T|null>} the result, or null when the page was left, the session ended or the person gave up
 */
export async function loadOrAsk(task, signal) {
  for (;;) {
    try {
      const result = await task();
      return signal.aborted ? null : result;
    } catch (error) {
      if (signal.aborted) return null;
      if (error instanceof ApiError && (error.kind === "aborted" || error.kind === "auth")) return null;
      if (!(await askRetry(error)) || signal.aborted) return null;
    }
  }
}
