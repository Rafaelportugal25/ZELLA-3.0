import { Check, Pin } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, PressableScale, Text, useSheet, useToast } from '@/components/ui';
import { medals } from '@/data/medals';
import { useUpdateProfile, useUserPosts } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { MAX_PINNED } from '@/lib/profile';
import type { PostView, UserView } from '@/services';
import { radius, space, useTheme } from '@/theme';
import type { Medal } from '@/types/models';

import { MedalArt } from './Medals';
import { PostPicture, postTitle } from './PostTile';

const t = copy.profile;

type Item = { key: string; post: PostView } | { key: string; medal: Medal };

/** Up to three achievements or posts, chosen by the person. */
export function Pinned({ user, onMedal }: { user: UserView; onMedal: () => void }) {
  const router = useAppRouter();
  const { openSheet } = useSheet();
  const { colors } = useTheme();
  const posts = useUserPosts(user.id).data;
  if (!posts) return null;
  const items = (user.pinned ?? []).flatMap((key): Item[] => {
    const post = posts.find(({ id }) => key === `post:${id}`);
    const medal = medals.find(({ id }) => key === `medal:${id}`);
    return post
      ? [{ key, post }]
      : medal && user.medalIds.includes(medal.id)
        ? [{ key, medal }]
        : [];
  });
  if (items.length === 0 && !user.isMe) return null;
  return (
    <View style={styles.root} testID="pinned">
      <View style={styles.header}>
        <Pin size={16} color={colors.blueText} strokeWidth={2} />
        <Text variant="headline" accessibilityRole="header" style={styles.flex}>
          {t.pinned}
        </Text>
        {user.isMe ? (
          <Button
            size="sm"
            variant="ghost"
            label={t.editPinned}
            accessibilityLabel={t.pinnedTitle}
            testID="pinned-edit"
            onPress={() =>
              openSheet(
                <Choose user={user} posts={posts} current={items.map(({ key }) => key)} />,
                {
                  title: t.pinnedTitle,
                },
              )
            }
          />
        ) : null}
      </View>
      {items.length === 0 ? <Text color="muted">{t.pinnedEmpty}</Text> : null}
      <View style={styles.row}>
        {items.map((item) => {
          const name = 'post' in item ? postTitle(item.post) : item.medal.name;
          return (
            <PressableScale
              key={item.key}
              onPress={() => ('post' in item ? router.push(`/post/${item.post.id}`) : onMedal())}
              accessibilityLabel={`${'post' in item ? t.post : t.medal}: ${name}`}
              testID={`pinned-${item.key}`}
              style={[styles.item, { backgroundColor: colors.surface, borderColor: colors.line }]}
            >
              <View style={styles.art}>
                {'post' in item ? (
                  <View style={styles.picture}>
                    <PostPicture post={item.post} />
                  </View>
                ) : (
                  <MedalArt id={item.medal.id} />
                )}
              </View>
              <Text variant="callout" align="center" numberOfLines={2} style={styles.name}>
                {name}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const MAX_POSTS = 8;

interface ChooseProps {
  user: UserView;
  posts: PostView[];
  current: string[];
}

function Choose({ user, posts, current }: ChooseProps) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: update, isPending } = useUpdateProfile();
  const [chosen, setChosen] = useState(current);
  // Posts already pinned stay in the list, however old.
  const recent = posts.filter(({ id }, i) => i < MAX_POSTS || current.includes(`post:${id}`));
  const row = (key: string, name: string) => {
    const isOn = chosen.includes(key);
    return (
      <Option
        key={key}
        id={key}
        name={name}
        isOn={isOn}
        disabled={!isOn && chosen.length >= MAX_PINNED}
        onPress={() => setChosen(isOn ? chosen.filter((k) => k !== key) : [...chosen, key])}
      />
    );
  };
  return (
    <View style={styles.sheet}>
      <Text color="muted" accessibilityLiveRegion="polite">
        {t.pinnedCount(chosen.length, MAX_PINNED)}
      </Text>
      <Text variant="label" color="subtle">
        {t.pinnedMedals}
      </Text>
      {medals
        .filter(({ id }) => user.medalIds.includes(id))
        .map(({ id, name }) => row(`medal:${id}`, name))}
      {recent.length > 0 ? (
        <Text variant="label" color="subtle">
          {t.pinnedPosts}
        </Text>
      ) : null}
      {recent.map((post) => row(`post:${post.id}`, postTitle(post)))}
      <Button
        variant="primary"
        full
        size="lg"
        label={t.pinnedSave}
        loading={isPending}
        testID="pinned-save"
        onPress={() =>
          void update({ pinned: chosen }).then(
            () => closeSheet(() => showToast(t.pinnedSaved)),
            () => showToast(copy.common.error, 'error'),
          )
        }
      />
    </View>
  );
}

function Option({
  id,
  name,
  isOn,
  disabled,
  onPress,
}: {
  id: string;
  name: string;
  isOn: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      accessibilityState={{ checked: isOn, disabled }}
      aria-checked={isOn}
      testID={`pin-${id}`}
      style={[
        styles.option,
        { borderColor: isOn ? colors.blue : colors.line },
        disabled ? styles.disabled : null,
      ]}
    >
      <Text variant="headline" numberOfLines={1} style={styles.flex}>
        {name}
      </Text>
      {isOn ? <Check size={18} color={colors.blueText} strokeWidth={2.5} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: space.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  row: { flexDirection: 'row', gap: space.sm },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  art: { height: 68, justifyContent: 'center' },
  picture: { width: 68, height: 68, borderRadius: radius.md, overflow: 'hidden' },
  name: { minHeight: 32, alignSelf: 'stretch' },
  sheet: { gap: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  disabled: { opacity: 0.4 },
});
