/**
 * location.ts — the location service.
 *
 * Gets coordinates either from GPS or from a city the user types.
 * Privacy controls:
 *  - only asks for "while using the app" permission, never background location
 *  - coordinates are rounded to 2 decimals (about 1 km) right away
 *  - location is only used to calculate prayer times and is never sent anywhere
 *    (city lookup uses the phone's built-in geocoder)
 */
import * as Location from 'expo-location';
import { formatCityLabel, roundCoord, sanitizeCity } from '../logic/validation';
import { SavedLocation } from '../types';

/** Used when GPS is off and no city is set, so the app still shows times instead of breaking. */
export const DEFAULT_LOCATION: SavedLocation = { latitude: 44.98, longitude: -93.27, label: 'Minneapolis (default)' };

/** Asks for permission and returns the rounded GPS location, or null if denied or it failed. */
export const getGpsLocation = async (): Promise<SavedLocation | null> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: roundCoord(pos.coords.latitude), longitude: roundCoord(pos.coords.longitude), label: 'Your location' };
  } catch {
    return null;
  }
};

export type CityResult = { ok: true; location: SavedLocation } | { ok: false; error: string };

/** Validates the typed city, then looks up its coordinates. Returns a friendly error message instead of throwing. */
export const lookupCity = async (input: string): Promise<CityResult> => {
  const city = sanitizeCity(input);
  if (!city) return { ok: false, error: 'Enter a real city name (letters only, 2 to 60 characters).' };
  try {
    const results = await Location.geocodeAsync(city);
    if (results.length === 0) return { ok: false, error: `Couldn't find "${city}". Try adding the state or country.` };
    return {
      ok: true,
      location: {
        latitude: roundCoord(results[0].latitude),
        longitude: roundCoord(results[0].longitude),
        label: formatCityLabel(city),
      },
    };
  } catch {
    return { ok: false, error: 'City lookup failed. Check your internet and try again.' };
  }
};
