import {
  describeWeatherCode,
  fetchCurrentWeather,
  fetchWeatherForCity,
  geocodeCity,
  WeatherError,
} from './weather';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function callUrl(fetchMock: ReturnType<typeof stubFetch>, index = 0): URL {
  const call = fetchMock.mock.calls[index];
  if (!call) {
    throw new Error(`fetch call ${index} was not made`);
  }
  return new URL(String(call[0]));
}

const parisResult = {
  name: 'Paris',
  latitude: 48.8566,
  longitude: 2.3522,
  country: 'France',
  admin1: 'Île-de-France',
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('geocodeCity', () => {
  it('requests the geocoding endpoint and maps the first result', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(jsonResponse({ results: [parisResult] }));

    const place = await geocodeCity('  Paris  ');

    expect(place).toEqual(parisResult);
    const url = callUrl(fetchMock);
    expect(`${url.origin}${url.pathname}`).toBe('https://geocoding-api.open-meteo.com/v1/search');
    expect(url.searchParams.get('name')).toBe('Paris');
    expect(url.searchParams.get('count')).toBe('1');
    expect(url.searchParams.get('language')).toBe('en');
    expect(url.searchParams.get('format')).toBe('json');
  });

  it('reports a readable error when no city is found', async () => {
    const fetchMock = stubFetch();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(jsonResponse({ results: [] }));

    await expect(geocodeCity('Atlantis')).rejects.toThrow(/couldn't find "Atlantis"/u);
    await expect(geocodeCity('Atlantis')).rejects.toThrow(/couldn't find "Atlantis"/u);
  });

  it('rejects a malformed geocoding result', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(jsonResponse({ results: [{ name: 'Paris' }] }));

    await expect(geocodeCity('Paris')).rejects.toThrow(/unexpected response/u);
  });

  it('omits optional country and region when absent', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ results: [{ name: 'Nowhere', latitude: 1, longitude: 2 }] }),
    );

    await expect(geocodeCity('Nowhere')).resolves.toEqual({
      name: 'Nowhere',
      latitude: 1,
      longitude: 2,
    });
  });
});

describe('weather request failures', () => {
  it('maps a network failure to a readable message', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(geocodeCity('Paris')).rejects.toThrow(/could not reach the weather service/iu);
  });

  it.each([
    [429, /busy/u],
    [503, /temporarily unavailable/u],
    [400, /HTTP 400/u],
  ])('maps HTTP %i to a readable message', async (status, message) => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, status));

    await expect(geocodeCity('Paris')).rejects.toThrow(message);
  });

  it('maps a broken JSON body to a readable message', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError('bad json')),
    } as Response);

    await expect(geocodeCity('Paris')).rejects.toThrow(/unexpected response/u);
  });

  it('rethrows abort errors untouched', async () => {
    const fetchMock = stubFetch();
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));

    const request = geocodeCity('Paris', controller.signal);

    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    await expect(request).rejects.not.toBeInstanceOf(WeatherError);
  });
});

describe('fetchCurrentWeather', () => {
  it('requests Celsius and returns the exact temperature for metric units', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ current: { temperature_2m: 21.5, weather_code: 2 } }),
    );

    const weather = await fetchCurrentWeather({ latitude: 48.8566, longitude: 2.3522 }, 'metric');

    expect(weather).toMatchObject({ tempC: 21.5, code: 2 });
    expect(typeof weather.fetchedAt).toBe('number');
    const url = callUrl(fetchMock);
    expect(`${url.origin}${url.pathname}`).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('48.8566');
    expect(url.searchParams.get('longitude')).toBe('2.3522');
    expect(url.searchParams.get('current')).toBe('temperature_2m,weather_code');
    expect(url.searchParams.get('temperature_unit')).toBe('celsius');
  });

  it('requests Fahrenheit and normalizes the result to Celsius', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ current: { temperature_2m: 70.7, weather_code: 1 } }),
    );

    const weather = await fetchCurrentWeather({ latitude: 1, longitude: 2 }, 'imperial');

    expect(weather.tempC).toBeCloseTo(21.5, 10);
    expect(callUrl(fetchMock).searchParams.get('temperature_unit')).toBe('fahrenheit');
  });

  it('rejects a malformed forecast payload', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ current: { temperature_2m: '21', weather_code: 2 } }),
    );

    await expect(fetchCurrentWeather({ latitude: 1, longitude: 2 }, 'metric')).rejects.toThrow(
      /unexpected response/u,
    );
  });
});

describe('fetchWeatherForCity', () => {
  it('geocodes first and then requests the forecast for those coordinates', async () => {
    const fetchMock = stubFetch();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ results: [parisResult] }))
      .mockResolvedValueOnce(jsonResponse({ current: { temperature_2m: 18, weather_code: 3 } }));

    const result = await fetchWeatherForCity('Paris', 'metric');

    expect(result.place.name).toBe('Paris');
    expect(result.weather.tempC).toBe(18);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const forecastUrl = callUrl(fetchMock, 1);
    expect(forecastUrl.searchParams.get('latitude')).toBe('48.8566');
    expect(forecastUrl.searchParams.get('longitude')).toBe('2.3522');
  });

  it('does not request the forecast after an aborted geocode', async () => {
    const fetchMock = stubFetch();
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));

    await expect(fetchWeatherForCity('Paris', 'metric', controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('describeWeatherCode', () => {
  it.each([
    [0, 'Clear sky'],
    [1, 'Mainly clear'],
    [2, 'Partly cloudy'],
    [3, 'Overcast'],
    [45, 'Fog'],
    [48, 'Fog'],
    [51, 'Drizzle'],
    [57, 'Drizzle'],
    [61, 'Rain'],
    [67, 'Rain'],
    [71, 'Snow'],
    [77, 'Snow'],
    [80, 'Rain showers'],
    [82, 'Rain showers'],
    [85, 'Snow showers'],
    [86, 'Snow showers'],
    [95, 'Thunderstorm'],
    [96, 'Thunderstorm with hail'],
    [99, 'Thunderstorm with hail'],
    [123, 'Unknown conditions'],
  ])('describes code %i as %s', (code, label) => {
    expect(describeWeatherCode(code)).toBe(label);
  });
});
