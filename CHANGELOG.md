# Decision log — Weather Dashboard (Task 1)

## 2026-12-15 — Component structure & state ownership

- **Did:** Agreed on the component decomposition (`SearchBar`, `UnitsSelector`, `WeatherCard`, `SavedLocations`, `ErrorBoundary`) and where state lives — planning only, no code yet.
- **Options considered:** keep state local to the component that displays it vs. lift it to the nearest common parent and pass via props. Reading: React docs — _Sharing State Between Components_ and _Controlled Components_.
- **Decision & justification:** Student chose to lift `units` and the current search result to the common parent (`App`) and pass them down via props, because several components read them (selector display, results, saved-location object).
- **Concepts explained:** lifting state up, controlled components, mapping who reads/writes each piece of state across the tree.
- **TODO:** decide `useState` vs `useReducer` for the saved-locations collection + per-item fetch lifecycle.

## 2026-12-15 — State tool for the saved-locations collection

- **Did:** Chose the state tool for `SavedLocation[]` and its per-item fetch lifecycle (still planning, no code yet).
- **Options considered:** `useState` with `setSaved(prev => …)` vs `useReducer` with `add` / `remove` / `refetchStart` / `refetchSuccess` / `refetchError`. Criteria: consistency under collection changes (race with removal), expressing `idle → loading → success/error`, pure & unit-testable update logic, centralizing transitions. Reading: `docs/hooks.md` → `useState` / `useReducer`.
- **Decision & justification:** `useReducer` — (1) the reducer can handle "city removed while a refetch is in flight"; (2) each action maps to one state transition, with the fetch kept OUTSIDE the reducer (in an async function); (3) a reducer is a plain pure function, importable directly into tests — test each action/transition without rendering, `renderHook`, or user clicks; (4) the component only states _what happened_, while state-change logic lives in one place.
- **Concepts explained:** reducer as a pure `(state, action) => state`; keeping async I/O outside the reducer; isolation for unit tests.
- **TODO:** define the action set + state transitions; design how refetch is triggered through `useEffect` (Feature 6).

## 2026-12-15 — Reducer action set & transient request metadata

- **Did:** Designed the reducer's actions and where transient request metadata lives (still planning, no code yet).
- **Options considered:** keep `requestId` as an extra transient field on `SavedLocation` (A) vs. separate `requests: Record<id, requestId>` alongside `locations` in reducer state (B). Criteria: the fixed `SavedLocation` shape from `TASK.md`, what gets persisted to localStorage, cleanup on `remove`.
- **Decision & justification:** Chose **B** — separate `LocationsState { locations: SavedLocation[]; requests: Record<string, RequestInfo> }`; transient metadata stays out of `SavedLocation`, so the stored shape is unchanged and only `locations` is persisted. On `remove`, clean both `locations` and `requests[id]`; on a completed current request, also drop its `requests` entry.
- **Concepts explained:** separating durable data from transient request metadata; fixed interface shape vs. state envelope; cleanup of both structures on removal.
- **Action set (student's design):** `add` (payload: full `SavedLocation`), `remove` (id), `refetchStart` (id, requestId), `refetchSuccess` (id, requestId, weather), `refetchError` (id, requestId, error). Reducer never adds a missing city on success/error; stale/missing `requestId` → return state unchanged.
- **TODO:** decide/describe where the per-item fetch `useEffect` lives and how it guards against mount/reload/StrictMode double-invocation.

## 2026-12-15 — Per-item fetch effect & cleanup (Feature 6)

- **Did:** Designed how per-item refetches run through `useEffect` with cleanup (planning, no code yet).
- **Options considered:** one effect for the whole `SavedLocations` list vs. a headless per-item effect component (`LocationFetchEffect`, returns `null`); trigger from `status === 'loading'` vs. from a fresh `requestId` appearing in `requests[id]`. Criteria: independent per-item lifecycle, cancelling one request without touching others, avoiding duplicate/stale requests, guard against auto-fetch on mount/reload.
- **Decision & justification:** Student chose a **per-item `LocationFetchEffect`** component (returns `null`), keyed on that item's `requestId` — each city has an independent request lifecycle, and `requestId` denotes a specific operation (two requests can share `status='loading'` but not an id). On mount/reload `requestId` is `undefined` → guard returns, no auto-fetch; persisted `loading` items are restored to `idle`; only `locations` is persisted and `requests` starts empty.
- **Cleanup / StrictMode plan:** each effect run creates its own `AbortController`; cleanup aborts it and sets a local `cancelled` flag; check `cancelled` before dispatching; handle `AbortError`; reducer still validates `requests[id] === requestId` so stale/removed results are ignored. Student noted StrictMode can still let the first request reach the server — abort only cancels client-side.
- **requestId generation & abort handling:** `requestId` is generated outside the reducer (e.g. `crypto.randomUUID()` in the user-action handler just before `dispatch(refetchStart)`; same for the initial search). On abort, `catch` checks `cancelled || error.name === 'AbortError'` and returns without dispatching `refetchError`.
- **Concepts explained:** effect dependency on request id vs. status; rehydration of interrupted `loading` → `idle`; abort/cancel guard; AbortError handling; StrictMode double-invoke.
- **TODO:** resolve where `requestId` is generated (must be outside the pure reducer); write reducer + tests; settle the broader testing-strategy gate before component/hook tests.

## 2026-12-15 — Reducer implementation & tests (Feature 4)

- **Did:** Student implemented `src/types.ts` (`Units`, `Status`, `Weather`, `SavedLocation`) and `src/state/savedLocationsReducer.ts` with `add` / `remove` / `refetchStart` / `refetchSuccess` / `refetchError`, `requests: Record<id, RequestInfo>`, and a `hydrateLocations` helper (loading → idle, requests reset). Wrote 15 unit tests in `savedLocationsReducer.test.ts`. Also started `src/components/SearchBar/SearchBar.tsx`.
- **Verification:** reducer tests 15/15 pass; `pnpm lint` clean; `tsc --noEmit` clean.
- **Review notes (coach):** immutability and referential-equality (`toBe`) on no-op paths are good; stale-request and no-resurrect guards work. Open question for student: should `add` dedupe by id/city or allow duplicates? Note: the "removed mid-flight" test keeps the `requests` entry, whereas a real `remove` drops it first — consider a realistic remove→success test too. `useLocalStorage` will need to handle corrupt/missing stored data.
- **Concepts explained:** reducer purity, stale-response guard ordering, hydration of interrupted requests, test assertions on immutability.
- **TODO:** settle testing-strategy gate (what to test, how to mock network) before component/hook tests; continue Feature 2 (SearchBar + UnitsSelector + layout).

## 2026-12-15 — Feature 2: layout, controlled search & units, snapshot at submit

- **Did:** Student built the layout (`App.tsx`, `App.css`), `SearchBar` (controlled city input in local state, trimmed submit, disabled empty button), `UnitsSelector` (controlled `<select>` with `Units` type guard). `App` keeps lifted `units` and a `lastSearch` snapshot `{ city, units }` captured at submit time. Added tests for `SearchBar`, `UnitsSelector`, and `App` (30 tests total, all green; lint/tsc clean).
- **Review notes (coach):** capturing `{ city, units }` at submit means later unit changes don't retroactively alter the completed search — matches Feature 2's "chosen units apply to this search". Leftover duplicate `src/components/SearchBar/SearchBar.tsx` (old nested path) is dead code and should be removed. Empty component dirs remain to be filled.
- **Concepts explained:** controlled form + snapshot at submit; lifting `units` to `App`; deriving search behavior from props/callbacks for testability.
- **TODO:** state a one-line rationale for the reducer's duplicate-save guard (`isSamePlace`: same id or same lat/long) so it can be logged; settle testing-strategy gate.

## 2026-12-15 — Note

- **Note:** `AI-COACH-RULES` sentinel block was missing from `src/main.tsx`. Restored from a surviving copy (`vite.config.ts`); `pnpm verify:harness` passes again. Recorded per harness rules.
- **Note:** `CHANGELOG.md` was edited directly by the student (content changed outside the AI-maintained record — the prior copy of this sentinel note was removed). Re-recorded here so the log stays accurate. No change to the code was reverted.

## 2026-12-15 — Duplicate-save guard in reducer `add`

- **Did:** Implemented `isSamePlace` in `addLocation` — `add` ignores a location with the same `id` or the same `latitude/longitude`; added tests (same coords with new id, same id with new coords, different place still added).
- **Options considered:** allow duplicate saves vs. ignore a duplicate (by `id` / by coordinates).
- **Decision & justification:** ignore silently — the list is a set of saved places, not a search history; the user gets no duplicate cards and a repeated Save click is safe/idempotent.
- **Concepts explained:** idempotent `add`; matching by `id` vs. coordinates; referential equality on ignored add.

## 2026-12-15 — Testing strategy (Feature 8 decision)

- **Did:** Settled what to test and how to mock the network (planning; tests already written for reducer, components, App so far).
- **Options considered:** behavior-focused RTL assertions (roles/labels/user actions) vs. implementation-detail assertions; network mocking via (1) `vi.stubGlobal('fetch', vi.fn())` vs. (2) MSW. Criteria: user-visible behavior, isolated pure-logic tests, no real network, control over success/HTTP error/reject/abort/pending, setup cost. Reading: Vitest / RTL docs via `docs/README.md`.
- **Decision & justification:**
  - **A — behavior vs detail:** test what the user sees/does — roles/labels/names, submit, disabled/enabled, loading indicator, readable error, Error Boundary fallback + "Try again", add/remove/refetch (loading on the target item only), persistence across remount. Don't assert internal state names, prop shapes, CSS classes/DOM structure, render counts, or hook internals beyond their public contract. Exception: deliberate unit tests of pure logic — reducer transitions/guards, `useLocalStorage` public contract via `renderHook`, API module (URL/params/parsing/HTTP/abort) with mocked fetch. Per-feature plan: 3/6 App integration + API tests; 4 reducer units + SavedLocations UI; 5 hook + remount + corrupt JSON/non-array/unavailable storage fallback; 7 trigger → fallback → "Try again", intercept expected `console.error`.
  - **B — network mocking:** option 1 `vi.stubGlobal('fetch', vi.fn())`, not MSW — only two endpoints, real API-module code still runs, full control (success / HTTP error / reject / AbortError / pending promise), fast in jsdom, no extra dependency; `vi.unstubAllGlobals()` in `afterEach` guarantees no real network.
- **Concepts explained:** behavior vs implementation detail; `renderHook` for custom hooks; stubbing global `fetch`; asserting without internal coupling.
- **TODO:** build API module + initial-search fetch via `useEffect` (Features 3/6); model the current-search state; design Error Boundary (Feature 7).

## 2026-12-15 — API module, current-search state model & temperature normalization (Features 3/6)

- **Did:** Designed the weather API module, the current-search state model in `App`, and how temperature units are stored (planning; no implementation yet).
- **Options considered (temperature):** (a) always store Celsius in `Weather.tempC` and convert for display vs. (b) store the raw value returned in the requested units. Criteria: field name truthfulness, display/unit-change/reload correctness, simplicity.
- **Decision & justification (temperature):** **(a)** always store Celsius — `tempC` stays truthful regardless of the search units; display and saved locations compute from one canonical value. The forecast request still uses the chosen units (`temperature_unit=celsius|fahrenheit`), then the result is normalized (F→C) before storing; `WeatherCard` converts back to °F when `units === 'imperial'`.
- **API module design (`src/api/weather.ts`):** Open-Meteo geocoding + forecast (no key); exports `geocodeCity`, `fetchCurrentWeather`, `fetchWeatherForCity` (geocode → forecast), `describeWeatherCode`, `WeatherError`; `AbortSignal` passed to every `fetch` and rethrown as-is (never shown as an error); user-facing error mapping for network failure, 429, 5xx, other HTTP, unexpected/ malformed JSON/shape, and city-not-found; validation via type guards (`isRecord`, `isFiniteNumber`), no `any`, no `console.*`.
- **Search state model:** discriminated union `SearchState` (`idle` / `loading` / `success` / `error`) plus `searchRequest` trigger with a fresh `crypto.randomUUID()`. Effect keyed on `searchRequest`, creates `AbortController` + `cancelled` guard; cleanup aborts and disables `setState`; repeated submit aborts the previous request; unmount is ignored.
- **SavedLocation from success:** fresh `id`, `units` from the request snapshot, current `weather`, `status: 'success'`; Save only available in `success`.
- **Concepts explained:** discriminated unions; canonical-unit normalization; abort propagation through a chained request; error taxonomy; keeping the user-facing error human-readable while silencing aborts.
- **TODO:** implement `src/api/weather.ts`, the App search effect + WeatherCard UI/loading/error, and tests; then wire SavedLocations in Feature 4.

## 2026-12-15 — Weather API module, search effect & card UI (Features 3/6)

- **Did:** Implemented `src/api/weather.ts` (`geocodeCity`, `fetchCurrentWeather`, `fetchWeatherForCity`, `describeWeatherCode`, `WeatherError`; Open-Meteo geocoding + forecast; Fahrenheit requested for `imperial` and normalized to Celsius on store). Implemented `App` search state (`SearchState` union + `searchRequest` trigger, `useEffect` with `AbortController`/`cancelled`, error fallback for non-`WeatherError`), `SearchResults` (idle/loading/success/error), `WeatherCard` (temperature conversion, location line, weather code description). Added `weather.test.ts`, `WeatherCard.test.tsx`, `App.genericError.test.tsx`, updated `App.test.tsx`.
- **Verification:** 73/73 tests pass; `pnpm lint`, `tsc --noEmit`, `pnpm format`, `pnpm verify:harness` clean.
- **Review notes (coach):** clean separation (API module, `resolveSearch`, presentational `SearchResults`/`WeatherCard`); abort rethrown untouched; generic error hides internal `Error.message`; tests cover loading→success/error, units at request time, abort on re-submit and unmount, malformed payloads, status codes. Small gaps: re-add a test that changing units _after_ a successful search keeps the card in the search's units (snapshot contract); `isAbortError` is duplicated in `App` and `api/weather` and could live in one place; `App.genericError.test.tsx` uses `vi.mock` on the API module (reasonable — the generic branch is unreachable through stubbed `fetch`).
- **Concepts explained:** discriminated-union UI states; request snapshot; canonical temperature storage; abort propagation; error boundary for unexpected errors; behavior-first tests with stubbed fetch.
- **TODO:** Feature 4 — wire `SavedLocations` into `App` (`useReducer` + persistence later), Save from current success, remove, per-item refetch + `LocationFetchEffect`; add the missing snapshot-after-units-change test.

## 2026-12-15 — SavedLocations plan & custom-hook boundary (Features 4/5)

- **Did:** Restored the units-snapshot test (74 tests green). Planned Feature 4 (saved locations + per-item refetch) and Feature 5 (`useLocalStorage`).
- **Options considered (custom-hook boundary):** extract the fetch effects into custom hooks (`useWeatherSearch` / `useLocationFetch`) vs. keep search in `App` and per-item fetch in a headless `LocationFetchEffect` component, extracting only `useLocalStorage`; also inline effect in the item card vs. separate component. Criteria: reuse, testability, keeping Feature 6 cleanup visible, avoiding premature abstraction.
- **Decision & justification:** extract only `useLocalStorage`; keep the search effect in `App` and per-item fetch in a headless `LocationFetchEffect` component (returns `null`) — deliberate so the effect cleanup stays explicit instead of hidden behind a one-use hook.
- **Plan (student's):** `useReducer(savedLocationsReducer, initialLocationsState)` in `App` (later `useReducer(savedLocationsReducer, storedLocations, hydrateLocations)`); `handleSave` builds `SavedLocation` from the success snapshot (units from `search.request.units`, fresh `crypto.randomUUID()`, `status: 'success'`); `isSaved` computed by coordinates for the Save button, dedupe stays the reducer's guard; `SavedLocations` `<ul>` with empty state, per-item card + Refetch (disabled while loading) / Remove; `LocationFetchEffect` per item keyed on `requestId` at `state.requests[id]?.requestId`, effect guard `if (!requestId) return`, `AbortController` + `cancelled`, `fetchCurrentWeather`, dispatch `refetchSuccess`/`refetchError` with same requestId, cleanup aborts; `requestId` for `refetchStart` generated in `App.handleRefetch`; remove cleans `requests` via reducer; shared `formatTemperature`.
- **Persistence plan:** `useLocalStorage('weather.savedLocations', [], isSavedLocationList)` — lazy read, try/catch parse, validator, write via effect, swallow storage errors; only `locations` persisted (`requests` transient); reducer initialised via `hydrateLocations` (3rd arg) so `loading → idle`, `requests: {}`, no auto-fetch after reload.
- **Concepts explained:** headless effect component vs. custom hook; `useReducer` lazy initialiser (third arg); persisting only the durable slice; `isSaved` as a UI affordance vs. reducer as source of truth.
- **TODO:** implement Feature 4 + tests, then Feature 5 + tests (hook + remount integration).

## 2026-12-15 — Saved locations: Save, list, per-item refetch effect (Feature 4)

- **Did:** Wired `useReducer(savedLocationsReducer, initialLocationsState)` into `App`; `handleSave` builds a `SavedLocation` from the success snapshot (`units` from request, `weather` from canonical °C, fresh id, `status: 'success'`) and dispatches `add`; `isSaved` by coordinates drives the WeatherCard Save button (`Save location` → disabled `Saved`, re-enabled after remove). Added `SavedLocations` (empty state, `<ul>`, item card with units, weather, loading `<output>`, error `role="alert"`, Refetch disabled while loading, Remove) and headless `LocationFetchEffect` (guard on `requestId`, `AbortController` + `cancelled`, `fetchCurrentWeather`, dispatch success/error with same requestId, cleanup abort). `onRefetch` generates `crypto.randomUUID()` in `App`; extracted `formatTemperature` to `src/lib/format.ts`; moved shared `isAbortError` and `toUserMessage` into `api/weather.ts` (removed duplication). Tests: `App.savedLocations.test.tsx` (save/disable/re-enable, per-item loading isolation, abort on remove, per-item readable error keeps cached weather), updated WeatherCard tests.
- **Verification:** 79/79 tests pass; `pnpm lint`, `tsc --noEmit`, `pnpm format`, `pnpm verify:harness` clean.
- **Review notes (coach):** behaviour matches the plan and the testing strategy; shared error/abort helpers now live in one place; effect dependencies are primitives only, so weather updates don't retrigger the effect. Minor: `SavedLocations` receives both callbacks and `dispatch` (two styles of the same boundary — fine now, could be unified); `isPlaceSaved` mirrors the reducer's coordinate check and must stay in sync if the guard changes; the "No weather loaded yet." branch is currently only reachable with an idle, weather-less location (defensive, may affect branch coverage).
- **Concepts explained:** snapshot→`SavedLocation` mapping; per-item effect isolation; abort on unmount/remove; UI affordance vs. reducer guard.
- **TODO:** Feature 5 — `useLocalStorage` + `hydrateLocations` init + persist only `locations` + hook/remount tests; then Feature 7 Error Boundary; deploy + coverage.

## 2026-12-15 — Persistence via `useLocalStorage` (Feature 5)

- **Did:** Added generic `src/hooks/useLocalStorage.ts` (lazy validated read, `try/catch` read/write with no console, write via effect, `useCallback`-stable setter). Added `src/state/savedLocationsStorage.ts` with `SAVED_LOCATIONS_STORAGE_KEY` and `isSavedLocationList` validator (rejects non-arrays, bad fields, invalid `units`/`status`, malformed `weather`). Wired `App`: `useLocalStorage<SavedLocation[]>` before `useReducer(savedLocationsReducer, storedLocations, hydrateLocations)`; effect persists only `locationsState.locations` (never `requests`). Refactored search/save helpers to module-level functions. Tests: `useLocalStorage.test.tsx` (read/validate/fallback/broken JSON/non-array/invalid item/remount/functional setter/storage errors/stable setter), `savedLocationsStorage.test.ts` (field-level validator), `App.persistence.test.tsx` (restore with per-location units and no fetch on mount; persisted `loading` → `idle` with no fetch); added `localStorage.clear()` isolation to existing App tests.
- **Verification:** 107/107 tests pass; coverage run: statements 95.86%, branches 93.05%, functions 100%, lines 95.66% (above the Feature 8 bar); lint/tsc/format/harness clean.
- **Review notes (coach):** hook contract and validator are clean and reusable; persistence only stores the durable slice; hydration no longer auto-fetches. Two test gaps worth closing: (1) stale search response resolving _after_ a newer search must be ignored (covers the `cancelled` success/error branches in `App`); (2) an in-flight refetch resolving after remove/new requestId must not dispatch (covers `cancelled` branches in `LocationFetchEffect`). Optional: cover `getStorage` throwing/undefined and key-change limitation.
- **Concepts explained:** generic hook with validator type guard; lazy init + write effect; hydration via `useReducer` third argument; test isolation for `localStorage`; coverage report reading.
- **TODO:** Feature 7 Error Boundary design (decision point) + implementation/tests; remaining test gaps; deployment; final coverage check.
