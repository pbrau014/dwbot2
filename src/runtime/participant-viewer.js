import { startParticipantViewer } from '../participant-viewer/server.js';
import { openDefaultBrowser } from './launcher.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadParticipantViewerPackageConfig, resolveParticipantViewerConfigPath } from '../participant-viewer/package-config.js';
import { createParticipantEventProfileStore, resolveParticipantEventProfileDataDirectory } from '../participant-viewer/event-profile-store.js';

const runtimeDirectory = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(runtimeDirectory, '../..');
const configPath = resolveParticipantViewerConfigPath({ runtimeDirectory, override: process.env.DWBOT_PARTICIPANT_CONFIG_PATH || null });
const config = await loadParticipantViewerPackageConfig({ configPath });
const eventProfileStore = createParticipantEventProfileStore({ dataDirectory: resolveParticipantEventProfileDataDirectory() });
let initialSignedUpdateEnvelope = null;
try { initialSignedUpdateEnvelope = JSON.parse(await (await import('node:fs/promises')).readFile(path.join(packageRoot, 'initial-signed-update.json'), 'utf8')); }
catch (error) { if (error?.code !== 'ENOENT') throw new Error('The participant package initial update is unreadable.'); }
const app = await startParticipantViewer({ ...config, initialSignedUpdateEnvelope, eventProfileStore });
await openDefaultBrowser(app.launchUrl);
console.log('DWBOT Participant Viewer is running on this computer at ' + app.url);
console.log('The viewer is read-only. It refreshes through an organizer-configured gateway or imports signed update files or text from Discord.');
console.log('Press Ctrl+C to close the viewer and clear its in-memory session.');
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await app.close();
  process.exit(0);
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
