import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fetchWithTimeout } from '../src/ui/fetch-with-timeout.js';
import { createRotatingLogWriter } from '../src/runtime/rotating-log-writer.js';

test('a fetch that ignores abort still settles at the deadline', { timeout: 500 }, async () => {
  await assert.rejects(fetchWithTimeout(() => new Promise(() => {}), '/api/test', {}, 10), { code: 'request_timed_out' });
});
test('a pre-cancelled fetch never starts', { timeout: 500 }, async () => {
  const caller = new AbortController();
  const reason = new Error('cancelled');
  caller.abort(reason);
  let calls = 0;
  await assert.rejects(fetchWithTimeout(async () => { calls++; return {}; }, '/api/test', { signal: caller.signal }, 100), error => error === reason);
  assert.equal(calls, 0);
});
test('caller cancellation settles even when fetch ignores its signal', { timeout: 500 }, async () => {
  const caller = new AbortController();
  const reason = new Error('cancelled');
  const result = fetchWithTimeout(() => new Promise(() => {}), '/api/test', { signal: caller.signal }, 100);
  caller.abort(reason);
  await assert.rejects(result, error => error === reason);
});
test('single-file log rotation actually enforces the byte cap including an oversized preexisting log', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-reliability-'));
  try {
    const file = path.join(directory, 'startup.log');
    await fs.writeFile(file, Buffer.alloc(1500, 97));
    const logger = await createRotatingLogWriter({ directory, fileName: 'startup.log', maxBytes: 1024, fileCount: 1 });
    try {
      assert.ok((await fs.stat(file)).size <= 1024);
      for (const value of ['b','c']) await new Promise((resolve, reject) => logger.stream.write(value.repeat(700), error => error ? reject(error) : resolve()));
    } finally { await logger.close(); }
    assert.deepEqual(await fs.readdir(directory), ['startup.log']);
    assert.equal(await fs.readFile(file, 'utf8'), 'c'.repeat(700));
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
