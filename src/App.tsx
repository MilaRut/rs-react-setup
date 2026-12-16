import { useEffect, useReducer, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { fetchWeatherForCity, isAbortError, toUserMessage } from './api/weather';
import { SavedLocations } from './components/SavedLocations';
import { SearchBar } from './components/SearchBar';
import { SearchResults } from './components/SearchResults';
import { initialLocationsState, savedLocationsReducer } from './state/savedLocationsReducer';
import type { LocationsAction } from './state/savedLocationsReducer';
import type { GeoPlace, SavedLocation, SearchRequest, SearchState, Units } from './types';
import './App.css';

function runSearch(
  request: SearchRequest | null,
  setSearch: Dispatch<SetStateAction<SearchState>>,
): (() => void) | undefined {
  if (!request) {
    return;
  }

  const controller = new AbortController();
  let cancelled = false;

  fetchWeatherForCity(request.city, request.units, controller.signal)
    .then(({ place, weather }) => {
      if (cancelled) {
        return;
      }
      setSearch({ status: 'success', request, place, weather });
    })
    .catch((error: unknown) => {
      if (cancelled || controller.signal.aborted || isAbortError(error)) {
        return;
      }
      setSearch({ status: 'error', request, error: toUserMessage(error) });
    });

  return () => {
    cancelled = true;
    controller.abort();
  };
}

function isPlaceSaved(locations: SavedLocation[], place: GeoPlace): boolean {
  return locations.some(
    (location) => location.latitude === place.latitude && location.longitude === place.longitude,
  );
}

function createSavedLocation(search: Extract<SearchState, { status: 'success' }>): SavedLocation {
  return {
    id: crypto.randomUUID(),
    name: search.place.name,
    latitude: search.place.latitude,
    longitude: search.place.longitude,
    units: search.request.units,
    weather: search.weather,
    status: 'success',
  };
}

function refetchLocation(dispatch: Dispatch<LocationsAction>, id: string) {
  dispatch({ type: 'refetchStart', id, requestId: crypto.randomUUID() });
}

function removeLocation(dispatch: Dispatch<LocationsAction>, id: string) {
  dispatch({ type: 'remove', id });
}

function AppHeader() {
  return (
    <header className="app__header">
      <h1>Weather Dashboard</h1>
      <p>Search for a city, check the current weather, and save places to revisit.</p>
    </header>
  );
}

interface SearchPanelProps {
  units: Units;
  onUnitsChange: (units: Units) => void;
  onSearch: (city: string) => void;
}

function SearchPanel({ units, onUnitsChange, onSearch }: SearchPanelProps) {
  return (
    <section className="app__search" aria-labelledby="search-heading">
      <h2 id="search-heading">Search</h2>
      <SearchBar units={units} onUnitsChange={onUnitsChange} onSearch={onSearch} />
    </section>
  );
}

interface ResultsPanelProps {
  search: SearchState;
  onSave: () => void;
  isSaved: boolean;
}

function ResultsPanel({ search, onSave, isSaved }: ResultsPanelProps) {
  return (
    <section className="app__results" aria-labelledby="results-heading">
      <h2 id="results-heading">Results</h2>
      <SearchResults search={search} onSave={onSave} isSaved={isSaved} />
    </section>
  );
}

export function App() {
  const [units, setUnits] = useState<Units>('metric');
  const [searchRequest, setSearchRequest] = useState<SearchRequest | null>(null);
  const [search, setSearch] = useState<SearchState>({ status: 'idle' });
  const [locationsState, dispatch] = useReducer(savedLocationsReducer, initialLocationsState);

  useEffect(() => runSearch(searchRequest, setSearch), [searchRequest]);

  function handleSearch(city: string) {
    const request: SearchRequest = { requestId: crypto.randomUUID(), city, units };
    setSearchRequest(request);
    setSearch({ status: 'loading', request });
  }

  function handleSave() {
    if (search.status === 'success') {
      dispatch({ type: 'add', location: createSavedLocation(search) });
    }
  }

  return (
    <div className="app">
      <AppHeader />
      <main className="app__layout">
        <SearchPanel units={units} onUnitsChange={setUnits} onSearch={handleSearch} />
        <ResultsPanel
          search={search}
          onSave={handleSave}
          isSaved={
            search.status === 'success' && isPlaceSaved(locationsState.locations, search.place)
          }
        />
        <SavedLocations
          state={locationsState}
          onRefetch={(id) => refetchLocation(dispatch, id)}
          onRemove={(id) => removeLocation(dispatch, id)}
          dispatch={dispatch}
        />
      </main>
    </div>
  );
}
