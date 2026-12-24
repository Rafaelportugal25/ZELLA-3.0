import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Photo } from '@/components/ui';
import { gradients, scrimStops, storyGradients } from '@/theme';
import type { StoryFrame } from '@/types/models';

interface StoryBackdropProps {
  frame: Pick<StoryFrame, 'sport' | 'photo' | 'gradient'>;
  /** Chooses the photo when there is neither a picture nor a gradient. */
  seed: string;
}

/** What is behind the text of a story, in the editor and in the viewer. Fills its parent. */
export function StoryBackdrop({ frame, seed }: StoryBackdropProps) {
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
  return (
    <View style={StyleSheet.absoluteFill}>
      <Photo key={photo ?? seed} sport={sport} seed={photo ?? seed} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
