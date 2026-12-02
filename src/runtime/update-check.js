const RELEASES_ENDPOINT = 'https://api.github.com/repos/pbrau014/dwbot2/releases/latest';
const RELEASES_PAGE = 'https://github.com/pbrau014/dwbot2/releases';
const CACHE_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 3000;

function parseVersion(value) {
  if (typeof value !== 'string') return null;
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value.trim());
  return match ? match.slice(1).map(Number) : null;
}

function isNewer(latest, current) {
  const left = parseVersion(latest);
  const right = parseVersion(current);
  if (!left || !right) return false;
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] > right[index];
  }
  return false;
}

export function createUpdateCheckService({ currentVersion, fetchImpl = globalThis.fetch, clock = () => Date.now(), cacheMs = CACHE_MS } = {}) {
  if (!parseVersion(currentVersion) || typeof fetchImpl !== 'function' || typeof clock !== 'function' ||
      !Number.isSafeInteger(cacheMs) || cacheMs < 0 || cacheMs > 24 * 60 * 60 * 1000) {
    throw new TypeError('A stable application version, fetch implementation, and bounded update cache are required.');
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
          const response = await fetchImpl(RELEASES_ENDPOINT, {
            method: 'GET', redirect: 'error', signal: controller.signal,
            headers: { accept: 'application/vnd.github+json', 'user-agent': 'DWBOT-update-check' },
          });
          if (!response.ok) throw new Error('release_lookup_failed');
          return response.json();
        })();
        const release = await Promise.race([deadline, request]);
        const version = typeof release?.tag_name === 'string' && parseVersion(release.tag_name) ? release.tag_name.replace(/^v/, '') : null;
        if (!version) throw new Error('release_version_invalid');
        const result = Object.freeze({
          state: isNewer(version, currentVersion) ? 'update_available' : 'current',
          currentVersion,
          latestVersion: version,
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
