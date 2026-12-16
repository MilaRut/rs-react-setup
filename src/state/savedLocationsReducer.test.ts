import type { LocationsAction, LocationsState, RequestInfo } from './savedLocationsReducer';
import {
  hydrateLocations,
  initialLocationsState,
  savedLocationsReducer,
} from './savedLocationsReducer';
import type { SavedLocation, Weather } from '../types';

const weather: Weather = { tempC: 21, code: 1, fetchedAt: 1_700_000_000_000 };

function makeLocation(overrides: Partial<SavedLocation> = {}): SavedLocation {
  return {
    id: 'paris',
    name: 'Paris',
    latitude: 48.8566,
    longitude: 2.3522,
    units: 'metric',
    status: 'idle',
    ...overrides,
  };
}

function makeState(
  locations: SavedLocation[],
  requests: Record<string, RequestInfo> = {},
): LocationsState {
  return { locations, requests };
}

describe('savedLocationsReducer — add & remove', () => {
  it('starts empty', () => {
    expect(initialLocationsState).toEqual({ locations: [], requests: {} });
  });

  it('adds a location and leaves request metadata untouched', () => {
    const paris = makeLocation();

    const result = savedLocationsReducer(initialLocationsState, {
      type: 'add',
      location: paris,
    });

    expect(result.locations).toEqual([paris]);
    expect(result.requests).toEqual({});
    expect(initialLocationsState.locations).toHaveLength(0);
  });

  it('removes a location together with its pending request', () => {
    const paris = makeLocation({ id: 'paris', status: 'loading' });
    const rome = makeLocation({ id: 'rome', name: 'Rome' });
    const state = makeState([paris, rome], {
      paris: { requestId: 'req-paris' },
      rome: { requestId: 'req-rome' },
    });

    const result = savedLocationsReducer(state, { type: 'remove', id: 'paris' });

    expect(result.locations).toEqual([rome]);
    expect(result.requests).toEqual({ rome: { requestId: 'req-rome' } });
  });

  it('returns the same state when removing an unknown id', () => {
    const state = makeState([makeLocation()]);

    expect(savedLocationsReducer(state, { type: 'remove', id: 'missing' })).toBe(state);
  });

  it('returns the same state for an unknown action', () => {
    const state = makeState([makeLocation()]);

    const result = savedLocationsReducer(state, { type: 'unknown' } as unknown as LocationsAction);

    expect(result).toBe(state);
  });
});

describe('savedLocationsReducer — duplicate saves', () => {
  it('ignores a second save of the same coordinates even with a new id', () => {
    const paris = makeLocation();
    const state = makeState([paris]);

    const result = savedLocationsReducer(state, {
      type: 'add',
      location: makeLocation({ id: 'new-uuid', status: 'success', weather }),
    });

    expect(result).toBe(state);
  });

  it('ignores a second save of the same id even with different coordinates', () => {
    const paris = makeLocation();
    const state = makeState([paris]);

    const result = savedLocationsReducer(state, {
      type: 'add',
      location: makeLocation({ latitude: 10, longitude: 20 }),
    });

    expect(result).toBe(state);
  });

  it('still adds a different place', () => {
    const paris = makeLocation();
    const rome = makeLocation({ id: 'rome', name: 'Rome', latitude: 41.9, longitude: 12.5 });

    const result = savedLocationsReducer(makeState([paris]), { type: 'add', location: rome });

    expect(result.locations).toEqual([paris, rome]);
  });
});

describe('savedLocationsReducer — refetch start', () => {
  it('marks the item loading, clears the error and records the request id', () => {
    const paris = makeLocation({ status: 'error', error: 'Network unavailable' });
    const state = makeState([paris]);

    const result = savedLocationsReducer(state, {
      type: 'refetchStart',
      id: 'paris',
      requestId: 'req-1',
    });

    expect(result.locations[0]).toMatchObject({ status: 'loading', error: undefined });
    expect(result.requests).toEqual({ paris: { requestId: 'req-1' } });
    expect(state.locations[0]).toMatchObject({ status: 'error', error: 'Network unavailable' });
  });

  it('ignores an unknown id', () => {
    const state = makeState([makeLocation()]);

    const result = savedLocationsReducer(state, {
      type: 'refetchStart',
      id: 'missing',
      requestId: 'req-1',
    });

    expect(result).toBe(state);
  });
});

describe('savedLocationsReducer — refetch success', () => {
  it('stores weather and drops the transient request', () => {
    const state = makeState([makeLocation({ status: 'loading' })], {
      paris: { requestId: 'req-1' },
    });

    const result = savedLocationsReducer(state, {
      type: 'refetchSuccess',
      id: 'paris',
      requestId: 'req-1',
      weather,
    });

    expect(result.locations[0]).toMatchObject({ status: 'success', weather, error: undefined });
    expect(result.requests).toEqual({});
  });
});

describe('savedLocationsReducer — refetch success guards', () => {
  it('ignores a success whose request id no longer matches', () => {
    const state = makeState([makeLocation({ status: 'loading' })], {
      paris: { requestId: 'req-2' },
    });

    const result = savedLocationsReducer(state, {
      type: 'refetchSuccess',
      id: 'paris',
      requestId: 'req-1',
      weather,
    });

    expect(result).toBe(state);
  });

  it('ignores a success arriving after the city was removed mid-flight', () => {
    const loadingState = makeState([makeLocation({ status: 'loading' })], {
      paris: { requestId: 'req-1' },
    });
    const removedState = savedLocationsReducer(loadingState, { type: 'remove', id: 'paris' });

    const result = savedLocationsReducer(removedState, {
      type: 'refetchSuccess',
      id: 'paris',
      requestId: 'req-1',
      weather,
    });

    expect(result).toBe(removedState);
    expect(result.locations).toEqual([]);
    expect(result.requests).toEqual({});
  });

  it('does not resurrect a missing city even if a stale request entry lingers', () => {
    const state = makeState([], { paris: { requestId: 'req-1' } });

    const result = savedLocationsReducer(state, {
      type: 'refetchSuccess',
      id: 'paris',
      requestId: 'req-1',
      weather,
    });

    expect(result).toBe(state);
  });
});

describe('savedLocationsReducer — refetch error', () => {
  it('stores a readable error, keeps cached weather and drops the request', () => {
    const state = makeState([makeLocation({ status: 'loading', weather })], {
      paris: { requestId: 'req-1' },
    });

    const result = savedLocationsReducer(state, {
      type: 'refetchError',
      id: 'paris',
      requestId: 'req-1',
      error: 'Could not reach the weather service',
    });

    expect(result.locations[0]).toMatchObject({
      status: 'error',
      error: 'Could not reach the weather service',
      weather,
    });
    expect(result.requests).toEqual({});
  });

  it('ignores a stale request id', () => {
    const state = makeState([makeLocation({ status: 'loading' })], {
      paris: { requestId: 'req-2' },
    });

    const result = savedLocationsReducer(state, {
      type: 'refetchError',
      id: 'paris',
      requestId: 'req-1',
      error: 'boom',
    });

    expect(result).toBe(state);
  });
});

describe('hydrateLocations', () => {
  it('restores interrupted loading items to idle and drops transient requests', () => {
    const loading = makeLocation({ id: 'paris', status: 'loading' });
    const success = makeLocation({ id: 'rome', name: 'Rome', status: 'success', weather });

    const result = hydrateLocations([loading, success]);

    expect(result.requests).toEqual({});
    expect(result.locations[0]).toMatchObject({ status: 'idle', error: undefined });
    expect(result.locations[1]).toMatchObject({ status: 'success', weather });
  });

  it('keeps stored errors and cached weather', () => {
    const failed = makeLocation({ status: 'error', error: 'Saved failure', weather });

    const result = hydrateLocations([failed]);

    expect(result.locations[0]).toMatchObject({
      status: 'error',
      error: 'Saved failure',
      weather,
    });
  });

  it('handles an empty stored list', () => {
    expect(hydrateLocations([])).toEqual({ locations: [], requests: {} });
  });
});
