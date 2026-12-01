import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeFileAtomically } from '../persistence/atomic-file.js';

const PORT_FILE = 'participant-gateway-port.json';

export async function loadOrCreateParticipantGatewayPort({ dataDir, choosePort = () => randomInt(42_000, 62_000) } = {}) {
  if (typeof dataDir !== 'string' || !dataDir.trim()) throw new Error('A DWBOT data directory is required.');
  const filePath = path.join(dataDir, PORT_FILE);
  async function readPort() {
    const value = JSON.parse(await readFile(filePath, 'utf8'));
    if (value?.schemaVersion !== 1 || !Number.isInteger(value.port) || value.port < 42_000 || value.port > 61_999) {
      throw new Error('The saved participant gateway port configuration is invalid.');
    }
    return value.port;
  }
  try {
    return await readPort();
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  const port = choosePort();
  if (!Number.isInteger(port) || port < 42_000 || port > 61_999) throw new Error('The selected participant gateway port is invalid.');
  try {
    await writeFileAtomically(filePath, JSON.stringify({ schemaVersion: 1, port }), { replace: false });
    return port;
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    return readPort();
  }
}
