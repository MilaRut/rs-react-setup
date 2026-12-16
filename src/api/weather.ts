import type { GeoPlace, Units, Weather } from '../types';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

const NETWORK_ERROR = 'Could not reach the weather service. Check your connection and try again.';
const BUSY_ERROR = 'The weather service is busy. Please try again in a moment.';
const UNAVAILABLE_ERROR = 'The weather service is temporarily unavailable. Please try again later.';
const UNEXPECTED_ERROR =
  'The weather service returned an unexpected response. Please try again later.';
const GENERIC_ERROR = 'Something went wrong while loading the weather. Please try again.';

export class WeatherError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WeatherError';
  }
}

export function toUserMessage(error: unknown): string {
  return error instanceof WeatherError ? error.message : GENERIC_ERROR;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (isRecord(error) && error.name === 'AbortError')
  );
}

function notFoundError(city: string): WeatherError {
  return new WeatherError(`We couldn't find "${city}". Check the spelling and try again.`);
}

async function requestJson(url: URL, signal?: AbortSignal): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw error;
    }
    throw new WeatherError(NETWORK_ERROR);
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new WeatherError(BUSY_ERROR);
    }
    if (response.status >= 500) {
      throw new WeatherError(UNAVAILABLE_ERROR);
    }
    throw new WeatherError(`The weather service returned an error (HTTP ${response.status}).`);
  }

  try {
    return await response.json();
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw error;
    }
    throw new WeatherError(UNEXPECTED_ERROR);
  }
}

export async function geocodeCity(city: string, signal?: AbortSignal): Promise<GeoPlace> {
  const url = new URL(GEOCODING_URL);
  url.searchParams.set('name', city.trim());
  url.searchParams.set('count', '1');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const body = await requestJson(url, signal);
  if (!isRecord(body)) {
    throw new WeatherError(UNEXPECTED_ERROR);
  }

  const results = body.results;
  if (results === undefined || (Array.isArray(results) && results.length === 0)) {
    throw notFoundError(city.trim());
  }
  if (!Array.isArray(results)) {
    throw new WeatherError(UNEXPECTED_ERROR);
  }

  const first = results[0];
  if (
    !isRecord(first) ||
    typeof first.name !== 'string' ||
    !isFiniteNumber(first.latitude) ||
    !isFiniteNumber(first.longitude)
  ) {
    throw new WeatherError(UNEXPECTED_ERROR);
  }

  const place: GeoPlace = {
    name: first.name,
    latitude: first.latitude,
    longitude: first.longitude,
  };

  if (typeof first.country === 'string') {
    place.country = first.country;
  }
  if (typeof first.admin1 === 'string') {
    place.admin1 = first.admin1;
  }

  return place;
}

export async function fetchCurrentWeather(
  place: Pick<GeoPlace, 'latitude' | 'longitude'>,
  units: Units,
  signal?: AbortSignal,
): Promise<Weather> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set('latitude', String(place.latitude));
  url.searchParams.set('longitude', String(place.longitude));
  url.searchParams.set('current', 'temperature_2m,weather_code');
  url.searchParams.set('temperature_unit', units === 'imperial' ? 'fahrenheit' : 'celsius');
  url.searchParams.set('timezone', 'auto');

  const body = await requestJson(url, signal);
  if (!isRecord(body) || !isRecord(body.current)) {
    throw new WeatherError(UNEXPECTED_ERROR);
  }

  const temperature = body.current.temperature_2m;
  const code = body.current.weather_code;
  if (!isFiniteNumber(temperature) || !isFiniteNumber(code)) {
    throw new WeatherError(UNEXPECTED_ERROR);
  }

  const tempC = units === 'imperial' ? ((temperature - 32) * 5) / 9 : temperature;

  return { tempC, code, fetchedAt: Date.now() };
}

export async function fetchWeatherForCity(
  city: string,
  units: Units,
  signal?: AbortSignal,
): Promise<{ place: GeoPlace; weather: Weather }> {
  const place = await geocodeCity(city, signal);
  const weather = await fetchCurrentWeather(place, units, signal);
  return { place, weather };
}

export function describeWeatherCode(code: number): string {
  if (code === 0) {
    return 'Clear sky';
  }
  if (code === 1) {
    return 'Mainly clear';
  }
  if (code === 2) {
    return 'Partly cloudy';
  }
  if (code === 3) {
    return 'Overcast';
  }
  if (code === 45 || code === 48) {
    return 'Fog';
  }
  if (code >= 51 && code <= 57) {
    return 'Drizzle';
  }
  if (code >= 61 && code <= 67) {
    return 'Rain';
  }
  if (code >= 71 && code <= 77) {
    return 'Snow';
  }
  if (code >= 80 && code <= 82) {
    return 'Rain showers';
  }
  if (code === 85 || code === 86) {
    return 'Snow showers';
  }
  if (code === 95) {
    return 'Thunderstorm';
  }
  if (code === 96 || code === 99) {
    return 'Thunderstorm with hail';
  }
  return 'Unknown conditions';
}
