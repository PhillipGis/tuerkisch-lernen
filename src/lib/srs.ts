// Spaced Repetition nach SM-2 (leicht angepasst für Sprachenlernen).
//
// Qualität (0–5):
//   1 = falsch / "Nochmal", 3 = fast richtig / "Schwer", 4 = richtig / "Gut", 5 = "Leicht"
// Abweichungen vom Original-SM-2:
//   - Intervalle starten mit 1 und 3 Tagen (statt 1 und 6), weil neue Vokabeln sonst zu schnell verblassen.
//   - "Schwer" (3) verkürzt das neue Intervall etwas; "Leicht" (5) verlängert es.
//   - Höchstes Intervall: 180 Tage.
import { addDays, diffDays, type DateStr } from './dates'

export type CardTyp = 'vokabel' | 'satz'

export interface Card {
  id: string // "v:<vocabId>" oder "s:<satzId>"
  typ: CardTyp
  ref: string // vocabId bzw. satzId
  unit: string
  ease: number
  intervall: number // in Tagen
  wiederholungen: number // Anzahl erfolgreicher Wiederholungen in Folge
  faellig: DateStr
  fehler: number // wie oft vergessen
  zuletzt?: DateStr
  erstellt: DateStr
}

export const START_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_INTERVALL = 180

export function neueKarte(typ: CardTyp, ref: string, unit: string, heute: DateStr): Card {
  return {
    id: (typ === 'vokabel' ? 'v:' : 's:') + ref,
    typ,
    ref,
    unit,
    ease: START_EASE,
    intervall: 0,
    wiederholungen: 0,
    faellig: heute,
    fehler: 0,
    erstellt: heute,
  }
}

export function wiederhole(karte: Card, qualitaet: number, heute: DateStr): Card {
  const q = Math.max(0, Math.min(5, Math.round(qualitaet)))
  const k: Card = { ...karte, zuletzt: heute }

  // Ease-Faktor nach SM-2-Formel
  k.ease = Math.max(MIN_EASE, karte.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))

  if (q < 3) {
    // vergessen → von vorn, morgen wieder
    k.wiederholungen = 0
    k.intervall = 1
    k.fehler = karte.fehler + 1
  } else {
    k.wiederholungen = karte.wiederholungen + 1
    let intervall: number
    if (k.wiederholungen === 1) intervall = 1
    else if (k.wiederholungen === 2) intervall = 3
    else intervall = Math.round(karte.intervall * k.ease)

    // Wer zu spät wiederholt und es trotzdem weiß, bekommt einen Teil der Verspätung gutgeschrieben.
    const verspaetung = Math.max(0, diffDays(karte.faellig, heute))
    if (k.wiederholungen > 2 && verspaetung > 0) intervall += Math.floor(verspaetung / 2)

    if (q === 3) intervall = Math.max(1, Math.round(intervall * 0.8))
    if (q === 5) intervall = Math.round(intervall * 1.3)
    k.intervall = Math.min(MAX_INTERVALL, Math.max(1, intervall))
  }
  k.faellig = addDays(heute, k.intervall)
  return k
}

export function istFaellig(karte: Card, heute: DateStr): boolean {
  return karte.faellig <= heute
}

/** Fällige Karten: die am längsten überfälligen und schwierigsten zuerst. */
export function faelligeKarten(karten: Card[], heute: DateStr, max = Infinity): Card[] {
  return karten
    .filter((k) => istFaellig(k, heute))
    .sort((a, b) => (a.faellig === b.faellig ? a.ease - b.ease : a.faellig < b.faellig ? -1 : 1))
    .slice(0, max)
}

export type Stufe = 'neu' | 'lernend' | 'sicher'

/** "sicher" = Intervall von mindestens 21 Tagen */
export function stufe(karte: Card): Stufe {
  if (karte.wiederholungen === 0) return 'neu'
  if (karte.intervall >= 21) return 'sicher'
  return 'lernend'
}

/** Ergebnis einer Übung in SM-2-Qualität übersetzen. */
export function qualitaetAus(ergebnis: 'richtig' | 'fast' | 'falsch'): number {
  return ergebnis === 'richtig' ? 4 : ergebnis === 'fast' ? 3 : 1
}
