import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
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
  assert.equal(manifest.assets.marseilleCards, 78);
});

test('release is a single self-contained HTML with V8.1 dual-deck + polish markers', async () => {
  const html = await readFile(path.join(root, 'index.html'), 'utf8');
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '8.1.0');
  assert.equal(pkg.channel, 'stable');
  assert.equal(pkg.releaseTag, 'v8.1');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('Tarot Vision V8.1 (Aurelia Duet)'));
  assert.ok(html.includes('TAROT VISION V8.1 · AURELIA DUET'));
  for (const marker of ['returnHome', 'id="home-btn"', 'id="hand-overlay"', 'readAudioMetadata', 'gallery-filters', 'syncCursorMode', 'native-cursor', 'pointerOverlayIsOpen', 'TAROT_DECKS', 'applyDeck', 'createMarseilleBackTexture', 'id="tarot-deck-grid"', 'id="card-style-grid"', 'id="offline-modal"', 'OfflinePack', 'id="gallery-viewer"', 'openGalleryViewer', 'stepGalleryViewer', 'id="game-bgm-select"', 'syncBgmSelectors', 'burn-fate-layer', 'spawnFateRelease', 'installBurnDissolveMaterial', 'BURN_DISSOLVE_GLSL', 'focusCardDissolve', '所卜 · 皆化星尘']) {
    assert.ok(html.includes(marker), 'missing V8 marker: ' + marker);
  }
  assert.ok(!html.includes('/*__MARSEILLE_ART__*/{}'), 'artwork placeholder must be replaced in built file');
  assert.ok(!html.includes('ORACLE LAB') && !html.includes('id="deep-modal"') && !html.includes('id="guided-modal"'), 'discarded ORACLE experiments must not be in V8 stable');
  assert.ok(!html.includes('__gestureLab'));
  assert.ok(!/<script[^>]+\bsrc=["']https?:/i.test(html), 'no render-blocking remote scripts');
  const embedded = html.match(/data:image\/webp;base64,[A-Za-z0-9+/=]+/g) || [];
  assert.equal(embedded.length, 78, 'exactly 78 embedded Marseille WebP data URLs');
  assert.ok(Buffer.byteLength(html) > 8_000_000 && Buffer.byteLength(html) < 11_000_000, 'full offline Marseille deck makes ~9.83 MB single HTML');
});

test('archived V5.1 → V8.1 snapshots remain byte-exact', async () => {
  const expected = {
    'versions/v5.1-clean-divine.html': ['af5d85db00dd16a44ec1e85cbdb0cc01f29bee654ca2b1999dbf07ddeb565353', 60075],
    'versions/v6.0-aurum.html': ['0f0c383b55be50a3a3c9e57f5ad70a6c3a194c1fa12e57130bcac74550e3e290', 790448],
    'versions/v7.0-aurelia.html': ['039a45f42b973027d58213ef5dcbb7436db1cdd0983893cd7bf7f4fea6eb0a43', 869821],
    'versions/v7.1-aurelia.html': ['9857cc80da84e22a4275ccc9d594f53c76b56d00742c2266ae8a6deb97434ffb', 892927],
    'versions/v7.2-aurelia.html': ['543361920cf3900c9b4574c338f06651b8fe5e980abd1f1ccbed586f4dc661c5', 894285],
    'versions/v8.0-aurelia-duet.html': ['3814c8e9b5592bc77d1cb0257fa7e449c3abb54be3a768855b670f15a6a7e206', 9804580],
    'versions/v8.1-aurelia-duet.html': ['f89a7fd22d236c584ebf19b7348aba27ddc910f271905e8e71747a75a1282513', 9830787]
  };
  for (const [file, [hash, size]] of Object.entries(expected)) {
    const data = await readFile(path.join(root, file));
    assert.equal(data.length, size, file + ' size');
    assert.equal(sha(data), hash, file + ' SHA-256');
  }
});

test('V8.1 release notes, checksums, and retained RWS pack are present', async () => {
  const sums = await readFile(path.join(root, 'versions/SHA256SUMS.txt'), 'utf8');
  for (const f of ['v5.1-clean-divine.html', 'v6.0-aurum.html', 'v7.0-aurelia.html', 'v7.1-aurelia.html', 'v7.2-aurelia.html', 'v8.0-aurelia-duet.html', 'v8.1-aurelia-duet.html']) assert.match(sums, new RegExp(f.replaceAll('.', '\\.')));
  const log = await readFile(path.join(root, 'CHANGELOG.md'), 'utf8');
  assert.match(log, /\[v8\.1\]/); assert.match(log, /\[v8\.0\]/); assert.match(log, /马赛/); assert.match(log, /离线/); assert.match(log, /鉴赏/); assert.match(log, /星尘/);
  const pack = await readFile(path.join(root, 'packs/rws-offline-pack-v1.json'));
  assert.equal(sha(pack), 'f900fd874286c05abb44a7d007b6d0bab818f47a74d51d7986c2739e27953f94');
  const parsed = JSON.parse(pack.toString('utf8'));
  assert.equal(parsed.format, 'tarot-vision-offline-pack'); assert.equal(parsed.count, 78); assert.equal(parsed.app, 'Tarot Vision V8.0 AURELIA DUET');
  assert.equal(Object.keys(parsed.cards).length, 78);
  assert.match(await readFile(path.join(root, 'packs/SHA256SUMS.txt'), 'utf8'), /^f900fd87/);
});

test('Marseille deck: 78 valid WebP assets, complete semantic map, historic VIII/XI and court-card mapping', async () => {
  const dir = path.join(root, 'src/decks/marseille');
  const files = (await readdir(dir)).filter(f => f.endsWith('.webp')).sort();
  assert.equal(files.length, 78);
  const manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8'));
  assert.equal(manifest.cards.length, 78); assert.equal(manifest.license, 'Public domain'); assert.equal(manifest.targetWidth, 540);
  const cards = Object.fromEntries(manifest.cards.map(c => [c.id, c]));
  assert.equal(new Set(Object.keys(cards)).size, 78);
  const expectedIds = [];
  for (let i = 0; i < 22; i++) expectedIds.push('ar' + String(i).padStart(2, '0'));
  for (const s of ['wa', 'cu', 'sw', 'pe']) for (const r of ['ac', '02', '03', '04', '05', '06', '07', '08', '09', '10', 'pa', 'kn', 'qu', 'ki']) expectedIds.push(s + r);
  assert.deepEqual(Object.keys(cards).sort(), expectedIds.sort());
  let total = 0;
  for (const id of expectedIds) {
    const c = cards[id]; const data = await readFile(path.join(dir, id + '.webp'));
    assert.equal(data.length, c.bytes, id + ' bytes'); assert.equal(sha(data), c.sha256, id + ' sha');
    assert.equal(data.subarray(0, 4).toString('latin1'), 'RIFF', id + ' RIFF'); assert.equal(data.subarray(8, 12).toString('latin1'), 'WEBP', id + ' WEBP');
    assert.equal(c.width, 540, id + ' width'); assert.ok(c.height >= 1010 && c.height <= 1030, id + ' height');
    // VP8X extended header signals alpha for transparent rounded scan corners.
    const chunk = data.subarray(12, 16).toString('latin1');
    assert.equal(chunk, 'VP8X', id + ' should use extended WebP with alpha');
    total += data.length;
  }
  assert.equal(total, 6652116);
  // Majors: historic Marseille swaps Strength (XI=Force) and Justice (VIII).
  assert.equal(cards.ar08.source, '11_La_Force.png', 'Strength must use historic Force XI');
  assert.equal(cards.ar11.source, '08_La_Justice.png', 'Justice must use historic Justice VIII');
  assert.equal(cards.ar07.source, '07_Le_Chariot.png'); assert.equal(cards.ar17.source, '17_L_Etoile.png'); assert.equal(cards.ar18.source, '18_La_Lune.png');
  // Court cards observed from scans: 11=Cavalier(Knight), 12=Valet(Page), 13=Reine(Queen), 14=Roi(King).
  assert.equal(cards.wakn.source, 'Wands11.png'); assert.equal(cards.wapa.source, 'Wands12.png'); assert.equal(cards.waku?.source, undefined);
  assert.equal(cards.cuqu.source, 'Cups13.png'); assert.equal(cards.peki.source, 'Pents14.png'); assert.equal(cards.swkn.source, 'Swords11.png'); assert.equal(cards.swpa.source, 'Swords12.png');
  assert.equal(cards.cu03.source, 'Cups03.png'); assert.equal(cards.waac.source, 'Wands01.png'); assert.equal(cards.pe10.source, 'Pents10.png');
});
