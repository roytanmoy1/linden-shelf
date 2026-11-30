export const CATALOGUE_BOUNDS = { title: 300, description: 10000, category: 100, query: 200 } as const;
export const ENQUIRY_BOUNDS = { name: 100, email: 254, message: 2000, bodyBytes: 16 * 1024 } as const;
export const CONTACT_FIELDS = ['name', 'email', 'message'] as const;
export type ContactField = typeof CONTACT_FIELDS[number];
export const PRICE_FILTER_INPUT = { min: 0, max: 999_999_999.99, step: 0.01 } as const;
export const RATING_FILTER_VALUES = ['5', '4', '3', '2', '1'] as const;
export const FEATURED_COUNT = 5;
export const PAGE_SIZE = 8;
export const MAX_PRODUCTS = 1000;
export const sortLabels = { 'price-asc': 'Price: low to high', 'price-desc': 'Price: high to low', 'rating-desc': 'Highest rated', 'title-asc': 'Name: A to Z' } as const;

export const JSON_MEDIA_TYPE = 'application/json';
export const HTTP_HEADERS = { contentType: 'Content-Type', retryAfter: 'Retry-After' } as const;
export const SUPPLIER_ORIGIN = 'https://fakestoreapi.com';
const root = '/api';
const products = `${root}/products`;
const productPath = (id: number | ':id') => `${products}/${id}` as const;
export const API_PATHS = {
  root, products, health: `${root}/health`, categories: `${root}/categories`, featured: `${products}/featured`, enquiries: `${root}/enquiries`,
  product: productPath, photo: (id: number | ':id') => `${productPath(id)}/photo` as const,
} as const;
