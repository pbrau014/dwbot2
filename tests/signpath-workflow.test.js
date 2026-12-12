import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('SignPath candidate workflow pins every third-party action to a reviewed commit', async () => {
  const workflow = await readFile(new URL('../.github/workflows/release-signpath.yml', import.meta.url), 'utf8');
  const rebuild = './.github/workflows/collect-msix-source.yml';
  const source = await readFile(new URL('../.github/workflows/collect-msix-source.yml', import.meta.url), 'utf8');
  const references = (text) => [...text.matchAll(/^[ \t]*(?:-[ \t]+)?uses:[ \t]+([^\s#]+)/gm)].map((match) => match[1]);
  const reviewed = [
    'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
    'actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1',
    'actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0',
    'actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333',
    'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
  ];
  assert.deepEqual(references(workflow).sort(), [rebuild, ...reviewed].sort());
  assert.deepEqual(new Set(references(source)), new Set(reviewed));
  assert.match(workflow, /persist-credentials:\s*false/);
  assert.match(workflow, /Upload unsigned candidate for SignPath setup\/review/);
  assert.match(workflow, /No signing request is submitted by this preparatory workflow/);
});
