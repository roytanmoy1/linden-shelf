import type { Product } from '@linden-shelf/contracts';

export interface ProductPhoto { bytes: Buffer; contentType: string }

export interface ProductSource {
  getProducts(mode?: 'fresh'): Promise<Product[]>;
  getPhoto(url: string): Promise<ProductPhoto>;
  getPhotoById?(id: number): Promise<ProductPhoto>;
}