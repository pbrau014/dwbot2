import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const PORT_FILE = 'participant-gateway-port.json';

export async function loadOrCreateParticipantGatewayPort({ dataDir, choosePort = () => randomInt(42_000, 62_000) } = {}) {
  if (typeof dataDir !== 'string' || !dataDir.trim()) throw new Error('A DWBOT data directory is required.');
  const filePath = path.join(dataDir, PORT_FILE);
  try {
    const value = JSON.parse(await readFile(filePath, 'utf8'));
    if (value?.schemaVersion !== 1 || !Number.isInteger(value.port) || value.port < 42_000 || value.port > 61_999) {
      throw new Error('The saved participant gateway port configuration is invalid.');
    }
    return value.port;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  const port = choosePort();
  if (!Number.isInteger(port) || port < 42_000 || port > 61_999) throw new Error('The selected participant gateway port is invalid.');
  await writeFile(filePath, JSON.stringify({ schemaVersion: 1, port }), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  return port;
}
