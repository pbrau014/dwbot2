import path from 'node:path';
import { createRotatingLogWriter } from './rotating-log-writer.js';

const NO_FILE_LOGGING = Object.freeze({ enabled: false, close: async () => {} });

function reportSafely(reportFallback, message) {
  try { reportFallback(message); } catch {}
}

export async function setupRotatingConsoleLogs({
  directory,
  output = process,
  createWriter = createRotatingLogWriter,
  reportFallback = (message) => process.stderr.write(message),
} = {}) {
  if (directory === undefined || directory === null || directory === '') return NO_FILE_LOGGING;
  if (typeof directory !== 'string' || !path.isAbsolute(directory)) {
    reportSafely(reportFallback, 'DWBOT log folder setting must be an absolute path; continuing without file logging.\n');
    return NO_FILE_LOGGING;
  }

  const originalStdoutWrite = output.stdout.write;
  const originalStderrWrite = output.stderr.write;
  const writers = [];
  let stdoutRedirected = false;
  try {
    const stdout = await createWriter({ directory, fileName: 'startup.log' });
    writers.push(stdout);
    const stderr = await createWriter({ directory, fileName: 'startup-errors.log' });
    writers.push(stderr);

    stdout.stream.on('error', () => reportSafely(reportFallback, 'DWBOT could not write its bounded startup log.\n'));
    stderr.stream.on('error', () => reportSafely(reportFallback, 'DWBOT could not write its bounded error log.\n'));
    output.stdout.write = (...args) => stdout.stream.write(...args);
    stdoutRedirected = true;
    output.stderr.write = (...args) => stderr.stream.write(...args);

    let closed = false;
    return Object.freeze({
      enabled: true,
      async close() {
        if (closed) return;
        closed = true;
        await Promise.all(writers.map((writer) => writer.close().catch(() => {})));
        output.stdout.write = originalStdoutWrite;
        output.stderr.write = originalStderrWrite;
      },
    });
  } catch {
    if (stdoutRedirected) output.stdout.write = originalStdoutWrite;
    output.stderr.write = originalStderrWrite;
    await Promise.all(writers.map((writer) => writer.close().catch(() => {})));
    reportSafely(reportFallback, 'DWBOT could not initialize bounded startup logs; continuing without file logging.\n');
    return NO_FILE_LOGGING;
  }
}
