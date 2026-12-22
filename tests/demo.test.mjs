import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sha = (data) => createHash('sha256').update(data).digest('hex');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

test('demo build is deterministic and matches committed single file + manifest', async () => {
  const a = await build();
  const b = await build();
  assert.equal(a.manifest.sha256, b.manifest.sha256);
  const current = await readFile(path.join(root, 'index.html'));
  const archived = await readFile(path.join(root, pkg.releaseAsset));
  assert.equal(Buffer.compare(current, a.bytes), 0);
  assert.equal(Buffer.compare(archived, a.bytes), 0, 'demo release asset must equal built index');
  assert.deepEqual(JSON.parse(await readFile(path.join(root, 'build-manifest.json'), 'utf8')), a.manifest);
  assert.equal(a.manifest.channel, 'experimental');
  assert.equal(a.manifest.version, '8.0.0-demo.2');
});

test('demo is clearly marked experimental and includes four experiment surfaces', async () => {
  const html = await readFile(path.join(root, 'index.html'), 'utf8');
  assert.equal(pkg.version, '8.0.0-demo.2');
  assert.equal(pkg.channel, 'experimental');
  assert.equal(pkg.releaseTag, 'v8.0-demo.2');
  assert.ok(html.includes('Tarot Vision V8.0-demo.2 (Oracle Lab)'));
  assert.ok(html.includes('TAROT VISION V8.0-DEMO.2 · ORACLE LAB'));
  assert.ok(html.includes('实验 demo，可能舍弃'));
  for (const id of ['oracle-modal', 'deep-modal', 'guided-modal', 'offline-modal', 'oracle-question-input', 'deep-reading-body', 'guided-note', 'offline-file']) {
    assert.ok(html.includes(`id="${id}"`), 'missing #' + id);
  }
  assert.ok(html.includes('ORACLE_SPREADS'));
  assert.ok(html.includes('GUIDED_STORAGE_KEY'));
  assert.ok(html.includes('TarotVisionOfflinePackV8'));
  assert.ok(html.includes('syncCursorMode'));
  assert.ok(html.includes('native-cursor'));
  assert.ok(html.includes('pointerOverlayIsOpen'));
  assert.ok(html.includes('OFFLINE_ART_PACK_MARKER') === false);
  assert.ok(!html.includes('__gestureLab'));
  assert.ok(Buffer.byteLength(html) < 1_100_000, 'demo remains a sub-1.1MB single HTML');
});

test('offline art pack is complete, valid WebP payload for all 78 IDs', async () => {
  const pack = JSON.parse(await readFile(path.join(root, 'demo/tarot-vision-offline-pack-v8.0-demo.1.json'), 'utf8'));
  assert.equal(pack.format, 'tarot-vision-offline-pack');
  assert.equal(pack.count, 78);
  const ids = [];
  for (let i = 0; i < 22; i++) ids.push('ar' + String(i).padStart(2, '0'));
  for (const suit of ['wa', 'cu', 'sw', 'pe']) for (const rank of ['ac','02','03','04','05','06','07','08','09','10','pa','kn','qu','ki']) ids.push(suit + rank);
  assert.equal(ids.length, 78);
  assert.deepEqual(Object.keys(pack.cards).sort(), ids.sort());
  let raw = 0;
  for (const id of ids) {
    const item = pack.cards[id];
    const data = Buffer.from(item.data, 'base64');
    assert.equal(data.length, item.bytes, id + ' bytes');
    assert.equal(sha(data), item.sha256, id + ' sha256');
    assert.equal(data.subarray(0, 4).toString('latin1'), 'RIFF', id + ' RIFF');
    assert.equal(data.subarray(8, 12).toString('latin1'), 'WEBP', id + ' WEBP');
    raw += data.length;
  }
  assert.ok(raw > 3_000_000);
  assert.match(pack.license, /public domain/);
});

test('V7.1 stable archive assets remain intact on the experiment branch', async () => {
  const sums = await readFile(path.join(root, 'versions/SHA256SUMS.txt'), 'utf8');
  for (const file of ['v5.1-clean-divine.html', 'v6.0-aurum.html', 'v7.0-aurelia.html', 'v7.1-aurelia.html']) {
    const m = sums.match(new RegExp('([0-9a-f]{64})  ' + file.replace('.', '\\.')));
    assert.ok(m, 'missing sums entry ' + file);
    assert.equal(sha(await readFile(path.join(root, 'versions', file))), m[1], file);
  }
  assert.match(await readFile(path.join(root, 'CHANGELOG.md'), 'utf8'), /\[v7\.1\]/);
  assert.match(await readFile(path.join(root, 'CHANGELOG.md'), 'utf8'), /\[v8\.0-demo\.1\]/);
});
