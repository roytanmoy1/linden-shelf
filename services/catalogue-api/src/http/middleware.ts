import { ENQUIRY_BOUNDS, HTTP_HEADERS, isJsonContentType } from '@linden-shelf/contracts';
import express, { type RequestHandler } from 'express';
import { rateLimit, type Store } from 'express-rate-limit';
import { API_RESPONSE_HEADERS, ENQUIRY_PREFLIGHT, ENQUIRY_QUOTA } from './constants.js';
import { ApiError } from './errors.js';

export const apiHeaders: RequestHandler = (_request, response, next) => {
  response.set(API_RESPONSE_HEADERS);
  next();
};

export function enquiryQuota(store?: Store): RequestHandler {
  return rateLimit({
    ...ENQUIRY_QUOTA,
    standardHeaders: 'draft-8', legacyHeaders: false,
    ...(store ? { store } : {}),
    validate: { xForwardedForHeader: false, forwardedHeader: false },
    handler: (_request, _response, next) => next(new ApiError('RATE_LIMITED')),
  });
}

export function originPolicy(origins: readonly string[]) {
  const allowed = new Set(origins);
  const headers: RequestHandler = (request, response, next) => {
    response.vary('Origin');
    const origin = request.get('Origin');
    const permitted = origin === undefined || allowed.has(origin);
    response.locals['originAllowed'] = permitted;
    if (origin !== undefined && permitted) {
      response.set('Access-Control-Allow-Origin', origin);
      response.set('Access-Control-Expose-Headers', HTTP_HEADERS.retryAfter);
    }
    next();
  };
  const enforce: RequestHandler = (_request, response, next) => {
    next(response.locals['originAllowed'] === true ? undefined : new ApiError('ORIGIN_NOT_ALLOWED'));
  };
  return { headers, enforce };
}

export const enquiryPreflight: RequestHandler = (request, response, next) => {
  response.vary('Access-Control-Request-Method');
  response.vary('Access-Control-Request-Headers');
  const method = request.get('Access-Control-Request-Method');
  const headers = request.get('Access-Control-Request-Headers');
  if ((method !== undefined && method !== ENQUIRY_PREFLIGHT.method) ||
    (headers && headers.split(',').some((header) => header.trim().toLowerCase() !== ENQUIRY_PREFLIGHT.header.toLowerCase()))) {
    return next(new ApiError('BAD_REQUEST'));
  }
  response.set('Access-Control-Allow-Methods', ENQUIRY_PREFLIGHT.method);
  response.set('Access-Control-Allow-Headers', ENQUIRY_PREFLIGHT.header);
  response.status(204).end();
};

const requireJson: RequestHandler = (request, _response, next) => {
  if (!isJsonContentType(request.get(HTTP_HEADERS.contentType))) return next(new ApiError('UNSUPPORTED_MEDIA_TYPE'));
  next();
};

export const enquiryJson = [requireJson, express.json({ limit: ENQUIRY_BOUNDS.bodyBytes, strict: true, inflate: false })];
