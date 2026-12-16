import type { Dispatch } from 'react';
import { describeWeatherCode } from '../api/weather';
import { formatTemperature } from '../lib/format';
import type { LocationsAction, LocationsState } from '../state/savedLocationsReducer';
import type { SavedLocation } from '../types';
import { LocationFetchEffect } from './LocationFetchEffect';

interface SavedLocationsProps {
  state: LocationsState;
  onRefetch: (id: string) => void;
  onRemove: (id: string) => void;
  dispatch: Dispatch<LocationsAction>;
}

interface SavedLocationItemProps {
  location: SavedLocation;
  onRefetch: (id: string) => void;
  onRemove: (id: string) => void;
}

function SavedLocationItem({ location, onRefetch, onRemove }: SavedLocationItemProps) {
  const { id, name, units, status, error, weather } = location;

  return (
    <div className="saved-location">
      <div className="saved-location__header">
        <h3>{name}</h3>
        <span className="saved-location__units">{units === 'metric' ? '°C' : '°F'}</span>
      </div>
      {status === 'loading' && <output className="saved-location__status">Updating…</output>}
      {status === 'error' && (
        <p className="saved-location__error" role="alert">
          {error ?? 'Could not update this location.'}
        </p>
      )}
      {weather && status !== 'loading' && (
        <p className="saved-location__weather">
          {formatTemperature(weather.tempC, units)} · {describeWeatherCode(weather.code)}
        </p>
      )}
      {!weather && status === 'idle' && (
        <p className="saved-location__weather">No weather loaded yet.</p>
      )}
      <div className="saved-location__actions">
        <button
          type="button"
          aria-label={`Refetch ${name}`}
          onClick={() => onRefetch(id)}
          disabled={status === 'loading'}
        >
          Refetch
        </button>
        <button type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(id)}>
          Remove
        </button>
      </div>
    </div>
  );
}

export function SavedLocations({ state, onRefetch, onRemove, dispatch }: SavedLocationsProps) {
  return (
    <section className="app__saved" aria-labelledby="saved-heading">
      <h2 id="saved-heading">Saved locations</h2>
      {state.locations.length === 0 ? (
        <p>No saved locations yet. Save a search result to revisit it later.</p>
      ) : (
        <ul className="saved-list">
          {state.locations.map((location) => (
            <li key={location.id} className="saved-list__item" aria-label={location.name}>
              <SavedLocationItem location={location} onRefetch={onRefetch} onRemove={onRemove} />
              <LocationFetchEffect
                id={location.id}
                latitude={location.latitude}
                longitude={location.longitude}
                units={location.units}
                requestId={state.requests[location.id]?.requestId}
                dispatch={dispatch}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
