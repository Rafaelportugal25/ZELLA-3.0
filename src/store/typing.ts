import { create } from 'zustand';

/** Thread id → who is typing there now. Not saved: it lasts a second or two. */
export const useTyping = create<Record<string, string | undefined>>(() => ({}));
