import { ApiError } from '../http/errors.js';

export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const signatures = new Map<string, (bytes: Buffer) => boolean>([
  ['image/jpeg', (bytes) => bytes.subarray(0, 3).toString('hex') === 'ffd8ff'],
  ['image/png', (bytes) => bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'],
  ['image/webp', (bytes) => bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'],
]);
export const photoAccept = [...signatures.keys()].join(', ');
export const isPhotoType = (type: string) => signatures.has(type);

export function validatedPhoto(contentType: unknown, data: unknown) {
  if (typeof contentType !== 'string' || !(data instanceof Uint8Array) || data.byteLength > MAX_PHOTO_BYTES) throw new ApiError('UPSTREAM_INVALID_DATA');
  const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (!signatures.get(contentType)?.(bytes)) throw new ApiError('UPSTREAM_INVALID_DATA');
  return { bytes, contentType };
}