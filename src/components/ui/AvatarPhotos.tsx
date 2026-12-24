import { createContext, useContext } from 'react';

/** Person id → seed of their picture. Avatars look themselves up, wherever they are. */
const Photos = createContext<Record<string, string | null | undefined>>({});

export const AvatarPhotos = Photos.Provider;
export const useAvatarPhoto = (id: string) => useContext(Photos)[id];
