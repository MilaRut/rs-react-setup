import type { SavedLocation, Weather } from '../types';

export const SAVED_LOCATIONS_STORAGE_KEY = 'weather.savedLocations';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isWeather(value: unknown): value is Weather {
  return (
    isRecord(value) &&
    isFiniteNumber(value.tempC) &&
    isFiniteNumber(value.code) &&
    isFiniteNumber(value.fetchedAt)
  );
}

function isSavedLocation(value: unknown): value is SavedLocation {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    value.name.length > 0 &&
    isFiniteNumber(value.latitude) &&
    isFiniteNumber(value.longitude) &&
    (value.units === 'metric' || value.units === 'imperial') &&
    (value.status === 'idle' ||
      value.status === 'loading' ||
      value.status === 'success' ||
      value.status === 'error') &&
    (value.weather === undefined || isWeather(value.weather)) &&
    (value.error === undefined || typeof value.error === 'string')
  );
}

export function isSavedLocationList(value: unknown): value is SavedLocation[] {
  return Array.isArray(value) && value.every((item) => isSavedLocation(item));
}
