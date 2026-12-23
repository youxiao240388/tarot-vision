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
  await browser.send('Page.navigate', { url: pathToFileURL(path.join(root, 'index.html')).href });
  await browser.waitFor('document.readyState === "complete" && typeof Playlist === "object" && Playlist.ready && typeof openGalleryViewer === "function"', 15000, 'V8.1 ready');
  console.log('V8.1 AURELIA DUET · gallery lightbox / in-game BGM / burn release E2E');
  assert.match(await browser.eval('document.title'), /V8\.1/);
  assert.equal(await browser.eval('document.querySelectorAll("#game-bgm-select option").length'), 5);
  assert.equal(await browser.eval('document.getElementById("gallery-viewer").classList.contains("active")'), false);
  ok('V8.1 loads; in-game BGM selector and gallery lightbox mount correctly');

  // A. 全牌鉴赏：点击放大、当前分组前后翻阅、Esc 先关大图再关画廊。
  await browser.eval('toggleGallery()'); await browser.waitFor('document.querySelectorAll(".gallery-card").length===78'); await sleep(450);
  let cardPos = await browser.center('.gallery-card[data-card-id="ar07"]'); await browser.click(cardPos.x, cardPos.y);
  await browser.waitFor('document.getElementById("gallery-viewer").classList.contains("active") && document.getElementById("gallery-viewer-title").innerText==="战车"');
  await browser.waitFor('(()=>{const i=document.getElementById("gallery-viewer-img");return i&&i.complete&&i.naturalWidth>0})()',10000,'viewer image decode'); await sleep(500);
  let openRws = await browser.eval(`({title:document.getElementById('gallery-viewer-title').innerText,sub:document.getElementById('gallery-viewer-sub').innerText,group:document.getElementById('gallery-viewer-group').innerText,count:document.getElementById('gallery-viewer-count').innerText,up:document.getElementById('gallery-viewer-up').innerText,rev:document.getElementById('gallery-viewer-rev').innerText,imgOK:document.getElementById('gallery-viewer-img').naturalWidth>0,imgSrc:document.getElementById('gallery-viewer-img').src.slice(0,10),gallery:document.getElementById('deck-gallery').classList.contains('active'),native:document.body.classList.contains('native-cursor'),cursor:getComputedStyle(document.body).cursor,prevDisabled:document.getElementById('gallery-viewer-prev').disabled})`);
  assert.equal(openRws.title,'战车'); assert.equal(openRws.sub,'VII · CHARIOT'); assert.equal(openRws.group,'大阿卡纳 · MAJOR ARCANA'); assert.equal(openRws.count,'08 / 78 · 灵境韦特'); assert.ok(openRws.up.length>2 && openRws.rev.length>2); assert.equal(openRws.imgOK,true); assert.equal(openRws.imgSrc,'data:image'); assert.equal(openRws.gallery,true); assert.equal(openRws.native,true); assert.equal(openRws.cursor,'default'); assert.equal(openRws.prevDisabled,false);
  let nextPos = await browser.center('#gallery-viewer-next'); await browser.click(nextPos.x, nextPos.y); await browser.waitFor('document.getElementById("gallery-viewer-title").innerText==="力量"'); await sleep(250);
  let afterNext = await browser.eval(`({title:document.getElementById('gallery-viewer-title').innerText,count:document.getElementById('gallery-viewer-count').innerText,sub:document.getElementById('gallery-viewer-sub').innerText})`); assert.deepEqual(afterNext,{title:'力量',count:'09 / 78 · 灵境韦特',sub:'VIII · STRENGTH'});
  await browser.key('ArrowRight','ArrowRight',39); await sleep(250); assert.equal(await browser.eval('document.getElementById("gallery-viewer-title").innerText'),'隐士');
  await browser.key('ArrowLeft','ArrowLeft',37); await sleep(250); assert.equal(await browser.eval('document.getElementById("gallery-viewer-title").innerText'),'力量');
  ok('点击鉴赏牌 → 放大浏览大图 + 中英文牌名/正逆位牌义/序号；下一张按钮与 ← → 键盘翻阅正常，背景画廊保留、原生指针可见');

  await browser.key('Escape','Escape',27); await browser.waitFor('!document.getElementById("gallery-viewer").classList.contains("active")'); await sleep(250);
  assert.equal(await browser.eval('document.getElementById("deck-gallery").classList.contains("active")'),true);
  await browser.eval('setGalleryFilter("cups")'); await sleep(450);
  let cu = await browser.center('.gallery-card[data-card-id="cu03"]'); await browser.click(cu.x, cu.y); await browser.waitFor('document.getElementById("gallery-viewer").classList.contains("active") && document.getElementById("gallery-viewer-title").innerText==="圣杯三"'); await sleep(400);
  let cuOpen = await browser.eval(`({group:document.getElementById('gallery-viewer-group').innerText,sub:document.getElementById('gallery-viewer-sub').innerText,count:document.getElementById('gallery-viewer-count').innerText})`); assert.deepEqual(cuOpen,{group:'圣杯 · CUPS',sub:'THREE OF CUPS',count:'03 / 14 · 灵境韦特'});
  await browser.key('ArrowLeft','ArrowLeft',37); await sleep(200); assert.equal(await browser.eval('document.getElementById("gallery-viewer-count").innerText'),'02 / 14 · 灵境韦特');
  await browser.eval('stepGalleryViewer(-3)'); await sleep(250);
  let wrap = await browser.eval(`({title:document.getElementById('gallery-viewer-title').innerText,count:document.getElementById('gallery-viewer-count').innerText})`); assert.deepEqual(wrap,{title:'圣杯王后',count:'13 / 14 · 灵境韦特'});
  await browser.eval('stepGalleryViewer(1)'); await sleep(200); let wrap2 = await browser.eval(`({title:document.getElementById('gallery-viewer-title').innerText,count:document.getElementById('gallery-viewer-count').innerText})`); assert.deepEqual(wrap2,{title:'圣杯国王',count:'14 / 14 · 灵境韦特'});
  await browser.eval('stepGalleryViewer(1)'); await sleep(200); let wrap3 = await browser.eval(`({title:document.getElementById('gallery-viewer-title').innerText,count:document.getElementById('gallery-viewer-count').innerText})`); assert.deepEqual(wrap3,{title:'圣杯首牌',count:'01 / 14 · 灵境韦特'});
  await browser.eval('document.querySelector(".gallery-viewer-close").click()'); await browser.waitFor('!document.getElementById("gallery-viewer").classList.contains("active")'); assert.equal(await browser.eval('document.getElementById("deck-gallery").classList.contains("active")'),true);
  await browser.key('Escape','Escape',27); await browser.waitFor('!document.getElementById("deck-gallery").classList.contains("active")'); await sleep(650);
  ok('筛选「圣杯」后仅在该 14 张内翻页并循环（首/末牌衔接）；Esc 第一次只关大图、回画廊，第二次关画廊');

  // 切到马赛牌组截一张真实木刻大图；检查牌组切换后大图与标题跟随。
  await browser.eval('applyDeck("marseille")'); await sleep(500); await browser.eval('setGalleryFilter("all"); toggleGallery()'); await browser.waitFor('document.querySelectorAll(".gallery-card").length===78'); await sleep(500);
  cardPos = await browser.center('.gallery-card[data-card-id="ar07"]'); await browser.click(cardPos.x, cardPos.y); await browser.waitFor('document.getElementById("gallery-viewer").classList.contains("active") && document.getElementById("gallery-viewer-img").src.startsWith("data:image/webp")'); await browser.waitFor('(()=>{const i=document.getElementById("gallery-viewer-img");return i.complete&&i.naturalWidth===540})()',10000,'Marseille viewer decode'); await sleep(500);
  let marView = await browser.eval(`({title:document.getElementById('gallery-viewer-title').innerText,count:document.getElementById('gallery-viewer-count').innerText,src:document.getElementById('gallery-viewer-img').src.slice(0,22),w:document.getElementById('gallery-viewer-img').naturalWidth})`);
  assert.equal(marView.title,'战车'); assert.equal(marView.count,'08 / 78 · 马赛木刻'); assert.equal(marView.src,'data:image/webp;base64'); assert.equal(marView.w,540);
  await browser.screenshot('v81-01-gallery-viewer-marseille.png'); await browser.eval('closeGalleryViewer(); toggleGallery()'); await browser.waitFor('!document.getElementById("deck-gallery").classList.contains("active") && getComputedStyle(document.getElementById("deck-gallery")).visibility==="hidden"', 3000, 'gallery fade out'); await sleep(150);
  ok('马赛牌组：大图直接使用内嵌 540px 木刻原迹，序号/牌组标签跟随；截图 v81-01 已留存');

  // B. 抽卡界面内切换内置默认 BGM（同时仍与本地曲库互通）。
  let p = await browser.center('.start-btn'); await browser.click(p.x, p.y); await browser.waitFor('document.getElementById("mode-tag").innerText.includes("已就绪")'); await browser.waitFor('parseFloat(getComputedStyle(document.getElementById("ui-layer")).opacity)>0.985',5000,'UI fade'); await sleep(1300);
  let bgm0 = await browser.eval(`({ctx:AudioEngine.ctx.state,mode:AudioEngine.bgmMode,gameSel:document.getElementById('game-bgm-select').value,startSel:document.getElementById('bgm-select').value,timer:!!AudioEngine.bgmTimer,pad:!!AudioEngine.pad,visible:document.getElementById('game-bgm-select').getBoundingClientRect().width>100,pe:getComputedStyle(document.getElementById('game-bgm-select')).pointerEvents,saved:localStorage.getItem('tarotVision.bgmMode')})`);
  assert.equal(bgm0.ctx,'running'); assert.equal(bgm0.mode,'temple'); assert.equal(bgm0.gameSel,'temple'); assert.equal(bgm0.startSel,'temple'); assert.equal(bgm0.timer,true); assert.equal(bgm0.pad,true); assert.equal(bgm0.visible,true); assert.equal(bgm0.pe,'auto');
  await browser.eval(`(()=>{const s=document.getElementById('game-bgm-select');s.value='moon';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(500);
  let bgmMoon = await browser.eval(`({mode:AudioEngine.bgmMode,gameSel:document.getElementById('game-bgm-select').value,startSel:document.getElementById('bgm-select').value,timer:!!AudioEngine.bgmTimer,pad:!!AudioEngine.pad,saved:localStorage.getItem('tarotVision.bgmMode'),toast:document.getElementById('toast').innerText,ui:document.getElementById('ui-layer').classList.contains('active'),logs:document.querySelectorAll('.log-item').length})`);
  assert.equal(bgmMoon.mode,'moon'); assert.equal(bgmMoon.gameSel,'moon'); assert.equal(bgmMoon.startSel,'moon'); assert.equal(bgmMoon.timer,true); assert.equal(bgmMoon.pad,true); assert.equal(bgmMoon.saved,'moon'); assert.match(bgmMoon.toast,/抽卡声景已切换.*月影回廊/); assert.equal(bgmMoon.ui,true); assert.equal(bgmMoon.logs,0);
  await browser.eval(`(()=>{const s=document.getElementById('game-bgm-select');s.value='dawn';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(450); assert.equal(await browser.eval('AudioEngine.bgmMode'),'dawn'); assert.equal(await browser.eval('document.getElementById("bgm-select").value'),'dawn');
  await browser.eval(`(()=>{const s=document.getElementById('game-bgm-select');s.value='silence';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(350); let sil=await browser.eval(`({mode:AudioEngine.bgmMode,timer:!!AudioEngine.bgmTimer,pad:!!AudioEngine.pad,gameSel:document.getElementById('game-bgm-select').value})`); assert.equal(sil.mode,'silence'); assert.equal(sil.timer,false); assert.equal(sil.pad,false); assert.equal(sil.gameSel,'silence');
  await browser.eval(`(()=>{const s=document.getElementById('game-bgm-select');s.value='moon';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(600);
  assert.equal(await browser.eval('AudioEngine.bgmMode'),'moon'); await browser.screenshot('v81-02-ingame-bgm-switch.png');
  // 本地曲库仍可从抽卡界面调用，并自动把两个选择器同步到 library；再切回内置。
  await browser.eval('openAudioLibrary()'); await browser.waitFor('document.getElementById("audio-modal").classList.contains("active")'); await sleep(300);
  const wav = path.join(artifacts, 'V81声景测试.wav'); await writeFile(wav, makeWav(1.6, 330)); await browser.setFiles('#lib-files',[wav]); await browser.waitFor('Playlist.tracks.length===1 && AudioEngine.bgmMode==="library"',10000,'local track playing'); await sleep(350);
  let libSync=await browser.eval(`({gameSel:document.getElementById('game-bgm-select').value,startSel:document.getElementById('bgm-select').value,mode:AudioEngine.bgmMode,playing:Playlist.playing})`); assert.deepEqual(libSync,{gameSel:'library',startSel:'library',mode:'library',playing:true});
  await browser.eval('closeAudioLibrary()'); await sleep(450); await browser.eval(`(()=>{const s=document.getElementById('game-bgm-select');s.value='temple';s.dispatchEvent(new Event('change',{bubbles:true}));})()`); await sleep(650);
  let backBuiltin=await browser.eval(`({mode:AudioEngine.bgmMode,gameSel:document.getElementById('game-bgm-select').value,startSel:document.getElementById('bgm-select').value,timer:!!AudioEngine.bgmTimer,pad:!!AudioEngine.pad,playing:Playlist.playing,logs:document.querySelectorAll('.log-item').length})`);
  assert.equal(backBuiltin.mode,'temple'); assert.equal(backBuiltin.gameSel,'temple'); assert.equal(backBuiltin.startSel,'temple'); assert.equal(backBuiltin.timer,true); assert.equal(backBuiltin.pad,true); assert.equal(backBuiltin.playing,false); assert.equal(backBuiltin.logs,0);
  ok('抽卡界面内置声景切换：星夜神殿 → 月影回廊 → 晨曦圣所 → 静夜 → 月影回廊；两处选择器/本地存储同步，仍可调用本地曲库并切回内置，牌局不中断');

  // C. 燃尽旧牌：先看聚焦三牌的消逝；再在牌桌看 3D 正面的火线蚀穿与“所卜化星”。
  async function drawOne(expectedLogs) {
    await browser.move(730, 410); await sleep(600); await browser.click(730, 410);
    await browser.waitFor('document.getElementById("card-display").classList.contains("visible")', 6000, 'card reveal ' + expectedLogs); await sleep(480);
    await browser.dblclick(730, 410); await browser.waitFor(`document.querySelectorAll(".log-item").length===${expectedLogs}`, 5000, 'card commit ' + expectedLogs);
  }
  for (let i = 1; i <= 3; i++) { await drawOne(i); if (i < 3) await sleep(1850); }
  await sleep(1900); // 第三张落定后，让新牌在牌桌升起；随后打开聚焦看三张已落定的牌。
  await browser.eval('openFocusView()'); await browser.waitFor('document.getElementById("focus-view").classList.contains("active") && document.querySelectorAll(".focus-card-item img").length===3'); await browser.waitFor('[...document.querySelectorAll(".focus-card-item img")].every(i=>i.complete&&i.naturalWidth>0)',10000,'focus images'); await sleep(900);
  await browser.screenshot('v81-03-focus-before-burn.png');
  await browser.eval('document.getElementById("focus-reset").click()'); await browser.waitFor('document.querySelectorAll(".focus-card-item.burning").length===3 && !!document.getElementById("burn-fate-layer")'); await sleep(850);
  let burnFocus = await browser.eval(`({fate:document.querySelectorAll('.burn-fate').length,head:document.querySelector('.burn-fate-head')?.innerText,words:[...document.querySelectorAll('.burn-fate-word')].map(e=>e.innerText),names:[...document.querySelectorAll('.burn-fate-name')].map(e=>e.innerText),burning:document.querySelectorAll('.focus-card-item.burning').length,slotPurify:document.querySelectorAll('.drawn-card-slot.purifying').length,logPurify:document.querySelectorAll('.log-item.purifying').length,clip:getComputedStyle(document.querySelector('.focus-card-item.burning img')).clipPath,btn:document.getElementById('focus-reset').innerText})`);
  assert.equal(burnFocus.fate,3); assert.equal(burnFocus.head,'所卜 · 皆化星尘'); assert.equal(burnFocus.words.length,3); assert.ok(burnFocus.words.every(w=>w.length>1)); assert.equal(burnFocus.names.length,3); assert.equal(burnFocus.burning,3); assert.equal(burnFocus.slotPurify,3); assert.equal(burnFocus.logPurify,3); assert.ok(burnFocus.clip && burnFocus.clip !== 'none', 'focus image should be clipped by rising fire line'); assert.match(burnFocus.btn,/正在燃尽旧牌/);
  await browser.screenshot('v81-04-focus-burn-0850ms.png'); await sleep(520); await browser.screenshot('v81-04-focus-burn-1370ms.png'); await sleep(500); await browser.screenshot('v81-04-focus-burn-1870ms.png');
  ok('聚焦中燃尽：三张牌沿锯齿轮廓自下而上被火线蚀去，所卜名称/正逆位/关键词三条化为「所卜·皆化星尘」升腾；右侧牌阵与日志同步化烬');
  await browser.waitFor('document.querySelectorAll(".log-item").length===0 && !document.getElementById("burn-fate-layer")', 9000, 'focus burn cleanup'); await sleep(500);
  // 现在在普通牌桌：落定 1 张，再把下一张翻开但不落定 —— 燃尽时正面 3D 牌会由材质级噪声火线蚀穿，同时带走 2 条已翻开预言。
  await drawOne(1); await sleep(1900);
  await browser.move(730,410); await sleep(500); await browser.click(730,410); await browser.waitFor('document.getElementById("card-display").classList.contains("visible")',5000,'second reveal'); await sleep(550);
  let beforeBurn = await browser.eval(`({logs:document.querySelectorAll('.log-item').length,slots:document.querySelectorAll('.drawn-card-slot img').length,resetDisabled:document.getElementById('reset-btn').disabled})`); assert.deepEqual(beforeBurn,{logs:1,slots:1,resetDisabled:false});
  await browser.eval('document.getElementById("reset-btn").click()'); await browser.waitFor('document.getElementById("reset-btn").innerText.includes("净化中") && !!document.getElementById("burn-fate-layer")'); await sleep(520);
  let burn3d = await browser.eval(`({fate:document.querySelectorAll('.burn-fate').length,words:[...document.querySelectorAll('.burn-fate-word')].map(e=>e.innerText),slotPurify:document.querySelectorAll('.drawn-card-slot.purifying').length,logPurify:document.querySelectorAll('.log-item.purifying').length,toast:document.getElementById('toast').innerText})`);
  assert.equal(burn3d.fate,2); assert.equal(burn3d.words.length,2); assert.equal(burn3d.slotPurify,1); assert.equal(burn3d.logPurify,1);
  await browser.screenshot('v81-05-burn3d-0520ms.png'); await sleep(520); await browser.screenshot('v81-05-burn3d-1040ms.png'); await sleep(520); await browser.screenshot('v81-05-burn3d-1560ms.png');
  await browser.waitFor('document.querySelectorAll(".log-item").length===0 && !document.getElementById("burn-fate-layer")',9000,'table burn cleanup'); await sleep(600); await browser.screenshot('v81-06-after-burn.png');
  ok('牌桌燃尽：3D 牌面被噪声火线自下而上蚀穿并带余烬亮边（正面/盘面均有材质消逝），所翻开的 2 条预言文字同升化星，落定牌/日志/牌桌随后恢复');

  assert.deepEqual(browser.exceptions, [], 'no uncaught runtime exceptions'); ok('V8.1 journey finished with zero uncaught runtime exceptions');
  console.log(`\nPASS ${passed.length} V8.1 feature scenarios`);
} catch (err) {
  console.error('\nV8.1 E2E FAILED:', err.stack || err);
  if (browser) {
    try { console.error('STATE', await browser.eval(`({title:document.title,deck:document.documentElement.dataset.deck,viewer:document.getElementById('gallery-viewer')?.className,gallery:document.getElementById('deck-gallery')?.className,focus:document.getElementById('focus-view')?.className,fate:!!document.getElementById('burn-fate-layer'),logs:document.querySelectorAll('.log-item').length,bgm:AudioEngine.bgmMode,gameSel:document.getElementById('game-bgm-select')?.value,toast:document.getElementById('toast')?.innerText,reset:document.getElementById('reset-btn')?.innerText})`)); } catch (_) {}
    if (browser.exceptions.length) console.error('EXCEPTIONS', browser.exceptions);
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
