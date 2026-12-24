import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const chrome = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync);
if (!chrome) throw new Error('Set CHROME_PATH to a Chrome or Chromium executable.');
const root = resolve('dist/juvo/browser');
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.avif':'image/avif', '.ico':'image/x-icon' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = resolve(root, '.' + path);
  if (!file.startsWith(root + '\\') && !file.startsWith(root + '/') && file !== root) { res.writeHead(403).end(); return; }
  if (!extname(file)) file = join(file, 'index.html');
  try { res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const profile = await mkdtemp(join(tmpdir(), 'juvo-chrome-'));
const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let browserErrors = ''; child.stderr?.on('data', chunk => { browserErrors += chunk; });
child.on('error', error => { browserErrors += error.message; });
const sleep = ms => new Promise(done => setTimeout(done, ms));
let socket;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i=0; i<100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error('Chrome did not start. ' + browserErrors);
  const port = (await readFile(portFile, 'utf8')).split('\n')[0].trim();
  const target = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method:'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen=done; socket.onerror=fail; });
  let id=0;
  const pending = new Map();
  socket.onmessage = event => {
    const message=JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject }=pending.get(message.id); pending.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    }
  };
  const call = (method, params={}) => new Promise((resolve, reject) => {
    const key=++id; pending.set(key, { resolve, reject }); socket.send(JSON.stringify({ id:key, method, params }));
  });
  await call('Page.enable');
  for (const width of [375, 768, 1440]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
    for (const path of ['/', '/about', '/services', '/pricing']) {
      await call('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + path });
      let result;
      for (let i=0; i<80; i++) {
        await sleep(100);
        const evaluation=await call('Runtime.evaluate', { expression: 'JSON.stringify({ ready: document.readyState, path: location.pathname, h1: document.querySelector("main h1")?.textContent, width: innerWidth, scroll: document.documentElement.scrollWidth })', returnByValue: true });
        try { result=JSON.parse(evaluation.result.value); } catch {}
        if (result?.ready === 'complete' && result.path === path && result.h1) break;
      }
      assert.ok(result?.h1 && result.path === path, 'Page failed: ' + path);
      assert.ok(result.scroll <= result.width + 1, 'Horizontal overflow: ' + width + ' ' + path + ' ' + JSON.stringify(result));
      console.log(width + 'px ' + path + ' passed');
    }
  }
} finally {
  socket?.close(); child.kill(); server.close();
  await sleep(500);
  if (resolve(dirname(profile)) === resolve(tmpdir()) && profile.split(/[\\/]/).pop().startsWith('juvo-chrome-')) {
    await rm(profile, { recursive:true, force:true, maxRetries:5, retryDelay:200 }).catch(() => {});
  }
}


process.exit(0);
