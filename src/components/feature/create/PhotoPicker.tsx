import { X } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PressableScale, Text, Photo } from '@/components/ui';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { cameraRoll, MAX_PHOTOS } from '@/lib/photos';
import { fonts, layout, radius, space, useTheme } from '@/theme';
import type { SportId } from '@/types/models';

import { AddPhoto } from './AddPhoto';
import { Field } from './Editor';

const t = copy.editor;

interface PhotoPickerProps {
  sport: SportId;
  value: string[];
  onChange: (photos: string[]) => void;
  /** A picture is on its way: publishing now would leave it out. */
  onBusy?: (busy: boolean) => void;
}

/** The number is the order in the post. */
export function PhotoPicker(props: PhotoPickerProps) {
  return useIsReal() ? <Uploads {...props} /> : <CameraRoll {...props} />;
}

function Uploads({ value, onChange, onBusy }: PhotoPickerProps) {
  const { colors } = useTheme();
  // The pictures arrive one by one, each after the last drawing of this component.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  return (
    <Field label={t.photos} note={t.photosLimit(MAX_PHOTOS)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.row}
        contentContainerStyle={styles.content}
      >
        {value.map((ref, i) => (
          <PressableScale
            key={ref}
            onPress={() => onChange(value.filter((v) => v !== ref))}
            accessibilityLabel={t.removePhoto(i + 1)}
            testID={`photo-${i}`}
            style={[styles.photo, { borderColor: colors.line }]}
          >
            <Photo seed={ref} thumb />
            <View style={[styles.order, { backgroundColor: colors.blue }]}>
              <X size={14} color={colors.onBlue} strokeWidth={2.5} />
            </View>
          </PressableScale>
        ))}
        {value.length < MAX_PHOTOS ? (
          <AddPhoto
            bucket="posts"
            room={MAX_PHOTOS - value.length}
            onDone={(ref) => {
              latest.current = [...latest.current, ref];
              onChange(latest.current);
            }}
            onBusy={onBusy}
            style={styles.photo}
          />
        ) : null}
      </ScrollView>
    </Field>
  );
}

/** Demo: simulated camera roll. */
function CameraRoll({ sport, value, onChange }: PhotoPickerProps) {
  const { colors } = useTheme();
  const isFull = value.length >= MAX_PHOTOS;
  return (
    <Field label={t.photos} note={t.photosNote(MAX_PHOTOS)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.row}
        contentContainerStyle={styles.content}
      >
        {cameraRoll(sport).map((seed, i) => {
          const order = value.indexOf(seed);
          const selected = order >= 0;
          const disabled = isFull && !selected;
          return (
            <PressableScale
              key={seed}
              onPress={() =>
                onChange(selected ? value.filter((v) => v !== seed) : [...value, seed])
              }
              disabled={disabled}
              accessibilityLabel={t.photo(i + 1)}
              accessibilityState={{ selected, disabled }}
              aria-pressed={selected}
              testID={`photo-${i}`}
              style={[
                styles.photo,
                { borderColor: selected ? colors.blue : colors.line },
                disabled ? styles.disabled : null,
              ]}
            >
              <Photo sport={sport} seed={seed} thumb />
              {selected ? (
                <View style={[styles.order, { backgroundColor: colors.blue }]}>
                  <Text variant="callout" color="onBlue" style={styles.number}>
                    {order + 1}
                  </Text>
                </View>
              ) : null}
            </PressableScale>
          );
        })}
      </ScrollView>
    </Field>
  );
}

const styles = StyleSheet.create({
  row: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  content: { paddingHorizontal: layout.gutter, gap: space.sm },
  photo: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    borderWidth: 2,
    overflow: 'hidden',
  },
  disabled: { opacity: 0.4 },
  order: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontFamily: fonts.semibold },
});
