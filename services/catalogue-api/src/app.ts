import { API_PATHS, JSON_MEDIA_TYPE } from '@linden-shelf/contracts';
import express, { type Response } from 'express';
import type { Store } from 'express-rate-limit';
import type { CatalogueService } from './catalogue/catalogue-service.js';
import type { EnquiryMailer } from './enquiries/enquiry-mailer.js';
import { ApiError, errorHandler } from './http/errors.js';
import { CATALOGUE_READ_CACHE } from './http/constants.js';
import { apiHeaders, enquiryJson, enquiryPreflight, enquiryQuota, originPolicy } from './http/middleware.js';
import { withCatalogueQuery, withEnquiry, withProductId } from './http/validation.js';

interface AppDependencies {
  catalogue: CatalogueService;
  mailer: EnquiryMailer;
  allowedOrigins: readonly string[];
  rateLimitStore?: Store;
  trustIngressProxy?: boolean;
}

function sendCatalogueRead(response: Response, body: object, contentType: string = JSON_MEDIA_TYPE) {
  if (!response.req.originalUrl.includes('?')) response.set('Cache-Control', CATALOGUE_READ_CACHE);
  response.type(contentType).send(body);
}

export function createApp({ catalogue, mailer, allowedOrigins, rateLimitStore, trustIngressProxy = false }: AppDependencies) {
  const app = express();
  const origins = originPolicy(allowedOrigins);
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('trust proxy', trustIngressProxy ? 1 : false);
  app.set('query parser', 'simple');
  app.set('json escape', true);

  app.use(apiHeaders);
  app.use(API_PATHS.root, origins.headers);
  app.post(API_PATHS.enquiries, enquiryQuota(rateLimitStore));
  app.use(API_PATHS.root, origins.enforce);
  app.options(API_PATHS.enquiries, enquiryPreflight);

  app.get(API_PATHS.health, (_request, response) => {
    response.json({ status: 'ok', services: { api: 'ready' } });
  });

  app.get(API_PATHS.featured, async (_request, response) => {
    sendCatalogueRead(response, { products: await catalogue.getFeatured() });
  });

  app.get(API_PATHS.categories, async (_request, response) => {
    sendCatalogueRead(response, { categories: await catalogue.getCategories() });
  });

  app.get(API_PATHS.products, ...withCatalogueQuery(async (filters, response) => {
    response.json(await catalogue.findProducts(filters));
  }));

  app.get(API_PATHS.product(':id'), ...withProductId(async (id, response) => {
    sendCatalogueRead(response, { product: await catalogue.getProduct(id) });
  }));

  app.get(API_PATHS.photo(':id'), ...withProductId(async (id, response) => {
    const photo = await catalogue.getPhoto(id);
    sendCatalogueRead(response, photo.bytes, photo.contentType);
  }));

  app.post(API_PATHS.enquiries, enquiryJson, ...withEnquiry(async (enquiry, response) => {
    const product = await catalogue.getProduct(enquiry.productId, 'fresh');
    await mailer.send(enquiry, product);
    response.json({ status: 'sent' });
  }));

  app.use((_request, _response, next) => next(new ApiError('NOT_FOUND')));
  app.use(errorHandler);
  return app;
}