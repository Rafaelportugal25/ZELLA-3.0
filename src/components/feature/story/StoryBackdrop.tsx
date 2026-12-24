import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { SportImage } from '@/components/ui';
import { cameraLook } from '@/lib/photos';
import { gradients, storyGradients } from '@/theme';
import type { CityId, StoryFrame } from '@/types/models';

interface StoryBackdropProps {
  frame: Pick<StoryFrame, 'sport' | 'photo' | 'gradient'>;
  /** Seed of the generated art when there is neither a photo nor a gradient. */
  seed: string;
  city?: CityId;
}

/** What is behind the text of a story, in the editor and in the viewer. Fills its parent. */
export function StoryBackdrop({ frame, seed, city }: StoryBackdropProps) {
  const { sport, photo, gradient } = frame;
  if (gradient) {
    return (
      <LinearGradient
        colors={storyGradients[gradient]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    );
  }
  const look = (photo && cameraLook(photo)) || {
    landscape: city === 'rj' ? ('rio' as const) : ('sao_paulo' as const),
    runners: sport === 'run' ? (1 as const) : (0 as const),
  };
  return (
    <View style={StyleSheet.absoluteFill}>
      <SportImage key={photo ?? seed} sport={sport} seed={photo ?? seed} shape="tall" {...look} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={[0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
