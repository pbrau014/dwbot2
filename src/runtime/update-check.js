const RELEASES_ENDPOINT = 'https://api.github.com/repos/pbrau014/dwbot2/releases/latest';
const RELEASES_PAGE = 'https://github.com/pbrau014/dwbot2/releases';
const CACHE_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 3000;
const MAX_RELEASE_RESPONSE_BYTES = 16 * 1024 * 1024;

const BETA_RELEASES_ENDPOINT = 'https://api.github.com/repos/pbrau014/dwbot2/releases?per_page=100';

async function readReleaseJson(response) {
  // Native fetch streams the decoded response, so the cap also covers compressed bodies.
  if (typeof response.body?.getReader !== 'function') return response.json();
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const parts = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array) || value.byteLength > MAX_RELEASE_RESPONSE_BYTES - total) {
        throw new Error('release_response_invalid_or_oversized');
      }
      total += value.byteLength;
      if (value.byteLength) parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    return JSON.parse(parts.join(''));
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function parseVersion(value) {
  if (typeof value !== 'string') return null;
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(beta|rc)\.(0|[1-9]\d*))?$/.exec(value.trim());
  if (!match) return null;
  const parts = [...match.slice(1, 4).map(Number), match[4] === 'beta' ? 0 : match[4] === 'rc' ? 1 : 2, Number(match[5] || 0)];
  return parts.every(Number.isSafeInteger) ? { version: value.trim().replace(/^v/, ''), parts } : null;
}

function compareVersions(left, right) {
  for (let index = 0; index < left.parts.length; index += 1) {
    if (left.parts[index] !== right.parts[index]) return left.parts[index] > right.parts[index] ? 1 : -1;
  }
  return 0;
}

function selectRelease(payload, releaseChannel) {
  const candidates = releaseChannel === 'beta' ? payload : [payload];
  if (!Array.isArray(candidates) || candidates.length > 100) return null;
  let selected = null;
  for (const release of candidates) {
    if (!release || release.draft === true) continue;
    const parsed = parseVersion(release.tag_name);
    if (!parsed) continue;
    const prerelease = parsed.parts[3] !== 2;
    if (releaseChannel === 'stable' && (prerelease || release.prerelease === true)) continue;
    if (releaseChannel === 'beta' && prerelease !== (release.prerelease === true)) continue;
    if (!selected || compareVersions(parsed, selected) > 0) selected = parsed;
  }
  return selected;
}

export function createUpdateCheckService({ currentVersion, releaseChannel = 'stable', fetchImpl = globalThis.fetch, clock = () => Date.now(), cacheMs = CACHE_MS } = {}) {
  if (!['stable', 'beta'].includes(releaseChannel)) throw new TypeError('Invalid release channel.');
  const current = parseVersion(currentVersion);
  if (!current || typeof fetchImpl !== 'function' || typeof clock !== 'function' ||
      !Number.isSafeInteger(cacheMs) || cacheMs < 0 || cacheMs > 24 * 60 * 60 * 1000) {
    throw new TypeError('A valid application version, fetch implementation, and bounded update cache are required.');
  }
  let cached = null;
  let cachedAt = 0;
  let inFlight = null;
  async function check({ force = false } = {}) {
    const now = clock();
    if (!Number.isFinite(now)) throw new Error('Update check clock is invalid.');
    if (!force && cached && now >= cachedAt && now - cachedAt < cacheMs) return cached;
    if (inFlight) return inFlight;
    inFlight = (async () => {
      const controller = new AbortController();
      let timer;
      const deadline = new Promise((_resolve, reject) => {
        timer = setTimeout(() => {
          const error = new Error('release_lookup_timed_out');
          reject(error);
          controller.abort(error);
        }, TIMEOUT_MS);
      });
      try {
        const request = (async () => {
          const response = await fetchImpl(releaseChannel === 'beta' ? BETA_RELEASES_ENDPOINT : RELEASES_ENDPOINT, {
            method: 'GET', redirect: 'error', signal: controller.signal,
            headers: { accept: 'application/vnd.github+json', 'user-agent': 'DWBOT-update-check' },
          });
          if (!response.ok) throw new Error('release_lookup_failed');
          return readReleaseJson(response);
        })();
        const release = await Promise.race([deadline, request]);
        const selected = selectRelease(release, releaseChannel);
        if (!selected) throw new Error('release_version_invalid');
        const result = Object.freeze({
          state: compareVersions(selected, current) > 0 ? 'update_available' : 'current',
          currentVersion,
          latestVersion: selected.version,
          releasesUrl: RELEASES_PAGE,
          checkedAt: new Date(now).toISOString(),
        });
        cached = result;
        cachedAt = now;
        return result;
      } catch {
        const result = Object.freeze({ state: 'unavailable', currentVersion, latestVersion: null, releasesUrl: RELEASES_PAGE, checkedAt: new Date(now).toISOString() });
        cached = result;
        cachedAt = now;
        return result;
      } finally {
        clearTimeout(timer);
        inFlight = null;
      }
    })();
    return inFlight;
  }
  return Object.freeze({ check, clearCache() { cached = null; cachedAt = 0; } });
}
