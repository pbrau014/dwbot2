import test from 'node:test';
import assert from 'node:assert/strict';
import { readDiscordResponseJson } from '../src/discord/bounded-response.js';

test('oversized Discord response streams are cancelled before buffering the whole body', async () => {
  let pulled = 0;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) { pulled++; controller.enqueue(new Uint8Array(20)); if (pulled === 50) controller.close(); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(readDiscordResponseJson(new Response(body), 32), { code: 'discord_invalid_response', retryable: false });
  assert.equal(cancelled, true);
  assert.ok(pulled < 50);
});
test('split UTF-8 JSON is decoded correctly at the byte limit', async () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ name: '艦⚓' }));
  const body = new ReadableStream({ start(controller) { for (const byte of bytes) controller.enqueue(Uint8Array.of(byte)); controller.close(); } });
  assert.deepEqual(await readDiscordResponseJson(new Response(body), bytes.length), { name: '艦⚓' });
});
test('empty and no-content Discord responses remain null; malformed JSON remains a stable failure', async () => {
  assert.equal(await readDiscordResponseJson(new Response(null, { status: 204 })), null);
  assert.equal(await readDiscordResponseJson(new Response('')), null);
  await assert.rejects(readDiscordResponseJson(new Response('{')), { code: 'discord_invalid_response', retryable: false });
});
test('arrayBuffer-only adapters retain the same byte-limit and parsing contract', async () => {
  const response = { status: 200, arrayBuffer: async () => new TextEncoder().encode('{}').buffer };
  assert.deepEqual(await readDiscordResponseJson(response, 2), {});
  await assert.rejects(readDiscordResponseJson(response, 1), { code: 'discord_invalid_response', retryable: false });
});
