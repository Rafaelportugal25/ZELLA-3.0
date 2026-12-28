import type { ReactNode } from 'react';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ScheduleEditor } from '@/components/feature/profile/ScheduleEditor';
import { AddPhoto } from '@/components/feature/create/AddPhoto';
import { Editor, Field, WithMe } from '@/components/feature/create/Editor';
import { useReject } from '@/components/feature/create/use-reject';
import {
  ChipGroup,
  OptionChips,
  PressableScale,
  SegmentedControl,
  Text,
  TextField,
  useToast,
  Photo,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sportList } from '@/data/sports';
import { useUpdateProfile } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { useIsReal } from '@/hooks/use-auth';
import { isUploaded } from '@/hooks/use-photo-link';
import { cameraRoll, coverSeed } from '@/lib/photos';
import { PROFILE_SECTIONS } from '@/lib/profile';
import { profileFormOf, readProfile, type ProfileForm } from '@/lib/profile-form';
import type { UserView } from '@/services';
import { layout, radius, space, useTheme } from '@/theme';
import type { CityId, SportId, Visibility } from '@/types/models';

const t = copy.profileForm;
const cityOptions = (['rj', 'sp'] satisfies CityId[]).map((value) => ({
  value,
  label: cities[value].name,
}));
const VISIBILITIES = ['public', 'connections', 'private'] satisfies Visibility[];

export default function ProfileEditScreen() {
  return (
    <WithMe name="profile-edit" title={t.title}>
      {(me) => <Form me={me} />}
    </WithMe>
  );
}

function Form({ me }: { me: UserView }) {
  const goBack = useGoBack('/profile/me');
  const { showToast } = useToast();
  const { mutateAsync: update, isPending } = useUpdateProfile();
  const [start] = useState(() => profileFormOf(me));
  const [form, setForm] = useState(start);
  /** Errors only show after the first try. */
  const [tried, setTried] = useState(false);
  /** The photo and the cover may be on their way together. */
  const [sending, setSending] = useState(0);
  const reject = useReject();
  // Sports of the person first, in an order that does not change with the choice.
  const [sportOptions] = useState(() =>
    [...sportList]
      .sort((a, b) => Number(me.sports.includes(b.id)) - Number(me.sports.includes(a.id)))
      .map(({ id, name, icon }) => ({ value: id, label: name, icon })),
  );
  const change = (changes: Partial<ProfileForm>) => setForm((now) => ({ ...now, ...changes }));
  const read = readProfile(form);
  const errors = tried ? read.errors : {};

  const submit = () => {
    if (!read.changes) {
      reject();
      setTried(true);
      return;
    }
    update(read.changes).then(
      () => {
        goBack();
        showToast(t.saved);
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  };

  return (
    <Editor
      name="profile-edit"
      title={t.title}
      dirty={form !== start}
      canPublish={sending === 0}
      isValid={read.changes !== null}
      publishing={isPending}
      publishLabel={t.save}
      onPublish={submit}
    >
      <Pictures
        form={form}
        start={start}
        onPhoto={(photo) => change({ photo })}
        onCover={(cover) => change({ cover })}
        onBusy={(busy) => setSending((now) => now + (busy ? 1 : -1))}
      />
      <TextField
        label={t.name}
        value={form.name}
        error={errors.name}
        maxLength={40}
        autoComplete="name"
        testID="profile-form-name"
        onChangeText={(name) => change({ name })}
      />
      <TextField
        label={t.headline}
        placeholder={t.headlinePlaceholder}
        value={form.headline}
        maxLength={80}
        testID="profile-form-headline"
        onChangeText={(headline) => change({ headline })}
      />
      <TextField
        multiline
        label={t.bio}
        placeholder={t.bioPlaceholder}
        value={form.bio}
        maxLength={160}
        testID="profile-form-bio"
        onChangeText={(bio) => change({ bio })}
      />
      <Field label={t.city}>
        <SegmentedControl
          options={cityOptions}
          value={form.city}
          onChange={(city) => change({ city, neighborhood: cities[city].neighborhoods[0] })}
          accessibilityLabel={t.city}
        />
      </Field>
      <Field label={t.neighborhood}>
        <ChipGroup
          options={cities[form.city].neighborhoods.map((name) => ({ value: name, label: name }))}
          value={[form.neighborhood]}
          onToggle={(neighborhood) => change({ neighborhood })}
          accessibilityLabel={t.neighborhood}
          style={styles.edge}
          contentStyle={styles.edgeContent}
        />
      </Field>
      <View>
        <Field label={t.sports} note={t.sportsNote}>
          <ChipGroup
            options={sportOptions}
            value={form.sports}
            onToggle={(sport) =>
              change({
                sports: form.sports.includes(sport)
                  ? form.sports.filter((id) => id !== sport)
                  : [...form.sports, sport],
              })
            }
            accessibilityLabel={t.sports}
            style={styles.edge}
            contentStyle={styles.edgeContent}
          />
        </Field>
        {errors.sports ? (
          <Text variant="callout" color="danger" accessibilityLiveRegion="polite">
            {errors.sports}
          </Text>
        ) : null}
      </View>
      <Field label={t.schedule}>
        <ScheduleEditor value={form.schedule} onChange={(schedule) => change({ schedule })} />
        {errors.schedule ? (
          <Text variant="callout" color="danger" accessibilityLiveRegion="polite">
            {errors.schedule}
          </Text>
        ) : null}
      </Field>
      <View style={styles.links}>
        <TextField
          multiline
          label={t.links}
          placeholder={t.linksPlaceholder}
          value={form.links}
          error={errors.links}
          maxLength={240}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          testID="profile-form-links"
          onChangeText={(links) => change({ links })}
        />
        <Text variant="callout" color="muted">
          {t.linksNote}
        </Text>
      </View>
      <View style={styles.links}>
        <Text variant="headline" accessibilityRole="header">
          {t.visibility}
        </Text>
        <Text color="muted">{t.visibilityNote}</Text>
      </View>
      {PROFILE_SECTIONS.map((section) => (
        <OptionChips
          key={section}
          isField
          id={`see-${section}`}
          label={t.sections[section]}
          options={VISIBILITIES}
          names={t.options}
          value={form.visibility[section]}
          onChange={(value) =>
            setForm((now) => ({ ...now, visibility: { ...now.visibility, [section]: value } }))
          }
        />
      ))}
    </Editor>
  );
}

/** What was sent now goes first, already chosen. */
function useSent(current: string | null, choose: (ref: string) => void) {
  const [mine, setMine] = useState(current ? [current] : []);
  const add = (ref: string) => {
    setMine((all) => [ref, ...all]);
    choose(ref);
  };
  return { mine, add };
}

const PHOTOS = 6;
/** Different landscapes of the camera roll. */
const COVERS = [1, 2];

interface PicturesProps {
  form: ProfileForm;
  start: ProfileForm;
  onPhoto: (photo: string | null) => void;
  onCover: (cover: ProfileForm['cover']) => void;
  onBusy: (busy: boolean) => void;
}

function Pictures({ form, start, onPhoto, onCover, onBusy }: PicturesProps) {
  // The choices come from the sports the person had when the form opened.
  const main: SportId = start.sports[0] ?? 'run';
  // The current one first, even when it is not of the sport.
  const isReal = useIsReal();
  const { mine: myPhotos, add: addPhoto } = useSent(start.photo, onPhoto);
  const { mine: myCovers, add: addCover } = useSent(
    start.cover && isUploaded(start.cover.seed) ? start.cover.seed : null,
    (seed) => onCover({ sport: main, seed }),
  );
  const photos = isReal
    ? myPhotos
    : [...new Set([...(start.photo ? [start.photo] : []), ...cameraRoll(main).slice(0, PHOTOS)])];
  const covers = [
    ...(isReal ? myCovers.map((seed) => ({ sport: main, seed })) : []),
    ...start.sports
      .slice(0, 3)
      .flatMap((sport) => COVERS.map((i) => ({ sport, seed: cameraRoll(sport)[i] }))),
  ];
  return (
    <>
      <Field label={t.photo}>
        <Row>
          <Choice
            label={t.noPhoto}
            isOn={form.photo === null}
            isRound
            testID="photo-none"
            onPress={() => onPhoto(null)}
          >
            <Text variant="headline">{initialsOf(form.name)}</Text>
          </Choice>
          {isReal ? (
            <AddPhoto
              bucket="avatars"
              shape={[1, 1]}
              small
              onDone={addPhoto}
              onBusy={onBusy}
              style={styles.round}
            />
          ) : null}
          {photos.map((seed, i) => (
            <Choice
              key={seed}
              label={t.photoOption(i + 1)}
              isOn={form.photo === seed}
              isRound
              testID={`photo-${i}`}
              onPress={() => onPhoto(seed)}
            >
              <Photo sport={main} seed={seed} thumb />
            </Choice>
          ))}
        </Row>
      </Field>
      <Field label={t.cover} note={isReal ? undefined : t.simulated}>
        <Row>
          <Choice
            label={t.noCover}
            isOn={form.cover === null}
            testID="cover-none"
            onPress={() => onCover(null)}
          >
            <Photo sport={main} seed={coverSeed(main)} thumb />
          </Choice>
          {isReal ? (
            <AddPhoto
              bucket="covers"
              shape={[16, 9]}
              onDone={addCover}
              onBusy={onBusy}
              style={styles.wide}
            />
          ) : null}
          {covers.map((cover, i) => (
            <Choice
              key={cover.seed}
              label={t.coverOption(i + 1)}
              isOn={form.cover?.seed === cover.seed}
              testID={`cover-${i}`}
              onPress={() => onCover(cover)}
            >
              <Photo sport={cover.sport} seed={cover.seed} />
            </Choice>
          ))}
        </Row>
      </Field>
    </>
  );
}

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join('');

const Row = ({ children }: { children: ReactNode }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={[styles.edge, styles.row]}
    contentContainerStyle={[styles.edgeContent, styles.rowContent]}
  >
    {children}
  </ScrollView>
);

interface ChoiceProps {
  label: string;
  isOn: boolean;
  isRound?: boolean;
  testID: string;
  onPress: () => void;
  children: ReactNode;
}

function Choice({ label, isOn, isRound = false, testID, onPress, children }: ChoiceProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ selected: isOn }}
      aria-pressed={isOn}
      testID={testID}
      style={[
        isRound ? styles.round : styles.wide,
        { borderColor: isOn ? colors.blue : 'transparent' },
      ]}
    >
      <View
        style={[
          styles.picture,
          { borderRadius: isRound ? radius.pill : 11, backgroundColor: colors.track },
        ]}
      >
        {children}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  edge: { marginHorizontal: -layout.gutter },
  edgeContent: { paddingHorizontal: layout.gutter },
  row: { flexGrow: 0 },
  rowContent: { gap: space.sm },
  links: { gap: space.sm },
  round: { width: 76, height: 76, padding: 3, borderWidth: 2.5, borderRadius: radius.pill },
  wide: { width: 132, height: 80, padding: 3, borderWidth: 2.5, borderRadius: radius.md },
  picture: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
