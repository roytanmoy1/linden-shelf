import { createServer } from 'node:http';
import { readConfig } from './config.js';
import { createRuntime } from './runtime.js';

try {
  const config = readConfig(process.env);
  const runtime = createRuntime(config);
  const release = () => runtime.close().catch(() => { process.exitCode = 1; });
  const server = createServer({ headersTimeout: 10000, requestTimeout: 15000 }, runtime.app);
  server.once('error', () => {
    void release();
    console.error(JSON.stringify({ event: 'api_start_failed' }));
    process.exitCode = 1;
  });
  server.listen(config.port, config.host, () => {
    console.log(JSON.stringify({ event: 'api_listening', host: config.host, port: config.port }));
  });

  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      process.exitCode = 1;
    }, 20000);
    deadline.unref();
    server.close(() => {
      clearTimeout(deadline);
      void release().then(() => console.log(JSON.stringify({ event: 'api_stopped' })));
    });
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch {
  console.error(JSON.stringify({ event: 'api_start_failed' }));
  process.exitCode = 1;
}