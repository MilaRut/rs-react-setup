import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

function getStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function readStoredValue<T>(
  key: string,
  initialValue: T,
  isValid: (value: unknown) => value is T,
): T {
  const storage = getStorage();
  if (!storage) {
    return initialValue;
  }

  try {
    const raw = storage.getItem(key);
    if (raw === null) {
      return initialValue;
    }
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : initialValue;
  } catch {
    return initialValue;
  }
}

function writeStoredValue(key: string, value: unknown): boolean {
  const storage = getStorage();
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  isValid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => readStoredValue(key, initialValue, isValid));

  useEffect(() => {
    writeStoredValue(key, value);
  }, [key, value]);

  const setStoredValue = useCallback<Dispatch<SetStateAction<T>>>((next) => {
    setValue(next);
  }, []);

  return [value, setStoredValue];
}
