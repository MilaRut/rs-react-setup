import { describeWeatherCode } from '../api/weather';
import type { GeoPlace, Units, Weather } from '../types';

interface WeatherCardProps {
  place: GeoPlace;
  weather: Weather;
  units: Units;
}

function formatTemperature(tempC: number, units: Units): string {
  if (units === 'imperial') {
    return `${Math.round((tempC * 9) / 5 + 32)} °F`;
  }
  return `${Math.round(tempC)} °C`;
}

function formatLocation(place: GeoPlace): string {
  return [place.name, place.admin1, place.country].filter((part) => part !== undefined).join(', ');
}

export function WeatherCard({ place, weather, units }: WeatherCardProps) {
  return (
    <article className="weather-card" aria-label={`Current weather for ${place.name}`}>
      <h3>{formatLocation(place)}</h3>
      <p className="weather-card__temperature">{formatTemperature(weather.tempC, units)}</p>
      <p className="weather-card__conditions">{describeWeatherCode(weather.code)}</p>
    </article>
  );
}
