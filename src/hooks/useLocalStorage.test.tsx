import { act, renderHook } from '@testing-library/react';
import { useLocalStorage } from './useLocalStorage';
import { isSavedLocationList } from '../state/savedLocationsStorage';
import type { SavedLocation } from '../types';

const KEY = 'weather.test.locations';

function makeLocation(overrides: Partial<SavedLocation> = {}): SavedLocation {
  return {
    id: 'loc-1',
    name: 'Paris',
    latitude: 48.8566,
    longitude: 2.3522,
    units: 'metric',
    status: 'success',
    weather: { tempC: 20, code: 0, fetchedAt: 1 },
    ...overrides,
  };
}

function renderStoredLocations() {
  return renderHook(() => useLocalStorage<SavedLocation[]>(KEY, [], isSavedLocationList));
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('useLocalStorage reading', () => {
  it('returns the stored value when it passes validation', () => {
    const stored = [makeLocation()];
    window.localStorage.setItem(KEY, JSON.stringify(stored));

    const { result } = renderStoredLocations();

    expect(result.current[0]).toEqual(stored);
  });

  it('falls back to the initial value when the key is missing', () => {
    const { result } = renderStoredLocations();

    expect(result.current[0]).toEqual([]);
  });

  it('falls back when the stored JSON is broken', () => {
    window.localStorage.setItem(KEY, '{not valid json');

    const { result } = renderStoredLocations();

    expect(result.current[0]).toEqual([]);
  });

  it('falls back when the stored value is not a list', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ id: 'loc-1' }));

    const { result } = renderStoredLocations();

    expect(result.current[0]).toEqual([]);
  });

  it('falls back when any stored item is invalid', () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([makeLocation(), { ...makeLocation(), units: 'kelvin' }]),
    );

    const { result } = renderStoredLocations();

    expect(result.current[0]).toEqual([]);
  });
});

describe('useLocalStorage writing', () => {
  it('persists the next value and reads it back after a remount', () => {
    const next = [makeLocation()];
    const first = renderStoredLocations();

    act(() => first.result.current[1](next));
    first.unmount();

    const raw = window.localStorage.getItem(KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '[]')).toEqual(next);

    const second = renderStoredLocations();
    expect(second.result.current[0]).toEqual(next);
  });

  it('supports functional updates', () => {
    const { result } = renderStoredLocations();

    act(() => result.current[1]((previous) => [...previous, makeLocation()]));

    expect(result.current[0]).toHaveLength(1);
  });
});

describe('useLocalStorage failures', () => {
  it('ignores read errors and uses the initial value', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });

    const { result } = renderStoredLocations();

    expect(result.current[0]).toEqual([]);
  });

  it('keeps working when writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    const { result } = renderStoredLocations();
    const next = [makeLocation()];

    act(() => result.current[1](next));

    expect(result.current[0]).toEqual(next);
  });
});

describe('useLocalStorage stability', () => {
  it('keeps the setter identity stable across rerenders', () => {
    const { result, rerender } = renderStoredLocations();
    const setter = result.current[1];

    rerender();

    expect(result.current[1]).toBe(setter);
  });
});
