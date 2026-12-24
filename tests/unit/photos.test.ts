import { getSeed } from '@/data';
import { PHOTO_GAP } from '@/data/assign-photos';
import { photoPicks } from '@/data/photo-picks';
import { allPhotos, slotOf } from '@/data/photos';
import { fromVersion2 } from '@/store/persisted';

const slots = new Set(allPhotos.map(({ slot }) => slot));

describe('photos of the demo', () => {
  it('every pick exists', () => {
    expect(Object.values(photoPicks).filter((slot) => !slots.has(slot))).toEqual([]);
  });

  it(`no picture comes back within ${PHOTO_GAP} posts of the feed`, () => {
    const { posts, activities } = getSeed();
    const shown = posts.map((post) => {
      const seeds =
        post.type === 'photo'
          ? post.images
          : post.type === 'workout'
            ? (activities.find(({ id }) => id === post.activityId)?.photos ?? [])
            : [];
      return seeds.map((seed) => slotOf(seed));
    });
    const repeated = shown.flatMap((mine, i) =>
      mine.filter((slot) =>
        shown
          .slice(Math.max(0, i - PHOTO_GAP + 1), i)
          .flat()
          .includes(slot),
      ),
    );
    expect(repeated).toEqual([]);
  });

  it('pictures saved by ZELLA 2.0 become photos', () => {
    const { photo, story } = fromVersion2({
      photo: 'camera:run:3',
      story: { gradient: 'ember' },
    });
    expect(slots.has(photo.replace('photo:', ''))).toBe(true);
    expect(story.gradient).toBe('graphite');
  });
});
