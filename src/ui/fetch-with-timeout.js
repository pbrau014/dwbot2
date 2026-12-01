export async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 0) {
  if (typeof fetchImpl !== 'function') throw new TypeError('A fetch implementation is required.');
  if (!Number.isFinite(timeoutMs) || timeoutMs < 0) throw new TypeError('The request timeout must be a non-negative number.');
  if (timeoutMs === 0) return fetchImpl(url, options);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      const timeoutError = new Error('request_timed_out');
      timeoutError.code = 'request_timed_out';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
