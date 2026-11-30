import {
  API_PATHS, catalogueParams, catalogueQuerySchema, catalogueResponseSchema, categoriesResponseSchema,
  enquiryResponseSchema, enquirySchema, errorResponseSchema, featuredProductsResponseSchema,
  HTTP_HEADERS, isContactField, isJsonContentType, JSON_MEDIA_TYPE, productIdParamSchema, productResponseSchema,
  type CatalogueQuery, type CatalogueResponse, type CategoriesResponse, type ContactField, type Enquiry,
  type EnquiryResponse, type FeaturedProductsResponse, type ProductResponse,
} from '@linden-shelf/contracts';
import type { z } from 'zod';
import { API_MESSAGES, MAX_RETRY_AFTER_SECONDS } from './constants.js';

export class ApiError extends Error {
  readonly code: keyof typeof API_MESSAGES;
  readonly status: number;
  readonly fields: ContactField[];
  readonly retryAfterSeconds: number | null;

  constructor(code: keyof typeof API_MESSAGES, status = 0, fields: readonly unknown[] = [], retryAfterSeconds: number | null = null) {
    super(API_MESSAGES[code]);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fields = [...new Set(fields.filter(isContactField))];
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ApiClient {
  getFeatured(signal?: AbortSignal): Promise<FeaturedProductsResponse>;
  getCategories(signal?: AbortSignal): Promise<CategoriesResponse>;
  list(query: CatalogueQuery, signal?: AbortSignal): Promise<CatalogueResponse>;
  getProduct(id: string, signal?: AbortSignal): Promise<ProductResponse>;
  sendEnquiry(enquiry: Enquiry, signal?: AbortSignal): Promise<EnquiryResponse>;
}

export function createApiClient(fetcher: typeof fetch = fetch): ApiClient {
  async function request<Value>(path: string, schema: z.ZodType<Value>, signal?: AbortSignal, options: Pick<RequestInit, 'body' | 'method' | 'cache'> = {}): Promise<Value> {
    let response: Response;
    try {
      response = await fetcher(path, {
        credentials: 'same-origin', redirect: 'error', cache: 'default', signal: signal ?? null,
        ...options, headers: { Accept: JSON_MEDIA_TYPE, ...(options.body === undefined ? {} : { [HTTP_HEADERS.contentType]: JSON_MEDIA_TYPE }) },
      });
    } catch {
      if (signal?.aborted) throw signal.reason;
      throw new ApiError('NETWORK_ERROR');
    }
    let body: unknown;
    try {
      if (!isJsonContentType(response.headers.get(HTTP_HEADERS.contentType))) {
        throw new Error('Invalid content type');
      }
      body = await response.json();
    } catch {
      if (signal?.aborted) throw signal.reason;
      throw new ApiError('INVALID_RESPONSE', response.status);
    }
    if (!response.ok) {
      const failure = errorResponseSchema.safeParse(body);
      if (!failure.success) throw new ApiError('INVALID_RESPONSE', response.status);
      const retryHeader = response.headers.get(HTTP_HEADERS.retryAfter) ?? '';
      const retrySeconds = /^\d+$/.test(retryHeader) ? Number(retryHeader) : NaN;
      throw new ApiError(
        failure.data.error.code, response.status,
        Object.keys(failure.data.error.details ?? {}),
        Number.isSafeInteger(retrySeconds) && retrySeconds > 0 && retrySeconds <= MAX_RETRY_AFTER_SECONDS ? retrySeconds : null,
      );
    }
    const result = schema.safeParse(body);
    if (response.status !== 200 || !result.success) throw new ApiError('INVALID_RESPONSE', response.status);
    return result.data;
  }

  return {
    getFeatured: (signal) => request(API_PATHS.featured, featuredProductsResponseSchema, signal),
    getCategories: (signal) => request(API_PATHS.categories, categoriesResponseSchema, signal),
    list: async (query, signal) => {
      const result = catalogueQuerySchema.safeParse(query);
      if (!result.success) throw new ApiError('BAD_REQUEST');
      const search = catalogueParams(result.data).toString();
      return request(`${API_PATHS.products}${search ? `?${search}` : ''}`, catalogueResponseSchema, signal, { cache: 'no-store' });
    },
    getProduct: async (id, signal) => {
      const result = productIdParamSchema.safeParse(id);
      if (!result.success) throw new ApiError('BAD_REQUEST');
      return request(API_PATHS.product(result.data), productResponseSchema, signal);
    },
    sendEnquiry: async (enquiry, signal) => {
      const result = enquirySchema.safeParse(enquiry);
      if (!result.success) throw new ApiError('VALIDATION_ERROR', 0, result.error.issues.map((issue) => issue.path[0]));
      return request(API_PATHS.enquiries, enquiryResponseSchema, signal, {
        method: 'POST', cache: 'no-store',
        body: JSON.stringify(result.data),
      });
    },
  };
}

export const api = createApiClient();