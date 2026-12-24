import { StyleSheet, View } from 'react-native';

import { SportImage, Text, useSheet } from '@/components/ui';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { radius, space } from '@/theme';
import type { News } from '@/types/models';

const t = copy.pulse;

/** Opens the summary of an article. */
export function useArticle() {
  const { openSheet } = useSheet();
  return (news: News) => openSheet(<Article news={news} />, { title: t.sections[news.section] });
}

function Article({ news }: { news: News }) {
  return (
    <View style={styles.root} testID="article">
      <View style={styles.image}>
        <SportImage sport={news.sport} seed={news.id} />
      </View>
      <Text variant="h1" style={styles.title}>
        {news.title}
      </Text>
      <Text variant="caption" color="muted">
        {news.source} · {timeAgo(news.publishedAt)}
      </Text>
      <Text>{news.summary}</Text>
      <Text variant="caption" color="muted">
        {t.demoText}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  image: { height: 180, borderRadius: radius.inner, overflow: 'hidden' },
  title: { fontSize: 24, lineHeight: 30 },
});
