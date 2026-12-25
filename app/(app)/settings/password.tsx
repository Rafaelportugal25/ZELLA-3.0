import { Redirect } from 'expo-router';

import { NewPassword } from '@/components/feature/settings/NewPassword';
import { useIsReal } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';

export default function ChangePasswordScreen() {
  const goBack = useGoBack('/settings');
  // The demo has no password.
  if (!useIsReal()) return <Redirect href="/settings" />;
  return <NewPassword asksCurrent onBack={goBack} onDone={goBack} />;
}
