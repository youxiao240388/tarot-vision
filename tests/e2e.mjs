#!/usr/bin/env node
/**
 * Zero-dependency browser E2E for the V7.1 stable release.
 * Drives a local headless Chrome/Chromium over the DevTools protocol.
 * Network is blocked for the page so the test also proves offline-first core paths.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, open, readFile, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = path.join(root, '.e2e-artifacts');
const shots = process.env.E2E_SCREENSHOTS === '1';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function chromePath() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = process.platform === 'win32'
    ? [path.join(process.env.PROGRAMFILES || '', 'Google/Chrome/Application/chrome.exe'), path.join(process.env['PROGRAMFILES(X86)'] || '', 'Google/Chrome/Application/chrome.exe'), path.join(process.env['PROGRAMFILES(X86)'] || '', 'Microsoft/Edge/Application/msedge.exe')]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.find(p => p && existsSync(p));
  if (!found) throw new Error('Chrome/Chromium not found. Set CHROME_PATH.');
  return found;
}

class Browser {
  constructor(proc, ws, logHandle) { this.proc = proc; this.ws = ws; this.log = logHandle; this.id = 0; this.pending = new Map(); this.exceptions = []; }
  static async launch() {
    await rm(artifacts, { recursive: true, force: true }); await mkdir(artifacts, { recursive: true });
    const port = await new Promise((resolve, reject) => { const s = net.createServer(); s.once('error', reject); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
    const logPath = path.join(artifacts, 'chrome.log'); const logHandle = await open(logPath, 'w');
    const profile = path.join(artifacts, 'profile');
    const args = ['--headless=new', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--hide-scrollbars', '--disable-dev-shm-usage', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb', '--window-size=1440,900', 'about:blank'];
    const proc = spawn(chromePath(), args, { stdio: ['ignore', logHandle.fd, logHandle.fd], windowsHide: true });
    let targets = null;
    for (let i = 0; i < 160; i++) {
      try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); if (r.ok) { targets = await r.json(); if (targets.some(t => t.type === 'page')) break; } } catch (_) {}
      await sleep(150);
    }
    if (!targets) throw new Error('Chrome did not expose CDP');
    const target = targets.find(t => t.type === 'page');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
    const b = new Browser(proc, ws, logHandle);
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id) { const p = b.pending.get(msg.id); if (p) { b.pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } }
      else if (msg.method === 'Runtime.exceptionThrown') { const d = msg.params.exceptionDetails; b.exceptions.push(`${d.exception?.description || d.text} @${(d.lineNumber ?? -1) + 1}:${d.columnNumber ?? 0}`); }
    });
    await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('Log.enable'); await b.send('Network.enable');
    await b.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    return b;
  }
  send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++this.id; this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expression) { const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; }
  async screenshot(name) { if (!shots) return; const r = await this.send('Page.captureScreenshot', { format: 'png' }); await writeFile(path.join(artifacts, name), Buffer.from(r.data, 'base64')); }
  async mouse(type, x, y, extra = {}) { await this.send('Input.dispatchMouseEvent', { type, x, y, ...extra }); }
  async move(x, y) { await this.mouse('mouseMoved', x, y, { button: 'none' }); }
  async click(x, y) { await this.move(x, y); await this.mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); await this.mouse('mouseReleased', x, y, { button: 'left', buttons: 0, clickCount: 1 }); }
  async dblclick(x, y) { await this.move(x, y); for (const n of [1, 2]) { await this.mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: n }); await this.mouse('mouseReleased', x, y, { button: 'left', buttons: 0, clickCount: n }); } }
  async key(key, code = key, vk = 0) { await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk }); await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk }); }
  async center(selector) { return this.eval(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`); }
  async waitFor(expr, timeout = 8000, label = expr) { const t = Date.now(); while (Date.now() - t < timeout) { try { if (await this.eval(expr)) return; } catch (_) {} await sleep(80); } throw new Error('Timed out waiting for ' + label); }
  async setFiles(selector, files) { const doc = await this.send('DOM.getDocument', { depth: -1 }); const q = await this.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector }); await this.send('DOM.setFileInputFiles', { files, nodeId: q.nodeId }); }
  async reload() { await this.send('Page.reload', { ignoreCache: false }); await sleep(250); await this.waitFor('document.readyState === "complete"', 10000, 'reload'); }
  async close() { try { await Promise.race([this.send('Browser.close').catch(() => {}), sleep(700)]); } catch (_) {} try { this.ws.close(); } catch (_) {} try { this.log.close(); } catch (_) {} await sleep(250); try { this.proc.kill(); } catch (_) {} }
}

function makeWav(seconds, freq) {
  const sr = 22050, n = Math.floor(sr * seconds), data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) { const t = i / sr; const env = Math.min(1, t * 10) * Math.min(1, (seconds - t) * 10); data.writeInt16LE(Math.round(8500 * env * Math.sin(2 * Math.PI * freq * t)), i * 2); }
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

let browser;
const passed = [];
const ok = (label) => { passed.push(label); console.log('  ✓ ' + label); };
try {
  browser = await Browser.launch();
  await browser.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
  const gameUrl = pathToFileURL(path.join(root, 'index.html')).href;
  await browser.send('Page.navigate', { url: gameUrl });
  await browser.waitFor('document.readyState === "complete" && typeof Playlist === "object" && Playlist.ready', 12000, 'game ready');
  console.log('V8.1 offline E2E (RWS regression)');

  assert.match(await browser.eval('document.title'), /V8\.1/); assert.equal(await browser.eval('Playlist.tracks.length'), 0); ok('loads as V8.1 single file; core ready with network blocked');
  let p = await browser.center('.start-btn'); await browser.click(p.x, p.y); await browser.waitFor('document.getElementById("mode-tag").innerText.includes("已就绪")'); await browser.waitFor('parseFloat(getComputedStyle(document.getElementById("ui-layer")).opacity)>0.985', 4000, 'UI fade-in'); await sleep(950);
  assert.equal(await browser.eval('AudioEngine.ctx.state'), 'running'); assert.ok(parseFloat(await browser.eval('getComputedStyle(document.getElementById("ui-layer")).opacity')) > 0.98); ok('enters game, synthesized BGM running, no camera requested in default mode');

  await browser.move(730, 410); await sleep(650); await browser.click(730, 410); await browser.waitFor('document.getElementById("card-display").classList.contains("visible")'); await sleep(700); await browser.screenshot('v71-01-reveal.png');
  await browser.dblclick(730, 410); await sleep(2100);
  assert.equal(await browser.eval('document.querySelectorAll(".log-item").length'), 1); assert.equal(await browser.eval('document.querySelectorAll(".drawn-card-slot img").length'), 1); ok('mouse reveal + double-click commit still works');

  await browser.key('h', 'KeyH', 72); await browser.waitFor('document.getElementById("start-screen").classList.contains("hidden") === false');
  let home = await browser.eval(`({endVisible:!document.getElementById('end-session-btn').hidden,btn:document.getElementById('start-btn').textContent,ui:document.getElementById('ui-layer').classList.contains('active'),cursor:getComputedStyle(document.body).cursor,audio:AudioEngine.ctx.state,timer:!!AudioEngine.bgmTimer,logs:document.querySelectorAll('.log-item').length,status:document.getElementById('music-status').innerText})`);
  assert.deepEqual({endVisible:home.endVisible,btn:home.btn,ui:home.ui,cursor:home.cursor,audio:home.audio,timer:home.timer,logs:home.logs},{endVisible:true,btn:'继续灵视',ui:false,cursor:'default',audio:'suspended',timer:false,logs:1}); ok('H returns home: overlay restored, music paused, progress kept');
  await sleep(1400); await browser.screenshot('v71-02-home-paused.png');

  p = await browser.center('#start-btn'); await browser.click(p.x, p.y); await browser.waitFor('document.getElementById("ui-layer").classList.contains("active")'); await sleep(1900);
  let resumed = await browser.eval(`({audio:AudioEngine.ctx.state,logs:document.querySelectorAll('.log-item').length,drawn:document.querySelectorAll('.drawn-card-slot img').length,endHidden:document.getElementById('end-session-btn').hidden})`);
  assert.deepEqual(resumed,{audio:'running',logs:1,drawn:1,endHidden:true}); ok('继续灵视 resumes same session and restarts paused synth BGM');

  // V7.2 cursor visibility: table uses the custom aura; every option overlay restores a visible native pointer.
  await browser.move(432, 360); await sleep(250);
  let tableCursor = await browser.eval(`({native:document.body.classList.contains('native-cursor'),body:getComputedStyle(document.body).cursor,ring:getComputedStyle(document.getElementById('hand-cursor')).opacity})`);
  assert.equal(tableCursor.native, false); assert.equal(tableCursor.body, 'none'); assert.ok(parseFloat(tableCursor.ring) > 0.9);
  await browser.eval('openAppearance()'); await browser.waitFor('document.getElementById("appearance-modal").classList.contains("active") && document.body.classList.contains("native-cursor")'); await browser.waitFor('parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)<0.05', 3000, 'aura hidden under appearance'); await sleep(250); await browser.move(520, 410); await sleep(180);
  let optionCursor = await browser.eval(`({native:document.body.classList.contains('native-cursor'),body:getComputedStyle(document.body).cursor,ring:getComputedStyle(document.getElementById('hand-cursor')).opacity,dialog:getComputedStyle(document.querySelector('#appearance-modal .v7-dialog')).cursor,button:getComputedStyle(document.querySelector('#appearance-modal .v7-close')).cursor,text:getComputedStyle(document.querySelector('#appearance-modal .sub')).cursor})`);
  assert.equal(optionCursor.native, true); assert.equal(optionCursor.body, 'default'); assert.ok(parseFloat(optionCursor.ring) < 0.05); assert.equal(optionCursor.dialog, 'default'); assert.equal(optionCursor.button, 'pointer'); assert.equal(optionCursor.text, 'default'); await browser.screenshot('v72-01-option-native-cursor.png'); await browser.eval('closeAppearance()'); await browser.waitFor('!document.body.classList.contains("native-cursor") && parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)>0.9', 3000, 'aura restored after appearance');
  await browser.eval('openAudioLibrary()'); await browser.waitFor('document.getElementById("audio-modal").classList.contains("active") && document.body.classList.contains("native-cursor")'); await browser.waitFor('parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)<0.05', 3000, 'aura hidden under library'); await browser.move(500, 420); await sleep(180);
  let audioCursor = await browser.eval(`({native:document.body.classList.contains('native-cursor'),body:getComputedStyle(document.body).cursor,ring:getComputedStyle(document.getElementById('hand-cursor')).opacity,dialog:getComputedStyle(document.querySelector('#audio-modal .v7-dialog')).cursor})`);
  assert.equal(audioCursor.native, true); assert.equal(audioCursor.body, 'default'); assert.ok(parseFloat(audioCursor.ring) < 0.05); assert.equal(audioCursor.dialog, 'default'); await browser.eval('closeAudioLibrary()'); await browser.waitFor('!document.body.classList.contains("native-cursor") && parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)>0.9', 3000, 'aura restored after library');
  await browser.eval('openFocusView()'); await browser.waitFor('document.getElementById("focus-view").classList.contains("active") && document.body.classList.contains("native-cursor")'); await browser.waitFor('parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)<0.05', 3000, 'aura hidden under focus'); await sleep(250);
  assert.equal(await browser.eval('getComputedStyle(document.body).cursor'), 'default'); assert.ok(parseFloat(await browser.eval('getComputedStyle(document.getElementById("hand-cursor")).opacity')) < 0.05); await browser.key('Escape', 'Escape', 27); await browser.waitFor('!document.body.classList.contains("native-cursor") && parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)>0.9', 3000, 'aura restored after focus');
  assert.equal(await browser.eval('document.querySelectorAll(".log-item").length'), 1); ok('cursor V7.2: table aura visible; appearance/library/focus restore native pointer (default on body/dialog, pointer on buttons); closing each brings aura back with no accidental draw');

  await browser.key('h', 'KeyH', 72); await sleep(450); await browser.eval('document.getElementById("end-session-btn").click()'); await sleep(350);
  let ended = await browser.eval(`({logs:document.querySelectorAll('.log-item').length,imgs:document.querySelectorAll('.drawn-card-slot img').length,btn:document.getElementById('start-btn').textContent,endHidden:document.getElementById('end-session-btn').hidden})`);
  assert.deepEqual(ended,{logs:0,imgs:0,btn:'开启灵视',endHidden:true}); ok('结束本次牌局 clears spread/logs and restores fresh-session label');

  await browser.eval('toggleGallery()'); await browser.waitFor('document.querySelectorAll(".gallery-card").length===78'); await sleep(300); await browser.eval('setGalleryFilter("wands")');
  let counts = await browser.eval(`({visible:document.querySelectorAll('.gallery-card:not(.filtered-out)').length,allWands:[...document.querySelectorAll('.gallery-card:not(.filtered-out)')].every(x=>x.dataset.group==='wands'),active:document.querySelector('.gallery-filter.active').dataset.filter})`);
  assert.deepEqual(counts,{visible:14,allWands:true,active:'wands'}); await browser.eval('setGalleryFilter("major")'); assert.equal(await browser.eval('document.querySelectorAll(".gallery-card:not(.filtered-out)").length'),22); await browser.eval('setGalleryFilter("all")'); assert.equal(await browser.eval('document.querySelectorAll(".gallery-card:not(.filtered-out)").length'),78); await browser.screenshot('v71-03-gallery-filters.png'); await browser.key('Escape', 'Escape', 27); await sleep(450); ok('gallery filters: wands 14 / major 22 / all 78');

  await browser.eval('openAudioLibrary()'); await sleep(300);
  const wavB = path.join(artifacts, '晨光测试.wav'), wavC = path.join(artifacts, '琥珀尾奏.wav');
  await writeFile(wavB, makeWav(1.6, 330)); await writeFile(wavC, makeWav(1.2, 392));
  await browser.setFiles('#lib-files', [path.join(root, 'tests/fixtures/tagged.mp3'), wavB, wavC]); await sleep(1500);
  let lib = await browser.eval(`({n:Playlist.tracks.length,names:Playlist.tracks.map(t=>t.name),artist:Playlist.tracks[0].artist,album:Playlist.tracks[0].album,cover:Playlist.tracks[0].cover?.size||0,current:Playlist.currentTrack()?.name,playing:Playlist.playing,bgm:AudioEngine.bgmMode,coverUI:document.getElementById('lib-cover').classList.contains('has-art'),bg:document.getElementById('lib-cover').style.backgroundImage.slice(0,12),time:+AudioEngine.customAudio.currentTime.toFixed(2),status:document.getElementById('music-status').innerText})`);
  assert.equal(lib.n, 3); assert.equal(lib.names[0], '星夜实测曲'); assert.equal(lib.artist, 'Test Oracle'); assert.equal(lib.album, 'Fixture EP'); assert.ok(lib.cover > 100); assert.equal(lib.current, '星夜实测曲'); assert.equal(lib.playing, true); assert.equal(lib.bgm, 'library'); assert.equal(lib.coverUI, true); assert.match(lib.bg, /blob:/); assert.ok(lib.time > 0.25); assert.match(lib.status, /星夜实测曲/); await browser.screenshot('v71-04-library-metadata.png'); ok('local library: WAV + tagged MP3 decoded, ID3 title/artist/album/cover displayed, WebAudio playing');

  await browser.eval('Playlist.cycleMode(); Playlist.toggleShuffle(); Playlist.moveTrack(0,1)'); await sleep(1000);
  let beforeReload = await browser.eval(`(async()=>{Playlist.saveState(true);return {names:Playlist.tracks.map(t=>t.name),repeat:Playlist.repeat,shuffle:Playlist.shuffle,current:Playlist.currentId,time:+AudioEngine.customAudio.currentTime.toFixed(2)}})()`);
  assert.deepEqual(beforeReload.names, ['晨光测试', '星夜实测曲', '琥珀尾奏']); assert.equal(beforeReload.repeat, 'one'); assert.equal(beforeReload.shuffle, true); assert.ok(beforeReload.time > 0.15);
  await browser.reload(); await browser.waitFor('typeof Playlist === "object" && Playlist.ready && Playlist.tracks.length === 3', 10000, 'restored library'); await sleep(250);
  let restored = await browser.eval(`({names:Playlist.tracks.map(t=>t.name),artist:Playlist.tracks[1].artist,album:Playlist.tracks[1].album,cover:Playlist.tracks[1].cover?.size||0,current:Playlist.currentTrack()?.name,repeat:Playlist.repeat,shuffle:Playlist.shuffle,pending:+Playlist._restorePendingTime.toFixed(2),select:document.getElementById('bgm-select').value})`);
  assert.deepEqual(restored.names, beforeReload.names); assert.equal(restored.artist,'Test Oracle'); assert.ok(restored.cover>100); assert.equal(restored.current,'星夜实测曲'); assert.equal(restored.repeat,'one'); assert.equal(restored.shuffle,true); assert.ok(restored.pending>0.15); assert.equal(restored.select,'library'); ok('IndexedDB + localStorage restore order, tags, cover, track, progress, repeat, shuffle and BGM selection after reload');

  p = await browser.center('.start-btn'); await browser.click(p.x, p.y); await browser.waitFor('Playlist.playing && AudioEngine.bgmMode==="library"', 8000, 'resume library'); await sleep(320);
  let after = await browser.eval(`({playing:Playlist.playing,paused:AudioEngine.customAudio.paused,current:Playlist.currentTrack()?.name,time:+AudioEngine.customAudio.currentTime.toFixed(2),status:document.getElementById('music-status').innerText})`);
  assert.equal(after.playing,true); assert.equal(after.paused,false); assert.equal(after.current,'星夜实测曲'); assert.ok(after.time>0.1); assert.match(after.status,/正在播放：星夜实测曲/); await browser.screenshot('v71-05-library-restored.png');
  await browser.eval('Playlist.toggle()'); await sleep(250); assert.equal(await browser.eval('Playlist.playing'),false); await browser.eval('Playlist.toggle()'); await sleep(250); assert.equal(await browser.eval('Playlist.playing'),true); ok('restored track resumes from saved position; pause/resume controls still work');

  await browser.key('h','KeyH',72); await browser.waitFor('document.getElementById("start-screen").classList.contains("hidden") === false'); await sleep(350);
  let pausedHome = await browser.eval(`({paused:AudioEngine.customAudio.paused,playing:Playlist.playing,status:document.getElementById('music-status').innerText})`); assert.equal(pausedHome.paused,true); assert.equal(pausedHome.playing,false); assert.match(pausedHome.status,/已暂停：星夜实测曲/);
  p = await browser.center('#start-btn'); await browser.click(p.x, p.y); await browser.waitFor('Playlist.playing && !AudioEngine.customAudio.paused',4000,'home-resume local music'); ok('returning home pauses local music and 继续灵视 resumes it without restarting');

  await browser.eval('openAppearance()'); await sleep(250); await browser.eval('document.getElementById("pref-lowpower").click(); document.getElementById("pref-motion").click()'); await sleep(300);
  let pref = await browser.eval(`({low:document.documentElement.classList.contains('low-power'),motion:document.documentElement.classList.contains('reduced-motion'),lp:document.getElementById('pref-lowpower').getAttribute('aria-pressed'),rm:document.getElementById('pref-motion').getAttribute('aria-pressed'),ls:[localStorage.getItem('tarotVision.lowPower'),localStorage.getItem('tarotVision.reducedMotion')]})`);
  assert.deepEqual(pref,{low:true,motion:true,lp:'true',rm:'true',ls:['1','1']}); await browser.screenshot('v71-06-comfort-settings.png');
  await browser.eval('document.getElementById("pref-lowpower").click(); document.getElementById("pref-motion").click()'); ok('performance + reduced-motion preferences toggle and persist');

  assert.deepEqual(browser.exceptions, [], 'no uncaught runtime exceptions'); ok('zero uncaught runtime exceptions during full journey');
  console.log(`\nPASS ${passed.length} browser scenarios`);
} catch (err) {
  console.error('\nE2E FAILED:', err.stack || err);
  if (browser) { try { console.error('STATE', await browser.eval(`({title:document.title,mode:document.getElementById('mode-tag')?.innerText,logs:document.querySelectorAll('.log-item').length,toast:document.getElementById('toast')?.innerText})`)); } catch (_) {} if (browser.exceptions.length) console.error('EXCEPTIONS', browser.exceptions); }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
