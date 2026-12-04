// Datumshilfen. Datumswerte werden als lokale Kalendertage im Format "YYYY-MM-DD" gespeichert.
// Gerechnet wird intern in UTC, damit Sommer-/Winterzeit keine Tage verschluckt.

export type DateStr = string

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateStr(d: Date = new Date()): DateStr {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function toUTC(s: DateStr): number {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function fromUTC(ms: number): DateStr {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function addDays(s: DateStr, n: number): DateStr {
  return fromUTC(toUTC(s) + n * 86400000)
}

/** Anzahl Tage von a nach b (b - a). */
export function diffDays(a: DateStr, b: DateStr): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000)
}

/** 0 = Montag … 6 = Sonntag */
export function weekday(s: DateStr): number {
  return (new Date(toUTC(s)).getUTCDay() + 6) % 7
}

/** Montag der Woche, in der s liegt. */
export function weekStart(s: DateStr): DateStr {
  return addDays(s, -weekday(s))
}

export const WOCHENTAGE_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
