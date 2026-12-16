import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Units } from '../types';
import { UnitsSelector } from './UnitsSelector';

interface SearchBarProps {
  units: Units;
  onUnitsChange: (units: Units) => void;
  onSearch: (city: string) => void;
}

export function SearchBar({ units, onUnitsChange, onSearch }: SearchBarProps) {
  const [city, setCity] = useState('');

  function handleCityChange(event: ChangeEvent<HTMLInputElement>) {
    setCity(event.target.value);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = city.trim();
    if (trimmed.length === 0) {
      return;
    }

    onSearch(trimmed);
  }

  return (
    <form className="search-bar" aria-label="City weather search" onSubmit={handleSubmit}>
      <label className="search-bar__field">
        City
        <input
          type="search"
          value={city}
          onChange={handleCityChange}
          placeholder="e.g. Paris"
          autoComplete="off"
        />
      </label>
      <UnitsSelector units={units} onChange={onUnitsChange} />
      <button className="search-bar__submit" type="submit" disabled={city.trim().length === 0}>
        Search
      </button>
    </form>
  );
}
