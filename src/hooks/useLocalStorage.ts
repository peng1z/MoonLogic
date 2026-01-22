import { useState } from 'react'

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const v = localStorage.getItem(key)
      return v ? (JSON.parse(v) as T) : initial
    } catch {
      return initial
    }
  })

  const setStoredValue = (val: T) => {
    setValue(val)
    try {
      localStorage.setItem(key, JSON.stringify(val))
    } catch {
      // ignore
    }
  }

  return [value, setStoredValue] as const
}
