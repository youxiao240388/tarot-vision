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
  await browser.waitFor('document.readyState === "complete" && typeof Playlist === "object" && Playlist.ready && typeof applyDeck === "function"', 15000, 'V8 ready');
  console.log('V8.1 AURELIA DUET · multi-deck + offline pack E2E');

  assert.match(await browser.eval('document.title'), /V8\.1/);
  assert.equal(await browser.eval('document.documentElement.dataset.deck'), 'rws');
  assert.match(await browser.eval('document.getElementById("start-deck-pill").textContent'), /当前牌组.*灵境韦特.*切换/);
  assert.equal(await browser.eval('document.querySelectorAll(".tarot-deck-opt").length'), 2);
  await browser.waitFor('(()=>{const i=document.querySelectorAll(".tarot-deck-thumb img")[1];return i&&i.complete&&i.naturalWidth>0&&i.src.startsWith("data:image/webp")})()', 8000, 'Marseille preview decoded');
  assert.equal(await browser.eval('document.querySelectorAll(".deck-opt").length'), 4);
  await browser.screenshot('v80-00-start-rws.png'); ok('V8 loads: deck registry with RWS default, Marseille embedded preview decodes offline, start pill shows current deck');

  await browser.eval('openAppearance()'); await browser.waitFor('document.getElementById("appearance-modal").classList.contains("active")'); await sleep(350);
  let initUI = await browser.eval(`({deck:document.documentElement.dataset.deck,style:document.documentElement.dataset.cardStyle,decks:document.querySelectorAll('.tarot-deck-opt').length,rwsOn:document.querySelector('.tarot-deck-opt[data-deck=rws]').getAttribute('aria-pressed'),styles:[...document.querySelectorAll('.deck-opt')].map(b=>b.dataset.style)})`);
  assert.deepEqual(initUI,{deck:'rws',style:'aurum',decks:2,rwsOn:'true',styles:['aurum','vellum','lunar','crimson']}); await browser.screenshot('v80-01-appearance-rws.png');
  await browser.eval('document.querySelector(".deck-opt[data-style=lunar]").click()'); await sleep(250);
  assert.equal(await browser.eval('document.documentElement.dataset.cardStyle'),'lunar'); assert.equal(await browser.eval('localStorage.getItem("tarotVision.cardStyle")'),'lunar');
  await browser.eval('applyDeck("marseille")'); await sleep(500);
  let mar = await browser.eval(`({deck:document.documentElement.dataset.deck,style:document.documentElement.dataset.cardStyle,on:document.querySelector('.tarot-deck-opt[data-deck=marseille]').getAttribute('aria-pressed'),rwsOn:document.querySelector('.tarot-deck-opt[data-deck=rws]').getAttribute('aria-pressed'),styles:[...document.querySelectorAll('.deck-opt')].map(b=>b.dataset.style),note:!!document.querySelector('.deck-note'),hint:document.getElementById('card-style-hint').textContent,pill:document.getElementById('start-deck-pill').textContent,gallery:document.getElementById('gallery-title').textContent,stored:localStorage.getItem('tarotVision.deck'),frame:getComputedStyle(document.documentElement).getPropertyValue('--frame-color').trim()})`);
  assert.equal(mar.deck,'marseille'); assert.equal(mar.style,'woodcut'); assert.equal(mar.on,'true'); assert.equal(mar.rwsOn,'false'); assert.deepEqual(mar.styles,['woodcut']); assert.equal(mar.note,true); assert.match(mar.hint,/原版木刻/); assert.match(mar.pill,/马赛木刻/); assert.match(mar.gallery,/马赛木刻/); assert.equal(mar.stored,'marseille'); assert.equal(mar.frame,'#b69362'); await browser.screenshot('v80-02-appearance-marseille.png');
  await browser.eval('document.querySelector(".deck-opt[data-style=woodcut]").click()'); await sleep(200); assert.equal(await browser.eval('localStorage.getItem("tarotVision.cardStyle.marseille")'),'woodcut');
  await browser.eval('applyDeck("rws")'); await sleep(350); assert.equal(await browser.eval('document.documentElement.dataset.cardStyle'),'lunar');
  await browser.eval('applyDeck("marseille")'); await sleep(350); assert.equal(await browser.eval('document.documentElement.dataset.cardStyle'),'woodcut');
  let roundtrip = await browser.eval(`({deck:document.documentElement.dataset.deck,style:document.documentElement.dataset.cardStyle,storedRws:localStorage.getItem('tarotVision.cardStyle'),storedMar:localStorage.getItem('tarotVision.cardStyle.marseille')})`);
  assert.deepEqual(roundtrip,{deck:'marseille',style:'woodcut',storedRws:'lunar',storedMar:'woodcut'}); ok('multi-deck: 2 decks, RWS 4 styles / Marseille 1 native style; labels, note, CSS frame, localStorage and per-deck style memory round-trip');
  await browser.eval('document.querySelector("#appearance-modal .v7-close").click()'); await sleep(500); await browser.screenshot('v80-03-start-marseille.png');

  // Draw a real Marseille card from the embedded deck (no RWS pack needed, network blocked).
  let p = await browser.center('.start-btn'); await browser.click(p.x, p.y); await browser.waitFor('document.getElementById("mode-tag").innerText.includes("已就绪")'); await browser.waitFor('parseFloat(getComputedStyle(document.getElementById("ui-layer")).opacity)>0.985', 5000, 'UI fade in'); await sleep(1600);
  await browser.screenshot('v80-04-marseille-card-back.png');
  await browser.move(730, 410); await sleep(650); await browser.click(730, 410); await browser.waitFor('document.getElementById("card-display").classList.contains("visible")'); await sleep(800);
  let revealed = await browser.eval(`({name:document.getElementById('c-name').textContent,orient:document.getElementById('c-orient').textContent,meaning:document.getElementById('c-meaning').textContent,backURL:window.__fallbackCardURL('ar07').slice(0,22),bodyClass:document.body.classList.contains('native-cursor')})`);
  assert.ok(revealed.name.length > 0); assert.match(revealed.orient,/正位|逆位/); assert.ok(revealed.meaning.length > 0); assert.equal(revealed.backURL,'data:image/webp;base64'); assert.equal(revealed.bodyClass,false); await browser.screenshot('v80-05-marseille-reveal.png');
  await browser.dblclick(730, 410); await browser.waitFor('document.querySelectorAll(".log-item").length===1'); await sleep(700);
  let drawn = await browser.eval(`({log:document.querySelectorAll('.log-item').length,src:document.querySelector('.drawn-card-slot img').src.slice(0,22),w:document.querySelector('.drawn-card-slot img').naturalWidth})`);
  assert.equal(drawn.log,1); assert.equal(drawn.src,'data:image/webp;base64'); assert.ok(drawn.w>0); await browser.screenshot('v80-06-marseille-drawn.png'); ok('Marseille gameplay: native astrolabe back, embedded woodcut reveal & committed thumbnail work fully offline with no RWS art');

  await browser.key('h','KeyH',72); await browser.waitFor('document.getElementById("start-screen").classList.contains("hidden")===false'); await sleep(700);
  await browser.eval('toggleGallery()'); await browser.waitFor('document.querySelectorAll(".gallery-card").length===78'); await browser.waitFor('(()=>{const i=document.querySelector(".gallery-card img");return i&&i.complete&&i.naturalWidth>0})()',10000,'marseille gallery decode'); await sleep(500);
  let gal = await browser.eval(`({allData:[...document.querySelectorAll('.gallery-card img')].every(i=>i.src.startsWith('data:image/webp')),n:document.querySelectorAll('.gallery-card img').length,title:document.getElementById('gallery-title').textContent,firstW:document.querySelector('.gallery-card img').naturalWidth})`);
  assert.equal(gal.n,78); assert.equal(gal.allData,true); assert.equal(gal.firstW,540); assert.match(gal.title,/马赛木刻/);
  let decodeAll = await browser.eval(`(async()=>{const imgs=[...document.querySelectorAll('.gallery-card img')];const dims=[];for(const src of imgs.map(i=>i.src)){const im=new Image();await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('decode fail'));im.src=src});dims.push([im.naturalWidth,im.naturalHeight]);im.src='';}return {count:dims.length,minW:Math.min(...dims.map(d=>d[0])),maxW:Math.max(...dims.map(d=>d[0])),minH:Math.min(...dims.map(d=>d[1])),maxH:Math.max(...dims.map(d=>d[1]))};})()`);
  assert.deepEqual(decodeAll,{count:78,minW:540,maxW:540,minH:1010,maxH:1030}); await browser.screenshot('v80-07-marseille-gallery.png'); ok('Marseille 78/78 embedded cards: gallery all data:image/webp, every card independently decodes at 540px width (heights 1010–1030), title follows deck'); await browser.key('Escape','Escape',27); await sleep(450);

  // Retained optional RWS offline pack: install, persist across reload, and render real RWS art offline.
  await browser.eval('applyDeck("rws")'); await sleep(500); assert.equal(await browser.eval('localStorage.getItem("tarotVision.cardStyle")'),'lunar');
  await browser.eval('openOfflinePack()'); await browser.waitFor('document.getElementById("offline-modal").classList.contains("active") && OfflinePack.ready'); await sleep(300);
  let before = await browser.eval(`({loaded:OfflinePack.loaded,status:document.getElementById('offline-status').textContent,note:document.getElementById('offline-current-note').textContent,disabled:document.getElementById('offline-remove').disabled})`);
  assert.equal(before.loaded,0); assert.match(before.status,/尚未安装 RWS/); assert.match(before.note,/灵境韦特/); assert.equal(before.disabled,true);
  const packPath = path.join(root, 'packs/rws-offline-pack-v1.json'); assert.ok(existsSync(packPath)); await browser.setFiles('#offline-file',[packPath]); await browser.waitFor('OfflinePack.loaded===78',20000,'RWS pack install'); await sleep(500);
  let inst = await browser.eval(`({loaded:OfflinePack.loaded,status:document.getElementById('offline-status').textContent,installed:document.getElementById('offline-status').classList.contains('installed'),note:document.getElementById('offline-current-note').textContent,disabled:document.getElementById('offline-remove').disabled,style:document.documentElement.dataset.cardStyle})`);
  assert.equal(inst.loaded,78); assert.match(inst.status,/已安装 RWS 离线牌面包：78 \/ 78/); assert.equal(inst.installed,true); assert.match(inst.note,/灵境韦特/); assert.equal(inst.disabled,false); assert.equal(inst.style,'lunar'); await browser.screenshot('v80-08-offline-rws-installed.png'); await browser.eval('closeOfflinePack()'); await browser.eval('applyCardStyle("aurum")'); await sleep(300);
  await browser.reload(); await browser.waitFor('document.readyState === "complete" && typeof Playlist === "object" && Playlist.ready && OfflinePack.ready && OfflinePack.loaded===78', 15000, 'V8 reload with pack'); await sleep(500);
  let afterReload = await browser.eval(`({deck:document.documentElement.dataset.deck,style:document.documentElement.dataset.cardStyle,loaded:OfflinePack.loaded,pill:document.getElementById('start-deck-pill').textContent,styles:[...document.querySelectorAll('.deck-opt')].map(b=>b.dataset.style)})`);
  assert.deepEqual(afterReload,{deck:'rws',style:'aurum',loaded:78,pill:'⚜ 当前牌组 · 灵境韦特切换',styles:['aurum','vellum','lunar','crimson']});
  await browser.eval('toggleGallery()'); await browser.waitFor('document.querySelectorAll(".gallery-card").length===78'); await browser.waitFor('(()=>{const i=document.querySelector(".gallery-card img");return i&&i.complete&&i.naturalWidth>0})()',10000,'RWS offline gallery decode'); await sleep(500);
  let rwsGal = await browser.eval(`({allBlob:[...document.querySelectorAll('.gallery-card img')].every(i=>i.src.startsWith('blob:')),w:document.querySelector('.gallery-card img').naturalWidth,n:document.querySelectorAll('.gallery-card img').length})`);
  assert.equal(rwsGal.n,78); assert.equal(rwsGal.allBlob,true); assert.ok(rwsGal.w>0); await browser.screenshot('v80-09-rws-gallery-from-pack.png'); await browser.eval('toggleGallery()'); await browser.waitFor('!document.getElementById("deck-gallery").classList.contains("active") && getComputedStyle(document.getElementById("deck-gallery")).visibility==="hidden"', 3000, 'gallery fade out'); await sleep(150);
  ok('optional RWS offline pack retained: install → status/current-deck note → reload persists → all 78 RWS gallery images come from local blob URLs even offline');

  // Real RWS art via pack, then live deck switch mid-session to Marseille.
  p = await browser.center('.start-btn'); await browser.click(p.x,p.y); await browser.waitFor('document.getElementById("mode-tag").innerText.includes("已就绪")'); await sleep(2300);
  await browser.move(730,410); await sleep(600); await browser.click(730,410); await browser.waitFor('document.getElementById("card-display").classList.contains("visible")'); await sleep(800); await browser.screenshot('v80-10-rws-reveal-from-pack.png'); await browser.dblclick(730,410); await browser.waitFor('document.querySelectorAll(".log-item").length===1'); await sleep(2300);
  await browser.eval('openAppearance()'); await browser.waitFor('document.getElementById("appearance-modal").classList.contains("active")'); await sleep(300); await browser.eval('document.querySelector(".tarot-deck-opt[data-deck=marseille]").click()'); await sleep(700); assert.equal(await browser.eval('document.documentElement.dataset.deck'),'marseille'); await browser.eval('document.querySelector("#appearance-modal .v7-close").click()'); await browser.waitFor('!document.getElementById("appearance-modal").classList.contains("active")'); await sleep(1100);
  let midSlot = await browser.eval(`({src:document.querySelector('.drawn-card-slot img').src.slice(0,22),log:document.querySelectorAll('.log-item').length,deck:document.documentElement.dataset.deck})`); assert.deepEqual(midSlot,{src:'data:image/webp;base64',log:1,deck:'marseille'});
  await browser.move(730,410); await sleep(550); await browser.click(730,410); await browser.waitFor('document.getElementById("card-display").classList.contains("visible")',6000,'switched card reveal'); await sleep(800); await browser.screenshot('v80-11-live-switch-marseille.png'); await browser.dblclick(730,410); await browser.waitFor('document.querySelectorAll(".log-item").length===2'); await sleep(600);
  let afterSwitch = await browser.eval(`({logs:document.querySelectorAll('.log-item').length,slotData:[...document.querySelectorAll('.drawn-card-slot img')].every(i=>i.src.startsWith('data:image/webp')),slotCount:document.querySelectorAll('.drawn-card-slot img').length})`); assert.deepEqual(afterSwitch,{logs:2,slotData:true,slotCount:2}); await browser.screenshot('v80-12-marseille-second-draw.png'); ok('live mid-session deck switch: existing drawn spread re-renders to Marseille embedded art, current 3D card reloads, next card draws & commits normally');

  // Cleanup removes pack and restores RWS fallback behavior while Marseille stays embedded.
  await browser.eval('returnHome()'); await sleep(450); await browser.eval('OfflinePack.remove()'); await browser.waitFor('OfflinePack.loaded===0',7000,'offline pack removal'); await sleep(300);
  await browser.eval('openOfflinePack()'); await sleep(300); let removed = await browser.eval(`({loaded:OfflinePack.loaded,status:document.getElementById('offline-status').textContent,disabled:document.getElementById('offline-remove').disabled,note:document.getElementById('offline-current-note').textContent})`);
  assert.equal(removed.loaded,0); assert.match(removed.status,/尚未安装 RWS/); assert.equal(removed.disabled,true); assert.match(removed.note,/马赛木刻/); await browser.eval('closeOfflinePack()'); ok('offline pack removal clears IndexedDB/object URLs, note reflects current Marseille deck, embedded Marseille remains available');

  assert.deepEqual(browser.exceptions, [], 'no uncaught runtime exceptions'); ok('V8 multi-deck journey finished with zero uncaught runtime exceptions');
  console.log(`\nPASS ${passed.length} multi-deck browser scenarios`);
} catch (err) {
  console.error('\nDECK E2E FAILED:', err.stack || err);
  if (browser) { try { console.error('STATE', await browser.eval(`({title:document.title,deck:document.documentElement.dataset.deck,style:document.documentElement.dataset.cardStyle,modal:[...document.querySelectorAll('.v7-modal.active')].map(x=>x.id),toast:document.getElementById('toast')?.innerText,logs:document.querySelectorAll('.log-item').length,offline:typeof OfflinePack==='object'?OfflinePack.loaded:null,startHidden:document.getElementById('start-screen').className,startDisplay:getComputedStyle(document.getElementById('start-screen')).display,gallery:document.getElementById('deck-gallery').className,atPoint:document.elementFromPoint(720,685)?.outerHTML?.slice(0,180)})`)); } catch (_) {} if (browser.exceptions.length) console.error('EXCEPTIONS', browser.exceptions); }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
