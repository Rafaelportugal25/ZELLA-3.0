import { mockServices } from './mock';
import { ServiceError } from './mock/network';
import type { Services } from './types';

/** The only place that knows the data is fake. Point it at a real backend to replace the mock. */
export const services: Services = mockServices;

export const isServiceError = (error: unknown, code: ServiceError['code']) =>
  error instanceof ServiceError && error.code === code;

export type * from './types';
