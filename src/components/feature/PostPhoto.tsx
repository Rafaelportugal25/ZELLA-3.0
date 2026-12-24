import { SportImage, type SportImageProps } from '@/components/ui';
import { cameraLook } from '@/lib/photos';

/** A picture of a post. The ones from the camera roll look the same wherever they appear. */
export const PostPhoto = (props: SportImageProps) => (
  <SportImage {...props} {...cameraLook(props.seed)} />
);
