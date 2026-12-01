import test from 'node:test';
import assert from 'node:assert/strict';
import { renderAdminAppealCases } from '../src/ui/admin-appeal-cases-view.js';

class Element {
  constructor(tagName) { this.tagName = tagName; this.children = []; this.listeners = new Map(); this.attributes = new Map(); this.disabled = false; this.value = ''; }
  append(...nodes) { this.children.push(...nodes); }
  add(option) { this.children.push(option); }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  set textContent(value) { this._textContent = String(value); this.children = []; }
  get textContent() { return [this._textContent || '', ...this.children.map((child) => child.textContent || '')].join(''); }
  find(predicate) { if (predicate(this)) return this; for (const child of this.children) { const found = child.find?.(predicate); if (found) return found; } return null; }
}

test('reports a saved appeal decision when refreshing the case list fails', async () => {
  const target = new Element('div');
  const document = { createElement: (tag) => new Element(tag), createTextNode: (text) => ({ textContent: String(text) }) };
  renderAdminAppealCases(target, [{ appealId: 'appeal-1', eventId: 'event-1', participantId: 'participant-1', reference: 'ref-1', receivedAt: '2026-11-01', deadlineAt: null, details: 'Review request', notificationStatus: 'pending', status: 'received' }], {
    document,
    requestJson: async () => ({ status: 'upheld' }),
    onSaved: async () => { throw new Error('refresh failed'); },
  });
  const form = target.find((node) => node.tagName === 'form');
  form.find((node) => node.tagName === 'select').value = 'upheld';
  form.find((node) => node.tagName === 'textarea').value = 'Evidence supports the appeal.';
  form.find((node) => node.tagName === 'input').checked = true;
  await form.listeners.get('submit')({ preventDefault() {} });
  assert.match(form.textContent, /Appeal upheld/);
  assert.match(form.textContent, /decision was saved, but the case list could not refresh/);
  assert.equal(form.find((node) => node.tagName === 'button').disabled, true);
});
