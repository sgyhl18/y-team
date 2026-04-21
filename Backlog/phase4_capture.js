#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const DEBUG_PORT = 9222;
const BASE = `http://127.0.0.1:${DEBUG_PORT}`;
const OUT_DIR = path.join(process.cwd(), 'Backlog', 'phase4-screenshots');

const ADMIN_TOKEN = process.env.HGI_ADMIN_TOKEN || '';
const PATIENT_URL = 'http://127.0.0.1:3000/';
const ADMIN_URL = 'http://127.0.0.1:3000/admin.html';

const PATIENT_PERSONAS = [
  { key: 'li_main', label: '李先生' },
  { key: 'li_father', label: '李大爷' },
  { key: 'li_mother', label: '王大妈' },
  { key: 'li_wife', label: '张女士' },
  { key: 'li_child', label: '李小孩' },
];

const ADMIN_PERSONAS = process.env.PHASE4_SINGLE_PERSONA
  ? [process.env.PHASE4_SINGLE_PERSONA]
  : ['li_main', 'li_father', 'li_mother', 'li_wife', 'li_child'];

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function httpJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', event => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const pending = this.pending.get(msg.id);
        if (!pending) return;
        this.pending.delete(msg.id);
        if (msg.error) pending.reject(new Error(msg.error.message || 'CDP error'));
        else pending.resolve(msg.result);
        return;
      }
      const handlers = this.events.get(msg.method) || [];
      for (const handler of handlers) handler(msg.params || {});
    });
  }

  async init() {
    await this.ready;
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('DOM.enable');
  }

  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  on(method, handler) {
    const list = this.events.get(method) || [];
    list.push(handler);
    this.events.set(method, list);
  }

  once(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const handler = params => {
        cleanup();
        resolve(params);
      };
      const cleanup = () => {
        const list = this.events.get(method) || [];
        this.events.set(method, list.filter(item => item !== handler));
        clearTimeout(timer);
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timed out waiting for ${method}`));
      }, timeoutMs);
      this.on(method, handler);
    });
  }

  async navigate(url) {
    const done = this.once('Page.loadEventFired', 20000);
    await this.send('Page.navigate', { url });
    await done;
    await sleep(800);
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'Evaluation failed');
    }
    return result.result?.value;
  }

  async screenshot(filePath) {
    const { data } = await this.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      fromSurface: true,
    });
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
  }

  async close() {
    this.ws.close();
  }
}

async function createPage(url) {
  const target = await httpJson(`${BASE}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const client = new CDPClient(target.webSocketDebuggerUrl);
  await client.init();
  return { client, targetId: target.id };
}

async function closePage(targetId) {
  await fetch(`${BASE}/json/close/${targetId}`);
}

function runtimeString(value) {
  return JSON.stringify(value);
}

async function waitFor(client, predicate, timeoutMs = 20000, intervalMs = 250) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await client.evaluate(`(${predicate})()`);
    if (ok) return;
    await sleep(intervalMs);
  }
  throw new Error('Timed out waiting for page condition');
}

async function clickByText(client, text, exact = false) {
  const expr = `
    (() => {
      const targetText = ${runtimeString(text)};
      const nodes = [...document.querySelectorAll('button, a, div, span, p, h1, h2, h3, h4')];
      const matches = nodes.filter(node => {
        const content = (node.innerText || '').trim().replace(/\\s+/g, ' ');
        if (!content) return false;
        const ok = ${exact ? "content === targetText" : "content.includes(targetText)"};
        if (!ok) return false;
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      const match = matches
        .sort((a, b) => {
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          return (ra.width * ra.height) - (rb.width * rb.height);
        })[0];
      if (!match) return false;
      match.scrollIntoView({ block: 'center' });
      match.click();
      return true;
    })()
  `;
  const ok = await client.evaluate(expr);
  if (!ok) throw new Error(`Unable to click text: ${text}`);
  await sleep(500);
}

async function fillInput(client, placeholderText, value) {
  const expr = `
    (() => {
      const target = [...document.querySelectorAll('input, textarea')]
        .find(node => (node.placeholder || '').includes(${runtimeString(placeholderText)}));
      if (!target) return false;
      target.focus();
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      if (nativeSetter) nativeSetter.call(target, ${runtimeString(value)});
      else target.value = ${runtimeString(value)};
      target.dispatchEvent(new InputEvent('input', { bubbles: true, data: ${runtimeString(value)}, inputType: 'insertText' }));
      target.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()
  `;
  const ok = await client.evaluate(expr);
  if (!ok) throw new Error(`Unable to fill input: ${placeholderText}`);
  await sleep(300);
}

async function clickTopRightHeaderButton(client) {
  const ok = await client.evaluate(`
    (() => {
      const buttons = [...document.querySelectorAll('button')].filter(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.top < 90 && rect.right > window.innerWidth - 80 && rect.width > 0 && rect.height > 0;
      });
      const target = buttons.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
      if (!target) return false;
      target.click();
      return true;
    })()
  `);
  if (!ok) throw new Error('Unable to click patient persona switch button');
  await sleep(500);
}

async function toggleConsent(client) {
  const ok = await client.evaluate(`
    (() => {
      const text = '我已阅读并同意';
      const nodes = [...document.querySelectorAll('div, span, p, label')];
      const target = nodes.find(node => {
        const content = (node.innerText || '').replace(/\\s+/g, ' ').trim();
        return content.includes(text);
      });
      if (!target) return false;
      let current = target;
      while (current && current !== document.body) {
        const rect = current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const x = rect.left + Math.min(rect.width / 2, Math.max(8, rect.width - 8));
          const y = rect.top + rect.height / 2;
          ['pointerdown', 'mousedown', 'mouseup', 'click'].forEach(type => {
            current.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
          });
          const enabled = [...document.querySelectorAll('button')]
            .some(btn => (btn.innerText || '').includes('查看我的评分') && !btn.disabled);
          if (enabled) return true;
        }
        current = current.parentElement;
      }
      return [...document.querySelectorAll('button')]
        .some(btn => (btn.innerText || '').includes('查看我的评分') && !btn.disabled);
    })()
  `);
  if (!ok) throw new Error('Unable to toggle consent');
  await sleep(400);
}

async function clickEnabledButtonByText(client, text) {
  const ok = await client.evaluate(`
    (() => {
      const targetText = ${runtimeString(text)};
      const buttons = [...document.querySelectorAll('button')];
      const target = buttons.find(node => {
        const content = (node.innerText || '').replace(/\\s+/g, ' ').trim();
        return content.includes(targetText) && !node.disabled;
      });
      if (!target) return false;
      target.click();
      return true;
    })()
  `);
  if (!ok) throw new Error(`Unable to click enabled button: ${text}`);
  await sleep(500);
}

async function bypassPatientAuth(client) {
  const ok = await client.evaluate(`
    (() => {
      const fiberKeyOf = node => Object.keys(node || {}).find(key => key.startsWith('__reactFiber$'));
      const nodes = [...document.querySelectorAll('*')];
      for (const node of nodes) {
        const fiberKey = fiberKeyOf(node);
        if (!fiberKey) continue;
        let fiber = node[fiberKey];
        while (fiber) {
          const typeName = fiber.type?.name || fiber.elementType?.name;
          if (typeName === 'AuthFlow') {
            const fn = fiber.memoizedProps?.onComplete;
            if (typeof fn === 'function') {
              fn();
              return true;
            }
          }
          fiber = fiber.return;
        }
      }
      return false;
    })()
  `);
  if (!ok) throw new Error('Unable to bypass patient auth flow');
  await sleep(1000);
}

async function navigateAdminByReact(client, pageKey) {
  const ok = await client.evaluate(`
    (() => {
      const targetPage = ${runtimeString(pageKey)};
      const fiberKeyOf = node => Object.keys(node || {}).find(key => key.startsWith('__reactFiber$'));
      const nodes = [...document.querySelectorAll('*')];
      for (const node of nodes) {
        const fiberKey = fiberKeyOf(node);
        if (!fiberKey) continue;
        let fiber = node[fiberKey];
        while (fiber) {
          const typeName = fiber.type?.name || fiber.elementType?.name;
          if (typeName === 'Layout') {
            const fn = fiber.memoizedProps?.onNavigate;
            if (typeof fn === 'function') {
              fn(targetPage);
              return true;
            }
          }
          fiber = fiber.return;
        }
      }
      return false;
    })()
  `);
  if (!ok) throw new Error(`Unable to navigate admin page: ${pageKey}`);
  await sleep(1000);
}

async function setAdminPipelinePersona(client, persona) {
  const ok = await client.evaluate(`
    (() => {
      const targetPersona = ${runtimeString(persona)};
      const input = [...document.querySelectorAll('input')]
        .find(node => (node.placeholder || '').includes('输入 persona key'));
      if (!input) return false;
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      if (setter) setter.call(input, targetPersona);
      else input.value = targetPersona;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'End' }));
      return input.value === targetPersona;
    })()
  `);
  if (!ok) throw new Error(`Unable to set pipeline persona: ${persona}`);
  await sleep(800);
}

async function triggerAdminPipelineRun(client) {
  const ok = await client.evaluate(`
    (() => {
      const fiberKeyOf = node => Object.keys(node || {}).find(key => key.startsWith('__reactFiber$'));
      const buttons = [...document.querySelectorAll('button')];
      for (const button of buttons) {
        const text = (button.innerText || '').replace(/\\s+/g, ' ').trim();
        if (!text.includes('运行流水线') || button.disabled) continue;
        const fiberKey = fiberKeyOf(button);
        if (!fiberKey) {
          button.click();
          return true;
        }
        const onClick = button[fiberKey]?.memoizedProps?.onClick;
        if (typeof onClick === 'function') {
          onClick({ preventDefault() {}, stopPropagation() {} });
          return true;
        }
        button.click();
        return true;
      }
      return false;
    })()
  `);
  if (!ok) throw new Error('Unable to trigger admin pipeline run');
  await sleep(500);
}

async function runAdminPipelineViaReact(client, persona) {
  const ok = await client.evaluate(`
    (async () => {
      const targetPersona = ${runtimeString(persona)};
      const token = localStorage.getItem('hgi_admin_token');
      const fiberKeyOf = node => Object.keys(node || {}).find(key => key.startsWith('__reactFiber$'));
      const nodes = [...document.querySelectorAll('*')];
      for (const node of nodes) {
        const fiberKey = fiberKeyOf(node);
        if (!fiberKey) continue;
        let fiber = node[fiberKey];
        while (fiber) {
          const typeName = fiber.type?.name || fiber.elementType?.name;
          if (typeName === 'PipelinePanoramaPage') {
            const hooks = [];
            let hook = fiber.memoizedState;
            while (hook) {
              hooks.push(hook);
              hook = hook.next;
            }
            const setPersona = hooks[0]?.queue?.dispatch;
            const setLoading = hooks[1]?.queue?.dispatch;
            const setElapsed = hooks[2]?.queue?.dispatch;
            const setResult = hooks[3]?.queue?.dispatch;
            const setError = hooks[4]?.queue?.dispatch;
            if (![setPersona, setLoading, setElapsed, setResult, setError].every(fn => typeof fn === 'function')) {
              return false;
            }
            setPersona(targetPersona);
            setLoading(true);
            setElapsed(0);
            setResult(null);
            setError(null);
            const startedAt = performance.now();
            try {
              const res = await fetch('http://localhost:8080/api/v1/admin/pipeline/' + encodeURIComponent(targetPersona) + '/run-full', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(token ? { Authorization: 'Bearer ' + token } : {}),
                },
              });
              const json = await res.json();
              if (!res.ok || json.code !== 200) {
                throw new Error(json.msg || ('HTTP ' + res.status));
              }
              setResult(json.data);
              setElapsed(Math.round((performance.now() - startedAt) / 100) / 10);
              setLoading(false);
              return true;
            } catch (error) {
              setError(error?.message || String(error));
              setElapsed(Math.round((performance.now() - startedAt) / 100) / 10);
              setLoading(false);
              return false;
            }
          }
          fiber = fiber.return;
        }
      }
      return false;
    })()
  `);
  if (!ok) throw new Error(`Unable to run admin pipeline for ${persona}`);
  await sleep(800);
}

async function preparePatientPage(client) {
  await client.send('Emulation.setDeviceMetricsOverride', {
    width: 430,
    height: 932,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await client.navigate(PATIENT_URL);
  await waitFor(client, "() => document.body && document.body.innerText.includes('模拟扫码成功')");
  await bypassPatientAuth(client);
  await waitFor(client, "() => document.body.innerText.includes('首页') && document.body.innerText.includes('健康')");
}

async function capturePatientScreens(client) {
  for (const persona of PATIENT_PERSONAS) {
    await clickTopRightHeaderButton(client);
    await waitFor(client, "() => document.body.innerText.includes('切换展示成员视角')");
    await clickByText(client, persona.label, false);
    await waitFor(client, `() => document.body.innerText.includes(${runtimeString(persona.label)})`);
    await clickByText(client, '健康', true);
    await waitFor(client, "() => document.body.innerText.includes('行动计划')");
    await clickByText(client, '行动计划', true);
    await waitFor(client, "() => document.body.innerText.includes('管理目标') || document.body.innerText.includes('今日步数打卡') || document.body.innerText.includes('儿童定期健康检查')");
    await sleep(1200);
    await client.screenshot(path.join(OUT_DIR, `patient_${persona.key}_health_management.png`));
  }
}

async function prepareAdminPage(client) {
  await client.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1200,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await client.navigate(ADMIN_URL);
  if (!ADMIN_TOKEN) {
    throw new Error('HGI_ADMIN_TOKEN is required for admin capture');
  }
  await client.evaluate(`
    (() => {
      localStorage.setItem('hgi_admin_token', ${runtimeString(ADMIN_TOKEN)});
      location.reload();
      return true;
    })()
  `);
  await waitFor(client, "() => document.body.innerText.includes('HGI 管理后台') && document.body.innerText.includes('5引擎全景')", 20000);
  await navigateAdminByReact(client, 'pipeline-panorama');
  await waitFor(client, "() => document.body.innerText.includes('BF-01~05 引擎全景调试')");
}

async function captureAdminScreens(client) {
  for (const persona of ADMIN_PERSONAS) {
    try {
      await runAdminPipelineViaReact(client, persona);
      await waitFor(client, "() => document.body.innerText.includes('Pipeline Result') && document.body.innerText.includes('任务生成')", 30000);
      await sleep(2500);
      await client.screenshot(path.join(OUT_DIR, `admin_pipeline_${persona}.png`));
    } catch (error) {
      const debugPath = path.join(OUT_DIR, `admin_pipeline_${persona}_debug.png`);
      await client.screenshot(debugPath).catch(() => {});
      const text = await client.evaluate("document.body ? document.body.innerText.slice(0, 4000) : ''").catch(() => '');
      throw new Error(`${error.message}\n[admin-debug-text]\n${text}\n[admin-debug-shot] ${debugPath}`);
    }
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const page = await createPage('about:blank');

  try {
    console.log('Preparing patient page...');
    await preparePatientPage(page.client);
    console.log('Capturing patient screenshots...');
    await capturePatientScreens(page.client);

    console.log('Preparing admin page...');
    await prepareAdminPage(page.client);
    console.log('Capturing admin screenshots...');
    await captureAdminScreens(page.client);

    console.log(`Screenshots saved to ${OUT_DIR}`);
  } finally {
    await page.client.close();
    await closePage(page.targetId).catch(() => {});
  }
}

main().catch(err => {
  console.error(err.stack || err.message || String(err));
  process.exit(1);
});
