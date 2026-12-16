import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { SAVED_LOCATIONS_STORAGE_KEY } from './state/savedLocationsStorage';
import type { SavedLocation } from './types';

function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  } as Response;
}

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function queueSearch(
  fetchMock: ReturnType<typeof stubFetch>,
  city: string,
  country: string,
  temperature: number,
) {
  fetchMock
    .mockResolvedValueOnce(
      jsonResponse({
        results: [{ name: city, country, latitude: 48.8566, longitude: 2.3522 }],
      }),
    )
    .mockResolvedValueOnce(
      jsonResponse({ current: { temperature_2m: temperature, weather_code: 0 } }),
    );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('App saved location persistence', () => {
  it('restores saved locations and their units after a remount without fetching', async () => {
    const fetchMock = stubFetch();
    queueSearch(fetchMock, 'Paris', 'France', 68);
    const user = userEvent.setup();
    const first = render(<App />);

    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');
    await user.type(screen.getByLabelText('City'), 'Paris');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('68 °F')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save location' }));
    await waitFor(() => {
      expect(window.localStorage.getItem(SAVED_LOCATIONS_STORAGE_KEY)).toContain('Paris');
    });

    first.unmount();
    fetchMock.mockClear();
    render(<App />);

    const saved = screen.getByRole('region', { name: 'Saved locations' });
    expect(within(saved).getByRole('heading', { name: 'Paris' })).toBeInTheDocument();
    expect(within(saved).getByText(/68 °F/u)).toBeInTheDocument();
    expect(screen.getByLabelText('Units')).toHaveValue('metric');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('App saved location hydration', () => {
  it('turns a persisted loading location into idle without fetching', async () => {
    const stored: SavedLocation[] = [
      {
        id: 'loc-1',
        name: 'Paris',
        latitude: 48.8566,
        longitude: 2.3522,
        units: 'metric',
        status: 'loading',
      },
    ];
    window.localStorage.setItem(SAVED_LOCATIONS_STORAGE_KEY, JSON.stringify(stored));
    const fetchMock = stubFetch();
    render(<App />);

    const item = screen.getByRole('listitem', { name: 'Paris' });
    expect(within(item).getByText(/No weather loaded yet/iu)).toBeInTheDocument();
    expect(within(item).queryByRole('status')).not.toBeInTheDocument();
    expect(within(item).queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await waitFor(() => {
      const raw = window.localStorage.getItem(SAVED_LOCATIONS_STORAGE_KEY);
      expect(raw).not.toBeNull();
      const persisted = JSON.parse(raw ?? '[]') as SavedLocation[];
      expect(persisted[0]?.status).toBe('idle');
    });
  });
});
