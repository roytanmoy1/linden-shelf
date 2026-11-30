import { HTTP_HEADERS } from '@linden-shelf/contracts';

export const API_RESPONSE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
} as const;

export const CATALOGUE_READ_CACHE = 'private, max-age=15, must-revalidate';
export const ENQUIRY_QUOTA = { limit: 5, windowMs: 10 * 60 * 1000 } as const;
export const ENQUIRY_PREFLIGHT = { method: 'POST', header: HTTP_HEADERS.contentType } as const;
export const VERCEL_REWRITE_PARAM = '__linden_path';
