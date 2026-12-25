import { Ban, Flag, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, OptionChips, Text, TextField, useSheet, useToast } from '@/components/ui';
import { useBlock, useReport } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import type { ReportReason, ReportTarget } from '@/services';
import { REPORT_REASONS } from '@/services/types';
import { space } from '@/theme';

import { useConfirm } from '../create/use-leave-guard';
import { MenuRow } from '../MenuRow';

const t = copy.report;

/** Opens "Denunciar" for anything a person made. `onSent` runs after the server has it. */
export function useReportSheet() {
  const { openSheet } = useSheet();
  return (target: ReportTarget, id: string, onSent?: () => void) =>
    openSheet(<ReportForm target={target} id={id} onSent={onSent} />, { title: t.title });
}

function ReportForm({
  target,
  id,
  onSent,
}: {
  target: ReportTarget;
  id: string;
  onSent?: () => void;
}) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const isReal = useIsReal();
  const { mutate: report, isPending } = useReport();
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  return (
    <View style={styles.sheet}>
      <Text color="muted">{t.text}</Text>
      <OptionChips
        id="report"
        label={t.reason}
        options={REPORT_REASONS}
        names={t.reasons}
        value={reason}
        onChange={setReason}
      />
      <TextField
        label={t.details}
        placeholder={t.detailsPlaceholder}
        value={details}
        onChangeText={setDetails}
        maxLength={500}
        multiline
        testID="report-details"
      />
      <Button
        full
        size="lg"
        variant="danger"
        label={t.send}
        loading={isPending}
        testID="report-send"
        onPress={() =>
          report(
            { target, id, reason, details: details.trim() || undefined },
            {
              onSuccess: () => {
                closeSheet(onSent);
                showToast(isReal ? t.sent : t.demoSent);
              },
              onError: (error) => showToast(errorText(error), 'error'),
            },
          )
        }
      />
    </View>
  );
}

/** Asks, then blocks. `onBlocked` leaves the screen, which is no longer there to see. */
export function useBlockPerson() {
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: block } = useBlock();
  return ({ id, name }: { id: string; name: string }, onBlocked?: () => void) => {
    const first = name.split(' ')[0];
    confirm({
      title: copy.blocked.block(first),
      text: copy.blocked.blockText,
      action: copy.blocked.blockAction,
      cancel: copy.blocked.keep,
      onConfirm: () =>
        void block(id).then(
          () => {
            onBlocked?.();
            showToast(copy.blocked.done(first));
          },
          (error) => showToast(errorText(error), 'error'),
        ),
    });
  };
}

/** "Denunciar" and "Bloquear", the same everywhere a person or what they made shows up. */
export function useSafetyMenu() {
  const { openSheet } = useSheet();
  return (props: SafetyMenuProps, onClosed?: () => void) =>
    openSheet(<SafetyMenu {...props} />, { title: copy.post.menu.title, onClosed });
}
export interface SafetyMenuProps {
  target: ReportTarget;
  id: string;
  /** Who made it. Without one, there is nobody to block. */
  person?: { id: string; name: string };
  onBlocked?: () => void;
  /** Leaves what is behind first, when it does not wait, like a story. */
  onLeave?: () => void;
  /** Other choices of the same menu, above these. */
  rows?: MenuChoice[];
  /** False for what is mine: only the other choices show. */
  isOthers?: boolean;
}
export interface MenuChoice {
  id: string;
  icon: LucideIcon;
  title: string;
  text: string;
  onPress: () => void;
}
function SafetyMenu({
  target,
  id,
  person,
  onBlocked,
  onLeave,
  rows = [],
  isOthers = true,
}: SafetyMenuProps) {
  const { closeSheet } = useSheet();
  const report = useReportSheet();
  const block = useBlockPerson();
  return (
    <View style={styles.sheet}>
      {rows.map(({ id: row, onPress, ...choice }) => (
        <MenuRow key={row} {...choice} testID={`menu-${row}`} onPress={() => closeSheet(onPress)} />
      ))}
      {isOthers ? (
        <MenuRow
          icon={Flag}
          title={t.title}
          text={t.text}
          testID="menu-report"
          onPress={() =>
            closeSheet(() => {
              onLeave?.();
              report(target, id);
            })
          }
        />
      ) : null}
      {person && isOthers ? (
        <MenuRow
          icon={Ban}
          title={copy.blocked.block(person.name.split(' ')[0])}
          text={copy.blocked.blockText}
          testID="menu-block"
          onPress={() => closeSheet(() => block(person, onBlocked))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { gap: space.lg } });
