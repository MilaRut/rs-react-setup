import { useEffect } from 'react';
import type { Dispatch } from 'react';
import { fetchCurrentWeather, isAbortError, toUserMessage } from '../api/weather';
import type { LocationsAction } from '../state/savedLocationsReducer';
import type { Units } from '../types';

interface LocationFetchEffectProps {
  id: string;
  latitude: number;
  longitude: number;
  units: Units;
  requestId?: string;
  dispatch: Dispatch<LocationsAction>;
}

export function LocationFetchEffect({
  id,
  latitude,
  longitude,
  units,
  requestId,
  dispatch,
}: LocationFetchEffectProps) {
  useEffect(() => {
    if (!requestId) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    fetchCurrentWeather({ latitude, longitude }, units, controller.signal)
      .then((weather) => {
        if (cancelled) {
          return;
        }
        dispatch({ type: 'refetchSuccess', id, requestId, weather });
      })
      .catch((error: unknown) => {
        if (cancelled || controller.signal.aborted || isAbortError(error)) {
          return;
        }
        dispatch({ type: 'refetchError', id, requestId, error: toUserMessage(error) });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id, latitude, longitude, units, requestId, dispatch]);

  return null;
}
