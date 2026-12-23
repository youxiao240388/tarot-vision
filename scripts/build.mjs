#!/usr/bin/env node
/**
 * Deterministic single-file builder.
 * Inputs:  src/template.html + src/app.js + src/vendor/three.min.js
 *          + src/decks/marseille/*.webp (78 embedded public-domain scans) + package.json
 * Output:  index.html (or --out <path>) and build-manifest.json
 *
 * Zero npm dependencies. Run with Node >= 20.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const check = argv.includes('--check');
const outArgIndex = argv.indexOf('--out');
const outFile = outArgIndex >= 0 ? path.resolve(argv[outArgIndex + 1]) : path.join(root, 'index.html');
const manifestFile = path.join(root, 'build-manifest.json');

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

export async function build() {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const template = await readFile(path.join(root, 'src/template.html'), 'utf8');
  const app = await readFile(path.join(root, 'src/app.js'), 'utf8');
  const three = await readFile(path.join(root, 'src/vendor/three.min.js'), 'utf8');
  if (!template.includes('/*__THREE_INLINE__*/') || !template.includes('/*__APP_INLINE__*/')) {
    throw new Error('Template markers missing. Expected /*__THREE_INLINE__*/ and /*__APP_INLINE__*/.');
  }
  if (app.includes('</script')) throw new Error('src/app.js must not contain a literal closing script tag.');
  if (!app.includes('/*__MARSEILLE_ART__*/{}')) throw new Error('src/app.js is missing the Marseille artwork marker.');
  // V8: embed the complete 78-card Marseille deck as WebP data URLs in the single file.
  const deckDir = path.join(root, 'src/decks/marseille');
  const deckFiles = (await readdir(deckDir)).filter(f => /^[a-z0-9]+\.webp$/.test(f)).sort();
  if (deckFiles.length !== 78) throw new Error(`Expected 78 Marseille WebP cards, found ${deckFiles.length}`);
  const artMap = {};
  const artHash = createHash('sha256');
  for (const file of deckFiles) {
    const data = await readFile(path.join(deckDir, file));
    if (data.subarray(0, 4).toString('latin1') !== 'RIFF' || data.subarray(8, 12).toString('latin1') !== 'WEBP') {
      throw new Error(`Invalid WebP asset: ${file}`);
    }
    const id = file.slice(0, -5);
    artMap[id] = `data:image/webp;base64,${data.toString('base64')}`;
    artHash.update(id + ':').update(data);
  }
  const appWithArt = app.replace('/*__MARSEILLE_ART__*/{}', () => JSON.stringify(artMap));
  // Function replacers are essential: minified vendor code contains "$&" sequences that
  // String.replace would otherwise interpret as substitution patterns.
  const built = template.replace('/*__THREE_INLINE__*/', () => three).replace('/*__APP_INLINE__*/', () => appWithArt);
  const bytes = Buffer.from(built, 'utf8');
  const manifest = {
    name: pkg.name,
    version: pkg.version,
    codename: pkg.codename ?? '',
    channel: pkg.channel ?? 'stable',
    output: 'index.html',
    bytes: bytes.length,
    sha256: sha256(bytes),
    inputs: {
      template: sha256(template),
      app: sha256(app),
      three: sha256(three),
      marseilleArt: artHash.digest('hex')
    },
    assets: { marseilleCards: deckFiles.length }
  };
  return { built, bytes, manifest, manifestText: JSON.stringify(manifest, null, 2) + '\n' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await build();
  if (check) {
    const current = await readFile(outFile);
    const manifestCurrent = await readFile(manifestFile, 'utf8').catch(() => '');
    const ok = Buffer.compare(current, result.bytes) === 0 && manifestCurrent === result.manifestText;
    if (!ok) {
      console.error('Build is stale. Run: npm run build');
      process.exitCode = 1;
    } else {
      console.log(`OK index.html matches source (${result.manifest.bytes} bytes, sha256 ${result.manifest.sha256.slice(0, 16)}…)`);
    }
  } else {
    await writeFile(outFile, result.bytes);
    await writeFile(manifestFile, result.manifestText);
    console.log(`built ${path.relative(root, outFile)} · ${result.manifest.bytes} bytes · sha256 ${result.manifest.sha256}`);
  }
}
