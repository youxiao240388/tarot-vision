#!/usr/bin/env node
/**
 * Release gate. Validates that a release tag matches package metadata and that the
 * committed single-file build, manifest and archived snapshot are byte-identical.
 *
 * Usage: node scripts/release-check.mjs --tag v7.1 [--github-env]
 */
import { createHash } from 'node:crypto';
import { appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null; };
const tag = valueOf('--tag') || process.env.GITHUB_REF_NAME || '';
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const bytes = await readFile(path.join(root, 'index.html'));
const manifest = JSON.parse(await readFile(path.join(root, 'build-manifest.json'), 'utf8'));
const rebuilt = await build();
const sha = (data) => createHash('sha256').update(data).digest('hex');
const fail = (msg) => { console.error('release-check: ' + msg); process.exit(1); };

if (tag !== pkg.releaseTag) fail(`tag ${JSON.stringify(tag)} != package.releaseTag ${JSON.stringify(pkg.releaseTag)}`);
if (pkg.channel === 'stable' && !/^v\d+\.\d+$/.test(tag)) fail('stable releases use a minor tag such as v7.1');
if (pkg.channel !== 'stable' && !tag.includes('-')) fail('experimental releases must be marked with a hyphen tag');
if (Buffer.compare(bytes, rebuilt.bytes) !== 0) fail('index.html is stale; run npm run build');
if (manifest.sha256 !== sha(bytes)) fail('build-manifest sha256 mismatch');
const html = bytes.toString('utf8');
if (!html.includes(`Tarot Vision V${pkg.displayVersion} (`) || !html.toLowerCase().includes(`tarot vision v${pkg.displayVersion.toLowerCase()} ·`)) fail('visible version in HTML does not match package.displayVersion');
if (html.includes('__gestureLab') || html.includes('LOCAL TELEMETRY')) fail('debug instrumentation found in release');
const asset = await readFile(path.join(root, pkg.releaseAsset)).catch(() => null);
if (!asset) fail('release asset missing: ' + pkg.releaseAsset);
if (Buffer.compare(asset, bytes) !== 0) fail('release asset differs from index.html');
const prerelease = pkg.channel !== 'stable';
const info = {
  tag, version: pkg.version, codename: pkg.codename, channel: pkg.channel, sha256: manifest.sha256,
  bytes: bytes.length, asset: pkg.releaseAsset, title: pkg.releaseTitle, prerelease: String(prerelease), latest: String(!prerelease)
};
if (argv.includes('--github-env')) {
  const out = process.env.GITHUB_OUTPUT;
  if (!out) fail('--github-env requires GITHUB_OUTPUT');
  await appendFile(out, Object.entries(info).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
}
console.log(`release-check OK · ${tag} · ${info.codename} · ${info.bytes} bytes · ${info.sha256}`);
console.log(JSON.stringify(info));
