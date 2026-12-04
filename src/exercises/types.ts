import type { Ergebnis } from '../lib/evaluate'

export interface ExProps<E> {
  ex: E
  /** qualitaet: optionale SM-2-Qualität (z. B. bei Selbstbewertung) */
  /** details: Ergebnis pro Vokabel (bei Übungen mit mehreren Wörtern) */
  onDone: (ergebnis: Ergebnis | 'info', qualitaet?: number, details?: Record<string, Ergebnis>) => void
}
