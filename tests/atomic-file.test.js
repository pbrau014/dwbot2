import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { writeFileAtomically } from '../src/persistence/atomic-file.js';

test('atomic file writes replace only after the complete new file is ready', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-atomic-write-'));
  const target = path.join(directory, 'settings.json');
  try {
    await fs.writeFile(target, 'old settings');
    await writeFileAtomically(target, 'new settings');
    assert.equal(await fs.readFile(target, 'utf8'), 'new settings');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('atomic create-only writes do not overwrite a file created by a concurrent writer', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-atomic-create-'));
  const target = path.join(directory, 'settings.json');
  try {
    await writeFileAtomically(target, 'first value', { replace: false });
    await assert.rejects(writeFileAtomically(target, 'second value', { replace: false }), { code: 'EEXIST' });
    assert.equal(await fs.readFile(target, 'utf8'), 'first value');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
