import type { SearchState } from '../types';
import { WeatherCard } from './WeatherCard';

interface SearchResultsProps {
  search: SearchState;
  onSave: () => void;
  isSaved: boolean;
}

export function SearchResults({ search, onSave, isSaved }: SearchResultsProps) {
  if (search.status === 'idle') {
    return <p>No city searched yet. Enter a city above to get started.</p>;
  }

  if (search.status === 'loading') {
    return <output className="app__status">Loading weather for {search.request.city}…</output>;
  }

  if (search.status === 'success') {
    return (
      <WeatherCard
        place={search.place}
        weather={search.weather}
        units={search.request.units}
        onSave={onSave}
        isSaved={isSaved}
      />
    );
  }

  return (
    <p className="app__error" role="alert">
      {search.error}
    </p>
  );
}
