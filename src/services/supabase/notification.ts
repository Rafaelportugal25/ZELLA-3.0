import { pushToken } from '@/lib/push';
import type { NotificationService } from '@/services/types';

import { ask, load, myId, run, supabase } from './client';
import { NotificationView, pageOf } from './views';

const markRead = async (id?: string) => {
  const user_id = await myId();
  const unread = supabase()
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', user_id)
    .is('read_at', null);
  await ask((id ? unread.eq('id', id) : unread).select('id'));
};

export const notification: NotificationService = {
  list: (cursor) => load(pageOf(NotificationView), 'notifications', { before: cursor }),
  markRead,
  markAllRead: () => markRead(),
  register: async () => {
    const phone = await pushToken();
    if (phone) await run('register_push', { ...phone });
  },
};
