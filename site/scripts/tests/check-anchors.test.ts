import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vite-plus/test';

import { checkAnchors } from '../check-anchors.ts';

it('checks the feedback page exists without treating its form parameters as element IDs', ({ onTestFinished }) => {
  const root = mkdtempSync(join(tmpdir(), 'check-anchors-'));

  onTestFinished(() => rmSync(root, { recursive: true, force: true }));

  const href = '/feedback#page=%2Fdocs%2Fguides%2Fskins';

  writeFileSync(join(root, 'index.html'), `<a href="${href}">Send feedback</a>`);
  expect(checkAnchors(root)).toEqual([{ page: 'index.html', href, reason: 'missing-page' }]);

  writeFileSync(join(root, 'feedback.html'), '<form></form>');
  writeFileSync(join(root, 'index.html'), `<a href="${href}">Send feedback</a><a href="/feedback#missing">Help</a>`);
  expect(checkAnchors(root)).toEqual([{ page: 'index.html', href: '/feedback#missing', reason: 'missing-anchor' }]);
});
