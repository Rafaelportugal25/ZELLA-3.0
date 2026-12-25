import { Image } from 'expo-image';
import { Images } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { resolvePhoto } from '@/data/photos';
import { sports } from '@/data/sports';
import { isUploaded, renewPhotoLink, usePhotoLink } from '@/hooks/use-photo-link';
import { palettes, useTheme } from '@/theme';
import type { CityId, SportId } from '@/types/models';

export interface PhotoProps {
  /** A slot ("photo:run-03") or any stable key, such as the id of a post: the same key always gives the same picture. */
  seed: string;
  /** Where to choose from when the seed is not a slot. */
  sport?: SportId;
  /** Shows the city instead of the sport. */
  city?: CityId;
  /** Small version, for avatars, rows and grids. */
  thumb?: boolean;
  /** Small version in black and white. */
  bw?: boolean;
  /** Read by screen readers. Without it the picture is decoration. */
  label?: string;
}

/** A photograph: of the registry or sent by a person. Fills its parent, which gives the shape. */
export function Photo(props: PhotoProps) {
  return isUploaded(props.seed) ? <Uploaded {...props} /> : <Slot {...props} />;
}

/** Sent by a person. The small version stands in while the large one arrives. */
function Uploaded({ seed, thumb = false, label }: PhotoProps) {
  const { colors } = useTheme();
  const link = usePhotoLink(seed);
  const small = link && { uri: link.small, cacheKey: `${seed}:s` };
  return (
    <View aria-hidden={!label} style={[styles.fill, { backgroundColor: colors.surface2 }]}>
      {link ? (
        <Image
          source={thumb ? small : { uri: link.large, cacheKey: seed }}
          placeholder={thumb ? undefined : small}
          placeholderContentFit="cover"
          contentFit="cover"
          transition={180}
          recyclingKey={seed}
          onError={() => renewPhotoLink(seed)}
          accessible={Boolean(label)}
          accessibilityLabel={label}
          alt={label ?? ''}
          style={styles.fill}
        />
      ) : null}
    </View>
  );
}

function Slot({ seed, sport, city, thumb = false, bw = false, label }: PhotoProps) {
  const { colors } = useTheme();
  const photo = resolvePhoto(seed, sport, city);
  if (!photo) {
    const Icon = sport ? sports[sport].icon : Images;
    return (
      <View style={[styles.fill, styles.empty, { backgroundColor: colors.surface2 }]}>
        <Icon size={24} color={colors.muted} strokeWidth={1.75} />
      </View>
    );
  }
  return (
    <View aria-hidden={!label} style={styles.fill}>
      <Image
        source={bw ? photo.thumbBw : thumb ? photo.thumb : photo.source}
        placeholder={{ blurhash: photo.blurhash }}
        contentFit="cover"
        contentPosition={photo.focus ?? 'center'}
        transition={180}
        recyclingKey={seed}
        accessible={Boolean(label)}
        accessibilityLabel={label}
        alt={label ?? ''}
        style={[styles.fill, styles.waiting]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  // Dark while it loads, in both themes: the text over photos is white.
  waiting: { backgroundColor: palettes.dark.surface2 },
  empty: { alignItems: 'center', justifyContent: 'center' },
});
