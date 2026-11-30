import type { ErrorCode } from '@linden-shelf/contracts';

export const MAX_RETRY_AFTER_SECONDS = 24 * 60 * 60;
export const API_MESSAGES = {
  BAD_REQUEST: 'This address or search is not valid.',
  VALIDATION_ERROR: 'Check the highlighted fields and try again.',
  NOT_FOUND: 'This page or product could not be found.',
  ORIGIN_NOT_ALLOWED: 'This request could not be accepted. Reopen the catalogue and try again.',
  PAYLOAD_TOO_LARGE: 'Your enquiry is too long. Shorten it and try again.',
  UNSUPPORTED_MEDIA_TYPE: 'This request could not be accepted. Reload the page and try again.',
  RATE_LIMITED: 'Too many enquiry attempts. Please wait before trying again.',
  UPSTREAM_ERROR: 'The catalogue is temporarily unavailable. Please try again.',
  UPSTREAM_INVALID_DATA: 'The catalogue could not be loaded. Please try again.',
  UPSTREAM_TIMEOUT: 'The catalogue took too long to respond. Please try again.',
  MAIL_UNAVAILABLE: 'We could not confirm your enquiry was sent. Your details are still here.',
  INTERNAL_ERROR: 'Something went wrong. Please try again.',
  INVALID_RESPONSE: 'We could not confirm the response. Please try again.',
  NETWORK_ERROR: 'The connection was interrupted. Please check your connection and try again.',
} as const satisfies Record<ErrorCode | 'INVALID_RESPONSE' | 'NETWORK_ERROR', string>;
