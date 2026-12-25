import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useAppErrors, useTeamLog } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { space, useTheme } from '@/theme';

import { Part } from './Part';

const t = copy.admin;

/** Everything the team did. Nobody can change it. */
export function History() {
  const { colors } = useTheme();
  const errors = useAppErrors().data;
  return (
    <View>
      {errors?.length ? (
        <View style={styles.errors}>
          <Text variant="headline" accessibilityRole="header">
            {t.errors}
          </Text>
          {errors.map(({ id, screen, message, total, build, platform, lastAt }) => (
            <View key={id} style={[styles.line, { borderBottomColor: colors.line }]}>
              <Text>{message}</Text>
              <Text variant="callout" color="muted">
                {[t.errorTimes(total), screen, platform, build, timeAgo(lastAt)].join(' · ')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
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
  errors: { marginBottom: space.xl },
  line: { gap: space.xs, paddingVertical: space.md, borderBottomWidth: 1 },
});
