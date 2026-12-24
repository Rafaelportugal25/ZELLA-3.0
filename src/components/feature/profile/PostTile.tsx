import { LinearGradient } from 'expo-linear-gradient';
import { Images, MapPin, Quote, Trophy, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressableScale, SportImage, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { formatDuration, type Units } from '@/lib/format';
import { distanceText } from '@/lib/metrics';
import type { PostView } from '@/services';
import { gradients, space, ThemeScope, useTheme } from '@/theme';

import { EventPhoto } from '../event/EventPhoto';
import { PostPhoto } from '../PostPhoto';

export function postTitle(post: PostView): string {
  switch (post.type) {
    case 'workout':
      return post.activity?.title ?? copy.profile.post;
    case 'checkin':
      return post.event?.name ?? copy.profile.post;
    case 'photo':
      return post.text ?? copy.profile.post;
    case 'news':
      return post.news?.title ?? copy.profile.post;
    default:
      return post.title;
  }
}

interface Look {
  art: ReactNode;
  icon?: LucideIcon;
  /** Over the picture. A photo speaks for itself. */
  label?: string;
}

function lookOf(post: PostView, units: Units): Look {
  if (post.type === 'workout' && post.activity) {
    const { sport, durationSec, id } = post.activity;
    return {
      art: <SportImage sport={sport} seed={id} shape="square" />,
      icon: sports[sport].icon,
      label: distanceText(post.activity, units) ?? formatDuration(durationSec),
    };
  }
  if (post.type === 'checkin' && post.event) {
    return {
      art: <EventPhoto event={post.event} shape="square" />,
      icon: MapPin,
      label: post.event.name,
    };
  }
  if (post.type === 'photo' && post.images.length > 0) {
    return {
      art: <PostPhoto sport={post.sport} seed={post.images[0]} shape="square" />,
      icon: post.images.length > 1 ? Images : undefined,
    };
  }
  const isAchievement = post.type === 'achievement';
  return {
    art: (
      <LinearGradient
        colors={isAchievement ? gradients.achievement : gradients.cover}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    ),
    icon: isAchievement ? Trophy : Quote,
    label: postTitle(post),
  };
}

/** Square of the grid of posts. Fills the width it is given. */
export function PostTile({ post }: { post: PostView }) {
  const router = useAppRouter();
  return (
    <PressableScale
      onPress={() => router.push(`/post/${post.id}`)}
      accessibilityLabel={`${postTitle(post)}, ${formatDay(post.createdAt)}`}
      testID={`tile-${post.id}`}
      style={styles.tile}
    >
      <PostPicture post={post} />
    </PressableScale>
  );
}

/** The picture alone, e.g. for the highlights. */
export function PostPicture({ post }: { post: PostView }) {
  const units = useUnits();
  const { art, icon, label } = lookOf(post, units);
  return (
    <ThemeScope scheme="dark">
      {art}
      {label ? (
        <LinearGradient
          colors={gradients.photoScrim}
          locations={[0.35, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {icon ? <Corner icon={icon} /> : null}
      {label ? (
        <Text variant="caption" numberOfLines={2} maxFontSizeMultiplier={1.2} style={styles.label}>
          {label}
        </Text>
      ) : null}
    </ThemeScope>
  );
}

function Corner({ icon: Icon }: { icon: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <View style={styles.icon}>
      <Icon size={16} color={colors.ink} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' },
  icon: { position: 'absolute', top: space.sm, right: space.sm },
  label: { position: 'absolute', left: space.sm, right: space.sm, bottom: space.sm },
});
