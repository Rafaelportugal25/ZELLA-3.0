import { Ban, EyeOff, Flag, Pencil, Trash2, VolumeX } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, TextField, useSheet, useToast } from '@/components/ui';
import { useDeletePost, useEditPost, useHidePost, useMuteUser } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import type { PostView } from '@/services';
import { space } from '@/theme';

import { useConfirm } from '../create/use-leave-guard';
import { MenuRow } from '../MenuRow';
import { useBlockPerson, useReportSheet } from '../safety/use-safety';

const t = copy.post.menu;
const MAX_TEXT = 1000;

/** The "…" of a post. `onRemoved` runs when the post leaves the feed, e.g. to close its screen. */
export function usePostMenu(post: PostView, onRemoved?: () => void) {
  const { openSheet } = useSheet();
  return () =>
    openSheet(
      post.isMine ? (
        <MyPostMenu post={post} onRemoved={onRemoved} />
      ) : (
        <PostMenu post={post} onRemoved={onRemoved} />
      ),
      { title: t.title },
    );
}

function MyPostMenu({ post, onRemoved }: { post: PostView; onRemoved?: () => void }) {
  const { closeSheet, openSheet } = useSheet();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { mutateAsync: remove } = useDeletePost();
  return (
    <View style={styles.list}>
      <MenuRow
        icon={Pencil}
        title={t.edit}
        text={t.editText}
        testID="menu-edit"
        onPress={() =>
          closeSheet(() => openSheet(<EditPost post={post} />, { title: t.editTitle }))
        }
      />
      <MenuRow
        icon={Trash2}
        title={t.remove}
        text={t.removeText}
        testID="menu-remove"
        onPress={() =>
          closeSheet(() =>
            confirm({
              title: t.removeTitle,
              text: post.activity ? t.removeWorkoutWarning : t.removeWarning,
              action: t.remove,
              cancel: copy.blocked.keep,
              onConfirm: () =>
                void remove(post.id).then(
                  () => {
                    onRemoved?.();
                    showToast(t.removed);
                  },
                  (error) => showToast(errorText(error), 'error'),
                ),
            }),
          )
        }
      />
    </View>
  );
}

function EditPost({ post }: { post: PostView }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutate: edit, isPending } = useEditPost();
  const [text, setText] = useState(post.text ?? '');
  return (
    <View style={styles.list}>
      <TextField
        hideLabel
        multiline
        label={t.editTitle}
        value={text}
        onChangeText={setText}
        maxLength={MAX_TEXT}
        testID="post-edit-text"
      />
      <Button
        full
        variant="primary"
        size="lg"
        label={t.save}
        loading={isPending}
        testID="post-edit-save"
        onPress={() =>
          edit(
            { id: post.id, text: text.trim() },
            {
              onSuccess: () => {
                closeSheet();
                showToast(t.saved);
              },
              onError: (error) => showToast(errorText(error), 'error'),
            },
          )
        }
      />
    </View>
  );
}

function PostMenu({ post, onRemoved }: { post: PostView; onRemoved?: () => void }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const report = useReportSheet();
  const block = useBlockPerson();
  const { mutateAsync: hide } = useHidePost();
  const { mutateAsync: mute } = useMuteUser();
  const firstName = post.author.name.split(' ')[0];
  // News comes from the app, not from a person.
  const isNews = post.type === 'news';

  const remove = (action: () => Promise<void>, message: string) =>
    closeSheet(() => {
      onRemoved?.();
      // The sheet is gone by the time of the answer, and with it the callbacks of `mutate`.
      action().then(
        () => showToast(message),
        (error) => showToast(errorText(error), 'error'),
      );
    });

  return (
    <View style={styles.list}>
      <MenuRow
        icon={EyeOff}
        title={t.hide}
        text={t.hideText}
        testID="menu-hide"
        onPress={() => remove(() => hide(post.id), t.hidden)}
      />
      {isNews ? null : (
        <MenuRow
          icon={VolumeX}
          title={t.mute(firstName)}
          text={t.muteText}
          testID="menu-mute"
          onPress={() =>
            remove(() => mute({ userId: post.authorId, on: true }), t.muted(firstName))
          }
        />
      )}
      <MenuRow
        icon={Flag}
        title={t.report}
        text={t.reportText}
        testID="menu-report"
        onPress={() =>
          closeSheet(() =>
            report('post', post.id, () => {
              onRemoved?.();
              void hide(post.id).catch(() => undefined);
            }),
          )
        }
      />
      {isNews ? null : (
        <MenuRow
          icon={Ban}
          title={copy.blocked.block(firstName)}
          text={copy.blocked.blockText}
          testID="menu-block"
          onPress={() => closeSheet(() => block(post.author, onRemoved))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: space.md } });
