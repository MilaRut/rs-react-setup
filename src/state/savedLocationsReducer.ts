import type { SavedLocation, Weather } from '../types';

export interface RequestInfo {
  requestId: string;
}

export interface LocationsState {
  locations: SavedLocation[];
  requests: Record<string, RequestInfo>;
}

export type LocationsAction =
  | { type: 'add'; location: SavedLocation }
  | { type: 'remove'; id: string }
  | { type: 'refetchStart'; id: string; requestId: string }
  | { type: 'refetchSuccess'; id: string; requestId: string; weather: Weather }
  | { type: 'refetchError'; id: string; requestId: string; error: string };

export const initialLocationsState: LocationsState = {
  locations: [],
  requests: {},
};

function dropRequest(
  requests: Record<string, RequestInfo>,
  id: string,
): Record<string, RequestInfo> {
  if (!(id in requests)) {
    return requests;
  }

  const next = { ...requests };
  delete next[id];
  return next;
}

function mapLocation(
  locations: SavedLocation[],
  id: string,
  update: (location: SavedLocation) => SavedLocation,
): SavedLocation[] | undefined {
  const index = locations.findIndex((location) => location.id === id);
  if (index === -1) {
    return undefined;
  }

  return locations.map((location, locationIndex) =>
    locationIndex === index ? update(location) : location,
  );
}

function isSamePlace(a: SavedLocation, b: SavedLocation): boolean {
  return a.id === b.id || (a.latitude === b.latitude && a.longitude === b.longitude);
}

function addLocation(state: LocationsState, location: SavedLocation): LocationsState {
  if (state.locations.some((existing) => isSamePlace(existing, location))) {
    return state;
  }

  return {
    locations: [...state.locations, location],
    requests: state.requests,
  };
}

function removeLocation(state: LocationsState, id: string): LocationsState {
  const locations = state.locations.filter((location) => location.id !== id);
  const requests = dropRequest(state.requests, id);

  if (locations.length === state.locations.length && requests === state.requests) {
    return state;
  }

  return { locations, requests };
}

function startRefetch(state: LocationsState, id: string, requestId: string): LocationsState {
  const locations = mapLocation(state.locations, id, (location) => ({
    ...location,
    status: 'loading',
    error: undefined,
  }));

  if (!locations) {
    return state;
  }

  return {
    locations,
    requests: { ...state.requests, [id]: { requestId } },
  };
}

function settleRefetch(
  state: LocationsState,
  id: string,
  requestId: string,
  update: (location: SavedLocation) => SavedLocation,
): LocationsState {
  if (state.requests[id]?.requestId !== requestId) {
    return state;
  }

  const locations = mapLocation(state.locations, id, update);
  if (!locations) {
    return state;
  }

  return { locations, requests: dropRequest(state.requests, id) };
}

export function savedLocationsReducer(
  state: LocationsState,
  action: LocationsAction,
): LocationsState {
  switch (action.type) {
    case 'add':
      return addLocation(state, action.location);

    case 'remove':
      return removeLocation(state, action.id);

    case 'refetchStart':
      return startRefetch(state, action.id, action.requestId);

    case 'refetchSuccess':
      return settleRefetch(state, action.id, action.requestId, (location) => ({
        ...location,
        status: 'success',
        weather: action.weather,
        error: undefined,
      }));

    case 'refetchError':
      return settleRefetch(state, action.id, action.requestId, (location) => ({
        ...location,
        status: 'error',
        error: action.error,
      }));

    default:
      return state;
  }
}

export function hydrateLocations(stored: SavedLocation[]): LocationsState {
  return {
    locations: stored.map((location) =>
      location.status === 'loading' ? { ...location, status: 'idle', error: undefined } : location,
    ),
    requests: {},
  };
}
