import { useState } from 'react';
import { SearchBar } from './components/SearchBar';
import type { Units } from './types';
import './App.css';

interface SearchSnapshot {
  city: string;
  units: Units;
}

export function App() {
  const [units, setUnits] = useState<Units>('metric');
  const [lastSearch, setLastSearch] = useState<SearchSnapshot | null>(null);

  function handleSearch(city: string) {
    setLastSearch({ city, units });
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>Weather Dashboard</h1>
        <p>Search for a city, check the current weather, and save places to revisit.</p>
      </header>
      <main className="app__layout">
        <section className="app__search" aria-labelledby="search-heading">
          <h2 id="search-heading">Search</h2>
          <SearchBar units={units} onUnitsChange={setUnits} onSearch={handleSearch} />
        </section>
        <section className="app__results" aria-labelledby="results-heading">
          <h2 id="results-heading">Results</h2>
          {lastSearch ? (
            <p>
              Last search: <strong>{lastSearch.city}</strong> in{' '}
              {lastSearch.units === 'metric' ? 'metric (°C)' : 'imperial (°F)'}
            </p>
          ) : (
            <p>No city searched yet. Enter a city above to get started.</p>
          )}
        </section>
      </main>
    </div>
  );
}
