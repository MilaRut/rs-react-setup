import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function geocodeBody(name = 'Paris', country = 'France', latitude = 48.8566, longitude = 2.3522) {
  return {
    results: [{ name, country, latitude, longitude }],
  };
}

function forecastBody(temperature: number, code = 1) {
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

async function submitCity(city: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('City'), city);
  await user.click(screen.getByRole('button', { name: 'Search' }));
  return user;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('App layout', () => {
  it('renders the header, search area and empty results area', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: /weather dashboard/iu }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'City weather search' })).toBeInTheDocument();
    expect(screen.getByLabelText('City')).toHaveValue('');
    expect(screen.getByLabelText('Units')).toHaveValue('metric');
    expect(screen.getByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(screen.getByText(/no city searched yet/iu)).toBeInTheDocument();
  });
});

describe('App search success', () => {
  it('shows loading, then the current weather for the searched city', async () => {
    const fetchMock = stubFetch();
    const geocode = deferred<Response>();
    fetchMock.mockReturnValueOnce(geocode.promise);
    fetchMock.mockResolvedValueOnce(jsonResponse(forecastBody(21.4, 1)));
    render(<App />);

    await submitCity('Paris');

    expect(screen.getByRole('status')).toHaveTextContent('Loading weather for Paris…');

    geocode.resolve(jsonResponse(geocodeBody()));

    expect(await screen.findByText('21 °C')).toBeInTheDocument();
    expect(screen.getByText('Mainly clear')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('applies the units chosen before the search and displays Fahrenheit', async () => {
    const fetchMock = stubFetch();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(geocodeBody('London', 'United Kingdom')))
      .mockResolvedValueOnce(jsonResponse(forecastBody(68, 0)));
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');
    await submitCity('London');

    expect(await screen.findByText('68 °F')).toBeInTheDocument();
    expect(screen.getByText('Clear sky')).toBeInTheDocument();
    const forecastUrl = new URL(String(fetchMock.mock.calls[1]?.[0]));
    expect(forecastUrl.searchParams.get('temperature_unit')).toBe('fahrenheit');
  });
});

describe('App units snapshot', () => {
  it('keeps a completed search in the units chosen at submit time', async () => {
    const fetchMock = stubFetch();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(geocodeBody('Oslo', 'Norway')))
      .mockResolvedValueOnce(jsonResponse(forecastBody(20, 0)));
    render(<App />);

    const user = await submitCity('Oslo');
    expect(await screen.findByText('20 °C')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');

    expect(screen.getByLabelText('Units')).toHaveValue('imperial');
    expect(screen.getByText('20 °C')).toBeInTheDocument();
    expect(screen.queryByText('68 °F')).not.toBeInTheDocument();
  });
});

describe('App search errors', () => {
  it('shows a readable network error and keeps the console clean', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const fetchMock = stubFetch();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<App />);

    await submitCity('Paris');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not reach the weather service.');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('shows a readable message when the city is not found', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(jsonResponse({ results: [] }));
    render(<App />);

    await submitCity('Atlantis');

    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't find "Atlantis"/u);
  });
});

describe('App request lifecycle', () => {
  it('aborts the previous request when a new search is submitted', async () => {
    const fetchMock = stubFetch();
    let firstSignal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce((_input, init) => {
      firstSignal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    fetchMock
      .mockResolvedValueOnce(jsonResponse(geocodeBody('Oslo', 'Norway')))
      .mockResolvedValueOnce(jsonResponse(forecastBody(5, 3)));
    const user = userEvent.setup();
    render(<App />);

    await submitCity('Paris');
    expect(screen.getByRole('status')).toHaveTextContent('Loading weather for Paris…');

    await user.clear(screen.getByLabelText('City'));
    await user.type(screen.getByLabelText('City'), 'Oslo');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('5 °C')).toBeInTheDocument();
    await waitFor(() => expect(firstSignal?.aborted).toBe(true));
    expect(screen.queryByText(/loading weather for paris/iu)).not.toBeInTheDocument();
  });

  it('aborts the in-flight request on unmount', async () => {
    const fetchMock = stubFetch();
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce((_input, init) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    const { unmount } = render(<App />);

    await submitCity('Paris');
    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
