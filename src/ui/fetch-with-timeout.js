export async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 0) {
  if (typeof fetchImpl !== 'function') throw new TypeError('A fetch implementation is required.');
  if (!Number.isFinite(timeoutMs) || timeoutMs < 0) throw new TypeError('The request timeout must be a non-negative number.');
  if (timeoutMs === 0) return fetchImpl(url, options);

  const controller = new AbortController();
  const callerSignal = options.signal;
  if (callerSignal?.aborted) throw callerSignal.reason;
  let rejectAbort;
  const abortPromise = new Promise((_resolve, reject) => { rejectAbort = reject; });
  const abort = (reason) => {
    rejectAbort(reason);
    controller.abort(reason);
  };
  const abortFromCaller = () => abort(callerSignal.reason);
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
  const timer = setTimeout(() => {
    const timeoutError = new Error('request_timed_out');
    timeoutError.code = 'request_timed_out';
    abort(timeoutError);
  }, timeoutMs);
  try {
    const request = Promise.resolve().then(() => {
      if (controller.signal.aborted) throw controller.signal.reason;
      return fetchImpl(url, { ...options, signal: controller.signal });
    });
    return await Promise.race([abortPromise, request]);
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
}
