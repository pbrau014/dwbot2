import path from 'node:path';
import { startLocalServer } from './http-server.js';
import { openDefaultBrowser, startDWBOTWithBrowser } from './launcher.js';
import { createRuntimeCredentialStore } from './runtime-credential-store.js';
import { resolveDataDirectory } from '../persistence/database.js';
import { requestOwnerInterfaceActivation } from './owner-interface-activation.js';
import { createRotatingLogWriter } from './rotating-log-writer.js';

const originalStdoutWrite = process.stdout.write.bind(process.stdout);
const originalStderrWrite = process.stderr.write.bind(process.stderr);
const runtimeLogWriters = [];

async function enableRotatingConsoleLogs() {
  const logDirectory = process.env.DWBOT_LOG_DIRECTORY;
  if (!logDirectory || !path.isAbsolute(logDirectory)) return;
  const stdout = await createRotatingLogWriter({ directory: logDirectory, fileName: 'startup.log' });
  const stderr = await createRotatingLogWriter({ directory: logDirectory, fileName: 'startup-errors.log' });
  runtimeLogWriters.push(stdout, stderr);
  stdout.stream.on('error', () => originalStderrWrite('DWBOT could not write its bounded startup log.\n'));
  stderr.stream.on('error', () => originalStderrWrite('DWBOT could not write its bounded error log.\n'));
  process.stdout.write = (...args) => stdout.stream.write(...args);
  process.stderr.write = (...args) => stderr.stream.write(...args);
}

async function closeRotatingConsoleLogs() {
  await Promise.all(runtimeLogWriters.map((writer) => writer.close().catch(() => {})));
  process.stdout.write = originalStdoutWrite;
  process.stderr.write = originalStderrWrite;
}

async function startNewOwnerInstance() {
  const syntheticMode = process.env.DWBOT_TEST_MODE === '1';
  const credentialStore = createRuntimeCredentialStore({ env: process.env });
  let app;
  let stopping = false;

  async function stop() {
    if (stopping) return;
    stopping = true;
    try {
      await app?.close();
    } catch (error) {
      console.error('DWBOT could not shut down every service cleanly.', error?.code || error?.name || 'shutdown_error');
      process.exitCode = 1;
    } finally {
      await closeRotatingConsoleLogs();
    }
  }

  app = await startDWBOTWithBrowser({
    startServer: () => startLocalServer({
      trackSessionLifecycle: true,
      publicationCredentialStore: credentialStore,
      credentialStore,
      openOwnerInterface: (url) => openDefaultBrowser(url),
      requestOwnerShutdown: () => { setImmediate(() => { void stop(); }); },
    }),
    openBrowser: (url) => openDefaultBrowser(url),
  });

  console.log('Image recognition and all OCR readers/providers remain on indefinite hold. OCR provider credentials are not queried, configured, or called. Screenshots are supporting evidence only.');
  console.log('Local data backups are written every six hours; DWBOT checks their presence and age, and retains up to five verified bundles.');
  if (syntheticMode) console.log('Synthetic test mode: Windows Credential Manager is not read; credentials exist only in process memory.');
  console.log('Use the installed Stop DWBOT shortcut to close the local service safely, or press Ctrl+C in this window.');
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

await enableRotatingConsoleLogs();
const activation = await requestOwnerInterfaceActivation({ dataDir: resolveDataDirectory() });
if (activation.state === 'not_running') {
  await startNewOwnerInstance();
} else if (activation.state === 'requested') {
  console.log('DWBOT is already running. Requested that it reopen the owner interface in your default browser.');
} else {
  console.error(activation.state === 'legacy_running'
    ? 'An older DWBOT process is already running and cannot reopen its browser automatically. Stop that copy before updating or restarting DWBOT.'
    : activation.state === 'browser_unavailable'
      ? 'DWBOT is running, but Windows could not open its browser. Check your default browser and try the DWBOT shortcut again.'
      : 'DWBOT is already starting or its local launcher is unavailable. Wait a moment and try the shortcut again. The existing process was left running.');
  process.exitCode = 1;
}
if (activation.state !== 'not_running') await closeRotatingConsoleLogs();
