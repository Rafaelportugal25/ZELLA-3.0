import { Redirect } from 'expo-router';

/** The "+" tab opens a sheet instead of navigating; only a typed URL lands here. */
export default function Create() {
  return <Redirect href="/home" />;
}
