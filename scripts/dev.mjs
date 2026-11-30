import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { readConfig } from '../services/catalogue-api/dist/config.js';
import { createRuntime } from '../services/catalogue-api/dist/runtime.js';

const host = '127.0.0.1';
const webRoot = fileURLToPath(new URL('../services/catalogue-web/', import.meta.url));
const portFor = (value, fallback) => {
  if (value === undefined) return fallback;
  if (!/^[1-9]\d{0,4}$/.test(value) || Number(value) > 65535) throw new Error('Invalid local port');
  return Number(value);
};
let runtime, web;
const api = createServer({ headersTimeout: 10000, requestTimeout: 15000 }, (request, response) => {
  if (runtime) runtime.app(request, response);
  else { response.writeHead(503); response.end(); }
});

async function stop() {
  await web?.close();
  if (api.listening) {
    const closed = once(api, 'close');
    api.close(); api.closeAllConnections();
    await closed;
  }
  await runtime?.close();
}

try {
  const apiPort = portFor(process.env.PORT, 3001), webPort = portFor(process.env.WEB_PORT, 5173);
  try { api.listen(apiPort, host); await once(api, 'listening'); }
  catch (error) {
    if (error.code !== 'EADDRINUSE' || process.env.PORT) throw error;
    api.listen(0, host); await once(api, 'listening');
  }
  const apiOrigin = `http://${host}:${api.address().port}`;
  web = await createViteServer({ root: webRoot, server: { host, port: webPort, strictPort: !!process.env.WEB_PORT,
    proxy: { '/api': { target: apiOrigin, changeOrigin: false } } } });
  await web.listen();
  const port = web.httpServer.address().port;
  const config = readConfig({ ...process.env, HOST: host, PORT: String(api.address().port), TRUST_INGRESS_PROXY: 'false', VERCEL: '0',
    ALLOWED_ORIGINS: `http://${host}:${port},http://localhost:${port}` });
  runtime = createRuntime(config);
  console.log(`Frontend: http://${host}:${port}\nAPI: ${apiOrigin}/api/health\nCatalogue: ${config.databaseUrl ? 'PostgreSQL' : 'Fake Store'}`);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch {
  console.error('Could not start Linden Shelf. Check PORT, WEB_PORT and the server settings.');
  await stop(); process.exitCode = 1;
}