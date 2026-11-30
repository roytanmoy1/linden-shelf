import { enquirySchema, productIdParamSchema } from '@linden-shelf/contracts';
import type { Request, RequestHandler, Response } from 'express';
import { parseCatalogueQuery } from '../catalogue/catalogue-service.js';
import { ApiError } from './errors.js';

function withInput<Value>(parse: (request: Request) => Value) {
  type Middleware = RequestHandler<Request['params'], unknown, unknown, Request['query'], { input: Value }>;
  return (handle: (value: Value, response: Response) => Promise<void>): [Middleware, Middleware] => [
    (request, response, next) => { response.locals.input = parse(request); next(); },
    (_request, response) => handle(response.locals.input, response),
  ];
}

export const withCatalogueQuery = withInput((request) => parseCatalogueQuery(request.query));
export const withEnquiry = withInput((request) => enquirySchema.parse(request.body));
export const withProductId = withInput((request) => {
  const id = productIdParamSchema.safeParse(request.params['id']);
  if (!id.success) throw new ApiError('BAD_REQUEST');
  return id.data;
});
