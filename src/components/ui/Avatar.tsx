import { StyleSheet, View } from 'react-native';

import { fonts, radius, useTheme } from '@/theme';

import { useAvatarPhoto } from './AvatarPhotos';
import { Photo } from './Photo';
import { Text } from './Text';

const sizes = { xs: 24, sm: 32, post: 36, md: 44, story: 64, lg: 64, xl: 96 } as const;

interface AvatarProps {
  id: string;
  name: string;
  size?: keyof typeof sizes;
  /** Story ring: blue when there is something new, gray once seen. */
  ring?: 'new' | 'seen';
}

/** The picture of the person or, without one, their initials. The name is always written next to it, so readers skip it. */
export function Avatar({ id, name, size = 'md', ring }: AvatarProps) {
  const { colors } = useTheme();
  const photo = useAvatarPhoto(id);
  const side = sizes[size];
  const words = name.trim().split(/\s+/);
  const initials = (
    words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')
  ).toUpperCase();
  const circle = (
    <View
      aria-hidden
      style={[styles.circle, { width: side, height: side, backgroundColor: colors.surface2 }]}
    >
      {photo ? (
        <Photo seed={photo} thumb />
      ) : (
        <Text
          maxFontSizeMultiplier={1}
          style={{ fontFamily: fonts.tight, fontSize: side * 0.36, lineHeight: side * 0.46 }}
        >
          {initials}
        </Text>
      )}
    </View>
  );
  if (!ring) return circle;
  return (
    <View style={[styles.ring, { borderColor: ring === 'new' ? colors.blue : colors.line }]}>
      {circle}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderRadius: radius.pill, borderWidth: 2, padding: 3, alignSelf: 'flex-start' },
  circle: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
