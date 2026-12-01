import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquireInstanceLock } from '../src/runtime/instance-lock.js';
import { startLocalServer } from '../src/runtime/http-server.js';

const activation = await import('../src/runtime/owner-interface-activation.js').catch(() => ({}));

test('a second launch reopens the running owner interface without exposing its launch URL', async () => {
  assert.equal(typeof activation.startOwnerInterfaceActivation, 'function', 'running instance must provide browser reactivation');
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-reactivate-'));
  const lock = acquireInstanceLock(dataDir);
  let opened = 0;
  let listener;
  try {
    listener = await activation.startOwnerInterfaceActivation({ dataDir, lock, openInterface: async () => { opened++; } });
    const result = await activation.requestOwnerInterfaceActivation({ dataDir });
    assert.deepEqual(result, { state: 'requested' });
    assert.equal(opened, 1);
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'requested' });
    assert.equal(opened, 1, 'rapid repeat clicks should not open duplicate windows');
    assert.equal(JSON.stringify(result).includes('launch='), false);
    assert.equal((await fs.readFile(lock.lockPath, 'utf8')).includes('launch='), false);
    assert.equal(JSON.parse(await fs.readFile(lock.lockPath, 'utf8')).pid, process.pid);
  } finally { await listener?.close(); lock.release(); await fs.rm(dataDir, { recursive: true, force: true }); }
});

test('the real startup entry reopens an existing local service and exits without creating another instance', async () => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-entry-reactivate-'));
  let browserRequests = 0;
  let requestedLaunchUrl = null;
  const app = await startLocalServer({ dataDir, openOwnerInterface: async url => { requestedLaunchUrl = url; browserRequests++; } });
  try {
    const child = spawn(process.execPath, ['src/runtime/start.js'], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, DWBOT_DATA_DIR: dataDir, DWBOT_TEST_MODE: '1', DWBOT_BACKUP_DESTINATION: path.join(dataDir, 'unused-backup') },
      stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    const timer = setTimeout(() => child.kill(), 10000);
    const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
    clearTimeout(timer);
    assert.equal(code, 0, `${output}\nBrowser callback calls: ${browserRequests}; requested URL: ${requestedLaunchUrl ?? 'none'}; expected URL: ${app.launchUrl}`);
    assert.match(output, /already running.*reopen/);
    assert.doesNotMatch(output, /launch=[a-f0-9]{64}|credential status|backup credential status/);
    assert.equal(browserRequests, 1);
    assert.match(requestedLaunchUrl, /^http:\/\/127\.0\.0\.1:\d+\/#launch=[a-f0-9]{64}$/);
    assert.equal(JSON.parse(await fs.readFile(path.join(dataDir, 'run/dwbot-instance.json'), 'utf8')).pid, process.pid);
    assert.equal((await fetch(app.origin + '/api/health')).status, 200);
  } finally { await app.close(); await fs.rm(dataDir, { recursive: true, force: true }); }
});

test('activation distinguishes absent, stale, legacy, and temporarily unavailable running instances', async () => {
  assert.equal(typeof activation.requestOwnerInterfaceActivation, 'function');
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-reactivate-state-'));
  try {
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'not_running' });
    await fs.mkdir(path.join(dataDir, 'run'));
    const lockPath = path.join(dataDir, 'run/dwbot-instance.json');
    await fs.writeFile(lockPath, JSON.stringify({ pid: process.pid, instanceId: 'legacy' }));
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'legacy_running' });
    await fs.writeFile(lockPath, JSON.stringify({ pid: 999999999, instanceId: 'stale' }));
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'not_running' });
    await fs.writeFile(lockPath, JSON.stringify({ pid: process.pid, instanceId: '00000000-0000-4000-8000-000000000000', activationSecret: '0'.repeat(64) }));
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'unavailable' });
    await fs.writeFile(lockPath, '{broken');
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'unavailable' });
  } finally { await fs.rm(dataDir, { recursive: true, force: true }); }
});

test('wrong activation proof and arbitrary commands cannot open the browser; browser failures preserve the instance', async () => {
  assert.equal(typeof activation.startOwnerInterfaceActivation, 'function');
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-reactivate-proof-'));
  const lock = acquireInstanceLock(dataDir);
  let calls = 0;
  let listener;
  try {
    listener = await activation.startOwnerInterfaceActivation({ dataDir, lock, openInterface: async () => { calls++; throw new Error('private browser detail'); } });
    const send = payload => new Promise((resolve, reject) => {
      const socket = net.connect(activation.ownerActivationEndpoint(dataDir, lock.instanceId));
      let result = '';
      socket.on('error', reject);
      socket.on('connect', () => socket.write(JSON.stringify(payload) + '\n'));
      socket.on('data', chunk => { result += chunk; });
      socket.on('end', () => resolve(JSON.parse(result)));
    });
    assert.deepEqual(await send({ action: 'open-owner-interface', secret: 'a'.repeat(64) }), { state: 'denied' });
    assert.deepEqual(await send({ action: 'run-command', secret: lock.activationSecret }), { state: 'denied' });
    assert.deepEqual(await send({ action: 'open-owner-interface', secret: lock.activationSecret, url: 'https://example.com' }), { state: 'denied' });
    assert.deepEqual(await send({ action: 'open-owner-interface', secret: lock.activationSecret, url: 'x'.repeat(512) }), { state: 'denied' });
    assert.equal(calls, 0);
    assert.deepEqual(await activation.requestOwnerInterfaceActivation({ dataDir }), { state: 'browser_unavailable' });
    assert.equal(calls, 1);
    assert.equal(JSON.parse(await fs.readFile(lock.lockPath, 'utf8')).pid, process.pid);
  } finally { await listener?.close(); lock.release(); await fs.rm(dataDir, { recursive: true, force: true }); }
});

test('the stop shortcut requests graceful shutdown only through the instance-bound IPC action', async () => {
  assert.equal(typeof activation.requestOwnerInstanceStop, 'function');
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-stop-owner-'));
  const lock = acquireInstanceLock(dataDir);
  let shutdowns = 0;
  let listener;
  try {
    listener = await activation.startOwnerInterfaceActivation({
      dataDir, lock, openInterface: async () => {}, requestShutdown: () => { shutdowns += 1; },
    });
    const send = payload => new Promise((resolve, reject) => {
      const socket = net.connect(activation.ownerActivationEndpoint(dataDir, lock.instanceId));
      let result = '';
      socket.on('error', reject);
      socket.on('connect', () => socket.write(JSON.stringify(payload) + '\n'));
      socket.on('data', chunk => { result += chunk; });
      socket.on('end', () => resolve(JSON.parse(result)));
    });
    assert.deepEqual(await send({ action: 'stop-owner-instance', secret: 'a'.repeat(64) }), { state: 'denied' });
    assert.deepEqual(await send({ action: 'stop-owner-instance', secret: lock.activationSecret, command: 'taskkill' }), { state: 'denied' });
    assert.equal(shutdowns, 0);
    assert.deepEqual(await activation.requestOwnerInstanceStop({ dataDir }), { state: 'stop_requested' });
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(shutdowns, 1);
    assert.equal(JSON.parse(await fs.readFile(lock.lockPath, 'utf8')).pid, process.pid, 'IPC requests shutdown; it never terminates the process itself');
  } finally { await listener?.close(); lock.release(); await fs.rm(dataDir, { recursive: true, force: true }); }
});

test('the stop action closes the owner service and releases its instance record gracefully', async () => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dwbot-stop-service-'));
  let app;
  let shutdownResolve;
  const shutdown = new Promise(resolve => { shutdownResolve = resolve; });
  try {
    app = await startLocalServer({
      dataDir,
      env: { DWBOT_TEST_MODE: '1', DWBOT_BACKUP_DESTINATION: path.join(dataDir, 'unused-backup') },
      openOwnerInterface: async () => {},
      requestOwnerShutdown: () => { setImmediate(async () => { await app.close(); shutdownResolve(); }); },
    });
    assert.equal((await fetch(app.origin + '/api/health')).status, 200);
    assert.deepEqual(await activation.requestOwnerInstanceStop({ dataDir }), { state: 'stop_requested' });
    await Promise.race([shutdown, new Promise((_, reject) => setTimeout(() => reject(new Error('graceful stop timed out')), 3000))]);
    await assert.rejects(fetch(app.origin + '/api/health'));
    await assert.rejects(fs.stat(path.join(dataDir, 'run', 'dwbot-instance.json')), { code: 'ENOENT' });
  } finally { await app?.close(); await fs.rm(dataDir, { recursive: true, force: true }); }
});
