import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function geocodeBody(name: string, country: string, latitude: number, longitude: number) {
  return { results: [{ name, country, latitude, longitude }] };
}

function forecastBody(temperature: number, code = 0) {
  return { current: { temperature_2m: temperature, weather_code: code } };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve;
  });
  return { promise, resolve };
}

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

type TestUser = ReturnType<typeof userEvent.setup>;

async function searchCity(user: TestUser, city: string) {
  await user.clear(screen.getByLabelText('City'));
  await user.type(screen.getByLabelText('City'), city);
  await user.click(screen.getByRole('button', { name: 'Search' }));
}

function queueSearch(
  fetchMock: ReturnType<typeof stubFetch>,
  city: string,
  country: string,
  temperature: number,
  latitude: number,
  longitude: number,
) {
  fetchMock
    .mockResolvedValueOnce(jsonResponse(geocodeBody(city, country, latitude, longitude)))
    .mockResolvedValueOnce(jsonResponse(forecastBody(temperature)));
}

const paris = { name: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522 };
const oslo = { name: 'Oslo', country: 'Norway', latitude: 59.9139, longitude: 10.7522 };

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('App saved locations', () => {
  it('saves a result, disables Save for that place, and re-enables it after removal', async () => {
    const fetchMock = stubFetch();
    queueSearch(fetchMock, paris.name, paris.country, 20, paris.latitude, paris.longitude);
    const user = userEvent.setup();
    render(<App />);

    await searchCity(user, 'Paris');
    expect(await screen.findByText('20 °C')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save location' }));
    const saved = screen.getByRole('region', { name: 'Saved locations' });
    expect(within(saved).getByRole('heading', { name: 'Paris' })).toBeInTheDocument();
    expect(within(saved).getByText(/20 °C/u)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saved' })).toBeDisabled();

    await user.click(within(saved).getByRole('button', { name: 'Remove Paris' }));

    expect(screen.getByText(/no saved locations yet/iu)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save location' })).toBeEnabled();
  });
});

describe('App saved location refetch', () => {
  it('shows loading only for the refetched item and updates just that item', async () => {
    const fetchMock = stubFetch();
    queueSearch(fetchMock, paris.name, paris.country, 20, paris.latitude, paris.longitude);
    queueSearch(fetchMock, oslo.name, oslo.country, 5, oslo.latitude, oslo.longitude);
    const refetch = deferred<Response>();
    fetchMock.mockReturnValueOnce(refetch.promise);
    const user = userEvent.setup();
    render(<App />);

    await searchCity(user, 'Paris');
    await screen.findByText('20 °C');
    await user.click(screen.getByRole('button', { name: 'Save location' }));
    await searchCity(user, 'Oslo');
    await screen.findByText('5 °C');
    await user.click(screen.getByRole('button', { name: 'Save location' }));

    await user.click(screen.getByRole('button', { name: 'Refetch Paris' }));

    const parisItem = screen.getByRole('listitem', { name: 'Paris' });
    const osloItem = screen.getByRole('listitem', { name: 'Oslo' });
    expect(within(parisItem).getByRole('status')).toHaveTextContent('Updating…');
    expect(within(osloItem).queryByRole('status')).not.toBeInTheDocument();
    expect(within(parisItem).getByRole('button', { name: 'Refetch Paris' })).toBeDisabled();
    expect(within(osloItem).getByRole('button', { name: 'Refetch Oslo' })).toBeEnabled();

    refetch.resolve(jsonResponse(forecastBody(25)));

    expect(await within(parisItem).findByText(/25 °C/u)).toBeInTheDocument();
    expect(within(parisItem).queryByRole('status')).not.toBeInTheDocument();
    expect(within(osloItem).getByText(/5 °C/u)).toBeInTheDocument();
  });
});

describe('App saved location removal', () => {
  it('aborts the in-flight refetch when the location is removed', async () => {
    const fetchMock = stubFetch();
    queueSearch(fetchMock, paris.name, paris.country, 20, paris.latitude, paris.longitude);
    let refetchSignal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce((_input, init) => {
      refetchSignal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    const user = userEvent.setup();
    render(<App />);

    await searchCity(user, 'Paris');
    await screen.findByText('20 °C');
    await user.click(screen.getByRole('button', { name: 'Save location' }));
    await user.click(screen.getByRole('button', { name: 'Refetch Paris' }));

    expect(refetchSignal?.aborted).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Remove Paris' }));

    expect(refetchSignal?.aborted).toBe(true);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('App saved location errors', () => {
  it('shows a readable per-location error and leaves other items untouched', async () => {
    const fetchMock = stubFetch();
    queueSearch(fetchMock, paris.name, paris.country, 20, paris.latitude, paris.longitude);
    queueSearch(fetchMock, oslo.name, oslo.country, 5, oslo.latitude, oslo.longitude);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    render(<App />);

    await searchCity(user, 'Paris');
    await screen.findByText('20 °C');
    await user.click(screen.getByRole('button', { name: 'Save location' }));
    await searchCity(user, 'Oslo');
    await screen.findByText('5 °C');
    await user.click(screen.getByRole('button', { name: 'Save location' }));

    await user.click(screen.getByRole('button', { name: 'Refetch Paris' }));

    const parisItem = screen.getByRole('listitem', { name: 'Paris' });
    const osloItem = screen.getByRole('listitem', { name: 'Oslo' });
    expect(await within(parisItem).findByRole('alert')).toHaveTextContent(
      'Could not reach the weather service.',
    );
    expect(within(parisItem).getByText(/20 °C/u)).toBeInTheDocument();
    expect(within(parisItem).queryByRole('status')).not.toBeInTheDocument();
    expect(within(osloItem).queryByRole('status')).not.toBeInTheDocument();
    expect(within(osloItem).getByText(/5 °C/u)).toBeInTheDocument();
  });
});
