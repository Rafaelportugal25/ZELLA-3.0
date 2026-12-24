import { EyeOff, Flag, VolumeX, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, Text, useSheet, useToast } from '@/components/ui';
import { useHidePost, useMuteUser } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import type { PostView } from '@/services';
import { space, useTheme } from '@/theme';

const t = copy.post.menu;

/** The "…" of a post. `onRemoved` runs when the post leaves the feed, e.g. to close its screen. */
export function usePostMenu(post: PostView, onRemoved?: () => void) {
  const { openSheet } = useSheet();
  return () => openSheet(<PostMenu post={post} onRemoved={onRemoved} />, { title: t.title });
}

function PostMenu({ post, onRemoved }: { post: PostView; onRemoved?: () => void }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: hide } = useHidePost();
  const { mutateAsync: mute } = useMuteUser();
  const firstName = post.author.name.split(' ')[0];

  const remove = (action: () => Promise<void>, message: string) =>
    closeSheet(() => {
      onRemoved?.();
      // The sheet is gone by the time of the answer, and with it the callbacks of `mutate`.
      action().then(
        () => showToast(message),
        () => showToast(copy.common.error, 'error'),
      );
    });

  return (
    <View style={styles.list}>
      <Row
        icon={EyeOff}
        title={t.hide}
        text={t.hideText}
        testID="menu-hide"
        onPress={() => remove(() => hide(post.id), t.hidden)}
      />
      {/* News comes from the app, not from a person. */}
      {post.type === 'news' ? null : (
        <Row
          icon={VolumeX}
          title={t.mute(firstName)}
          text={t.muteText}
          testID="menu-mute"
          onPress={() =>
            remove(() => mute({ userId: post.authorId, on: true }), t.muted(firstName))
          }
        />
      )}
      <Row
        icon={Flag}
        title={t.report}
        text={t.reportText}
        testID="menu-report"
        onPress={() => remove(() => hide(post.id), t.reported)}
      />
    </View>
  );
}

interface RowProps {
  icon: LucideIcon;
  title: string;
  text: string;
  testID: string;
  onPress: () => void;
}

function Row({ icon: Icon, title, text, testID, onPress }: RowProps) {
  const { colors } = useTheme();
  return (
    <Card
      onPress={onPress}
      testID={testID}
      accessibilityLabel={`${title}. ${text}`}
      style={styles.row}
    >
      <Icon size={22} color={colors.ink} strokeWidth={1.75} />
      <View style={styles.text}>
        <Text variant="headline">{title}</Text>
        <Text variant="callout" color="muted">
          {text}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: 2 },
});
