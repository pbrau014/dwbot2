import path from 'node:path';
import { startParticipantViewer } from '../participant-viewer/server.js';
import { bindParticipantViewerWithFallback } from '../participant-viewer/stable-origin-port.js';

export async function startParticipantViewerWithReplay({ preferredPort, config, initialSignedUpdateEnvelope = null,
  eventProfileStore, diagnosticsLogWriter = null, dataDirectory, startViewer = startParticipantViewer,
  bindWithFallback = bindParticipantViewerWithFallback } = {}) {
  if (!Number.isSafeInteger(preferredPort) || preferredPort < 0 || preferredPort > 65_535) throw new Error('Participant Viewer port is invalid.');
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Participant Viewer configuration is invalid.');
  if (!eventProfileStore || typeof eventProfileStore.list !== 'function') throw new Error('Participant Viewer profile store is invalid.');
  if (typeof dataDirectory !== 'string' || !path.isAbsolute(dataDirectory)) throw new Error('Participant Viewer data directory must be absolute.');
  if (typeof startViewer !== 'function' || typeof bindWithFallback !== 'function') throw new Error('Participant Viewer startup functions are invalid.');

  const replayOutboxDirectory = path.join(path.resolve(dataDirectory), 'replay-outbox');
  return bindWithFallback(preferredPort, (port) => startViewer({ ...config, initialSignedUpdateEnvelope,
    eventProfileStore, port, diagnosticsLogWriter, includeTraceDiagnostics: true, replayOutboxDirectory }));
}
