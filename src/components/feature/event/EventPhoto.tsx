import { SportImage, type SportImageProps } from '@/components/ui';
import type { SportEvent } from '@/types/models';

/** Picture of an event, the same wherever it appears. */
export const EventPhoto = ({
  event,
  shape,
  moving,
}: {
  event: Pick<SportEvent, 'id' | 'sport' | 'city'>;
  shape: SportImageProps['shape'];
  moving?: boolean;
}) => (
  <SportImage
    sport={event.sport}
    seed={event.id}
    shape={shape}
    moving={moving}
    landscape={event.city === 'rj' ? 'rio' : 'sao_paulo'}
    runners={
      event.sport === 'run' ? 3 : event.sport === 'hyrox' || event.sport === 'triathlon' ? 1 : 0
    }
  />
);
