import { Photo } from '@/components/ui';
import type { SportEvent } from '@/types/models';

/** Picture of an event, the same wherever it appears. */
export const EventPhoto = ({
  event,
  thumb,
}: {
  event: Pick<SportEvent, 'id' | 'sport'>;
  thumb?: boolean;
}) => <Photo sport={event.sport} seed={event.id} thumb={thumb} />;
