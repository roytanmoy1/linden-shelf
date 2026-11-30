import type { RequestListener, ServerResponse } from 'node:http';
import { API_PATHS, HTTP_HEADERS, JSON_MEDIA_TYPE, type ErrorCode } from '@linden-shelf/contracts';
import { readConfig } from './config.js';
import { API_RESPONSE_HEADERS, VERCEL_REWRITE_PARAM } from './http/constants.js';
import { errorBody } from './http/errors.js';
import { createRuntime } from './runtime.js';

const functionOrigin = 'http://function.local';
const apiRoute = new RegExp(`^${API_PATHS.root}/[a-zA-Z0-9_/-]*$`);

function failure(response: ServerResponse, status: number, code: ErrorCode, message: string) {
  response.writeHead(status, { ...API_RESPONSE_HEADERS, [HTTP_HEADERS.contentType]: JSON_MEDIA_TYPE });
  response.end(JSON.stringify(errorBody(code, message)));
}

function originalApiUrl(raw = '/') {
  const url = URL.parse(raw, functionOrigin);
  if (!url || url.origin !== functionOrigin) return null;
  const targets = url.searchParams.getAll(VERCEL_REWRITE_PARAM);
  if (!targets.length) return raw;
  const target = targets[0]!;
  if (targets.length !== 1 || !apiRoute.test(target) || (url.pathname !== API_PATHS.root && url.pathname !== target)) return null;
  url.searchParams.delete(VERCEL_REWRITE_PARAM);
  return target + url.search;
}

export function createVercelHandler(environment: NodeJS.ProcessEnv, boot = createRuntime): RequestListener {
  let runtime: ReturnType<typeof createRuntime> | undefined;
  return (request, response) => {
    const url = originalApiUrl(request.url);
    if (url === null) return failure(response, 400, 'BAD_REQUEST', 'Invalid API route.');
    request.url = url;
    try { runtime ??= boot(readConfig({ ...environment, VERCEL: '1' })); }
    catch {
      return failure(response, 503, 'INTERNAL_ERROR', 'The service is not configured.');
    }
    runtime.app(request, response);
  };
}

export default createVercelHandler(process.env);