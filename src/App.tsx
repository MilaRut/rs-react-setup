import { useEffect, useState } from 'react';
import { fetchWeatherForCity, WeatherError } from './api/weather';
import { SearchBar } from './components/SearchBar';
import { SearchResults } from './components/SearchResults';
import type { SearchRequest, SearchState, Units } from './types';
import './App.css';

const GENERIC_ERROR = 'Something went wrong while loading the weather. Please try again.';

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function searchErrorMessage(error: unknown): string {
  return error instanceof WeatherError ? error.message : GENERIC_ERROR;
}

async function resolveSearch(request: SearchRequest, signal: AbortSignal): Promise<SearchState> {
  const { place, weather } = await fetchWeatherForCity(request.city, request.units, signal);
  return { status: 'success', request, place, weather };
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

function ResultsPanel({ search }: { search: SearchState }) {
  return (
    <section className="app__results" aria-labelledby="results-heading">
      <h2 id="results-heading">Results</h2>
      <SearchResults search={search} />
    </section>
  );
}

export function App() {
  const [units, setUnits] = useState<Units>('metric');
  const [searchRequest, setSearchRequest] = useState<SearchRequest | null>(null);
  const [search, setSearch] = useState<SearchState>({ status: 'idle' });

  useEffect(() => {
    if (!searchRequest) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    resolveSearch(searchRequest, controller.signal)
      .then((next) => {
        if (!cancelled) {
          setSearch(next);
        }
      })
      .catch((error: unknown) => {
        if (cancelled || controller.signal.aborted || isAbortError(error)) {
          return;
        }
        setSearch({ status: 'error', request: searchRequest, error: searchErrorMessage(error) });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [searchRequest]);

  function handleSearch(city: string) {
    const request: SearchRequest = { requestId: crypto.randomUUID(), city, units };
    setSearchRequest(request);
    setSearch({ status: 'loading', request });
  }

  return (
    <div className="app">
      <AppHeader />
      <main className="app__layout">
        <SearchPanel units={units} onUnitsChange={setUnits} onSearch={handleSearch} />
        <ResultsPanel search={search} />
      </main>
    </div>
  );
}
