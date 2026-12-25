import { useEffect, useRef, useState } from 'react';

import { Button, Text } from '@/components/ui';
import { TURNSTILE_KEY } from '@/config/backend';
import { copy } from '@/lib/copy';
import { useTheme } from '@/theme';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface Turnstile {
  render(
    where: HTMLElement,
    options: {
      sitekey: string;
      theme: 'dark' | 'light';
      language: string;
      size: 'flexible';
      callback: (token: string) => void;
      'expired-callback': () => void;
    },
  ): string;
  reset(id: string): void;
  remove(id: string): void;
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | undefined;
const loadScript = () =>
  (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      reject(new Error('turnstile'));
    };
    document.head.append(script);
  }));

/** "Are you a person?", by Cloudflare Turnstile. Off without a key. */
export function useCaptcha() {
  const { isDark } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string>(undefined);
  const [token, setToken] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (TURNSTILE_KEY === '') return;
    let gone = false;
    loadScript()
      .then(() => {
        if (gone || !box.current) return;
        id.current = turnstile()?.render(box.current, {
          sitekey: TURNSTILE_KEY,
          theme: isDark ? 'dark' : 'light',
          language: 'pt-br',
          size: 'flexible',
          callback: setToken,
          'expired-callback': () => setToken(undefined),
        });
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      if (id.current) turnstile()?.remove(id.current);
    };
  }, [isDark, tries]);

  return {
    ready: TURNSTILE_KEY === '' || token !== undefined,
    token,
    renew: () => {
      setToken(undefined);
      if (id.current) turnstile()?.reset(id.current);
    },
    widget:
      TURNSTILE_KEY === '' ? null : failed ? (
        <>
          <Text color="danger">{copy.auth.captchaFailed}</Text>
          <Button
            label={copy.auth.captchaRetry}
            onPress={() => {
              setFailed(false);
              setTries((now) => now + 1);
            }}
          />
        </>
      ) : (
        <div ref={box} role="group" aria-label={copy.auth.captcha} />
      ),
  };
}
