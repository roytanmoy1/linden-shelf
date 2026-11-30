import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_PATHS } from '@linden-shelf/contracts';
import { build } from 'esbuild';
import { VERCEL_REWRITE_PARAM } from '../services/catalogue-api/dist/http/constants.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, '.vercel/output');
const functionDir = path.join(output, 'functions/api.func');
const json = (file, value) => writeFile(file, JSON.stringify(value, null, 2) + '\n');
const nginx = await readFile(path.join(root, 'services/catalogue-web/nginx.conf'), 'utf8');
const headers = Object.fromEntries([...nginx.matchAll(/^\s*add_header ([\w-]+) (?:"([^"]+)"|(\S+)) always;$/gm)]
  .map(([, name, quoted, literal]) => [name, quoted ?? literal]));
if (!headers['Content-Security-Policy'] || !headers['X-Content-Type-Options']) throw new Error('Missing storefront security headers');

await rm(output, { recursive: true, force: true });
await mkdir(functionDir, { recursive: true });
await cp(path.join(root, 'services/catalogue-web/dist'), path.join(output, 'static'), { recursive: true });
await build({ entryPoints: [path.join(root, 'services/catalogue-api/dist/vercel-handler.js')], outfile: path.join(functionDir, 'index.cjs'),
  platform: 'node', target: 'node24', format: 'cjs', bundle: true, external: ['pg-native'], footer: { js: 'module.exports = module.exports.default;' } });
await json(path.join(functionDir, '.vc-config.json'), { runtime: 'nodejs24.x', handler: 'index.cjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30 });
await json(path.join(output, 'config.json'), { version: 3, routes: [
  { src: `^(?!${API_PATHS.root}(?:/|$))/.*$`, headers, continue: true },
  { src: `^(${API_PATHS.root}/.*)$`, dest: `${API_PATHS.root}?${VERCEL_REWRITE_PARAM}=$1` },
  { handle: 'filesystem' },
  { src: `^(?!(?:/assets|${API_PATHS.root})(?:/|$))/.*$`, dest: '/index.html' },
] });
console.log('Vercel Build Output v3 ready: static storefront and one Node API function.');