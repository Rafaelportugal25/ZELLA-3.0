import { X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { Button, IconButton, OptionChips, Text, TextField, useToast } from '@/components/ui';
import { sports } from '@/data/sports';
import { usePulse, useRemoveNews, useSaveNews } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import type { NewsInput } from '@/services';
import { SportId } from '@/types/models';
import { space, useTheme } from '@/theme';

const t = copy.admin.news;
const SECTIONS = ['run', 'hyrox', 'market', 'science'] as const;
const SPORT_NAMES = Object.fromEntries(
  SportId.options.map((id) => [id, sports[id].name]),
) as Record<SportId, string>;
const EMPTY: NewsInput = {
  section: 'run',
  sport: 'run',
  title: '',
  summary: '',
  source: '',
  url: '',
};

/** The Pulse only shows what somebody of the team wrote here, with the source. */
export function NewsDesk() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const pulse = usePulse().data;
  const { mutate: save, isPending } = useSaveNews();
  const { mutate: remove } = useRemoveNews();
  const [form, setForm] = useState(EMPTY);
  const change = (part: Partial<NewsInput>) => setForm((now) => ({ ...now, ...part }));
  const isReady =
    [form.title, form.summary, form.source].every((text) => text.trim().length >= 3) &&
    /^https:\/\/\S+\.\S+/.test(form.url.trim());
  const failed = (error: Error) => showToast(errorText(error), 'error');
  return (
    <>
      <TextField
        label={t.title}
        value={form.title}
        maxLength={120}
        testID="news-title"
        onChangeText={(title) => change({ title })}
      />
      <TextField
        multiline
        label={t.summary}
        value={form.summary}
        maxLength={2000}
        testID="news-summary"
        onChangeText={(summary) => change({ summary })}
      />
      <TextField
        label={t.source}
        value={form.source}
        maxLength={80}
        testID="news-source"
        onChangeText={(source) => change({ source })}
      />
      <TextField
        label={t.url}
        placeholder="https://"
        value={form.url}
        inputMode="url"
        autoCapitalize="none"
        maxLength={500}
        testID="news-url"
        onChangeText={(url) => change({ url })}
      />
      <OptionChips
        isField
        id="section"
        label={t.section}
        options={SECTIONS}
        names={copy.pulse.sections}
        value={form.section}
        onChange={(section) => change({ section })}
      />
      <OptionChips
        isField
        id="news-sport"
        label={t.sport}
        options={SportId.options}
        names={SPORT_NAMES}
        value={form.sport}
        onChange={(sport) => change({ sport })}
      />
      <Text variant="callout" color="muted">
        {t.incomplete}
      </Text>
      <Button
        full
        variant="primary"
        size="lg"
        label={t.publish}
        loading={isPending}
        disabled={!isReady}
        testID="news-publish"
        onPress={() =>
          save(form, {
            onSuccess: () => {
              setForm(EMPTY);
              showToast(t.published);
            },
            onError: failed,
          })
        }
      />
      {pulse?.news.length ? (
        <View>
          <Text variant="headline" accessibilityRole="header">
            {t.list}
          </Text>
          {pulse.news.map(({ id, title, source }) => (
            <View key={id} style={[styles.line, { borderBottomColor: colors.line }]}>
              <View style={styles.text}>
                <Text numberOfLines={2}>{title}</Text>
                <Text variant="callout" color="muted">
                  {source}
                </Text>
              </View>
              <IconButton
                icon={X}
                label={t.remove(title)}
                testID={`news-remove-${id}`}
                onPress={() =>
                  confirm({
                    title: t.remove(title),
                    text: t.removeText,
                    action: t.removeAction,
                    cancel: copy.blocked.keep,
                    onConfirm: () =>
                      remove(id, { onSuccess: () => showToast(t.removed), onError: failed }),
                  })
                }
              />
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: 1,
  },
  text: { flex: 1, gap: space.xs },
});
