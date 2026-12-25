import { sportList } from '@/data/sports';
import { plain } from '@/lib/text';
import type { SearchService } from '@/services/types';

import { ask, load, myId, run, supabase } from './client';
import { SearchResult } from './views';

/** The database does not know what the sports are called. */
const sportsIn = (query: string) => {
  const text = plain(query);
  return text.length < 3
    ? []
    : sportList.filter(({ name }) => plain(name).includes(text)).map(({ id }) => id);
};

export const search: SearchService = {
  search: (query) => load(SearchResult, 'search', { query, sports: sportsIn(query) }),
  recent: async () => {
    const user_id = await myId();
    const rows = await ask(
      supabase()
        .from('search_history')
        .select('query')
        .eq('user_id', user_id)
        .order('created_at', { ascending: false }),
    );
    return rows.map((row) => row.query);
  },
  remember: async (query) => {
    await run('remember_search', { query });
  },
  forget: async (query) => {
    const user_id = await myId();
    const mine = supabase().from('search_history').delete().eq('user_id', user_id);
    await ask((query === undefined ? mine : mine.eq('query', query)).select('query'));
  },
};
