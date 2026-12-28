import { Redirect } from 'expo-router';

import { NewPassword } from '@/components/feature/settings/NewPassword';
import { useEnter } from '@/hooks/use-auth';
import { useSession } from '@/store/session';

/** Opened by the link of "Esqueci minha senha", which already let the person in. */
export default function NewPasswordScreen() {
  const enter = useEnter();
  const isRecovering = useSession((s) => s.isReal && s.isRecovering);
  const needsCode = useSession((s) => s.needsCode);
  if (needsCode) return <Redirect href="/code" />;
  if (!isRecovering) return <Redirect href="/" />;
  return <NewPassword asksCurrent={false} onBack={() => enter('/')} onDone={() => enter('/')} />;
}
