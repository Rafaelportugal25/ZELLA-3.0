import { Platform } from 'react-native';

import { BUILD } from '@/config/backend';
import { useSession } from '@/store/session';
import type { ProfileChanges, UserService } from '@/services/types';
import type { Notification, PersonalRecord, ResumeItem } from '@/types/models';

import { ServiceError } from '../errors';
import { ask, load, myId, run, supabase } from './client';
import { PersonView, Prefs, XpEntry, z } from './views';

type Kind = Notification['kind'];

/** The session keeps what the first screen needs to know before anything loads. */
export async function loadMe() {
  const me = await load(PersonView, 'get_user', {});
  // An answer that comes late must not bring back who already left.
  const { isReal, userId } = useSession.getState();
  if (!isReal || userId !== me.id) throw new ServiceError('signed_out');
  useSession.setState({
    userId: me.id,
    isReal: true,
    onboarded: me.onboarded ?? false,
    needsBirthDate: !me.hasBirthDate,
  });
  return me;
}

/** Only the columns a person may change by hand; the rest belongs to the server. */
function columnsOf(changes: ProfileChanges) {
  const { name, headline, bio, city, neighborhood, sports, level, times, schedule } = changes;
  const { photo, cover, links, pinned } = changes;
  const goal =
    'goal' in changes
      ? {
          goal_kind: changes.goal?.kind ?? null,
          goal_event_id: changes.goal?.eventId ?? null,
          goal_date: changes.goal?.date ?? null,
        }
      : {};
  const all = { name, headline, bio, city, neighborhood, sports, level, times, schedule };
  const defined = Object.entries({ ...all, photo, cover, links, pinned, ...goal }).filter(
    ([, value]) => value !== undefined,
  );
  return Object.fromEntries(defined);
}

const recordRow = (record: PersonalRecord) => ({
  sport: record.sport,
  label: record.label,
  kind: record.kind,
  value: record.value,
  date: record.date,
});
const resumeRow = (item: ResumeItem) => ({
  kind: item.kind,
  title: item.title,
  starts_at: item.start,
  ends_at: item.end ?? null,
  result_sec: item.resultSec ?? null,
  place: item.placing ?? null,
});

/** Sends only the lines that are new, different or gone. */
async function saveList<Item extends { id: string }>(
  table: 'personal_records' | 'resume_items',
  before: Item[],
  after: Item[],
  rowOf: (item: Item) => object,
) {
  const same = (item: Item) => {
    const old = before.find(({ id }) => id === item.id);
    return old && JSON.stringify(rowOf(old)) === JSON.stringify(rowOf(item));
  };
  const changed = after.filter((item) => !same(item));
  const gone = before.filter(
    ({ id }) => !after.some((item) => item.id === id) || changed.some((item) => item.id === id),
  );
  const user_id = await myId();
  // First out, then in: a new time takes the place of the old one with the same name.
  if (gone.length > 0) {
    await ask(
      supabase()
        .from(table)
        .delete()
        .in(
          'id',
          gone.map(({ id }) => id),
        )
        .select('id'),
    );
  }
  if (changed.length > 0) {
    await ask(
      supabase()
        .from(table)
        .insert(changed.map((item) => ({ ...rowOf(item), user_id })) as never)
        .select('id'),
    );
  }
}

export const user: UserService = {
  prefs: async () => {
    const { theme, units, silenced, show_message_text } = await ask(
      supabase().from('user_prefs').select('theme, units, silenced, show_message_text').single(),
    );
    return Prefs.parse({
      theme,
      units,
      silenced: Object.fromEntries(silenced.map((kind) => [kind, true])),
      showMessageText: show_message_text,
    });
  },
  reportError: async (screen, message) => {
    await run('report_error', { build: BUILD, platform: Platform.OS, screen, message });
  },
  setPrefs: async ({ theme, units, silenced, showMessageText }) => {
    const off = Object.entries(silenced).filter(([, isOff]) => isOff);
    await run('set_prefs', {
      theme,
      units,
      silenced: off.map(([kind]) => kind as Kind),
      show_message_text: showMessageText,
    });
  },
  me: loadMe,
  byId: (id) => load(PersonView, 'get_user', { person: id === 'me' ? null : id }),
  update: async (changes) => {
    const columns = columnsOf(changes);
    if (Object.keys(columns).length > 0) {
      const id = await myId();
      const rows = await ask(
        supabase()
          .from('profiles')
          .update(columns as never)
          .eq('id', id)
          .select('id'),
      );
      // The rules of the database answer "nothing changed" instead of an error.
      if (rows.length === 0) throw new ServiceError('not_allowed');
    }
    if (changes.visibility) {
      await run('set_section_visibility', { sections: changes.visibility });
    }
    if (changes.records || changes.resume) {
      const me = await loadMe();
      if (changes.records) {
        await saveList('personal_records', me.records, changes.records, recordRow);
      }
      if (changes.resume) await saveList('resume_items', me.resume, changes.resume, resumeRow);
    }
  },
  streak: () => load(z.number(), 'my_streak'),
  xpHistory: () => load(z.array(XpEntry), 'my_xp'),
  recommend: async (userId, text) => {
    await run('recommend', { person: userId, body: text });
  },
};
