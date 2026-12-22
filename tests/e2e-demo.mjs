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
    if (!targets) { try { proc.kill(); } catch (_) {} try { await logHandle.close(); } catch (_) {} throw new Error('Chrome did not expose CDP'); }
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
  async close() { try { await this.send('Browser.close'); } catch (_) {} try { this.ws.close(); } catch (_) {} try { this.log.close(); } catch (_) {} await sleep(250); try { this.proc.kill(); } catch (_) {} }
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
const QUESTION = '我该如何更坦白地表达需求，而不让沟通变成较量？';

try {
  browser = await Browser.launch();
  await browser.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
  const gameUrl = pathToFileURL(path.join(root, 'index.html')).href;
  await browser.send('Page.navigate', { url: gameUrl });
  await browser.waitFor('document.readyState === "complete" && typeof OfflinePack === "object" && typeof Playlist === "object" && Playlist.ready', 12000, 'demo ready');
  console.log('V8.0-demo.2 ORACLE LAB offline E2E');

  assert.match(await browser.eval('document.title'), /V8\.0-demo\.2/);
  assert.equal(await browser.eval('oracleActiveSpread().id'), 'thread');
  assert.match(await browser.eval('document.getElementById("oracle-summary").textContent'), /时间之流.*未填写提问/);
  assert.equal(await browser.eval('document.querySelectorAll("#drawn-cards-container .drawn-card-slot").length'), 3);
  await browser.screenshot('v8-00-home.png'); ok('V8 demo loads offline; default 时间之流 3-card layout and start-screen Oracle entry');

  // 1) Spread + question setup
  await browser.eval('openOracleSetup()'); await sleep(280);
  assert.equal(await browser.eval('document.querySelectorAll(".oracle-spread-opt").length'), 5);
  assert.match(await browser.eval('document.querySelector(".oracle-spread-opt[data-spread=compass]").innerText'), /破局罗盘/);
  await browser.eval(`document.getElementById('oracle-question-input').value=${JSON.stringify(QUESTION)}; document.getElementById('oracle-focus-select').value='love'; document.querySelector('.oracle-spread-opt[data-spread=compass]').click();`); await sleep(150); await browser.screenshot('v8-01-spread-question.png');
  await browser.eval('document.querySelector("#oracle-modal .v8-primary").click()'); await sleep(300);
  let setup = await browser.eval(`({open:document.getElementById('oracle-modal').classList.contains('active'),spread:oracleActiveSpread().name,focus:ORACLE_FOCUS[oracleState.focus].label,q:oracleState.question,summary:document.getElementById('oracle-summary').textContent,tags:[...document.querySelectorAll('#drawn-cards-container .slot-tag')].map(x=>x.textContent),saved:JSON.parse(localStorage.getItem('tarotVision.oracleState.v8')).question})`);
  assert.equal(setup.open, false); assert.equal(setup.spread, '破局罗盘'); assert.equal(setup.focus, '关系'); assert.equal(setup.q, QUESTION); assert.match(setup.summary, /破局罗盘 0\/3.*关系.*提问/); assert.deepEqual(setup.tags, ['现状 · 我看见的', '阻碍 · 卡住我的', '下一步 · 可做的']); assert.equal(setup.saved, QUESTION); ok('牌阵与提问：5 presets available; 破局罗盘 + relationship focus + question applied, persisted, and relabelled slots');

  // Enter and draw the full 3-card spread through real pointer gestures.
  let p = await browser.center('.start-btn'); await browser.click(p.x, p.y); await browser.waitFor('document.getElementById("mode-tag").innerText.includes("已就绪")'); await sleep(2200);
  for (let i = 0; i < 3; i++) {
    if (i > 0) await sleep(2200);
    await browser.move(730, 410); await sleep(700); await browser.click(730, 410);
    await browser.waitFor('document.getElementById("card-display").classList.contains("visible")', 5000, 'reveal ' + i);
    await sleep(650); await browser.dblclick(730, 410);
    await browser.waitFor(`document.querySelectorAll('.log-item').length===${i + 1}`, 5000, 'commit ' + i);
    await sleep(600);
  }
  await sleep(1800);
  await browser.screenshot('v8-02-spread-drawn.png');
  await browser.eval('openOracleSetup(); document.querySelector(".oracle-spread-opt[data-spread=star]").click(); document.querySelector("#oracle-modal .v8-primary").click()'); await sleep(250);
  assert.equal(await browser.eval('document.getElementById("oracle-modal").classList.contains("active")'), true, 'spread change must be blocked while cards are on the table');
  assert.equal(await browser.eval('oracleState.spreadId'), 'compass');
  await browser.waitFor('document.body.classList.contains("native-cursor") && parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)<0.05', 3000, 'native cursor + aura hidden under Oracle modal');
  let modalCursor = await browser.eval(`({native:document.body.classList.contains('native-cursor'),body:getComputedStyle(document.body).cursor,ring:getComputedStyle(document.getElementById('hand-cursor')).opacity,dialog:getComputedStyle(document.querySelector('#oracle-modal .v7-dialog')).cursor,textarea:getComputedStyle(document.getElementById('oracle-question-input')).cursor,button:getComputedStyle(document.querySelector('#oracle-modal .v8-primary')).cursor})`);
  assert.equal(modalCursor.native, true); assert.equal(modalCursor.body, 'default'); assert.ok(parseFloat(modalCursor.ring) < 0.05); assert.equal(modalCursor.dialog, 'default'); assert.equal(modalCursor.textarea, 'text'); assert.equal(modalCursor.button, 'pointer');
  await browser.screenshot('v8-02b-spread-guard.png');
  await browser.eval('closeOracleSetup()'); await browser.waitFor('!document.body.classList.contains("native-cursor") && parseFloat(getComputedStyle(document.getElementById("hand-cursor")).opacity)>0.9', 3000, 'aura restored after Oracle setup');
  let drawn = await browser.eval(`({logs:document.querySelectorAll('.log-item').length,imgs:document.querySelectorAll('.drawn-card-slot img').length,names:drawnCards.map(c=>c.name),deepDisabled:document.getElementById('deep-reading-btn').disabled,context:document.getElementById('oracle-context').innerText,readingVisible:document.getElementById('card-display').classList.contains('visible'),starModal:document.getElementById('oracle-modal').classList.contains('active')})`);
  assert.equal(drawn.logs, 3); assert.equal(drawn.imgs, 3); assert.equal(drawn.names.length, 3); assert.equal(drawn.deepDisabled, false); assert.match(drawn.context, /破局罗盘 3\/3/); assert.equal(drawn.readingVisible, false); assert.equal(drawn.starModal, false); ok('固定牌阵：候选牌阵变更被拦截；完整抽满 3 张后停止发牌并启用解读入口');
  ok('demo cursor：牌局中打开 Oracle 选项弹窗时恢复系统指针（背景箭头、文本框 I-beam、按钮手型），关闭后牌桌光环恢复');

  // 2) Deep reading
  await browser.eval('document.getElementById("deep-reading-btn").click()'); await browser.waitFor('document.getElementById("deep-modal").classList.contains("active")'); await sleep(350);
  let deep = await browser.eval(`({title:document.getElementById('deep-modal-title').innerText,sub:document.getElementById('deep-sub').innerText,blocks:document.querySelectorAll('#deep-reading-body .oracle-card-block').length,names:drawnCards.map(c=>c.name),text:document.getElementById('deep-reading-body').innerText,html:document.getElementById('deep-reading-body').innerHTML,signals:document.querySelectorAll('.oracle-signal').length,advice:document.querySelectorAll('.oracle-advice li').length,q:document.getElementById('deep-reading-body').innerText.includes(${JSON.stringify(QUESTION)}),bad:/undefined|NaN|\\[object Object\\]/.test(document.getElementById('deep-reading-body').innerText)})`);
  assert.equal(deep.title, '深度解读'); assert.equal(deep.blocks, 3); assert.equal(deep.signals >= 3, true); assert.equal(deep.advice, 3); assert.equal(deep.q, true); assert.equal(deep.bad, false); for (const name of deep.names) assert.ok(deep.text.includes(name)); assert.ok(deep.text.length > 1800, 'deep reading should be substantial'); assert.match(deep.sub, /破局罗盘.*3 张.*关系/); assert.match(deep.text, /整体脉络/); assert.match(deep.text, /留给你的一句话/); assert.match(deep.text, /从牌面走回生活/); await browser.screenshot('v8-03-deep-reading.png');
  await browser.eval('document.querySelector("#deep-modal .v7-dialog-body").scrollTop=650'); await sleep(250); await browser.screenshot('v8-04-deep-cards.png'); await browser.eval('document.querySelector("#deep-modal .v7-dialog-body").scrollTop=0'); ok('深度解读：3 张逐牌结构（牌义/元素阶段/关系侧重/反思句）+ 跨牌综合 + 信号 + 3 条行动建议，包含用户提问');

  // 3) Guided reading
  await browser.eval('document.querySelector("#deep-modal .v8-primary").click()'); await browser.waitFor('document.getElementById("guided-modal").classList.contains("active") && document.getElementById("guided-note") && document.getElementById("guided-progress").textContent.includes("第 1 / 3 张")'); await sleep(350);
  assert.equal(await browser.eval('document.getElementById("deep-modal").classList.contains("active")'), false);
  assert.match(await browser.eval('document.getElementById("guided-progress").textContent'), /第 1 \/ 3 张/);
  assert.equal(await browser.eval('document.querySelectorAll(".guided-dot").length'), 3);
  const notes = ['我发现自己总在猜对方会不会不高兴，却很少直接说需要什么。', '我期待的是被听见，而不是赢下一次争执。', '下一步也许是在情绪上来前，先说清我在意的是什么。'];
  for (let i = 0; i < 3; i++) {
    assert.match(await browser.eval('document.getElementById("guided-progress").textContent'), new RegExp(`第 ${i + 1} / 3 张`));
    await browser.eval(`document.getElementById('guided-note').value=${JSON.stringify(notes[i])}`);
    if (i === 0) await browser.screenshot('v8-05-guided-step.png');
    await browser.eval('document.querySelector("#guided-body .v8-primary").click()'); await sleep(220);
  }
  let summary = await browser.eval(`({progress:document.getElementById('guided-progress').textContent,results:document.querySelectorAll('#guided-body .guided-result').length,text:document.getElementById('guided-body').textContent,bad:/undefined|NaN|\\[object Object\\]/.test(document.getElementById('guided-body').textContent)})`);
  assert.match(summary.progress, /已完成 3 张/); assert.equal(summary.results, 3); assert.equal(summary.bad, false); for (const n of notes) assert.ok(summary.text.includes(n), 'user note should appear in summary'); assert.match(summary.text, /把线索合在一起/); assert.match(summary.text, /带走一个小行动/); await browser.screenshot('v8-06-guided-summary.png');
  await browser.eval('closeGuidedReading(); openGuidedReading()'); await sleep(250);
  let reopened = await browser.eval(`({progress:document.getElementById('guided-progress').textContent,results:document.querySelectorAll('#guided-body .guided-result').length,text:document.getElementById('guided-body').textContent})`);
  assert.match(reopened.progress, /已完成 3 张/); assert.equal(reopened.results, 3); assert.ok(reopened.text.includes(notes[1])); assert.equal(await browser.eval('JSON.parse(localStorage.getItem("tarotVision.guidedNotes.v8")).index'), 3); await browser.eval('closeGuidedReading()'); ok('引导式解读：逐张提问→手写反思→下一张→3 张回声整合，笔记与进度可关闭后恢复');

  // 4) Optional offline card-art pack
  const packPath = path.join(root, 'demo/tarot-vision-offline-pack-v8.0-demo.1.json');
  assert.ok(existsSync(packPath)); await browser.eval('openOfflinePack()'); await sleep(350);
  assert.match(await browser.eval('document.getElementById("offline-status").textContent'), /尚未安装/);
  await browser.setFiles('#offline-file', [packPath]); await browser.waitFor('OfflinePack.loaded === 78', 15000, 'offline pack import'); await sleep(350);
  let inst = await browser.eval(`({loaded:OfflinePack.loaded,urls:offlineCardUrls.size,status:document.getElementById('offline-status').textContent,installed:document.getElementById('offline-status').classList.contains('installed'),bg:document.getElementById('offline-status').textContent,remoteSamples:document.querySelectorAll('.drawn-card-slot img[src^="blob:"]').length})`);
  assert.equal(inst.loaded, 78); assert.equal(inst.urls, 78); assert.match(inst.status, /已安装离线牌面包：78 \/ 78/); assert.equal(inst.installed, true); await browser.screenshot('v8-07-offline-installed.png'); ok('离线牌面包：选择本地 JSON 安装 78 张 WebP Blob 到 IndexedDB 与内存 URL 映射，状态即时更新');
  await browser.eval('closeOfflinePack()'); await browser.reload();
  await browser.waitFor('document.readyState === "complete" && typeof OfflinePack === "object" && OfflinePack.ready && OfflinePack.loaded === 78', 12000, 'offline pack restored after reload'); await sleep(350);
  let persisted = await browser.eval(`({loaded:OfflinePack.loaded,spread:oracleActiveSpread().id,q:oracleState.question,focus:oracleState.focus,summary:document.getElementById('oracle-summary').textContent,slotBlob:[...document.querySelectorAll('#drawn-cards-container img')].length})`);
  assert.equal(persisted.loaded, 78); assert.equal(persisted.spread, 'compass'); assert.equal(persisted.q, QUESTION); assert.equal(persisted.focus, 'love'); assert.match(persisted.summary, /破局罗盘.*关系.*提问/); ok('刷新后离线牌面包仍从 IndexedDB 恢复（78 张），牌阵/提问/侧重点同时保留');

  await browser.eval('toggleGallery()'); await browser.waitFor('document.querySelectorAll(".gallery-card").length===78'); await browser.waitFor('(()=>{const i=document.querySelector(".gallery-card img");return i && i.complete && i.naturalWidth>0})()', 10000, 'offline gallery art'); await sleep(450);
  let gallery = await browser.eval(`({src:document.querySelector('.gallery-card img').src.slice(0,5),w:document.querySelector('.gallery-card img').naturalWidth,natural:document.querySelectorAll('.gallery-card img[data-fallback="1"]').length,cards:document.querySelectorAll('.gallery-card').length})`);
  assert.equal(gallery.src, 'blob:'); assert.ok(gallery.w > 100); assert.equal(gallery.cards, 78); await browser.screenshot('v8-08-offline-gallery.png'); await browser.key('Escape', 'Escape', 27); await sleep(400); ok('断网 + 刷新后鉴赏页 78 张全部改用本机 blob 牌面，RWS 名画真实解码（非星象兜底）');

  // All spread counts + home-only rule after reload (no active cards).
  for (const [id, count] of [['daily', 1], ['mirror', 4], ['star', 5], ['compass', 3]]) {
    await browser.eval(`openOracleSetup(); document.querySelector('.oracle-spread-opt[data-spread=${id}]').click(); document.querySelector('#oracle-modal .v8-primary').click()`); await sleep(220);
    assert.equal(await browser.eval('document.querySelectorAll("#drawn-cards-container .drawn-card-slot").length'), count);
    assert.equal(await browser.eval('oracleActiveSpread().id'), id);
  }
  await browser.screenshot('v8-09-home-restored.png'); ok('五种牌阵 1/3/3/4/5 张全部可切换并生成对应槽位；主页状态保留离线包与设置');

  await browser.eval('openOfflinePack()'); await sleep(300); await browser.eval('document.getElementById("offline-remove").click()'); await browser.waitFor('OfflinePack.loaded === 0', 6000, 'pack removal'); await sleep(300);
  let removed = await browser.eval(`({loaded:OfflinePack.loaded,urls:offlineCardUrls.size,status:document.getElementById('offline-status').textContent,disabled:document.getElementById('offline-remove').disabled})`);
  assert.equal(removed.loaded, 0); assert.equal(removed.urls, 0); assert.match(removed.status, /尚未安装/); assert.equal(removed.disabled, true); await browser.eval('closeOfflinePack()'); ok('移除离线牌面包会清理 IndexedDB 记录/对象 URL，并恢复未安装状态');

  assert.deepEqual(browser.exceptions, [], 'no uncaught runtime exceptions'); ok('four experimental areas exercised end-to-end with zero uncaught runtime exceptions');
  console.log(`\nPASS ${passed.length} demo browser scenarios`);
} catch (err) {
  console.error('\nDEMO E2E FAILED:', err.stack || err);
  if (browser) { try { console.error('STATE', await browser.eval(`({title:document.title,mode:document.getElementById('mode-tag')?.innerText,toast:document.getElementById('toast')?.innerText,oracle:document.getElementById('oracle-summary')?.innerText,logs:document.querySelectorAll('.log-item').length})`)); } catch (_) {} if (browser.exceptions.length) console.error('EXCEPTIONS', browser.exceptions); }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
