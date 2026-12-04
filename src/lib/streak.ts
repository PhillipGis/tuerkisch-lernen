// Streak mit Streak-Schutz ("Joker"): Pro Kalenderwoche (Mo–So) werden bis zu
// `jokerProWoche` verpasste Tage automatisch überbrückt.
import { addDays, weekStart, type DateStr } from './dates'

export interface StreakInfo {
  aktuell: number // gelernte Tage in der aktuellen Serie
  geschuetzteTage: DateStr[] // per Joker überbrückte Tage innerhalb der Serie
  jokerDieseWoche: number // in der aktuellen Woche verbrauchte Joker
  heuteGelernt: boolean
}

export function berechneStreak(lerntage: Iterable<DateStr>, heute: DateStr, jokerProWoche = 2): StreakInfo {
  const tage = new Set(lerntage)
  const heuteGelernt = tage.has(heute)
  const erster = [...tage].sort()[0]

  const jokerJeWoche = new Map<DateStr, number>()
  const geschuetzt: DateStr[] = []
  let offen: DateStr[] = [] // Joker-Tage, die erst zählen, wenn davor noch ein Lerntag kommt
  let aktuell = 0

  // Heute zählt erst, wenn gelernt wurde – ein noch offener heutiger Tag bricht nichts.
  let tag = heuteGelernt ? heute : addDays(heute, -1)
  while (erster && tag >= erster) {
    if (tage.has(tag)) {
      aktuell++
      geschuetzt.push(...offen)
      offen = []
    } else {
      const woche = weekStart(tag)
      const benutzt = jokerJeWoche.get(woche) ?? 0
      if (benutzt >= jokerProWoche) break
      jokerJeWoche.set(woche, benutzt + 1)
      offen.push(tag)
    }
    tag = addDays(tag, -1)
  }

  const dieseWoche = weekStart(heute)
  const jokerDieseWoche = geschuetzt.filter((g) => weekStart(g) === dieseWoche).length
  return { aktuell, geschuetzteTage: geschuetzt.sort(), jokerDieseWoche, heuteGelernt }
}

/** Gelernte Tage in der Woche von `heute` (Mo–So). */
export function tageDieseWoche(lerntage: Iterable<DateStr>, heute: DateStr): DateStr[] {
  const start = weekStart(heute)
  const ende = addDays(start, 6)
  return [...new Set(lerntage)].filter((t) => t >= start && t <= ende).sort()
}
