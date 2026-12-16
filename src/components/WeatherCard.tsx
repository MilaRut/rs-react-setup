import { describeWeatherCode } from '../api/weather';
import { formatTemperature } from '../lib/format';
import type { GeoPlace, Units, Weather } from '../types';

interface WeatherCardProps {
  place: GeoPlace;
  weather: Weather;
  units: Units;
  onSave: () => void;
  isSaved: boolean;
}

function formatLocation(place: GeoPlace): string {
  return [place.name, place.admin1, place.country].filter((part) => part !== undefined).join(', ');
}

export function WeatherCard({ place, weather, units, onSave, isSaved }: WeatherCardProps) {
  return (
    <article className="weather-card" aria-label={`Current weather for ${place.name}`}>
      <h3>{formatLocation(place)}</h3>
      <p className="weather-card__temperature">{formatTemperature(weather.tempC, units)}</p>
      <p className="weather-card__conditions">{describeWeatherCode(weather.code)}</p>
      <button type="button" className="weather-card__save" onClick={onSave} disabled={isSaved}>
        {isSaved ? 'Saved' : 'Save location'}
      </button>
    </article>
  );
}
