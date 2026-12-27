import Constants from 'expo-constants';
import {
  Ban,
  BellRing,
  Bookmark,
  CircleHelp,
  Download,
  FileText,
  Images,
  KeyRound,
  Lock,
  Mail,
  LogOut,
  MonitorSmartphone,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Watch,
} from 'lucide-react-native';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LegalText } from '@/components/feature/AuthParts';
import { SupportButton } from '@/components/feature/SupportButton';
import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { LoadError } from '@/components/feature/LoadError';
import { Group, SettingRow } from '@/components/feature/settings/Rows';
import {
  Avatar,
  Screen,
  SegmentedControl,
  Skeleton,
  SwitchRow,
  Text,
  useSheet,
  useToast,
} from '@/components/ui';
import { DEV_UI_ENABLED } from '@/config/flags';
import { useAccountEmail, useEnter, useExportData, useIsReal, useSignOut } from '@/hooks/use-auth';
import { useDevices, useIsPro, useMe, useRestoreDemo, useSetPro } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useAskPush, usePushState } from '@/hooks/use-push';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { openPhoneSettings } from '@/lib/push';
import type { Units } from '@/lib/format';
import { saveTextFile } from '@/lib/save-file';
import {
  setShowMessageText,
  setSilenced,
  setTheme,
  setUnits,
  usePrefs,
  type ThemePreference,
} from '@/store/prefs';
import { layout, space } from '@/theme';
import type { Notification } from '@/types/models';

const t = copy.settings;

const THEMES = (['system', 'dark', 'light'] satisfies ThemePreference[]).map((value) => ({
  value,
  label: t.themes[value],
}));
const UNITS = (['km', 'mi'] satisfies Units[]).map((value) => ({ value, label: t.units[value] }));

/** One switch may cover more than one kind of notification. */
const NOTICES = [
  { id: 'kudos', kinds: ['kudos'] },
  { id: 'comment', kinds: ['comment'] },
  { id: 'connection', kinds: ['connection'] },
  { id: 'event', kinds: ['event'] },
  { id: 'community', kinds: ['community'] },
  { id: 'plan', kinds: ['plan', 'record'] },
] as const satisfies { id: keyof typeof t.notices; kinds: Notification['kind'][] }[];

/** Only where the phone can show them. In the browser, says why there is nothing to turn on. */
function PhoneNotices() {
  const isReal = useIsReal();
  const state = usePushState();
  const { showMessageText } = usePrefs();
  const { showToast } = useToast();
  const { mutate: ask, isPending } = useAskPush();
  if (!isReal || !state) return null;
  if (state === 'missing') {
    return (
      <Text variant="callout" color="muted" style={styles.missing} testID="push-missing">
        {copy.push.onlyPhone}
      </Text>
    );
  }
  return (
    <>
      <SettingRow
        icon={BellRing}
        label={copy.push.title}
        value={state === 'on' ? copy.push.on : copy.push.off}
        testID="settings-push"
        onPress={() => {
          // After a "no", and to turn off, only the settings of the phone.
          if (state !== 'off') return void openPhoneSettings();
          if (isPending) return;
          ask(undefined, {
            onSuccess: (now) => showToast(now === 'on' ? copy.push.isOn : copy.push.isOff),
            onError: (error) => showToast(errorText(error), 'error'),
          });
        }}
      />
      {state === 'on' ? (
        <SwitchRow
          label={copy.push.showText}
          value={showMessageText}
          testID="push-text"
          onChange={setShowMessageText}
        />
      ) : null}
    </>
  );
}

export default function SettingsScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/profile/me');
  const { openSheet } = useSheet();
  const { showToast } = useToast();
  const { mutate: signOut, isPending: isLeaving } = useSignOut();
  const { theme, units, silenced } = usePrefs();
  const devices = useDevices().data?.filter(({ status }) => status === 'connected');
  const isPro = useIsPro();
  const isReal = useIsReal();

  return (
    <Screen name="settings" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Account />
      <Group title={t.groups.account}>
        <SettingRow
          icon={UserRound}
          label={t.editProfile}
          testID="settings-edit"
          onPress={() => router.push('/profile/edit')}
        />
        <SettingRow
          icon={Lock}
          label={t.privacy}
          testID="settings-privacy"
          onPress={() => router.push('/settings/privacy')}
        />
        <SettingRow
          icon={Bookmark}
          label={copy.saved.title}
          testID="settings-saved"
          onPress={() => router.push('/saved')}
        />
        <SettingRow
          icon={Watch}
          label={t.devices}
          value={
            devices && (devices.map(({ id }) => copy.devices.names[id]).join(', ') || t.noDevices)
          }
          testID="settings-devices"
          onPress={() => router.push('/devices')}
        />
        <SettingRow
          icon={Sparkles}
          label={t.pro}
          value={isPro ? t.proOn : t.proOff}
          testID="settings-pro"
          onPress={() => router.push('/pro')}
        />
      </Group>

      <View style={styles.block}>
        <Text variant="label" color="subtle" accessibilityRole="header">
          {t.groups.theme}
        </Text>
        <SegmentedControl
          options={THEMES}
          value={theme}
          onChange={setTheme}
          accessibilityLabel={t.groups.theme}
        />
      </View>
      <View style={styles.block}>
        <Text variant="label" color="subtle" accessibilityRole="header">
          {t.groups.units}
        </Text>
        <SegmentedControl
          options={UNITS}
          value={units}
          onChange={setUnits}
          accessibilityLabel={t.groups.units}
        />
        <Text variant="callout" color="muted">
          {t.unitsNote}
        </Text>
      </View>

      <Group title={t.groups.notices} note={t.noticesNote}>
        <PhoneNotices />
        {NOTICES.map(({ id, kinds }) => (
          <SwitchRow
            key={id}
            label={t.notices[id]}
            value={!silenced[kinds[0]]}
            testID={`notice-${id}`}
            onChange={(on) => setSilenced(kinds, !on)}
          />
        ))}
      </Group>

      {isReal ? <Security /> : <Demo isPro={isPro} />}

      <Group title={t.groups.about}>
        <SettingRow
          icon={CircleHelp}
          label={t.help}
          testID="settings-help"
          onPress={() => openSheet(<Help />, { title: t.help })}
        />
        <SettingRow
          icon={FileText}
          label={copy.auth.terms.title}
          testID="settings-terms"
          onPress={() => openSheet(<LegalText kind="terms" />, { title: copy.auth.terms.title })}
        />
        <SettingRow
          icon={ShieldCheck}
          label={copy.auth.privacy.title}
          testID="settings-policy"
          onPress={() =>
            openSheet(<LegalText kind="privacy" />, { title: copy.auth.privacy.title })
          }
        />
        <SettingRow
          icon={Images}
          label={copy.photos.title}
          testID="settings-credits"
          onPress={() => router.push('/settings/credits')}
        />
      </Group>
      <Group>
        <SettingRow
          isAction
          icon={LogOut}
          label={t.signOut}
          testID="sign-out"
          onPress={() =>
            isLeaving
              ? undefined
              : signOut(false, { onError: (error) => showToast(errorText(error), 'error') })
          }
        />
      </Group>
      <Version />
    </Screen>
  );
}

function Account() {
  const query = useMe();
  const me = query.data;
  const email = useAccountEmail();
  if (query.isError && !me) return <LoadError onRetry={() => query.refetch()} />;
  if (!me) return <Skeleton height={64} />;
  return (
    <View style={styles.account}>
      <Avatar id={me.id} name={me.name} size="lg" />
      <View style={styles.text}>
        <Text variant="headline" accessibilityRole="header" numberOfLines={1}>
          {me.name}
        </Text>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {email ?? t.demoAccount}
        </Text>
      </View>
    </View>
  );
}

/** What the owner of a real account may do with it and with what is in it. */
function Security() {
  const isStaff = useMe().data?.isStaff;
  const router = useAppRouter();
  const enter = useEnter();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutate: signOut } = useSignOut();
  const { mutate: exportData, isPending: isExporting } = useExportData();
  const failed = (error: Error) => showToast(errorText(error), 'error');
  return (
    <Group title={t.security}>
      <SettingRow
        icon={Mail}
        label={t.changeEmail}
        testID="settings-email"
        onPress={() => router.push('/settings/email')}
      />
      <SettingRow
        icon={KeyRound}
        label={t.changePassword}
        testID="settings-password"
        onPress={() => router.push('/settings/password')}
      />
      <SettingRow
        icon={Ban}
        label={t.blocked}
        testID="settings-blocked"
        onPress={() => router.push('/settings/blocked')}
      />
      <SettingRow
        icon={Scale}
        label={copy.decisions.title}
        testID="settings-decisions"
        onPress={() => router.push('/decisions')}
      />
      {isStaff ? (
        <SettingRow
          icon={ShieldCheck}
          label={copy.admin.title}
          testID="settings-admin"
          onPress={() => router.push('/admin')}
        />
      ) : null}
      <SettingRow
        isAction
        icon={Download}
        label={t.exportData}
        testID="settings-export"
        onPress={() =>
          isExporting
            ? undefined
            : exportData(undefined, {
                onSuccess: (text) =>
                  saveTextFile(t.exportFile, text, 'application/json').then(
                    () => showToast(t.exported),
                    failed,
                  ),
                onError: failed,
              })
        }
      />
      <SettingRow
        isAction
        icon={MonitorSmartphone}
        label={t.signOutAll}
        testID="settings-sign-out-all"
        onPress={() =>
          confirm({
            title: t.signOutAll,
            text: t.signOutAllText,
            action: t.signOutAllAction,
            cancel: t.signOutAllCancel,
            onConfirm: () => signOut(true, { onSuccess: () => enter('/welcome'), onError: failed }),
          })
        }
      />
      <SettingRow
        icon={Trash2}
        label={t.deleteAccount}
        testID="settings-delete"
        onPress={() => router.push('/settings/delete')}
      />
    </Group>
  );
}

/** What only exists in the demo. */
function Demo({ isPro }: { isPro: boolean }) {
  const enter = useEnter();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const email = useAccountEmail();
  const { mutate: setPro, isPending, variables } = useSetPro();
  const { mutate: restore } = useRestoreDemo();
  const failed = (error: unknown) => showToast(errorText(error), 'error');
  return (
    <Group title={t.groups.demo}>
      <SwitchRow
        label={t.simulatePro}
        text={t.simulateProText}
        // Answers the tap right away.
        value={isPending ? variables : isPro}
        testID="simulate-pro"
        onChange={(on) => setPro(on, { onError: failed })}
      />
      <SettingRow
        isAction
        icon={RotateCcw}
        label={t.restore}
        testID="restore-demo"
        onPress={() =>
          confirm({
            title: t.restoreTitle,
            text: email ? t.restoreAccount(email) : t.restoreText,
            action: t.restoreAction,
            cancel: t.restoreCancel,
            onConfirm: () =>
              restore(undefined, {
                onSuccess: () => {
                  enter('/home');
                  showToast(t.restored);
                },
                onError: failed,
              }),
          })
        }
      />
    </Group>
  );
}

function Help() {
  const isReal = useIsReal();
  const questions = isReal ? [...t.questions.slice(0, -1), t.faqPro] : t.questions;
  return (
    <View style={styles.help}>
      {questions.map(({ question, answer }) => (
        <View key={question} style={styles.text}>
          <Text variant="headline">{question}</Text>
          <Text color="muted">{answer}</Text>
        </View>
      ))}
      <SupportButton />
    </View>
  );
}

const TAPS_TO_CATALOG = 5;

/** In development, five taps open the component catalog (APP.md, 7.1). */
function Version() {
  const router = useAppRouter();
  const taps = useRef(0);
  const text = (
    <Text variant="callout" color="muted" align="center">
      {t.version(Constants.expoConfig?.version ?? '1.0.0')}
    </Text>
  );
  if (!DEV_UI_ENABLED) return text;
  return (
    <Pressable
      testID="app-version"
      style={styles.version}
      onPress={() => {
        taps.current += 1;
        if (taps.current < TAPS_TO_CATALOG) return;
        taps.current = 0;
        router.push('/dev/ui');
      }}
    >
      {text}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xxl },
  block: { gap: space.sm },
  account: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: space.xs },
  help: { gap: space.xl },
  missing: { paddingVertical: space.md },
  version: { minHeight: layout.minTouch, justifyContent: 'center' },
});
