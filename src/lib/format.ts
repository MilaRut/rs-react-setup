import type { Units } from '../types';

export function formatTemperature(tempC: number, units: Units): string {
  if (units === 'imperial') {
    return `${Math.round((tempC * 9) / 5 + 32)} °F`;
  }
  return `${Math.round(tempC)} °C`;
}
