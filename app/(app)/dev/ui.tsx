import { addDays, startOfMonth } from 'date-fns';
import { Redirect } from 'expo-router';
import {
  Bell,
  Bike,
  Dumbbell,
  Mail,
  MessageCircle,
  Play,
  Search,
  Waves,
} from 'lucide-react-native';
import { useState, type ComponentProps, type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  ActivityMap,
  Avatar,
  AvatarStack,
  BarChart,
  Button,
  Card,
  Checkbox,
  Chip,
  ChipGroup,
  DateStrip,
  Delta,
  EmptyState,
  IconAction,
  IconButton,
  LineChart,
  Logo,
  MiniBars,
  MonthGrid,
  OptionCard,
  ProgressBar,
  OptionChips,
  PlaceMap,
  RouteMap,
  ProBadge,
  DayLine,
  Donut,
  HeatMap,
  LevelBadge,
  LevelRing,
  ProGate,
  QrCode,
  RingGauge,
  Screen,
  SegmentedControl,
  SendField,
  Skeleton,
  Photo,
  StatBlock,
  SwitchRow,
  Text,
  TextField,
  Ticker,
  useSheet,
  useToast,
  WeekStrip,
  ListGroup,
  ListRow,
  MetricTile,
  PhotoCard,
  QuickGrid,
  SlotPicker,
  StatRow,
  Wordmark,
} from '@/components/ui';
import { photoPool, photoSeed } from '@/data/photos';
import { DEV_UI_ENABLED } from '@/config/flags';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import { setTheme, usePrefs, type ThemePreference } from '@/store/prefs';
import {
  blueAt,
  radius,
  space,
  ThemeScope,
  useTheme,
  type ColorScheme,
  type Palette,
} from '@/theme';

const t = copy.catalog;
const themeOptions = (['dark', 'light', 'system'] satisfies ThemePreference[]).map((value) => ({
  value,
  label: t.themes[value],
}));
const swatches = [
  'surface',
  'surface2',
  'line',
  'subtle',
  'muted',
  'ink',
  'blue',
  'blueText',
  'danger',
] satisfies (keyof Palette)[];

const photoSamples = photoPool('run').slice(0, 6);
const stats = [
  { label: 'Distância', value: '8,2', unit: 'km' },
  { label: 'Tempo', value: '42:10' },
  { label: 'Pace', value: '5:08' },
];

const people = [
  { id: 'u_juliana', name: 'Juliana Prado' },
  { id: 'u_lucas', name: 'Lucas Teixeira' },
  { id: 'u_camila', name: 'Camila Rezende' },
  { id: 'u_ricardo', name: 'Ricardo Nunes' },
];
const tabs = (['forYou', 'following', 'pulse'] as const).map((value) => ({
  value,
  label: copy.home.tabs[value],
}));
const quotes = [
  {
    id: 'a',
    label: 'Hyrox',
    value: 'no Rio',
    change: { text: '18%', direction: 'up', isGood: true },
  },
  {
    id: 'b',
    label: 'Seu ritmo',
    value: '5:12 /km',
    change: { text: '0:06', direction: 'down', isGood: true },
  },
] satisfies ComponentProps<typeof Ticker>['items'];

/** Component catalog: every base component in both themes. Development only. */
export default function Catalog() {
  const goBack = useGoBack();
  const router = useAppRouter();
  const theme = usePrefs((s) => s.theme);

  const { openSheet } = useSheet();
  const { showToast } = useToast();

  if (!DEV_UI_ENABLED) return <Redirect href="/home" />;

  return (
    <Screen
      name="dev-ui"
      header={{
        title: t.title,
        onBack: goBack,
        actions: <Logo />,
      }}
      contentStyle={styles.page}
    >
      <Section title={t.appTheme}>
        <ChipGroup
          accessibilityLabel={t.appTheme}
          options={themeOptions}
          value={[theme]}
          onToggle={setTheme}
        />
      </Section>
      <Section title={t.demoData}>
        <Button
          size="sm"
          variant="secondary"
          label={copy.demoData.title}
          testID="open-data"
          onPress={() => router.push('/dev/data')}
        />
      </Section>
      <Section title={t.overlays}>
        <View style={styles.wrap}>
          <Button
            size="sm"
            variant="secondary"
            label={t.openSheet}
            testID="catalog-sheet"
            onPress={() => openSheet(<DemoSheet />, { title: t.sheetTitle })}
          />
          <Button
            size="sm"
            variant="secondary"
            label={t.toastOk}
            onPress={() => showToast(t.toastMessage)}
          />
          <Button
            size="sm"
            variant="secondary"
            label={t.toastError}
            onPress={() => showToast(copy.common.error, 'error')}
          />
        </View>
      </Section>
      <Panel scheme="dark" />
      <Panel scheme="light" />
    </Screen>
  );
}

function DemoSheet() {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  return (
    <View style={styles.stack}>
      <Text color="muted">{t.sheetText}</Text>
      <Button
        variant="primary"
        full
        label={t.sheetCta}
        testID="demo-sheet-cta"
        onPress={() => closeSheet(() => showToast(t.toastMessage))}
      />
    </View>
  );
}

function Panel({ scheme }: { scheme: ColorScheme }) {
  return (
    <ThemeScope scheme={scheme}>
      <PanelBody scheme={scheme} />
    </ThemeScope>
  );
}

function PanelBody({ scheme }: { scheme: ColorScheme }) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [sports, setSports] = useState<string[]>(['hyrox']);
  const [email, setEmail] = useState('');
  const [stripDays] = useState(() => Array.from({ length: 10 }, (_, i) => addDays(new Date(), i)));
  const [bar, setBar] = useState(3);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [weekDay, setWeekDay] = useState(() => new Date());
  const [weekDays] = useState(() =>
    (['done', 'missed', 'rest', 'done', 'planned', 'rest', 'planned'] as const).map(
      (status, i) => ({ status, date: addDays(new Date(), i - 4) }),
    ),
  );
  const [day, setDay] = useState<Date | null>(null);
  const [option, setOption] = useState<keyof typeof copy.people.levels>('any');
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState(true);
  const [slot, setSlot] = useState('1');
  const tap = () => showToast(t.tapped);
  const toggle = (id: string) =>
    setSports((now) => (now.includes(id) ? now.filter((s) => s !== id) : [...now, id]));

  const [tab, setTab] = useState<(typeof tabs)[number]['value']>('forYou');
  return (
    <View
      testID={`panel-${scheme}`}
      style={[styles.panel, { backgroundColor: colors.bg, borderColor: colors.line }]}
    >
      <Text variant="headline" accessibilityRole="header">
        {t.panel[scheme]}
      </Text>

      <Section title={t.sections.typography}>
        <Text variant="metricXl">87%</Text>
        <Text variant="metric">12,4 km</Text>
        <Text variant="metricSm">5:12 /km</Text>
        <Text variant="title">Seu esporte inteiro.</Text>
        <Text variant="headline" accessibilityRole="header">
          Pessoas perto de você
        </Text>
        <Text variant="headline">Intervalado de estações</Text>
        <Text>Ninguém fica para trás. Pace combinado antes da saída.</Text>
        <Text variant="callout" color="muted">
          sáb, 18 de out · 06:30
        </Text>
        <Text variant="label" color="subtle">
          Recuperação
        </Text>
      </Section>

      <Section title={t.sections.colors}>
        <View style={styles.wrap}>
          {swatches.map((name) => (
            <View key={name} style={styles.swatch}>
              <View
                style={[styles.color, { backgroundColor: colors[name], borderColor: colors.line }]}
              />
              <Text variant="callout" color="muted" numberOfLines={1}>
                {name}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title={t.sections.buttons}>
        <Button variant="primary" full size="lg" label="Começar treino" icon={Play} onPress={tap} />
        <View style={styles.wrap}>
          <Button label="Conectar" variant="secondary" onPress={tap} />
          <Button label="Ver plano" variant="secondary" onPress={tap} />
          <Button label="Seguir" variant="secondary" onPress={tap} />
          <Button label="Agora não" variant="ghost" onPress={tap} />
          <Button label="Sair" variant="danger" onPress={tap} />
          <Button label="Pequeno" size="sm" variant="secondary" onPress={tap} />
          <Button label="Desabilitado" disabled onPress={tap} />
          <Button label="Carregando" variant="secondary" loading onPress={tap} />
        </View>
      </Section>

      <Section title={t.sections.iconButtons}>
        <View style={styles.wrap}>
          <IconButton icon={Search} label="Busca" onPress={tap} />
          <IconButton icon={Bell} label="Notificações" badge={5} onPress={tap} />
          <IconButton icon={MessageCircle} label="Mensagens" badge={12} onPress={tap} />
        </View>
        <View style={styles.row}>
          <IconAction icon={Bell} label="Lembrar" onPress={tap} />
          <IconAction icon={Play} label="Começar" size={72} variant="primary" onPress={tap} />
        </View>
      </Section>

      <Section title={t.sections.chips}>
        <ChipGroup
          accessibilityLabel={t.sections.chips}
          options={[
            { value: 'hyrox', label: 'Hyrox', icon: Dumbbell },
            { value: 'bike', label: 'Ciclismo', icon: Bike },
            { value: 'swim', label: 'Natação', icon: Waves },
          ]}
          value={sports}
          onToggle={toggle}
        />
        <View style={styles.wrap}>
          <Chip label="Esgotado" disabled onPress={tap} />
        </View>
      </Section>

      <Section title={t.sections.forms}>
        <TextField
          label="E-mail"
          icon={Mail}
          placeholder="voce@email.com"
          value={email}
          onChangeText={setEmail}
        />
        <TextField
          label="Senha"
          secure
          value="12345"
          error="Use pelo menos 6 caracteres."
          readOnly
        />
        <TextField label="Distância" suffix="km" value="10,5" readOnly />
        <TextField multiline label="Descrição" placeholder="Conte um pouco do treino" />
        <Checkbox label="Li e aceito os termos." checked={accepted} onChange={setAccepted} />
        <SwitchRow label="Kudos" text="Avisos no sino" value={accepted} onChange={setAccepted} />
        <OptionCard
          title="Intermediário"
          text="Treino há mais de 1 ano"
          selected={accepted}
          onPress={() => setAccepted(true)}
        />
        <ProgressBar label="Passo 2 de 6" value={2 / 6} />
      </Section>

      <Section title={t.sections.images}>
        <View style={styles.row}>
          <Avatar id="u_gabriel" name="Gabriel Moura" />
          <Avatar id="u_juliana" name="Juliana Prado" />
          <Avatar id="u_lucas" name="Lucas Teixeira" />
          <Avatar id="u_camila" name="Camila Rezende" />
          <Wordmark />
        </View>
        <View style={styles.pictures}>
          {photoSamples.map((slot) => (
            <View key={slot} style={styles.picture}>
              <Photo seed={photoSeed(slot)} thumb />
            </View>
          ))}
        </View>
      </Section>

      <Section title={t.sections.data}>
        <SegmentedControl
          options={tabs}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Abas de exemplo"
        />
        <Ticker items={quotes} accessibilityLabel="Faixa de exemplo" />
        <View style={styles.row}>
          {[87, 52, 21].map((value) => (
            <RingGauge key={value} value={value} size={88} accessibilityLabel={`${value}%`} />
          ))}
        </View>
        <Card>
          <MiniBars
            values={[45, 0, 62, 38, 0, 90, 0]}
            labels={copy.day.weekdays}
            active={5}
            accessibilityLabel="Minutos por dia"
          />
        </Card>
        <Card>
          <BarChart
            bars={[45, 0, 62, 38, 55, 90, 0].map((value, i) => ({
              value,
              label: copy.day.weekdays[i],
              description: `${value} min`,
              isPlanned: i > 3,
            }))}
            selected={bar}
            onSelect={setBar}
            format={(value) => `${value} min`}
            accessibilityLabel="Minutos por dia"
          />
        </Card>
        <Card>
          <LineChart
            values={[262, 255, 258, 251, 249, 252, 244]}
            format={formatDuration}
            color={blueAt(4)}
            ends={['km 1', 'km 7']}
            lowerIsBetter
            accessibilityLabel="Ritmo por km"
          />
        </Card>
        <View style={styles.row}>
          <AvatarStack people={people} total={28} on="bg" />
          <Avatar {...people[0]} ring="new" />
          <Avatar {...people[1]} ring="seen" />
        </View>
        <View style={styles.row}>
          <Delta text="12%" direction="up" isGood />
          <Delta text="4%" direction="down" isGood={false} />
          <Delta text="0" isGood />
          <ProBadge />
        </View>
      </Section>

      <Section title={t.sections.dates}>
        <DateStrip
          days={stripDays}
          value={day}
          onChange={setDay}
          isAvailable={(date) => date.getDay() !== 1}
          accessibilityLabel={t.sections.dates}
        />
      </Section>

      <Section title={t.sections.week}>
        <WeekStrip
          days={weekDays}
          value={weekDay}
          onChange={setWeekDay}
          accessibilityLabel={t.sections.week}
        />
        <Card>
          <MonthGrid
            id="demo-month"
            month={month}
            onMonth={setMonth}
            selected={weekDay}
            onSelect={setWeekDay}
            isAvailable={(date) => date.getDay() !== 0}
            labelFor={formatDay}
            marks={() => null}
          />
        </Card>
      </Section>

      <Section title={t.sections.options}>
        <OptionChips
          id="demo-level"
          label={copy.people.level}
          options={['any', 'beginner', 'intermediate', 'advanced']}
          names={copy.people.levels}
          value={option}
          onChange={setOption}
        />
        <SendField
          value={message}
          onChangeText={setMessage}
          onSend={() => {
            setMessage('');
            tap();
          }}
          ready={message.trim().length > 0}
          placeholder={copy.messages.placeholder}
          sendLabel={copy.messages.send}
          testID="demo"
        />
      </Section>

      <Section title={t.sections.place}>
        <View style={styles.place}>
          <PlaceMap seed="catalog" accessibilityLabel={t.sections.place} />
        </View>
        <QrCode data="zella:catalog" size={120} accessibilityLabel={t.sections.place} />
      </Section>

      <Section title={t.sections.map}>
        <View style={styles.map}>
          <ActivityMap activityId="catalog" accessibilityLabel="Mapa" />
        </View>
        <View style={styles.map}>
          <RouteMap
            route={[
              [-22.98, -43.22],
              [-22.985, -43.21],
              [-22.99, -43.2],
              [-22.986, -43.19],
            ]}
            accessibilityLabel="Rota"
          />
        </View>
      </Section>

      <Section title={t.sections.level}>
        <View style={styles.row}>
          {(['bronze', 'silver', 'gold', 'elite'] as const).map((tier) => (
            <LevelBadge key={tier} tier={tier} />
          ))}
        </View>
        <View style={styles.row}>
          <LevelRing progress={0.6} size={64}>
            <Avatar {...people[0]} size="lg" />
          </LevelRing>
          <LevelBadge tier="silver" onPress={tap} />
        </View>
      </Section>

      <Section title={t.sections.insights}>
        <Card>
          <Donut
            accessibilityLabel={t.sections.insights}
            parts={[
              { value: 5, color: blueAt(4) },
              { value: 3, color: blueAt(2) },
              { value: 2, color: blueAt(0) },
            ]}
          >
            <Text variant="metric">10</Text>
          </Donut>
        </Card>
        <Card>
          <HeatMap
            accessibilityLabel={t.sections.insights}
            values={Array.from({ length: 81 }, (_, i) => (i % 3 === 0 ? 0 : (i * 17) % 90))}
          />
        </Card>
        <Card>
          <DayLine hour={18} />
        </Card>
      </Section>

      <Section title={t.sections.blocks}>
        <View style={styles.row}>
          <MetricTile icon={Waves} label="Batimentos" value={138} unit="bpm" isLive />
          <MetricTile icon={Dumbbell} label="Carga" value={42.5} decimals={1} unit="t" />
        </View>
        <QuickGrid
          id="demo"
          featured="b"
          items={[
            { id: 'a', icon: Bike, title: 'Pedalar', note: '40 min', onPress: tap },
            { id: 'b', icon: Dumbbell, title: 'Força', note: 'Hoje', onPress: tap },
          ]}
        />
        <ListGroup title="Lista">
          <ListRow icon={Bell} label="Notificações" value="Ligadas" onPress={tap} />
          <ListRow icon={Mail} label="E-mail" text="voce@email.com" />
        </ListGroup>
        <SlotPicker
          accessibilityLabel="Lotes"
          slots={[
            { id: '1', title: '1º lote', note: 'até 10 de nov', value: 'R$ 120' },
            { id: '2', title: '2º lote', note: 'até 30 de nov', value: 'R$ 150' },
          ]}
          value={slot}
          onChange={setSlot}
        />
        <SlotPicker
          shape="pills"
          testID="hour"
          accessibilityLabel="Horários"
          slots={['1', '2', '3'].map((id) => ({ id, title: `0${5 + Number(id)}:00` }))}
          value={slot}
          onChange={setSlot}
        />
      </Section>

      <Section title={t.sections.pro}>
        <Card>
          <ProGate isPro={false} feature="adaptive_plan" preview={<Text>{copy.pro.sample}</Text>}>
            <Text>{copy.pro.sample}</Text>
          </ProGate>
        </Card>
      </Section>

      <Section title={t.sections.cards}>
        <Card>
          <Text variant="headline">surface</Text>
          <Text color="muted">Card padrão.</Text>
        </Card>
        <Card variant="raised" onPress={tap} accessibilityLabel="Card elevado">
          <Text variant="headline">raised</Text>
          <Text color="muted">Card elevado e tocável.</Text>
        </Card>
        <PhotoCard
          seed={photoSeed('hero-running')}
          onPress={tap}
          accessibilityLabel="Cartão com foto"
          arrow
          panel={<StatRow stats={stats} />}
          style={styles.photoCard}
        />
      </Section>

      <Section title={t.sections.stats}>
        <Card>
          <StatBlock
            size="metricXl"
            label="Volume da semana"
            value={42.6}
            decimals={1}
            unit="km"
            delta={{ value: 1.2, decimals: 1, unit: 'km', label: 'vs semana passada' }}
          />
        </Card>
        <View style={styles.row}>
          <Card style={styles.half}>
            <StatBlock
              label="Ritmo médio"
              value="5:12"
              unit="/km"
              delta={{ value: -2, unit: '%', lowerIsBetter: true }}
            />
          </Card>
          <Card style={styles.half}>
            <StatBlock
              label="Sono"
              value={6.4}
              decimals={1}
              unit="h"
              delta={{ value: -8, unit: '%' }}
            />
          </Card>
        </View>
      </Section>

      <Section title={t.sections.skeleton}>
        <View style={styles.row}>
          <Skeleton width={48} height={48} round={24} />
          <View style={styles.lines}>
            <Skeleton width="60%" />
            <Skeleton width="90%" height={12} />
          </View>
        </View>
        <Skeleton height={96} round={24} />
      </Section>

      <Section title={t.sections.empty}>
        <EmptyState
          title="Nenhuma comunidade ainda"
          text={copy.communities.empty.text}
          cta={{ label: 'Descobrir', onPress: tap }}
        />
      </Section>
    </View>
  );
}

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.section}>
      <Text variant="label" color="subtle">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  photoCard: { height: 300 },
  place: { height: 130, borderRadius: radius.md, overflow: 'hidden' },
  map: { height: 180, borderRadius: radius.md, overflow: 'hidden' },
  page: { gap: space.xxl },
  panel: { padding: space.lg, borderRadius: radius.xl, borderWidth: 1, gap: space.xxl },
  section: { gap: space.md },
  stack: { gap: space.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  half: { flex: 1 },
  pictures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  picture: { width: '48%', height: 90, borderRadius: radius.md, overflow: 'hidden' },
  lines: { flex: 1, gap: space.sm, justifyContent: 'center' },
  glass: { marginTop: space.md, paddingVertical: space.sm, borderRadius: radius.md },
  swatch: { width: 64, gap: space.xs },
  color: { height: 40, borderRadius: radius.md, borderWidth: 1 },
});
