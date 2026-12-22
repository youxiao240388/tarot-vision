import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sha = (data) => createHash('sha256').update(data).digest('hex');

test('single-file build is reproducible and manifest matches index.html', async () => {
  const a = await build();
  const b = await build();
  assert.equal(a.manifest.sha256, b.manifest.sha256, 'build must be deterministic');
  assert.equal(a.manifestText, b.manifestText);
  const current = await readFile(path.join(root, 'index.html'));
  assert.equal(Buffer.compare(current, a.bytes), 0, 'committed index.html must match source build');
  const manifest = JSON.parse(await readFile(path.join(root, 'build-manifest.json'), 'utf8'));
  assert.deepEqual(manifest, a.manifest);
});

test('release is a single lightweight HTML with V7.2 markers', async () => {
  const html = await readFile(path.join(root, 'index.html'), 'utf8');
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '7.2.0');
  assert.equal(pkg.channel, 'stable');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('Tarot Vision V7.2 (Aurelia)'));
  assert.ok(html.includes('returnHome'));
  assert.ok(html.includes('id="home-btn"'));
  assert.ok(html.includes('id="hand-overlay"'));
  assert.ok(html.includes('readAudioMetadata'));
  assert.ok(html.includes('gallery-filters'));
  assert.ok(html.includes('syncCursorMode'));
  assert.ok(html.includes('native-cursor'));
  assert.ok(html.includes('pointerOverlayIsOpen'));
  assert.ok(!html.includes('__gestureLab'));
  assert.ok(!/<script[^>]+\bsrc=["']https?:/i.test(html), 'no render-blocking remote scripts');
  assert.ok(!html.includes('incompetech.com'), 'no remote BGM dependency');
  assert.ok(Buffer.byteLength(html) < 1_050_000, 'distribution stays under 1.05 MB');
});

test('archived V5.1, V6.0 and V7.0 snapshots remain byte-exact', async () => {
  const expected = {
    'versions/v5.1-clean-divine.html': ['af5d85db00dd16a44ec1e85cbdb0cc01f29bee654ca2b1999dbf07ddeb565353', 60075],
    'versions/v6.0-aurum.html': ['0f0c383b55be50a3a3c9e57f5ad70a6c3a194c1fa12e57130bcac74550e3e290', 790448],
    'versions/v7.0-aurelia.html': ['039a45f42b973027d58213ef5dcbb7436db1cdd0983893cd7bf7f4fea6eb0a43', 869821],
    'versions/v7.1-aurelia.html': ['9857cc80da84e22a4275ccc9d594f53c76b56d00742c2266ae8a6deb97434ffb', 892927],
    'versions/v7.2-aurelia.html': ['543361920cf3900c9b4574c338f06651b8fe5e980abd1f1ccbed586f4dc661c5', 894285]
  };
  for (const [file, [hash, size]] of Object.entries(expected)) {
    const data = await readFile(path.join(root, file));
    assert.equal(data.length, size, file + ' size');
    assert.equal(sha(data), hash, file + ' SHA-256');
  }
});

test('V7.2 release notes and snapshot checksums are present', async () => {
  const sums = await readFile(path.join(root, 'versions/SHA256SUMS.txt'), 'utf8');
  assert.match(sums, /v5\.1-clean-divine\.html/);
  assert.match(sums, /v6\.0-aurum\.html/);
  assert.match(sums, /v7\.0-aurelia\.html/);
  assert.match(sums, /v7\.1-aurelia\.html/);
  assert.match(sums, /v7\.2-aurelia\.html/);
});
