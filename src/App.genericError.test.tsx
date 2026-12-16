import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

const { fetchWeatherForCityMock } = vi.hoisted(() => ({ fetchWeatherForCityMock: vi.fn() }));

vi.mock('./api/weather', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/weather')>();
  return { ...actual, fetchWeatherForCity: fetchWeatherForCityMock };
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  fetchWeatherForCityMock.mockReset();
});

it('hides unexpected internal errors behind a generic message', async () => {
  const user = userEvent.setup();
  fetchWeatherForCityMock.mockRejectedValueOnce(new Error('boom'));
  render(<App />);

  await user.type(screen.getByLabelText('City'), 'Paris');
  await user.click(screen.getByRole('button', { name: 'Search' }));

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Something went wrong while loading the weather.');
  expect(alert).not.toHaveTextContent('boom');
});
