import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTeamLog } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { space, useTheme } from '@/theme';

import { Part } from './Part';

const t = copy.admin;

/** Everything the team did. Nobody can change it. */
export function History() {
  const { colors } = useTheme();
  return (
    <View>
      <Part query={useTeamLog()} empty={{ title: t.tabs.log, text: t.logEmpty }}>
        {({ id, action, actor, subject, createdAt }) => (
          <View key={id} style={[styles.line, { borderBottomColor: colors.line }]}>
            <Text variant="headline">
              {[t.logActions[action] ?? action, subject].filter(Boolean).join(' · ')}
            </Text>
            <Text variant="callout" color="muted">
              {[actor, timeAgo(createdAt)].filter(Boolean).join(' · ')}
            </Text>
          </View>
        )}
      </Part>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: space.xs, paddingVertical: space.md, borderBottomWidth: 1 },
});
