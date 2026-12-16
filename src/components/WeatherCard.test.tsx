import { fireEvent, render, screen } from '@testing-library/react';
import { WeatherCard } from './WeatherCard';
import type { GeoPlace } from '../types';

const place: GeoPlace = {
  name: 'Paris',
  admin1: 'Île-de-France',
  country: 'France',
  latitude: 48.8566,
  longitude: 2.3522,
};

function renderCard(overrides: { units?: 'metric' | 'imperial'; isSaved?: boolean } = {}) {
  const onSave = vi.fn();
  const view = render(
    <WeatherCard
      place={place}
      weather={{ tempC: 20.4, code: 2, fetchedAt: 1 }}
      units={overrides.units ?? 'metric'}
      onSave={onSave}
      isSaved={overrides.isSaved ?? false}
    />,
  );
  return { onSave, ...view };
}

describe('WeatherCard', () => {
  it('rounds the stored Celsius temperature for metric units', () => {
    renderCard();

    expect(
      screen.getByRole('heading', { name: 'Paris, Île-de-France, France' }),
    ).toBeInTheDocument();
    expect(screen.getByText('20 °C')).toBeInTheDocument();
    expect(screen.getByText('Partly cloudy')).toBeInTheDocument();
  });

  it('converts the stored Celsius temperature to Fahrenheit for imperial units', () => {
    renderCard({ units: 'imperial' });

    expect(screen.getByText('69 °F')).toBeInTheDocument();
  });

  it('omits missing region and country from the location line', () => {
    render(
      <WeatherCard
        place={{ name: 'Nowhere', latitude: 1, longitude: 2 }}
        weather={{ tempC: 0, code: 123, fetchedAt: 1 }}
        units="metric"
        onSave={vi.fn()}
        isSaved={false}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Nowhere' })).toBeInTheDocument();
    expect(screen.getByText('Unknown conditions')).toBeInTheDocument();
  });
});

describe('WeatherCard save button', () => {
  it('calls onSave and disables the button once the place is saved', () => {
    const { onSave, rerender } = renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Save location' }));
    expect(onSave).toHaveBeenCalledTimes(1);

    rerender(
      <WeatherCard
        place={place}
        weather={{ tempC: 20.4, code: 2, fetchedAt: 1 }}
        units="metric"
        onSave={onSave}
        isSaved
      />,
    );

    expect(screen.getByRole('button', { name: 'Saved' })).toBeDisabled();
  });
});
