import http from 'node:http';

const MAX_BODY_BYTES = 16 * 1024;
const LOOPBACKS = new Set(['127.0.0.1', '::1', 'localhost']);

function normalizedAllowedHosts(values) {
  if (!Array.isArray(values) || values.length > 16) throw new Error('The participant gateway host allowlist is invalid.');
  const hosts = values.map((value) => {
    if (typeof value !== 'string' || value.length > 253 || !/^(?:\[[0-9a-f:]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i.test(value) || value.includes('..')) {
      throw new Error('A participant gateway allowed host is invalid.');
    }
    return value.toLowerCase();
  });
  if (new Set(hosts).size !== hosts.length) throw new Error('Participant gateway allowed hosts must be unique.');
  return new Set(hosts);
}

function send(response, status, body, extraHeaders = {}) {
  const bytes = Buffer.from(JSON.stringify(body));
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': bytes.length,
    'cache-control': 'no-store, max-age=0',
    'pragma': 'no-cache',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    ...extraHeaders,
  });
  response.end(bytes);
}

async function readJson(request) {
  if (String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw Object.assign(new Error('Unsupported content type.'), { status: 415, code: 'unsupported_content_type' });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Request body is too large.'), { status: 413, code: 'request_too_large' });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Invalid JSON.'), { status: 400, code: 'invalid_json' }); }
}

export async function startParticipantReadOnlyGatewayServer({ gateway, host = '127.0.0.1', port = 0, allowedHosts = [], getRouteStatus = () => ({ routeState: 'pending' }) } = {}) {
  if (typeof gateway?.dispatch !== 'function' || typeof gateway?.getStatus !== 'function') throw new Error('A read-only participant gateway service is required.');
  if (typeof getRouteStatus !== 'function') throw new Error('Participant gateway route status is required.');
  if (!LOOPBACKS.has(host)) throw new Error('The participant gateway may bind only to a loopback address.');
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) throw new Error('The participant gateway port is invalid.');
  let allowed = normalizedAllowedHosts(allowedHosts);
  let localHostHeader = null;

  const server = http.createServer(async (request, response) => {
    const requestHost = String(request.headers.host || '').toLowerCase();
    if (requestHost !== localHostHeader && !allowed.has(requestHost)) { send(response, 421, { error: 'unexpected_host' }); return; }
    const origin = request.headers.origin;
    if (origin) { send(response, 403, { error: 'browser_origin_not_allowed' }); return; }
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    let body = null;
    if (request.method === 'POST') {
      try { body = await readJson(request); }
      catch (error) { send(response, error.status || 400, { error: error.code || 'invalid_request' }); return; }
    }
    const outcome = await gateway.dispatch({ method: request.method, pathname: url.pathname, headers: request.headers, body,
      clientKey: request.socket.remoteAddress || 'unknown' });
    send(response, outcome.status, outcome.body, outcome.allow ? { allow: outcome.allow } : {});
  });
  server.maxHeadersCount = 32;
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.on('clientError', (_error, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => { server.removeListener('error', reject); resolve(); });
  });
  const address = server.address();
  const boundHost = address.family === 'IPv6' ? '[::1]' : '127.0.0.1';
  localHostHeader = `${boundHost}:${address.port}`.toLowerCase();
  return Object.freeze({
    address,
    baseUrl: `http://${boundHost}:${address.port}`,
    getStatus: () => {
      let route;
      try { route = getRouteStatus(); } catch { route = null; }
      return Object.freeze({ ...gateway.getStatus(), ...(route || { routeState: 'pending' }), port: address.port });
    },
    setAllowedHosts: (hosts) => { allowed = normalizedAllowedHosts(hosts); },
    close: async () => {
      gateway.close?.();
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    },
  });
}
