import { useLocalSearchParams } from 'expo-router';
import { CalendarSync, Flag, Moon, Timer, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { COACH_EXAMPLES } from '@/ai';
import { DANGER_TEXT, dangerIn, type Danger } from '@/ai/safety';
import { CoachBubble, Thinking } from '@/components/feature/coach/Bubbles';
import { CoachConsent } from '@/components/feature/coach/CoachConsent';
import { ChangeCard } from '@/components/feature/coach/ChangeCard';
import { CoachPreview } from '@/components/feature/coach/CoachPreview';
import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { LoadError } from '@/components/feature/LoadError';
import {
  Chip,
  IconButton,
  QuickGrid,
  Screen,
  SendField,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import {
  useAskCoach,
  useClearCoach,
  useCoachConsent,
  useCoachMessages,
  useMe,
  usePlanOverview,
} from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useFollowEnd } from '@/hooks/use-follow-end';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { layout, radius, space } from '@/theme';

const t = copy.coach;

export default function CoachScreen() {
  const goBack = useGoBack('/plan');
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  /** Text a mission started for the person to finish. */
  const [started, setStarted] = useState({ text: draft, count: 0 });
  const isReal = useIsReal();
  const me = useMe();
  const overview = usePlanOverview();
  const messages = useCoachMessages();
  const consent = useCoachConsent();
  const { steps, ask: send } = useAskCoach();
  /** Help that must show even with no connection. */
  const [danger, setDanger] = useState<Danger | null>(null);
  const ask = (text: string) => {
    setDanger(null);
    return send(text).catch((error: unknown) => {
      setDanger(dangerIn(text));
      throw error;
    });
  };
  const { mutateAsync: clear } = useClearCoach();
  const { scroller, follow } = useFollowEnd(`${messages.data?.at(-1)?.id}:${steps !== null}`);

  const isPro = me.data?.isPro;
  const failed = me.isError || overview.isError || messages.isError || consent.isError;
  const isReady = isPro === true && messages.data !== undefined && consent.data === true;

  return (
    <Screen
      name="coach"
      header={{
        center: (
          <View>
            <Text variant="headline" accessibilityRole="header">
              {t.title}
            </Text>
            <Text variant="callout" color="muted" numberOfLines={1}>
              {t.subtitle}
            </Text>
          </View>
        ),
        onBack: goBack,
        actions:
          isReady && messages.data.length > 0 && !steps ? (
            <IconButton
              icon={Trash2}
              label={t.clear}
              testID="coach-clear"
              onPress={() =>
                confirm({
                  title: t.clearTitle,
                  text: t.clearText,
                  action: t.clear,
                  cancel: t.keep,
                  onConfirm: () =>
                    void clear().catch((error: unknown) => showToast(errorText(error), 'error')),
                })
              }
            />
          ) : undefined,
      }}
      scrollRef={scroller}
      onContentSizeChange={isReady ? follow : undefined}
      contentStyle={styles.page}
      footer={
        isReady ? (
          <Composer key={started.count} draft={started.text} isBusy={steps !== null} onAsk={ask} />
        ) : undefined
      }
    >
      {failed ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void overview.refetch();
            void messages.refetch();
            void consent.refetch();
          }}
        />
      ) : isReady ? (
        <>
          <CoachBubble text={t.hello} />
          {messages.data.length === 0 && !steps ? (
            <Missions
              onAsk={(text) =>
                void ask(text).catch((error: unknown) => showToast(errorText(error), 'error'))
              }
              onDraft={(text) => setStarted((now) => ({ text, count: now.count + 1 }))}
            />
          ) : null}
          {messages.data.map(({ id, isMine, text, change, status, source }) => (
            <CoachBubble
              key={id}
              text={text}
              isMine={isMine}
              note={source === 'rules' ? t.rulesNote : undefined}
            >
              {change && status ? (
                <ChangeCard change={change} status={status} messageId={id} />
              ) : null}
            </CoachBubble>
          ))}
          {danger ? <CoachBubble text={DANGER_TEXT[danger]} /> : null}
          {steps ? <Thinking steps={steps} /> : null}
          {isReal ? (
            <Text variant="callout" color="subtle">
              {t.isAi}
            </Text>
          ) : null}
        </>
      ) : isPro && consent.data === false ? (
        <CoachConsent />
      ) : isPro === false && overview.data ? (
        <CoachPreview overview={overview.data} />
      ) : (
        <>
          <Skeleton height={64} width="80%" />
          <Skeleton height={260} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

interface MissionsProps {
  onAsk: (text: string) => void;
  onDraft: (text: string) => void;
}

/** What people ask most. Some go at once, others leave the message started. */
function Missions({ onAsk, onDraft }: MissionsProps) {
  const { week, short, tired, race } = t.mission;
  return (
    <View style={styles.missions}>
      <Text variant="label" color="subtle" accessibilityRole="header">
        {t.missions}
      </Text>
      <QuickGrid
        id="mission"
        featured="week"
        items={[
          { id: 'week', icon: CalendarSync, ...week, onPress: () => onDraft(week.draft) },
          { id: 'short', icon: Timer, ...short, onPress: () => onAsk(short.ask) },
          { id: 'tired', icon: Moon, ...tired, onPress: () => onAsk(COACH_EXAMPLES[0]) },
          { id: 'race', icon: Flag, ...race, onPress: () => onDraft(race.draft) },
        ]}
      />
    </View>
  );
}

interface ComposerProps {
  draft: string | undefined;
  isBusy: boolean;
  onAsk: (text: string) => Promise<void>;
}

function Composer({ draft = '', isBusy, onAsk }: ComposerProps) {
  const { showToast } = useToast();
  const [text, setText] = useState(draft);
  const input = useRef<TextInputInstance>(null);
  // The message is only started: the cursor waits at its end, on the web too.
  useEffect(() => {
    const field = input.current;
    if (!draft || !field) return;
    field.focus();
    // Phones already put it there. The browser needs the DOM call.
    if ('setSelectionRange' in field) {
      (field as unknown as HTMLInputElement).setSelectionRange(draft.length, draft.length);
    }
  }, [draft]);
  const ready = text.trim().length > 0 && !isBusy;
  const send = (message: string) => {
    if (isBusy) return;
    setText('');
    onAsk(message).catch((error: unknown) => {
      // Nothing typed is lost.
      setText((now) => now || message);
      showToast(errorText(error), 'error');
    });
  };
  return (
    <View style={styles.composer}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        accessibilityLabel={t.suggestions}
        style={styles.chips}
        contentContainerStyle={styles.chipRow}
      >
        {COACH_EXAMPLES.map((example, i) => (
          <Chip
            key={example}
            label={example}
            disabled={isBusy}
            testID={`coach-suggestion-${i}`}
            onPress={() => send(example)}
          />
        ))}
      </ScrollView>
      <SendField
        value={text}
        onChangeText={setText}
        onSend={() => (ready ? send(text) : undefined)}
        ready={ready}
        placeholder={t.placeholder}
        sendLabel={t.send}
        testID="coach"
        inputRef={input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg, paddingTop: layout.headerHeight + space.lg },
  missions: { gap: space.md, paddingTop: space.md },
  composer: { gap: space.md },
  chips: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  chipRow: { paddingHorizontal: layout.gutter, gap: space.sm },
});
