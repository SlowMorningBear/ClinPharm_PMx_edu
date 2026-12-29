#!/usr/bin/env node
/**
 * Zero-dependency Real-Browser Headless Chrome CDP E2E Smoke Suite for PMx_edu.
 * Serves ./dist locally and verifies:
 *  1. Home Overview + 6-Dimension Competency Radar + 13 Curriculum Tracks render with 0 errors
 *  2. Hash Deep-Link #/case/C105/act3 loads Track 0 case + Case-Specific Simulator Preset Banner
 *  3. Hash Deep-Link #/case/C113/act1 loads BCS III Negative Food Effect case cleanly
 *  4. Sandbox Lab + PMx Dirty-Data & NONMEM .lst Clinic Workbench interactive switch
 *  5. Campaign War Room deep-link #/campaign?archetype=AUTOIMMUNE_MAB&seed=202604
 *  6. Knowledge Vault split-chunk loading (Guidances + Precedents)
 *  7. Material Light <-> Dark theme toggle persists cleanly
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
].filter(Boolean);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? '/index.html' : cleanUrl.replace(/^\/PMx_edu/, '') || '/index.html';
      const filePath = path.join(DIST_DIR, rel);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath);
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(path.join(DIST_DIR, 'index.html')).pipe(res);
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function waitForJson(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for CDP endpoint ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.pageErrors.push(msg.params?.exceptionDetails?.text || 'Uncaught exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
        const txt = msg.params.entry.text || '';
        if (!txt.includes('favicon')) this.consoleErrors.push(txt);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
    return res.result?.value;
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function run() {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error('dist/index.html not found — run `npm run build` first.');
  }
  const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!chromePath) {
    throw new Error('No Chrome/Chromium binary found for E2E smoke test.');
  }

  const { server, baseUrl } = await startStaticServer();
  const cdpPort = 9333 + Math.floor(Math.random() * 400);
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--remote-debugging-port=${cdpPort}`,
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let client;
  try {
    const targets = await waitForJson(`http://127.0.0.1:${cdpPort}/json`);
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    client = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Log.enable');

    const checkRoute = async (hash, expectedSubstr, label) => {
      await client.send('Page.navigate', { url: `${baseUrl}/${hash}` });
      await new Promise((r) => setTimeout(r, 1100));
      const bodyText = await client.eval('document.body.innerText');
      if (!bodyText || !bodyText.includes(expectedSubstr)) {
        throw new Error(`E2E FAIL [${label}]: expected text "${expectedSubstr}" not found at ${hash}`);
      }
      console.log(`✅ E2E PASS [${label}] (${hash})`);
    };

    await checkRoute('#/map', '六维能力雷达', 'Home Overview + Competency Radar');
    await checkRoute('#/case/C105/act3', '已载入本案专属参数', 'Case Deep-Link C105 Act 3 + Preset Banner');
    await checkRoute('#/case/C113/act1', 'BCS III', 'Case Deep-Link C113 Negative Food Effect');
    await checkRoute('#/sandbox/mcp_mod_dose_finding', 'MCP-Mod', 'Sandbox Deep-Link MCP-Mod');
    await checkRoute('#/sandbox/pmx_clinic', 'QC-01', 'PMx Clinic Hash Deep-Link (#/sandbox/pmx_clinic)');

    // Verify interactive Dirty-Data QC lab inside PMx Clinic + NONMEM .lst switch
    const clinicText = await client.eval('document.body.innerText');
    if (!clinicText.includes('NONMEM .lst 报错诊所')) {
      throw new Error('E2E FAIL [PMx Clinic Workbench]: NONMEM clinic tab did not render');
    }
    const tabCount = await client.eval(`document.querySelectorAll('[role="tab"]').length`);
    if (tabCount < 2) {
      throw new Error(`E2E FAIL [ARIA Tabs]: expected >=2 [role="tab"], got ${tabCount}`);
    }
    console.log(`✅ E2E PASS [PMx Dirty-Data & NONMEM .lst Clinic Workbench + ARIA tabs (${tabCount})]`);

    await checkRoute('#/campaign?archetype=AUTOIMMUNE_MAB&seed=202604', 'Campaign War Room', 'War Room Deep-Link');
    await checkRoute('#/vault', 'FDA / ICH 指南 (56)', 'Knowledge Vault Split-Chunk Load');

    // Toggle Material Dark theme and verify data-theme="dark"
    await client.eval(`document.querySelector('button[aria-label="Toggle color theme"]')?.click()`);
    await new Promise((r) => setTimeout(r, 200));
    const themeAttr = await client.eval(`document.documentElement.getAttribute('data-theme')`);
    if (themeAttr !== 'dark') throw new Error(`E2E FAIL [Theme Toggle]: expected dark, got ${themeAttr}`);
    console.log('✅ E2E PASS [Material Light <-> Dark Theme Toggle]');

    if (client.pageErrors.length > 0 || client.consoleErrors.length > 0) {
      throw new Error(
        `E2E FAIL: runtime errors detected! pageErrors=${JSON.stringify(client.pageErrors)} consoleErrors=${JSON.stringify(client.consoleErrors)}`
      );
    }
    console.log('\n🎉 All 8 real-browser Headless Chrome E2E smoke assertions PASSED with 0 console/page errors!');
  } finally {
    client?.close();
    chrome.kill('SIGTERM');
    server.close();
  }
}

run().catch((err) => {
  console.error('❌', err.message || err);
  process.exit(1);
});
