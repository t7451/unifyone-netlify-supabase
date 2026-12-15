/** Retries allowed after a live-update stream that did connect drops. */
export const SSE_MAX_FAILURES = 5;

/**
 * Whether to try the stream again after a failure. A server that has never
 * accepted it (serverless) will not start accepting it, so stop asking.
 */
export function shouldReconnect(failures: number, everConnected: boolean) {
  return everConnected && failures < SSE_MAX_FAILURES;
}
