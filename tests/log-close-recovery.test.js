import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRotatingLogWriter } from '../src/runtime/rotating-log-writer.js';

test('concurrent log closes wait for buffered writes and the same completed stream', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-log-close-'));
  try {
    const logger = await createRotatingLogWriter({ directory, fileName: 'startup.log' });
    const value = 'pending log\n'.repeat(3000);
    logger.stream.write(value);
    const first = logger.close();
    await logger.close();
    assert.equal(logger.stream.writableFinished, true);
    assert.equal(await fs.readFile(path.join(directory, 'startup.log'), 'utf8'), value);
    await first;
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
