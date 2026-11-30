import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import request from 'supertest';

const output = new URL('../.vercel/output/', import.meta.url);
const read = (file) => readFile(new URL(file, output), 'utf8');
const config = JSON.parse(await read('config.json'));
const fn = JSON.parse(await read('functions/api.func/.vc-config.json'));
assert.equal(config.version, 3);
assert.equal(fn.runtime, 'nodejs24.x');
assert.equal(fn.shouldAddHelpers, false);
const { default: handler } = await import(new URL(`functions/api.func/${fn.handler}`, output));
assert.equal(typeof handler, 'function');
const apiRoute = config.routes.find((route) => route.dest?.startsWith('/api?'));
const mapped = (path) => path.replace(new RegExp(apiRoute.src), apiRoute.dest);
const spaRoute = config.routes.find((route) => route.dest === '/index.html');
for (const path of ['/', '/search', '/products/3', '/category/electronics']) assert(new RegExp(spaRoute.src).test(path));
for (const path of ['/assets/missing.js', '/api/unknown']) assert(!new RegExp(spaRoute.src).test(path));
assert(config.routes.find((route) => route.headers)?.headers['Content-Security-Policy'].includes("connect-src 'self'"));
const html = await read('static/index.html');
const entry = html.match(/<script[^>]+src="(\/assets\/[^"/]+\.js)"/)[1];
assert(!(await read(`static${entry}`)).includes('DATABASE_URL'));

delete process.env.DATABASE_URL;
assert.equal((await request(handler).get(mapped('/api/health'))).status, 503);
Object.assign(process.env, { DATABASE_URL: 'postgresql://db.example.test/catalogue?sslmode=verify-full', ALLOWED_ORIGINS: 'https://store.example.test',
  RATE_LIMIT_SECRET: randomBytes(32).toString('hex'), SMTP_HOST: 'mail.example.test', SMTP_PORT: '587', SMTP_USER: 'demo', SMTP_PASSWORD: 'synthetic',
  MAIL_FROM: 'from@example.test', SALES_EMAIL: 'sales@example.test', TRUST_INGRESS_PROXY: 'false' });
const health = await request(handler).get(mapped('/api/health'));
assert.equal(health.status, 200); assert.equal(health.body.services.api, 'ready');
const unknown = await request(handler).get(mapped('/api/not-a-route'));
assert.equal(unknown.status, 404); assert.equal(unknown.body.error.code, 'NOT_FOUND');
assert.equal((await request(handler).get(`${mapped('/api/products')}&q=one&q=two`)).status, 400);
console.log('Packaged storefront assets, SPA/API boundary, security headers, hosted configuration and Node function passed.');

const root = fileURLToPath(new URL('../', import.meta.url));
const guards = [];
let child, exited;
try {
  for (const port of [3001, 5173]) {
    const guard = createServer();
    try { guard.listen(port, '127.0.0.1'); await once(guard, 'listening'); guards.push(guard); }
    catch (error) { if (error.code !== 'EADDRINUSE') throw error; }
  }
  const osEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    ['PATH', 'SYSTEMROOT', 'TMP', 'TEMP', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'COMSPEC'].includes(name.toUpperCase())));
  child = spawn(process.execPath, ['scripts/dev.mjs'], { cwd: root, env: osEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  exited = once(child, 'close');
  const [frontend, api] = await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('Local launcher readiness deadline exceeded')), 20000);
    let output = '';
    child.stdout.on('data', (chunk) => {
      output = (output + chunk).slice(-2000);
      const urls = output.match(/Frontend: (http:\/\/127\.0\.0\.1:\d+)\r?\nAPI: (http:\/\/127\.0\.0\.1:\d+\/api\/health)\r?\nCatalogue: Fake Store/);
      if (urls) { clearTimeout(deadline); resolve(urls.slice(1)); }
    });
    child.stderr.resume();
    child.once('exit', () => { clearTimeout(deadline); reject(new Error('Launcher exited before reporting ready')); });
    child.once('error', reject);
  });
  assert.notEqual(new URL(frontend).port, '5173'); assert.notEqual(new URL(api).port, '3001');
  assert.equal((await (await fetch(api)).json()).services.api, 'ready');
  assert.equal((await (await fetch(`${frontend}/api/health`)).json()).services.api, 'ready');
  assert.match(await (await fetch(`${frontend}/products/3`)).text(), /id="root"/);
  console.log('One-command launcher: both ports, alternate-port proxy and deep link passed.');
} finally {
  if (child && child.exitCode === null) child.kill('SIGTERM');
  if (exited) await exited;
  await Promise.all(guards.map((guard) => new Promise((resolve) => guard.close(resolve))));
}