import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packNames, pointAtPacks } from '../scripts/packs.mjs';

test('a pack file name gives its @onderling package; other files are left out', () => {
  const byName = packNames(
    ['onderling-chat-agent-0.3.3.tgz', 'onderling-core-0.1.0.tgz', 'onderling-sdk-1.0.0-beta.2.tgz', 'notes.txt'],
    '/p',
  );
  assert.deepEqual(byName, {
    '@onderling/chat-agent': 'file:/p/onderling-chat-agent-0.3.3.tgz',
    '@onderling/core': 'file:/p/onderling-core-0.1.0.tgz',
    '@onderling/sdk': 'file:/p/onderling-sdk-1.0.0-beta.2.tgz',
  });
});

test('two packs of one package are refused, not one picked', () => {
  assert.throws(() => packNames(['onderling-core-0.1.0.tgz', 'onderling-core-0.2.0.tgz'], '/p'), /two packs/);
});

test('every @onderling dependency points at its pack, every pack is an override, others are untouched', () => {
  const pkg = {
    dependencies: { '@onderling/core': 'file:../canopy-mono/packages/core', zod: '^4.4.3' },
    overrides: { foo: '1.0.0' },
  };
  const byName = { '@onderling/core': 'file:/p/core.tgz', '@onderling/vault': 'file:/p/vault.tgz' };
  const out = pointAtPacks(pkg, byName);
  assert.equal(out.dependencies['@onderling/core'], 'file:/p/core.tgz');
  assert.equal(out.dependencies.zod, '^4.4.3');
  assert.deepEqual(out.overrides, { foo: '1.0.0', ...byName });
  assert.equal(pkg.dependencies['@onderling/core'], 'file:../canopy-mono/packages/core', 'the input is not changed');
});

test('a direct @onderling dependency without a pack is refused by name', () => {
  assert.throws(
    () => pointAtPacks({ dependencies: { '@onderling/transports': 'x' } }, {}),
    /no pack for @onderling\/transports/,
  );
});
