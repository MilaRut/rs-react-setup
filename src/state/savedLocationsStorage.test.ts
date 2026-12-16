import { isSavedLocationList } from './savedLocationsStorage';
import type { SavedLocation } from '../types';

const valid: SavedLocation = {
  id: 'loc-1',
  name: 'Paris',
  latitude: 48.8566,
  longitude: 2.3522,
  units: 'metric',
  status: 'success',
  weather: { tempC: 20, code: 0, fetchedAt: 1 },
};

const invalidItems: Array<[string, unknown]> = [
  ['a missing id', { ...valid, id: undefined }],
  ['an empty id', { ...valid, id: '' }],
  ['a missing name', { ...valid, name: undefined }],
  ['an empty name', { ...valid, name: '' }],
  ['a non-numeric latitude', { ...valid, latitude: '48.8566' }],
  ['an infinite longitude', { ...valid, longitude: Number.POSITIVE_INFINITY }],
  ['unknown units', { ...valid, units: 'kelvin' }],
  ['unknown status', { ...valid, status: 'pending' }],
  ['a weather object without a temperature', { ...valid, weather: { code: 0, fetchedAt: 1 } }],
  [
    'a weather object with a non-finite temperature',
    { ...valid, weather: { tempC: Number.NaN, code: 0, fetchedAt: 1 } },
  ],
  ['a non-string error', { ...valid, error: 42 }],
  ['null', null],
  ['a string', 'Paris'],
];

describe('isSavedLocationList', () => {
  it('accepts an empty list', () => {
    expect(isSavedLocationList([])).toBe(true);
  });

  it('accepts a valid list with and without optional fields', () => {
    const withoutWeather: SavedLocation = {
      id: 'loc-2',
      name: 'Oslo',
      latitude: 59.9139,
      longitude: 10.7522,
      units: 'imperial',
      status: 'idle',
    };

    expect(isSavedLocationList([valid, withoutWeather])).toBe(true);
  });

  it('rejects values that are not arrays', () => {
    expect(isSavedLocationList({ locations: [valid] })).toBe(false);
    expect(isSavedLocationList(null)).toBe(false);
  });

  it.each(invalidItems)('rejects a list containing %s', (_description, item) => {
    expect(isSavedLocationList([item])).toBe(false);
  });
});
