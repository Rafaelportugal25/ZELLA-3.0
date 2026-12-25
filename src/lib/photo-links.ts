import type { PhotoLink } from '@/services/types';

/** Addresses of the pictures that somebody sent, while they work. */
export const photoLinks = new Map<string, PhotoLink>();
export const forgetPhotoLinks = () => photoLinks.clear();
