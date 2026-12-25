import { createContext, useContext } from 'react';

import { useFaces } from '@/store/faces';

/** Person id → seed of their picture. Avatars look themselves up, wherever they are. */
const Photos = createContext<Record<string, string | null | undefined>>({});

export const AvatarPhotos = Photos.Provider;
export function useAvatarPhoto(id: string) {
  const given = useContext(Photos)[id];
  const face = useFaces((faces) => faces[id]);
  return given === undefined ? face : given;
}
