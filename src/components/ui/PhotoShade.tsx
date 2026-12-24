import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { gradients, scrimStops } from '@/theme';

/** Dark end of a photo, so white text can sit on it. `tone` adds the blue light of the heroes. */
export function PhotoShade({ tone = false }: { tone?: boolean }) {
  return (
    <>
      {tone ? (
        <LinearGradient
          colors={gradients.heroTone}
          locations={[0, 0.35, 0.7]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <LinearGradient colors={gradients.photoTop} style={[StyleSheet.absoluteFill, styles.top]} />
      <LinearGradient
        colors={gradients.heroScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
    </>
  );
}

const styles = StyleSheet.create({ top: { bottom: undefined, height: 120 } });
