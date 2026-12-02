function invalidResponse(message) {
  return Object.assign(new Error(message), { code: 'discord_invalid_response', retryable: false });
}

export async function readDiscordResponseJson(response, maximumBytes = 64 * 1024) {
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 0) throw new RangeError('Discord response size limit is invalid.');
  let bytes;
  if (typeof response.body?.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!(value instanceof Uint8Array)) throw invalidResponse('Discord returned invalid response bytes.');
        if (value.byteLength > maximumBytes - total) throw invalidResponse('Discord returned an oversized response.');
        if (value.byteLength === 0) continue;
        chunks.push(value);
        total += value.byteLength;
      }
    } catch (error) {
      // Do not wait for a transport's cancellation callback before rejecting.
      void reader.cancel().catch(() => {});
      throw error;
    } finally {
      reader.releaseLock();
    }
    bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    // Compatibility for non-streaming fetch adapters; native fetch streams bodies.
    bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > maximumBytes) throw invalidResponse('Discord returned an oversized response.');
  }
  if (response.status === 204 || bytes.byteLength === 0) return null;
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw invalidResponse('Discord returned invalid JSON.'); }
}
