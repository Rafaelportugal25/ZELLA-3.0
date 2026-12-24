import type { Activity, Post } from '@/types/models';

import { photoPool, photoSeed, slotOf } from './photos';

/** A picture only comes back after this many posts. */
export const PHOTO_GAP = 6;

/** Heroes, people of the demo and pictures with a face: never somebody's workout. */
const RESERVED = /^(hero-|avatar-|sled$|ropes-03$|bike-04$|bike-03$|ring$)/;

/**
 * Gives each workout and each photo post its pictures, newest first, always the one of the
 * sport that has been out of sight for longest. Neighbours in the feed never look the same.
 */
export function assignPhotos(posts: Post[], activities: Activity[]) {
  const lastSeen = new Map<string, number>();
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  const take = (sport: Activity['sport'], at: number) => {
    const pool = photoPool(sport).filter((slot) => !RESERVED.test(slot));
    const seen = (slot: string) => lastSeen.get(slot) ?? -Infinity;
    const slot = pool.reduce((best, one) => (seen(one) < seen(best) ? one : best), pool[0]);
    lastSeen.set(slot, at);
    return photoSeed(slot);
  };
  const newestFirst = [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  // Events keep their own picture, so their turn is known before anyone else chooses.
  newestFirst.forEach((post, i) => {
    if (post.type === 'checkin') {
      const slot = slotOf(post.eventId);
      if (slot) lastSeen.set(slot, i);
    }
  });
  newestFirst.forEach((post, i) => {
    if (post.type === 'photo') post.images = post.images.map(() => take(post.sport, i));
    const activity = post.type === 'workout' ? byId.get(post.activityId) : undefined;
    if (activity) activity.photos = [take(activity.sport, i)];
  });
}
