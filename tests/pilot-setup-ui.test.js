import test from 'node:test';
import assert from 'node:assert/strict';
import { mountPilotSetup } from '../src/ui/pilot-setup.js';
import { SINGLE_NIGHT_PILOT_FORMAT } from '../src/domain/four-night-beta.js';

class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.disabled = false; this.attributes = new Map(); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes.set(name, value); }
}

test('keeps setup errors visible without making an unhandled second request', async () => {
  const previous = { document: globalThis.document, history: globalThis.history, FormData: globalThis.FormData };
  const body = { dataset: {} };
  globalThis.document = { body, createElement: (tag) => new Element(tag), createTextNode: (text) => ({ textContent: String(text) }) };
  globalThis.history = { replaceState() {} };
  globalThis.FormData = class { get() { return SINGLE_NIGHT_PILOT_FORMAT; } };
  try {
    const root = new Element('main');
    const calls = [];
    await mountPilotSetup({
      root,
      request: async (url, options) => {
        calls.push([url, options?.method || 'GET']);
        if (url === '/api/setup/pilot' && options?.method !== 'POST') return { revision: 1, draft: {} };
        throw new Error('connection lost');
      },
    });
    const form = root.children.find((node) => node.tagName === 'form');
    assert.equal(typeof form.onsubmit, 'function');
    await form.onsubmit({ preventDefault() {} });
    assert.equal(calls.length, 3, JSON.stringify(calls));
    assert.deepEqual(calls.at(-1), ['/api/setup/pilot', 'POST']);
    const status = root.children.at(-1);
    assert.equal(status.attributes.get('role'), 'alert');
    assert.match(status.textContent, /could not confirm whether this setup choice was saved/i);
    assert.match(status.textContent, /reload saved setup and status/i);
  } finally {
    if (previous.document === undefined) delete globalThis.document; else globalThis.document = previous.document;
    if (previous.history === undefined) delete globalThis.history; else globalThis.history = previous.history;
    globalThis.FormData = previous.FormData;
  }
});
