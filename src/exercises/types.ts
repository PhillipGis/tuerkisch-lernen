import type { Ergebnis } from '../lib/evaluate'

export interface ExProps<E> {
  ex: E
  /** qualitaet: optionale SM-2-Qualität (z. B. bei Selbstbewertung) */
  onDone: (ergebnis: Ergebnis | 'info', qualitaet?: number) => void
}
