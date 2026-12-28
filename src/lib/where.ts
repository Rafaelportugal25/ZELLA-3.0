import * as Location from 'expo-location';

/** Where the person is now, or nothing: not allowed, turned off, or too far from exact to be of use. */
export async function whereAmI(): Promise<{ lat: number; lng: number } | null> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    if ((coords.accuracy ?? Infinity) > 100) return null;
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    return null;
  }
}
