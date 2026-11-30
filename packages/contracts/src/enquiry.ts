import { z } from 'zod';
import { productIdSchema } from './catalogue.js';
import { CONTACT_FIELDS, ENQUIRY_BOUNDS, type ContactField } from './constants.js';

export const isContactField = (value: unknown): value is ContactField => CONTACT_FIELDS.some((field) => field === value);
const headerSafeText = z.string().refine((value) => !/\p{Cc}/u.test(value));
export const emailSchema = headerSafeText.pipe(z.string().trim().max(ENQUIRY_BOUNDS.email).pipe(z.email()));

export const enquirySchema = z.strictObject({
  productId: productIdSchema,
  name: headerSafeText.pipe(z.string().trim().min(1).max(ENQUIRY_BOUNDS.name)),
  email: emailSchema,
  message: z.string().trim().max(ENQUIRY_BOUNDS.message).optional(),
});

export const enquiryResponseSchema = z.object({ status: z.literal('sent') });
export type Enquiry = z.infer<typeof enquirySchema>;
export type EnquiryResponse = z.infer<typeof enquiryResponseSchema>;