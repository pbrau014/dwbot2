import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeParticipantDiagnosticEvents, resolveParticipantDiagnosticsLogDirectory } from '../src/participant-viewer/diagnostics-log.js';

test('diagnostics log location is under local app data and accepts only safe absolute roots', () => {
  assert.equal(resolveParticipantDiagnosticsLogDirectory({ env: { LOCALAPPDATA: 'C:\\Users\\synthetic\\AppData\\Local' }, homeDirectory: 'C:\\Users\\fallback' }), 'C:\\Users\\synthetic\\AppData\\Local\\dwbot2\\logs');
  assert.match(resolveParticipantDiagnosticsLogDirectory({ env: { LOCALAPPDATA: 'relative' }, homeDirectory: 'C:\\Users\\fallback' }), /AppData\\Local\\dwbot2\\logs$/);
});

test('diagnostics sanitizer omits raw fields, invalid timestamps, unknown events, and old records', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const events = sanitizeParticipantDiagnosticEvents([
    JSON.stringify({ timestamp: new Date(now).toISOString(), event: 'page_error', errorName: 'TypeError', message: 'secret', path: 'C:\\Users\\private' }),
    JSON.stringify({ timestamp: new Date(now).toISOString(), event: 'page_error', errorName: 'EvilError' }),
    JSON.stringify({ timestamp: 'bad', event: 'offline' }),
    JSON.stringify({ timestamp: new Date(now - 8 * 24 * 60 * 60 * 1000).toISOString(), event: 'online' }),
    '{broken json',
  ], { now });
  assert.deepEqual(events, [{ timestamp: new Date(now).toISOString(), event: 'page_error', errorName: 'TypeError' }]);
  assert.equal(JSON.stringify(events).includes('secret'), false);
});
