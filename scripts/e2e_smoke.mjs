#!/usr/bin/env node
// Node 22+ and local Chrome/Chromium. Run after building dist.
// Set CHROME_PATH for another browser binary, PMX_E2E_ARTIFACTS for a failure screenshot.
import os from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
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
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      const filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
      // A missing chunk must be visible to CDP as a 404, never a 200 SPA fallback.
      if (!filePath.startsWith(DIST_DIR + path.sep) || !fs.statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function until(label, check, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await delay(75);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function exceptionText(details) {
  return details?.exception?.description || details?.text || 'Unknown browser exception';
}

class CdpClient {
  constructor(url, origin) {
    this.ws = new WebSocket(url);
    this.origin = origin;
    this.id = 0;
    this.pending = new Map();
    this.requests = new Map();
    this.errors = new Set();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', () => reject(new Error('Chrome CDP connection failed')));
    });
    this.ws.addEventListener('message', (ev) => {
      const { id, method, params, error, result } = JSON.parse(String(ev.data));
      if (id) {
        const call = this.pending.get(id);
        if (!call) return;
        this.pending.delete(id);
        clearTimeout(call.timer);
        if (error) call.reject(new Error(error.message));
        else call.resolve(result);
      } else if (method === 'Network.requestWillBeSent') {
        this.requests.set(params.requestId, params.request.url);
        const url = URL.parse(params.request.url);
        if (url && ['http:', 'https:'].includes(url.protocol) && url.origin !== this.origin) {
          this.errors.add('Unexpected external resource from ' + url.origin);
        }
      } else if (method === 'Network.responseReceived' && params.response.status >= 400) {
        this.networkError(params.response.url, `HTTP ${params.response.status}`);
      } else if (method === 'Network.loadingFailed') {
        this.networkError(this.requests.get(params.requestId), params.errorText);
        this.requests.delete(params.requestId);
      } else if (method === 'Network.loadingFinished') {
        this.requests.delete(params.requestId);
      } else if (method === 'Runtime.exceptionThrown') {
        this.errors.add(exceptionText(params.exceptionDetails));
      } else if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) {
        const message = params.args.map((arg) => arg.value ?? arg.description ?? arg.type).join(' ');
        this.errors.add(`console.${params.type}: ${message}`);
      } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
        const { source, text, url, networkRequestId } = params.entry;
        if (source === 'network') this.networkError(url || this.requests.get(networkRequestId), text);
        else this.errors.add(`${source}: ${text}`);
      }
    });
    for (const domain of ['Page', 'Runtime', 'Network', 'Log']) await this.send(`${domain}.enable`);
    await this.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "localStorage.setItem('pmx_edu_language_v1', 'zh')",
    });
  }

  networkError(url, message) {
    const origin = URL.parse(url)?.origin;
    this.errors.add(`${origin === this.origin ? 'site' : 'resource'} ${url ?? '(unknown URL)'} ${message}`);
  }

  assertClean() {
    if (this.errors.size) throw new Error([...this.errors].join('\n'));
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 15000);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(fn, ...args) {
    const expression = `(${fn})(...${JSON.stringify(args)})`;
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (res.exceptionDetails) throw new Error(exceptionText(res.exceptionDetails));
    return res.result?.value;
  }
}

async function checkApp(client) {
  const wait = async (label, check, ...args) => {
    await until(label, async () => {
      client.assertClean();
      try {
        return await client.eval(check, ...args);
      } catch (err) {
        if (/Execution context was destroyed|Cannot find context/.test(err.message)) return false;
        throw err;
      }
    });
    client.assertClean();
    console.log(`PASS ${label}`);
  };
  const route = async (hash, ...markers) => {
    const { errorText } = await client.send('Page.navigate', { url: client.origin + '/' + hash });
    if (errorText) throw new Error(`${hash} ${errorText}`);
    await wait(`${hash} ${markers.join(' / ')}`, (hash, markers) => {
      if (location.hash !== hash || !markers.every(s => document.body?.innerText.includes(s))) return false;
      // Changing the hash can leave the previous case (and its identical controls) visible briefly.
      const act3 = hash.match(/^#\/case\/(C\d+)\/act3$/);
      return !act3 || (document.getElementById(act3[1] + '-E1') &&
        !document.body.innerText.includes('正在按需加载定量模拟引擎'));
    }, hash, markers);
  };
  const click = (text) => client.eval((text) => {
    const button = [...document.querySelectorAll('button')].find((b) => b.innerText.includes(text) && !b.disabled);
    if (!button) throw new Error(`Missing enabled button: ${text}`);
    button.click();
  }, text);
  const slider = (name, value) => client.eval((name, value) => {
    const label = [...document.querySelectorAll('label')].find((l) => l.innerText.includes(name));
    const input = label?.querySelector('input[type=range]');
    if (!input) throw new Error(`Missing range: ${name}`);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, name, value);
  const med = (mg) => wait(`Grid MED ${mg} mg`, (mg) =>
    [...document.querySelectorAll('div')].some((el) =>
      el.innerText === '网格 MED' && el.nextElementSibling?.innerText === mg + ' mg'), mg);

  await route('#/map', '六维能力雷达');
  await wait('Assignment catalogue does not fetch the worksheets on the map', () =>
    document.querySelectorAll('#assignments button').length === 13 &&
    !performance.getEntriesByType('resource').some(e => e.name.includes('/AssignmentStudio-')));
  await route('#/case/C105/act3', '已载入本案专属参数');
  await wait('C105 exercise and half-life control are ready', () =>
    document.querySelectorAll('#C105-E1 input').length === 3 &&
    Boolean(document.querySelector('input[type=number][aria-label*="消除半衰期"]:enabled')));
  await click('核对读数');
  await wait('Blank readings rejected', () => document.querySelector('#C105-E1 [role=status]').innerText.includes('0 / 3'));
  await client.eval(() => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    document.querySelectorAll('#C105-E1 input').forEach((input, i) => {
      setValue.call(input, [8, 7.771, 2.7][i]);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  await click('核对读数');
  await wait('Numeric result independent of reasoning', () => document.querySelector('#C105-E1 [role=status]')
    .innerText.includes('全部读数正确') && !document.querySelector('#C105-E1 details').open);
  await click('恢复本案参数并重做本题');
  await wait('Exercise reset', () => [...document.querySelectorAll('#C105-E1 input')].every(el => el.value === '')
    && document.activeElement.id === 'lesson-simulator');
  const enterHalfLife = (number) => client.eval((number) => {
    const input = document.querySelector('input[type=number][aria-label*="消除半衰期"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, number);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  }, number);
  await enterHalfLife('72.5');
  await wait('Reject a half-step without changing the simulation', () =>
    document.querySelector('input[type=number][aria-label*="消除半衰期"]').getAttribute('aria-invalid') === 'true'
      && document.body.innerText.includes('t1/2=36h'));
  await enterHalfLife('72');
  await wait('Exact entry updates the simulation', () => document.body.innerText.includes('t1/2=72h'));
  await slider('消除半衰期', 24);
  await wait('Slider updates the precise value', () =>
    document.querySelector('input[type=number][aria-label*="消除半衰期"]').value === '24');
  await route('#/case/C103/act3', 'MAD Q168H');
  // The preset description can be visible before the lazy simulator has mounted.
  const madSelected = (label, interval) => wait(label, interval =>
    document.querySelector('select[aria-label="快速切换案例"]')?.value === 'C103' &&
    [...document.querySelectorAll('button[aria-pressed=true]:enabled')].some(b =>
      b.getClientRects().length && b.innerText === interval), interval);
  await madSelected('Weekly preset is active after the controls mount', 'MAD Q168H');
  await click('MAD Q24H');
  await madSelected('Daily interval replaces weekly preset', 'MAD Q24H');
  await click('MAD Q168H');
  await madSelected('Weekly preset can be selected again', 'MAD Q168H');
  await wait('Act 3 defers vault resources', () => performance.getEntriesByType('resource')
    .every((r) => !/(guidances|precedents)-/.test(r.name)));
  await route('#/case/C106', '中文场景导读与核心矛盾');
  await route('#/case/C999/act1', '链接无效', '未找到该案例');
  await wait('Unknown cases do not fall back to a lesson', () => !document.body.innerText.includes('中文场景导读与核心矛盾'));
  await route('#/case/C113/act1', 'BCS III');
  await route('#/case/C113/act3', '已载入本案专属参数');
  await wait('C113 simulated meal windows', () => [...document.querySelectorAll('[role=status]')].some((el) => {
    const text = el.innerText.replace(/\s/g, '');
    return text.includes('低脂餐和高脂餐中仅一种在窗内') && text.includes('低脂餐商业片暴露0.72×在窗内')
      && text.includes('高脂餐商业片暴露0.48×低于下限');
  }));
  const foodControls = (label, expected) => wait(label, (expected) => {
    const actual = [...document.querySelectorAll('input[type=range]')].map(i => i.valueAsNumber);
    return actual.length === expected.length && actual.every((v, i) => v === expected[i]);
  }, expected);
  await click('载入正向食物效应示例');
  await foodControls('Food example loaded', [1.01, 2.4, 3.8, 1.8, 4.5]);
  await click('重置');
  await foodControls('Reset restores C113 inputs', [1, 0.72, 0.48, 0.7, 1.8]);
  await click('通用默认');
  await foodControls('Food simulator defaults', [1.35, 2.4, 3.8, 1.8, 4.5]);
  await click('载入正向食物效应示例');
  await foodControls('Generic mode accepts example', [1.01, 2.4, 3.8, 1.8, 4.5]);
  await click('重置');
  await foodControls('Reset restores generic inputs', [1.35, 2.4, 3.8, 1.8, 4.5]);
  await click('载入本案参数');
  await foodControls('Reload C113 inputs', [1, 0.72, 0.48, 0.7, 1.8]);
  await route('#/case/C48/act3', '已载入本案专属参数');
  await foodControls('Switch between lessons using the same simulator', [1, 0.65, 0.35, 0.7, 2.5]);
  const checkBackground = async (id, compound) => {
    await route('#/case/' + id + '/act3', '网格 MED');
    await wait('Correct lesson loaded: ' + id, id =>
      document.querySelector('select[aria-label="快速切换案例"]')?.value === id, id);
    await client.eval(() => document.querySelector('#case-context summary').click());
    await wait('Scenario and provenance visible for ' + compound, compound => {
      const details = document.querySelector('#case-context');
      return details.open && details.innerText.includes(compound);
    }, compound);
  };
  await checkBackground('C65', 'IMX-650');
  await med(70);
  await slider('效应尺度', 16);
  await slider('临床相关阈值', 11);
  await med(62);
  await checkBackground('C116', 'IMM-116');
  await med(100);
  await slider('终点残差标准差', 34);
  await med(102);
  await slider('每剂量臂样本量', 95);
  await med(98);

  await route('#/campaign?archetype=AUTOIMMUNE_MAB&seed=202604', 'PMX-AUT', '#202604');
  await route('#/sandbox/mcp_mod_dose_finding', '设计情景与候选模型');
  await route('#/sandbox/pmx_clinic', 'QC-01');
  const moveTab = async (group, key, index) => {
    await client.eval((group) => {
      document.querySelector(`[aria-label="${group}"] [role=tab][aria-selected=true]`).focus();
    }, group);
    for (const type of ['keyDown', 'keyUp']) await client.send('Input.dispatchKeyEvent', { type, key, code: key });
    await wait(`${group} · ${key}`, (group, index) => {
      const tabs = [...document.querySelectorAll(`[aria-label="${group}"] [role=tab]`)];
      const selected = tabs[index];
      const panel = selected && document.getElementById(selected.getAttribute('aria-controls'));
      return tabs.filter((t) => t.tabIndex === 0).length === 1 && selected?.tabIndex === 0
        && selected === document.activeElement && selected.getAttribute('aria-selected') === 'true'
        && panel?.getAttribute('aria-labelledby') === selected.id && !panel.hidden;
    }, group, index);
  };
  await moveTab('实验室模式', 'Home', 0);
  await moveTab('实验室模式', 'End', 1);
  await client.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 844, mobile: false, deviceScaleFactor: 1 });
  const checkWidth = (marker) => wait(`${marker} fits a 320px screen`, (marker) =>
    innerWidth === 320 && document.documentElement.scrollWidth <= innerWidth
    && document.body.innerText.includes(marker), marker);
  await checkWidth('QC-01');
  await moveTab('PMx Clinic Modes', 'ArrowLeft', 1);
  await checkWidth('LST-01');
  await moveTab('PMx Clinic Modes', 'ArrowRight', 0);
  await client.send('Emulation.clearDeviceMetricsOverride');
  await click('NONMEM .lst 报错诊所');
  await wait('Clinic .lst tab selected and diagnostic output rendered', () =>
    document.querySelector('[aria-label="PMx Clinic Modes"] [role=tab][aria-selected=true]')?.innerText.includes('.lst')
    && document.body.innerText.includes('LST-01') && !document.body.innerText.includes('QC-01')
    && [...document.querySelectorAll('pre code')].some((el) => el.innerText.includes('ERROR=134')));

  await route('#/campaign?archetype=CD3_TCE&seed=0', 'PMX-CD3', '#0');
  await click('随机新分子');
  await wait('Campaign exposes its new seed', () => {
    const seed = new URLSearchParams(location.hash.split('?')[1]).get('seed');
    return Number(seed) > 0 && document.body.innerText.includes('#' + seed);
  });
  const randomConfig = await client.eval(() => location.hash);
  await client.eval(() => history.back());
  await wait('History restores seed zero', () => location.hash.endsWith('seed=0') && document.body.innerText.includes('#0'));
  await client.eval(() => history.forward());
  await wait('History restores the random configuration', (hash) => location.hash === hash
    && document.body.innerText.includes('#' + new URLSearchParams(hash.split('?')[1]).get('seed')), randomConfig);
  await route('#/campaign?archetype=CD3_TCE&seed=202604', 'Campaign War Room', 'PMX-CD3', '#202604');
  await click('空降 Stage 3 PopPK');
  await click('从 Stage 3 开始模拟');
  await wait('Campaign BLQ count and M3 eligibility', () =>
    document.body.innerText.includes('全时段 BLQ 0/180') && document.body.innerText.includes('无 M3 加分'));
  await click('锁定 PopPK 模型');
  await wait('Campaign locked review', () => document.body.innerText.includes('不触发 M3 规则')
    && document.body.innerText.includes('未达教学阈值') && document.querySelectorAll('input[type=checkbox]:disabled').length >= 6);

  await route('#/case/C105/act5', '专题独立作业', '下载原始表格 CSV');
  await client.eval(() => document.querySelector('#C105-main-v1 button[type=submit]').click());
  await wait('Assignment rejects blank answers before revealing references', () =>
    document.querySelector('#C105-main-v1-error') &&
    document.activeElement.id === 'C105-main-v1-a0' &&
    !document.querySelector('#assignment [aria-label="参考答案与自评"]'));
  await client.eval(() => {
    const sheet = document.getElementById('C105-main-v1');
    sheet.querySelectorAll('textarea').forEach((field, i) => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, '复核 ' + i);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const confidence = sheet.querySelector('select');
    confidence.value = '3';
    confidence.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await client.eval(() => document.querySelector('#C105-main-v1 button[type=submit]').click());
  await wait('Assignment locked with a separate reference action', () =>
    document.querySelectorAll('#C105-main-v1 textarea[readonly]').length === 4 &&
    !document.querySelector('#assignment [aria-label="参考答案与自评"]'));
  await click('查看参考答案与自评');
  await wait('Four rubric dimensions and independent calculation', () =>
    document.querySelectorAll('#C105-main-v1 section select').length === 4 &&
    document.querySelector('#C105-main-v1 section').innerText.includes('7.771'));
  await client.eval(() => document.querySelector('#assignment button[aria-pressed=false]').click());
  await wait('Transfer starts empty, with no reference in view', () => {
    const sheet = document.getElementById('C105-transfer-v1');
    return sheet.offsetWidth > 0 && [...sheet.querySelectorAll('textarea')].every(f => !f.value && !f.readOnly)
      && !sheet.querySelector('section') && !document.getElementById('C105-main-v1').offsetWidth;
  });

  await route('#/vault?tab=audit', '本版来源与教学内容索引', '历史复核与更正记录');
  await client.eval(() => {
    const input = document.querySelector('section input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '34289755');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait('Reverse source lookup by PMID', () => document.body.innerText.includes('关联 1 课')
    && [...document.querySelectorAll('summary')].some(s => s.innerText.includes('C97')));
  await route('#/case/C97/act4', '本案引文与适用范围', 'Hauge C', 'PubMed 摘要');
  await route('#/vault', 'FDA / ICH 指南', '常见踩坑');
  await click('审评与历史先例');
  await wait('Precedent cards', () => document.body.innerText.includes('申办方立场'));
  const toggle = () => client.eval(() => document.querySelector('button[aria-label="Toggle color theme"]').click());
  await wait('Initial light theme', () => document.documentElement.dataset.theme === 'light');
  await toggle();
  await wait('Dark theme', () => document.documentElement.dataset.theme === 'dark');
  const timeOrigin = await client.eval(() => performance.timeOrigin);
  await client.send('Page.reload', { ignoreCache: true });
  await wait('Dark theme persisted in a fresh document', (previous) => performance.timeOrigin !== previous
    && document.readyState === 'complete' && location.hash === '#/vault?tab=precedents' && document.body.innerText.includes('申办方立场')
    && document.documentElement.dataset.theme === 'dark', timeOrigin);
  await toggle();
  await wait('Light theme restored', () => document.documentElement.dataset.theme === 'light');

  await route('#/campaign?archetype=ORAL_KINASE&seed=202604', 'PMX-ORA', '#202604');
  await click('空降 Stage 5');
  await click('从 Stage 5 开始模拟');
  await wait('Campaign negative effect has no recommended N', () => {
    const low = document.querySelector('table tbody tr')?.innerText ?? '';
    return low.includes('31.28%') && low.includes('模型下不可达') && !low.includes('N=')
      && document.body.innerText.includes('每组') && document.body.innerText.includes('回代');
  });
  await until('site resources to finish loading', () => {
    client.assertClean();
    return ![...client.requests.values()].some((url) => URL.parse(url)?.origin === client.origin);
  });
  client.assertClean();
}

async function run() {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) throw new Error('Run npm run build first.');
  const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!chromePath) throw new Error('Set CHROME_PATH to a local Chrome or Chromium binary.');

  const { server, baseUrl } = await startStaticServer();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-e2e-'));
  const profile = path.join(home, 'profile');
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    // System extensions can log errors during reload even with a fresh profile.
    '--disable-extensions',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1440,900', 'about:blank',
  ], {
    stdio: ['ignore', 'ignore', 'pipe'],
    env: { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, 'config'), XDG_CACHE_HOME: path.join(home, 'cache') },
  });
  let diagnostics = '';
  chrome.stderr.on('data', (data) => { diagnostics = (diagnostics + data).slice(-2000); });
  const stopped = new Promise((resolve) => chrome.once('close', resolve));
  let startupError;
  chrome.on('error', (err) => { startupError = err; });

  let client;
  let discovery = 'waiting for DevToolsActivePort';
  try {
    const target = await until('isolated browser CDP target', async () => {
      if (startupError) throw startupError;
      if (chrome.exitCode !== null || chrome.signalCode) throw new Error(`Chrome exited: ${diagnostics}`);
      const active = path.join(profile, 'DevToolsActivePort');
      if (!fs.existsSync(active)) return false;
      const port = Number(fs.readFileSync(active, 'utf-8').split('\n')[0]);
      if (!port) return false;
      discovery = 'waiting for the local target list';
      // The active port file can precede a responsive DevTools HTTP endpoint on cold runners.
      // Only retry discovery, within until's startup deadline. Never replay page actions.
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(3000) });
        if (!response.ok) throw new Error(`Chrome target discovery returned HTTP ${response.status}`);
        const targets = await response.json();
        discovery = 'waiting for a page among ' + targets.length + ' targets';
        return targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch (error) {
        if (error.name !== 'TimeoutError' && !['ECONNREFUSED', 'ECONNRESET'].includes(error.cause?.code)) throw error;
        console.warn('Chrome target discovery still pending:', error.cause?.code ?? error.name);
        return false;
      }
    }, 45000); // Allow cold Chrome startup on CI. Page checks still have 15 seconds each.
    client = new CdpClient(target.webSocketDebuggerUrl, baseUrl);
    await client.connect();
    await checkApp(client);
    console.log('E2E passed with no site resource, runtime or console errors.');
  } catch (err) {
    if (!client) console.warn('Chrome startup stopped while', discovery);
    if (client && process.env.PMX_E2E_ARTIFACTS) {
      try {
        const dir = process.env.PMX_E2E_ARTIFACTS;
        const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'e2e-failure.png'), data, 'base64');
      } catch (captureError) {
        console.warn('Failure screenshot unavailable:', captureError.message);
      }
    }
    throw err;
  } finally {
    client?.ws.close();
    chrome.kill('SIGTERM');
    await Promise.race([stopped, delay(2500, undefined, { ref: false })]);
    if (chrome.exitCode === null && !chrome.signalCode) chrome.kill('SIGKILL');
    server.close();
    fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 });
  }
}

run().catch((err) => {
  console.error('E2E failed:', err.stack || err);
  process.exitCode = 1;
});
