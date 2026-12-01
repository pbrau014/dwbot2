import test from 'node:test';
import assert from 'node:assert/strict';
import { startParticipantReadOnlyGatewayServer } from '../src/runtime/participant-read-only-gateway-server.js';

const gateway = { dispatch: async () => ({ status: 200, body: { state: 'ready' } }), getStatus: () => ({ state: 'ready' }), close() {} };

test('participant gateway refuses non-loopback binds before opening a listener', async () => {
  await assert.rejects(startParticipantReadOnlyGatewayServer({ gateway, host: '0.0.0.0', port: 0 }), /loopback/);
  await assert.rejects(startParticipantReadOnlyGatewayServer({ gateway, host: '192.168.1.20', port: 54432 }), /loopback/);
});

test('participant gateway validates its port without opening a listener', async () => {
  await assert.rejects(startParticipantReadOnlyGatewayServer({ gateway, port: 65536 }), /port is invalid/);
});

test('participant gateway accepts only explicit exact hosts for a proxied route', async () => {
  await assert.rejects(startParticipantReadOnlyGatewayServer({ gateway, allowedHosts: ['*'] }), /allowed host is invalid/);
  await assert.rejects(startParticipantReadOnlyGatewayServer({ gateway, allowedHosts: ['good.example', 'good.example'] }), /must be unique/);
});
