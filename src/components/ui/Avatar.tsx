import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { cameraLook, sportOfPhoto } from '@/lib/photos';
import { hash } from '@/lib/random';
import { avatarGradients, fonts, gradients, radius, useTheme } from '@/theme';

import { useAvatarPhoto } from './AvatarPhotos';
import { SportImage } from './SportImage';
import { Text } from './Text';

const sizes = { xs: 24, sm: 32, md: 44, story: 60, lg: 64, xl: 96 } as const;

interface AvatarProps {
  /** Picks the color, so a person always looks the same. */
  id: string;
  name: string;
  size?: keyof typeof sizes;
  /** Story ring: gradient when there is something new, plain once seen. */
  ring?: 'new' | 'seen';
}

/** The picture of the person or, without one, their initials over a gradient. The name is always written next to it, so readers skip it. */
export function Avatar({ id, name, size = 'md', ring }: AvatarProps) {
  const { colors } = useTheme();
  const photo = useAvatarPhoto(id);
  const side = sizes[size];
  const words = name.trim().split(/\s+/);
  const initials = (
    words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')
  ).toUpperCase();
  const circle = (
    <View aria-hidden>
      <LinearGradient
        colors={avatarGradients[hash(id) % avatarGradients.length]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.circle, { width: side, height: side }]}
      >
        {photo ? (
          <SportImage
            sport={sportOfPhoto(photo)}
            seed={photo}
            shape="square"
            {...cameraLook(photo)}
          />
        ) : (
          <Text
            color="onFill"
            maxFontSizeMultiplier={1}
            style={{ fontFamily: fonts.bold, fontSize: side * 0.36, lineHeight: side * 0.46 }}
          >
            {initials}
          </Text>
        )}
      </LinearGradient>
    </View>
  );
  if (!ring) return circle;
  const track = [colors.track, colors.track] as const;
  return (
    <LinearGradient
      colors={ring === 'new' ? gradients.story : track}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.ring}
    >
      <View style={[styles.gap, { backgroundColor: colors.bg }]}>{circle}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  ring: { borderRadius: radius.pill, padding: 2.5, alignSelf: 'flex-start' },
  gap: { borderRadius: radius.pill, padding: 2.5 },
  circle: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
