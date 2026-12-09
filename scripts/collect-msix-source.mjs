import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { lstat, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ledgerPath = fileURLToPath(new URL('../third-party/source-materials/provenance.json', import.meta.url));
const MAX_BYTES = 512 * 1024 * 1024;

function validatePin(pin) {
  if (!pin || typeof pin.name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{1,150}\.tar\.(?:gz|xz|bz2)$/.test(pin.name) ||
      typeof pin.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(pin.sha256)) throw new Error('Invalid upstream source archive pin.');
  const url = new URL(pin.url);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Source archive pin must be HTTPS.');
  return url;
}

async function download(pin, directory) {
  let url = validatePin(pin);
  const signal = AbortSignal.timeout(240000);
  let response;
  for (let redirects = 0; redirects <= 8; redirects++) {
    response = await fetch(url, { redirect: 'manual', signal, headers: { 'User-Agent': 'DWBOT-source-compliance' } });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    await response.body?.cancel();
    if (!location || redirects === 8) throw new Error('Invalid source archive redirect.');
    url = new URL(location, url);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Unsafe source archive redirect.');
  }
  if (!response.ok || !response.body) { await response.body?.cancel(); throw new Error('Source archive HTTP status ' + response.status + ': ' + pin.name); }
  const hash = createHash('sha256');
  let bytes = 0;
  const counter = new Transform({ transform(chunk, encoding, callback) {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) return callback(new Error('Source archive size limit exceeded.'));
    hash.update(chunk);
    callback(null, chunk);
  } });
  await pipeline(Readable.fromWeb(response.body), counter, createWriteStream(path.join(directory, pin.name), { flags: 'wx', mode: 0o600 }), { signal });
  const digest = hash.digest('hex');
  if (!bytes || digest !== pin.sha256) throw new Error('Source archive SHA-256 mismatch: ' + pin.name);
  return { name: pin.name, upstreamUrl: pin.url, bytes, sha256: digest };
}

export async function collectPinnedSources(outputDirectory) {
  if (typeof outputDirectory !== 'string' || !path.isAbsolute(outputDirectory)) throw new Error('An absolute new source archive output directory is required.');
  const output = path.resolve(outputDirectory), parent = path.dirname(output);
  const info = await lstat(parent);
  if (output === parent || !info.isDirectory() || info.isSymbolicLink() || path.normalize(await realpath(parent)) !== parent) throw new Error('Physical source archive output parent required.');
  const ledgerBytes = await readFile(ledgerPath);
  const ledger = JSON.parse(ledgerBytes.toString('utf8'));
  const pins = ledger.upstreamRecipeArchivePins;
  if (!Array.isArray(pins) || !pins.length || pins.length > 100 || new Set(pins.map(pin => pin.name.toLowerCase())).size !== pins.length) throw new Error('Invalid or duplicate upstream source archive pins.');
  for (const pin of pins) validatePin(pin);
  await mkdir(output, { mode: 0o700 });
  let completed = false;
  try {
    const verified = [];
    for (const pin of pins) {
      verified.push(await download(pin, output));
      console.log('Verified source archive: ' + pin.name);
    }
    const receipt = { schemaVersion: 1, sourceRevision: process.env.GITHUB_SHA ?? null, provenanceLedgerSha256: createHash('sha256').update(ledgerBytes).digest('hex'), files: verified, completeCorrespondingSource: false, legalReviewVerified: false };
    await writeFile(path.join(output, 'SOURCE-COLLECTION-RECEIPT.json'), JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' });
    completed = true;
    return receipt;
  } finally { if (!completed) await rm(output, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3 || !process.argv[2].startsWith('--output=')) throw new Error('Use --output=<absolute-new-directory>.');
    const result = await collectPinnedSources(process.argv[2].slice('--output='.length));
    console.log(JSON.stringify({ archiveCount: result.files.length, completeCorrespondingSource: false }));
  } catch (error) {
    console.error('Source collection rejected: ' + String(error?.message ?? 'Unknown error'));
    process.exitCode = 1;
  }
}
