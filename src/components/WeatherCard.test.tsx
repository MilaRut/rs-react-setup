import { render, screen } from '@testing-library/react';
import { WeatherCard } from './WeatherCard';
import type { GeoPlace } from '../types';

const place: GeoPlace = {
  name: 'Paris',
  admin1: 'Île-de-France',
  country: 'France',
  latitude: 48.8566,
  longitude: 2.3522,
};

describe('WeatherCard', () => {
  it('rounds the stored Celsius temperature for metric units', () => {
    render(
      <WeatherCard place={place} weather={{ tempC: 20.4, code: 2, fetchedAt: 1 }} units="metric" />,
    );

    expect(
      screen.getByRole('heading', { name: 'Paris, Île-de-France, France' }),
    ).toBeInTheDocument();
    expect(screen.getByText('20 °C')).toBeInTheDocument();
    expect(screen.getByText('Partly cloudy')).toBeInTheDocument();
  });

  it('converts the stored Celsius temperature to Fahrenheit for imperial units', () => {
    render(
      <WeatherCard place={place} weather={{ tempC: 20, code: 0, fetchedAt: 1 }} units="imperial" />,
    );

    expect(screen.getByText('68 °F')).toBeInTheDocument();
    expect(screen.getByText('Clear sky')).toBeInTheDocument();
  });

  it('omits missing region and country from the location line', () => {
    render(
      <WeatherCard
        place={{ name: 'Nowhere', latitude: 1, longitude: 2 }}
        weather={{ tempC: 0, code: 123, fetchedAt: 1 }}
        units="metric"
      />,
    );

    expect(screen.getByRole('heading', { name: 'Nowhere' })).toBeInTheDocument();
    expect(screen.getByText('Unknown conditions')).toBeInTheDocument();
  });
});
